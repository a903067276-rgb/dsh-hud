# dsh-hud 📊

[English](README.md) | [简体中文](README.zh-CN.md)

![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)

> ⚠️ **同名包提示**：npm 上的 `dsh-hud`（0.1.0，作者 dafei1288）**是另一个插件，不是本项目**。本项目只从 GitHub 安装。

[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（`dsh`）web 的 **HUD 状态摘要**插件（非官方，社区独立维护）。

**默认显示模式 = 一个独立的小窗口，吸附在官方会话面板正下方**（同宽，中间留 8px；两个窗口各自有边框/圆角/阴影，只是排成一列）。它不占右侧栏；输入框工具行保留一个仪表盘小按钮，点一下关闭 HUD，再点一下打开（旧侧栏模式下则打开/收起 HUD 标签页）。只汇总官方没有、或要翻几处才看得到的状态：**关注仓库的未提交、MCP、余额、分模型用量**。

设置里仍可切回 **旧的右侧栏标签页**（设置 → HUD → 显示方式 → 右侧栏标签页（旧），保存后刷新页面）。

单个会话的本地变更、diff、暂存/还原、评审、工作树仍由 DSH 0.3 官方负责；HUD 只提供「当前仓库行 → 官方本地变更」的跳转。

## 截图

![默认模式：官方会话面板下方的独立 HUD 窗口（DSH 0.3.0-rc.2 · 3081 实测）](assets/hud-window.png)

## 功能（窗口 / 旧侧栏两种模式完全一样）

- **跨仓库未提交概览** —— 当前会话目录 + 一级子仓库 + `extraRepos` 关注仓库（含它们的子仓库）；一行一个：名称、分支、`↑n ↓m`、未提交文件数、未跟踪文件数。**分支 / 未提交** 可点：点击后在右侧栏展开官方 Local changes，并切到对应范围（分支 → 分支范围；未提交 → 未提交范围）。有改动的仓库下面先显示汇总的「未提交 (N)」组（含全部未提交文件）：每行是状态字 + 路径 + 右侧 `+n -n` 行数；「未提交」标签可点 → 打开 Local changes 未提交范围，小箭头可折叠并在内容变化时自动展开。小标签统一只显示「未提交」。HUD 窗口本身用官方面板的材质（`--dsw-alias-bg-layer-1` + `--dsw-elevation-panel` + `--dsw-radius-lg`）；所有模块用同一套透明底 + `--dsw-alias-border-l2` 发丝边框的圆角卡片，展开箭头统一 `▾/▸`；有改动卡片有变动时自动展开，其余默认收起。余额并入第一张「本会话」卡片。
- **只显示有改动的仓库** —— 当前仓库第一，其余保持收集顺序；干净的只报一句「另有 N 个干净仓库」。**最近提交**折叠里放全部仓库最新的 10 条（含当前仓库，跨仓库按时间倒序）；有新的 commit 时会自动展开。
- **点当前仓库行 / 文件 → 官方「本地变更」** —— 点仓库行打开分支范围，点具体数字打开对应 scope，点当前仓库的具体文件行则打开未提交范围并选中该文件（`forgeChanges.open(target, { path })`）；关注仓库 / 子仓库的行与文件也可以点：在右侧栏打开该仓库文件树或该文件的只读预览。未启用 Forge 时当前仓库不可点。HUD 自己不做文件树 / diff / 暂存 / 评审。
- **MCP 状态汇总** —— 受管服务器走 `ctx.mcpManager.list()`（正常 / 连接中 / 异常 / 待授权 / 已停用）；独立 `@deepseek-ai/dsh-mcp-client` 行从 loader 读 `serverName`，标为「已挂载」（官方未暴露它们的实时连接状态）。按需加载不会漏。
- **本会话统计（含余额）** —— 两行摘要：轮/步 · tok/s；总 token · 缓存命中 · 上下文占用，以及余额（官方 DeepSeek 默认 / 自定义接口 / 关闭）。摘要收起时，标题旁也直接显示当前对话模型（如 DeepSeek-V4.1-Flash）。点击展开全部明细：模型/工具耗时、平均首字、Token 四桶（未缓存/缓存读/缓存写/输出）、上下文占用和构成（系统/工具/对话）、当前模型、计划模式、分模型（>1 模型）。页头「展开全部」可一次性展开所有分块。
- **更多** —— 技能清单，默认折叠，展开后每个技能单独一行；DSH 版本在页脚悬停提示。
- **统一直线图标 / 字号**：仪表盘、git 分支、历史、MCP 服务器、钱包、星形模型、技能闪电、刷新——沿用官方线性图标风格 / DSW 主题变量。HUD 标题和全部分块标题统一 12px / 500 / 次要色，正文 12px，次要信息 11px。
- **自动刷新** —— 窗口打开且官方会话面板显示时拉数据；每 30 秒、窗口聚焦、手动刷新都会更新。无 fs.watch / SSE。
- **滚动条** —— 只在滚动时显示，停下约 0.7 秒后隐藏；不常驻、不预留滚动条槽。
- **设置** —— 显示方式、关注仓库、提交记录条数、余额选项与自定义字段。

> **DSH 0.3 适配（v1.9.15 沿用 v1.9.6）**：当前目录读取 `ctx.workingDirectory.get(session)`（旧宿主回退 `session.header.cwd`）；链接工作树用 git 探针判断（`.git` 是文件）；MCP 改用官方管理器 + loader 数据源；旧的未提交角标漏算关注仓库子仓库的问题也补上了。

## 安装

本仓库是官方 **bundle 插件**格式（`dsh.bundle` + `dsh.client`），经官方 profile 管理一行安装：

```sh
dsh plugin --profile web add "github:a903067276-rgb/dsh-hud#main"
```

装完按宿主提示重启 `dsh web`。

## 用法

**默认窗口模式**

1. 打开一个 live 会话（当前 host 的当前会话），点标题栏左侧的会话面板按钮（查「环境 / 自动电脑操作」的那个）。
2. 官方会话面板出现后，HUD 独立窗口会紧贴在它下方（同宽、8px 间隔），标题栏有仪表盘图标和 HUD 字样。窗口高度随输入框上方可用空间自适应（比 1.9.6 更高，展开全部分块少滚动）。输入框工具行的仪表盘小按钮可随时关闭/打开 HUD；HUD 关闭时不拉数据。官方会话面板关掉时 HUD 也一起隐藏。
3. 内容：本会话统计 + 余额（收起时也显示当前模型）、有改动（仓库行的分支 / 未提交可点；「未提交 (N)」组列出全部文件，可折叠/内容变化自动展开；小标签统一只显示「未提交」；点文件打开右侧栏对应文件）、MCP、更多（Skills 逐行）、最近提交折叠（所有仓库最新 10 条，按时间倒序）、页脚更新时间/版本/刷新。

**旧右侧栏标签页（设置里选）**

设置 → HUD → 显示方式 → 「右侧栏标签页（旧）」→ 保存 → 刷新页面。之后 HUD 以旧方式出现在官方右侧栏标签页中（功能与内容同默认窗口；打开右栏可见）。切回窗口模式同样保存后刷新。旧侧栏的 HUD 标签页始终注册：窗口模式下残留的旧 HUD 标签也能正常恢复内容。

## 平台支持

| 平台 | 状态 |
|---|---|
| macOS | ✅ 开发环境，DSH 0.3.0-rc.2 实测 |
| Linux | ⚠️ 未实测；预期可用（只用 bash/git 与 DSH web API） |
| Windows | ⚠️ 未实测；预期可用（DSH 的 shell 服务在 Windows 走 Git Bash） |

## 环境要求

- DSH web（0.3.0-rc.2 实测；`peerDependencies` 覆盖 `^0.1.7-rc.1 || ^0.2.0-rc.1 || ^0.3.0-rc.1`）。默认窗口模式依赖官方会话面板（0.3）；0.1.7–0.2.x 旧宿主如需使用请先在设置里选「右侧栏标签页（旧）」，本版未在旧宿主实测。
- `git` 命令行可用
- 显示方式存在浏览器 localStorage 键 `dsh-hud-display-mode`（`window` 默认 / `sidebar`）；旧版本`dsh-hud-panel-mode` 不再读取。
- **维护策略**：跟随 DSH 最新版本；对旧宿主回落路径保留但不保证实测。兼容矩阵只写真机验证过的版本。

## 工作原理

```
┌─ Host（Node，cordis 插件）──────┐      ┌─ Browser（client bundle）──────────────────┐
│  lib/index.js                   │      │  lib/client.js                              │
│  /api/dsh-hud → 跨仓库/余额/…   │──fetch──▶  隐藏 input.left seat：sessionId+投影     │
│  /api/dsh-hud/diff（兼容保留）   │      │  shell.overlay：HudView window（默认）       │
│                                 │      │  sidebar.right.pane.tab：HudView sidebar（旧）│
└─────────────────────────────────┘      └────────────────────────────────────────────┘
```

窗口模式读取官方会话面板 `[data-session-panel]` 的 DOM rect，固定在它下方 8px；用 `ResizeObserver`（面板 + composer）+ 800ms 低频兜底轮询跟随出现/高度变化（不观察整个 body；流式输出时每帧强制布局曾把 renderer 拖到 100% CPU）。Host 用一次 `bash -c` 采多仓库，并读官方 `workingDirectory` / `mcpManager` / loader。详情见 [docs/architecture.md](docs/architecture.md)。

## 注意事项

- 所有数据都从运行中的 `dsh` 读取；唯一外呼是余额接口（`DEEPSEEK_API_KEY` 或自己配置地址，key 不出机器）。
- **`DSH_HUD_BALANCE=off`** 可完全关闭余额请求，显示 `--`。
- **余额仅官方 key 可直接用**：`GET /user/balance`；中转 key 401 显示 `--` 并 30 分钟退避一次提示。`balanceMode` 可选 `off` / `official` / `custom`（`balanceUrl`、`balanceHeader`、`balanceTokenEnv`、`balancePath`、`balanceCurrency`、`balanceScale`、`balanceSubtractPath`、`balanceExtraHeader`；预设：kimi / siliconflow / openrouter / zai / one-api / deepseek）。
- **只轮询**（无 fs.watch / SSE）。窗口模式跟随官方会话面板显隐挂载；侧栏模式随标签页挂载。
- 旧 `/api/dsh-hud/diff` 端点保留兼容，本版 UI 不调用。
- **3081 测试实例边界**：与桌面共用会话文件，但桌面的旧会话不是 3081 host 的 live session，`sessions.get` 为空时 HUD 会显示「不是 Git 仓库」。用 3081 里新建的 live 会话（Greeting）看效果。

## 开发

```
lib/index.js          host —— /api/dsh-hud、git 采集、projection 注册
lib/host-compat.js    DSH 0.3 兼容函数：workingDirectory / mcpManager / loader
lib/client.js         client —— HudView（window / sidebar 两种形态），最终产物，无构建
cordis.patch.yml      bundle patch
docs/                 安装与架构说明
examples/             手动双挂载示例
test/                 node --test；59 条
```

本地测试：`node --test`。3081 看效果：test profile 已 link 本地 `hud-simple`，重启 3081 后在 live 会话里打开/收起会话面板即可；模式由浏览器 localStorage 决定。

## 设计路线

- **零依赖** —— 无运行时依赖、无构建步骤。
- **只读** —— 只读 git 状态、MCP/Skills/余额/官方投影，不做 git 写操作。
- **默认独立窗口、可选旧侧栏** —— 默认给官方面板下面让出第二个独立窗口；不重复官方本地变更/用量。
- **非官方项目** —— 与 DeepSeek 或任何其他 DSH 插件项目无关联。

## 社区

本插件是 DeepSeek Harness 生态的一部分。更多插件见 [`dsh-plugin` 话题](https://github.com/topics/dsh-plugin)。

## 许可证

[MIT](LICENSE)
