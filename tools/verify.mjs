// 验证：注入 inject/zh-CN.js 启动 Copilot，检查界面翻译结果与漏翻数量
// 用法: node tools/verify.mjs [端口]
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(readFileSync(resolve(ROOT, 'config.json'), 'utf-8'));
const APP = config.appPath;
const PORT = Number(process.argv[2] || 9223);
const DICT = readFileSync(resolve(ROOT, 'inject', 'zh-CN.js'), 'utf-8');

try {
  execFileSync('taskkill', ['/IM', 'github.exe', '/F'], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 1500));
} catch {}

const env = { ...process.env };
env.WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS =
  `--remote-debugging-port=${PORT} --remote-allow-origins=http://127.0.0.1:${PORT}`;
spawn(APP, [], { env, cwd: dirname(APP) });

async function getTarget() {
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      const t = list.find(x => x.type === 'page' && String(x.url).startsWith('http://tauri.localhost'));
      if (t?.webSocketDebuggerUrl) return t;
    } catch {}
    await new Promise(r => setTimeout(r, 800));
  }
  throw new Error('未找到主 WebView');
}

const t = await getTarget();
const ws = new WebSocket(t.webSocketDebuggerUrl);
let mid = 0;
const pending = new Map();
await new Promise((res, rej) => {
  ws.addEventListener('open', res, { once: true });
  ws.addEventListener('error', rej, { once: true });
});
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id);
    pending.delete(m.id);
    m.error ? p.rej(new Error()) : p.res(m.result);
  }
});
function send(method, params = {}) {
  const id = ++mid;
  return new Promise((res, rej) => {
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

await send('Runtime.enable');
await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: DICT });
await send('Runtime.evaluate', { expression: DICT });
await new Promise(r => setTimeout(r, 3000));

const expr = '(function(){try{' +
  'var api=window.__githubCopilotChinese;var r=api?api.getReport():null;' +
  'var b=document.body.innerText||"";var has=function(s){return b.indexOf(s)>=0;};' +
  'return JSON.stringify({version:window.__githubCopilotChineseVersion,' +
  '中文:{"拉取请求":has("拉取请求"),"自动化":has("自动化"),"设置":has("设置")},' +
  '残留:{"Pull requests":has("Pull requests"),"Automations":has("Automations")},' +
  '漏翻runtime:r?r.runtime.length:null,漏翻bundle:r?r.bundle.length:null});' +
  '}catch(e){return JSON.stringify({error:String(e)});}})()';
const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
console.log('验证结果:', JSON.stringify(JSON.parse(r.result.value), null, 2));
ws.close();
try { execFileSync('taskkill', ['/IM', 'github.exe', '/F'], { stdio: 'ignore' }); } catch {}
process.exit(0);
