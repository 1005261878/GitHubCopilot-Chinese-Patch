# GitHub Copilot 桌面版中文汉化补丁（适配 App 1.7.0 · Windows）

让 **GitHub Copilot 桌面应用（Windows）** 的菜单、按钮、设置等界面显示简体中文。
采用**运行时注入**，不修改、不替换 Copilot 官方任何文件，卸载即可完全还原。

> 适用版本：GitHub Copilot App **1.7.0**（Windows x64）。
> 非官方社区项目，与 GitHub, Inc. 无隶属或认可关系。

## 特性

- **零侵入**：不修改 `github.exe`、不破坏官方数字签名，通过 WebView2 调试协议在程序运行时替换界面文本。
- **针对 1.7.0 重新制作**：从 230 个前端文件中采集、比对，新增 130 余条翻译，覆盖自动化、授权、克隆、入门向导、Office 文档、配额、设置等界面。
- **持久注入不丢失**：启动器注册为“每个页面文档自动注入”，应用内部导航或重载后中文依然保留，并带断线自动重连。
- **可随时还原**：删除补丁文件夹即恢复官方英文，官方程序始终保持原样。
- **聊天内容不翻译**：仅翻译界面；你直接用中文提问，Copilot 会用中文回答。

## 环境要求

- Windows x64，已安装 **Node.js 18 或更高版本**（启动器是 Node 脚本；可在 nodejs.org 下载安装，安装时勾选加入 PATH）。
- 适用 GitHub Copilot App 1.7.0。

## 快速开始（普通用户）

1. 到右侧 **[Releases](../../releases)** 下载最新便携包 `GitHubCopilot-Chinese-1.7.0.zip`。
2. 解压到任意目录。
3. **先从屏幕右下角系统托盘完全退出 GitHub Copilot**（Copilot 在运行时汉化不生效）。
4. 双击 `启动中文版.vbs`，无弹窗、后台静默启动，界面即为中文。
5. 若双击后没反应，改用 `启动中文版-排错.bat`，可看到具体报错。
6. 想方便使用，可右键 `启动中文版.vbs` → 发送到 → 桌面快捷方式。

详细步骤见包内 `使用说明.txt`，仓库内也有一份 [`docs/使用说明.txt`](docs/使用说明.txt)。

### 卸载还原

先在任务管理器结束 `node.exe` 与 `wscript.exe`，再删除整个补丁文件夹即可。官方 Copilot 未被改动，无需其他操作。

## 仓库结构

```
.
├── README.md                 # 本说明
├── LICENSE                   # PolyForm Noncommercial 1.0.0
├── NOTICE.md                 # 版权署名与来源链
├── config.json               # 配置：appPath 指向 github.exe，debugPort 为调试端口
├── start-zh.mjs              # 可靠启动器：固定端口启动 + 持久注入 + 自动重连
├── 启动中文版.vbs            # 普通用户双击：静默无窗口启动
├── 启动中文版-排错.bat       # 带控制台窗口，便于查看报错
├── inject/
│   └── zh-CN.js              # 最终汉化字典（含翻译引擎，可直接注入）
├── tools/                    # 复现/开发用脚本（Node.js 18+）
│   ├── collect.mjs           # 启动 Copilot 并采集前端字符串与 DOM 文本
│   ├── page-inject.js        # 注入到页面内的采集函数
│   ├── filter.mjs            # 白名单过滤、与现有字典比对
│   ├── build-dict.mjs        # 合并翻译生成新字典并做语法校验
│   └── verify.mjs            # 注入并验证汉化效果
└── docs/
    └── 使用说明.txt
```

## 如何从源码复现（开发者）

需要 Node.js 18+（脚本基于 Node 22 验证）。

1. 修改 `config.json` 中的 `appPath`，指向你本机的 `github.exe`。
2. 依次运行：

```bash
node tools/collect.mjs        # 采集，输出到 .work/raw-collect.json
node tools/filter.mjs         # 过滤，输出 .work/to-translate.json
# 人工/AI 翻译 to-translate.json，整理为 .work/translations.json（英文键→中文值）
node tools/build-dict.mjs     # 合并进 inject/zh-CN.js 并校验
node tools/verify.mjs         # 实际启动验证
```

`.work/` 为中间产物目录，已在 `.gitignore` 中忽略。

## 已知说明

- 技能名、文件路径（如 `.agents/skills/...`）、键盘按键名（Shift、Ctrl 等）保持英文，它们是标识符，翻译后会失效。
- 代码块、终端、聊天正文有意不翻译，只翻译界面文本。
- Copilot 升级到更新版本后，新增文案可能又显示英文，需要重新采集制作对应字典。

## 来源与致谢

本仓库基于以下项目修改，遵循其许可：

- [khiqwq/github-copilot-app-chinese](https://github.com/khiqwq/github-copilot-app-chinese)
- [Jensen-Yao/copilot-app-zh](https://github.com/Jensen-Yao/copilot-app-zh)

感谢原作者的工作。

## 许可证

[PolyForm Noncommercial License 1.0.0](LICENSE)，**仅限非商业用途**。
任何商业使用、收费分发或集成到商业产品均需另行获得版权所有者授权。
