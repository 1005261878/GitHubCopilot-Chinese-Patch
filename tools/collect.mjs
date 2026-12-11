// 采集：以 CDP 调试端口启动 GitHub Copilot，提取前端资源字符串与运行时 DOM 文本
// 用法: node tools/collect.mjs [端口]
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WORK = resolve(ROOT, '.work');
mkdirSync(WORK, { recursive: true });
const config = JSON.parse(readFileSync(resolve(ROOT, 'config.json'), 'utf-8'));
const APP = config.appPath;
const PORT = Number(process.argv[2] || 9222);
const OUT = resolve(WORK, 'raw-collect.json');
const INJECT = readFileSync(resolve(ROOT, 'tools', 'page-inject.js'), 'utf-8');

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
  throw new Error('未找到主 WebView，请确认 config.json 里 appPath 正确');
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
    m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result);
  }
});
function send(method, params = {}) {
  const id = ++mid;
  return new Promise((res, rej) => {
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

await send('Page.enable');
await send('Runtime.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: INJECT });
await send('Runtime.evaluate', { expression: INJECT });
await new Promise(r => setTimeout(r, 3000));
const data = await send('Runtime.evaluate', {
  expression: 'window.__collectAll()',
  awaitPromise: true,
  returnByValue: true
}).then(r => r.result.value);

writeFileSync(OUT, JSON.stringify(data, null, 2), 'utf-8');
console.log('JS 资源:', data.resourceCount, '| bundle 条目:', data.bundle.length, '| DOM 文本:', data.domStrings.length);
console.log('已写出:', OUT);
ws.close();
try { execFileSync('taskkill', ['/IM', 'github.exe', '/F'], { stdio: 'ignore' }); } catch {}
process.exit(0);
