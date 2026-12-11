// 构建字典：把人工翻译好的 .work/translations.json 合并进 inject/zh-CN.js，并做语法校验
// 用法: node tools/build-dict.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DICT = resolve(ROOT, 'inject', 'zh-CN.js');
const WORDS = resolve(ROOT, '.work', 'translations.json');

let src = readFileSync(DICT, 'utf-8');
const words = JSON.parse(readFileSync(WORDS, 'utf-8'));

// 1) 版本号（正则替换，不写死具体版本）
src = src.replace(/const VERSION = '[^']*';/, "const VERSION = '1.7.0-jy.1';");

// 2) 构造字典块，插入 skipSelector 之前
const entries = Object.entries(words)
  .map(([k, v]) => '  ' + JSON.stringify(k) + ':' + JSON.stringify(v))
  .join(',\n');
const block =
  '  // ===== v1.7.0 扩展字典（自动生成，' + Object.keys(words).length + ' 条）=====\n' +
  '  for (const [key, value] of Object.entries({\n' + entries + '\n  })) zh.set(key, value);\n\n';

const marker = '  const skipSelector = ';
if (!src.includes(marker)) throw new Error('skipSelector 标记未找到');
src = src.replace(marker, block + marker);

writeFileSync(DICT, src, 'utf-8');
execFileSync(process.execPath, ['--check', DICT], { stdio: 'inherit' });
console.log('语法校验通过，新增条目:', Object.keys(words).length);
