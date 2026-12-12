// 可靠汉化启动器：固定调试端口 + 持久注入(应用内部导航后自动重新注入)，
// 规避一次性注入被页面导航销毁的问题。纯 Node 实现，路径全部相对、可移植。
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(readFileSync(join(root, 'config.json'), 'utf-8'));
const APP = cfg.appPath;
const PORT = cfg.debugPort || 9223;
const DICT = readFileSync(join(root, 'inject', 'zh-CN.js'), 'utf-8');
const DICT_VERSION = DICT.match(/VERSION\s*=\s*'([^']+)'/)?.[1] || '';
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 1. 关闭已在运行的 Copilot（含托盘），确保调试端口可用
try { execFileSync('taskkill', ['/IM', 'github.exe', '/F'], { stdio: 'ignore' }); } catch {}
await sleep(1500);

// 2. 以固定远程调试端口启动 Copilot（WebView2 环境变量方式）
const env = { ...process.env };
env.WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS =
  `--remote-debugging-port=${PORT} --remote-allow-origins=*`;
spawn(APP, [], { env, cwd: dirname(APP), stdio: 'ignore', detached: true }).unref();
console.log(`已启动 Copilot，调试端口 ${PORT}，等待页面...`);

async function findTarget() {
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      const t = list.find(x => x.type === 'page' && String(x.url).startsWith('http://tauri.localhost'));
      if (t?.webSocketDebuggerUrl) return t;
    } catch {}
    await sleep(700);
  }
  throw new Error('超时：未找到 Copilot 主页面');
}

// 3. 持续守护：连接并注入；连接断开或页面重建时自动重连
while (true) {
  let ws;
  try {
    const t = await findTarget();
    ws = new WebSocket(t.webSocketDebuggerUrl);
    let mid = 0;
    const pending = new Map();
    let closed = false;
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
    const closePromise = new Promise(res => ws.addEventListener('close', () => { closed = true; res(); }));
    const send = (method, params = {}) => {
      const id = ++mid;
      return new Promise((res, rej) => { pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
    };

    await send('Runtime.enable');
    await send('Page.enable');
    // 关键：注册为“每个新文档自动执行”，应用内部导航/重载后中文不会丢
    await send('Page.addScriptToEvaluateOnNewDocument', { source: DICT });
    // 立即给当前文档注入一次
    await send('Runtime.evaluate', { expression: DICT });
    console.log('已注入汉化，守护中（可正常使用 Copilot；请保持本窗口运行）...');

    // 健康检查：定期确认注入上下文还在，丢失则立即补注入
    while (!closed) {
      await Promise.race([sleep(3000), closePromise]);
      if (closed) break;
      try {
        const r = await send('Runtime.evaluate', {
          expression: 'window.__githubCopilotChineseVersion || ""',
          returnByValue: true
        });
        if (r.result.value !== DICT_VERSION) await send('Runtime.evaluate', { expression: DICT });
      } catch { break; }
    }
  } catch (e) {
    console.log(`连接异常：${e?.message || e}，2 秒后重连...`);
  }
  await sleep(2000);
}
