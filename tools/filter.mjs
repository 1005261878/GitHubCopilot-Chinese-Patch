// 过滤 + 与现有字典比对，输出未覆盖的待翻译文案
// 用法: node tools/filter.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = resolve(ROOT, '.work', 'raw-collect.json');
const ZH = resolve(ROOT, 'inject', 'zh-CN.js');
const OUT = resolve(ROOT, '.work', 'to-translate.json');

function unescapeStr(s) {
  return s.replace(/\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|n|r|t|b|f|v|0|\\|'|"|`)/g, (m, e) => {
    if (e[0] === 'u' || e[0] === 'x') return String.fromCharCode(parseInt(e.slice(1), 16));
    const map = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', '0': '\0', '\\': '\\', "'": "'", '"': '"', '`': '`' };
    return e in map ? map[e] : m;
  });
}

// 现有字典已覆盖的英文 key
const zhSrc = readFileSync(ZH, 'utf-8');
const existing = new Set();
const keyRe = /(['"])((?:\\.|(?!\1)[^\\])*?)\1\s*:/g;
let m;
while ((m = keyRe.exec(zhSrc))) existing.add(unescapeStr(m[2]).trim());

const UI = /(View|Dialog|Panel|Picker|Canvas|Button|Checkbox|Rows|Indicator|Announcer|Welcome|Wizard|Card|Badge|Banner|Tooltip|Popover|Modal|Header|Sidebar|Composer|Tab|Form|Row|App-|MainLayout|^(main|index|button|icon-button|input|link|label|select-panel|dialog|alert-dialog|confirmation-dialog|command-palette|commandMenuItems|empty-state|error-state|status-badge|toast|inline-banner|field|menuHandle|scrollableBlock|avatar|image|branch-label|file-label|paletteItems|settingsStyles|skeleton|notification)-)/;

function isUi(s) {
  if (s.length < 3 || s.length > 170) return false;
  if (!/[A-Za-z]/.test(s)) return false;
  if (/[{}<>=|_]/.test(s)) return false;
  if (/https?:|[\\/]/.test(s)) return false;
  if (!/^[A-Z]/.test(s)) return false;
  if (/^[A-Z][A-Z0-9]+$/.test(s)) return false;
  if (/^[a-z]+([A-Z][a-z]+)+$/.test(s)) return false;
  if (/[^\x20-\x7E…—‘’“”·•]/.test(s)) return false;
  const words = s.split(/\s+/);
  if (words.length >= 2) return true;
  return /^[A-Z][a-z]{3,}$/.test(s);
}

const raw = JSON.parse(readFileSync(RAW, 'utf-8'));
const seen = new Set();
const dom = [];
const bundle = [];

function addLine(line, bucket) {
  for (let piece of unescapeStr(line).split(/\r?\n/)) {
    piece = piece.trim();
    if (!piece || existing.has(piece) || seen.has(piece) || !isUi(piece)) continue;
    seen.add(piece);
    bucket.push(piece);
  }
}

for (const d of raw.domStrings) addLine(d, dom);
for (const item of raw.bundle) {
  if (!item.f.some(f => UI.test(f))) continue;
  addLine(item.s, bundle);
}

writeFileSync(OUT, JSON.stringify({ dom, bundle }, null, 2), 'utf-8');
console.log('待译 · DOM:', dom.length, '| bundle:', bundle.length, '| 合计:', dom.length + bundle.length);
