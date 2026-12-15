# 实现说明（architecture，v1.9.6）

两种显示模式共享同一套内容组件 `HudView`：

- **window（默认）**：注册 `shell.overlay`（id `dsh-hud-window`）。组件测量官方会话面板 DOM（`[data-session-panel]`，仅可见时存在）的 `getBoundingClientRect()`，把 HUD 作为独立 fixed 卡片放在它正下方 8px、同宽同 left；自有圆角/边框/阴影/标题。用 `ResizeObserver`（面板 + composer）+ 800ms 兜底轮询感知面板出现/消失与高度变化，window resize 重算。**不要 observe(document.body)**：流式会话每帧 DOM 变动会触发 measure→强制 layout，曾把 renderer 拉到 100% CPU（1.9.15 修复）。面板隐藏 → anchor=null → 不渲染；面板重新出现 → 重新挂载并拉数据。
- **sidebar（旧）**：设置里把 `localStorage['dsh-hud-display-mode']` 设为 `sidebar` 并刷新后，apply 改走旧两段式：`sidebarRightTabs.register({id:'dsh-hud', kind:'dsh-hud', title:'HUD'})` + `sidebar.right.pane.tab` key `dsh-hud` → `HudView variant=sidebar`。默认没有这个 key，回退 window（默认）。旧 localStorage 键 `dsh-hud-panel-mode` 不读取。

```
┌─ Host（Node，cordis 插件）──────────────┐      ┌─ Browser（client bundle）────────────────────┐
│  lib/index.js                           │      │  lib/client.js                               │
│  inject: shell / sessions / agents /    │      │  inject: slots                               │
│  tools / skills / sessionProjections /  │      │  hidden conversation.input.left: sessionId +  │
│  credentials；动态取 workingDirectory /  │      │    useProjection('perModelUsage') → 模块 store │
│  mcpManager / loader / settings         │      │  shell.overlay: HudView(window) 默认          │
│                                         │      │  sidebar.right.pane.tab: HudView(sidebar) 旧   │
│  webServer /api/dsh-hud  ←─ fetch ──────┼──────▶  挂载时 full fetch / 30s / 聚焦 / 手动刷新     │
│  light=1 / diff（API 兼容保留）           │      │  forgeChanges.open → 官方 Local changes       │
└─────────────────────────────────────────┘      └──────────────────────────────────────────────┘
```

## Host 半（lib/index.js）

- **数据路由**：`webServer.register({ kind: 'prefix', path: '/api/dsh-hud' })`，按 pathname 分流 `/diff` 与主查询；`?light=1` 只返回未提交数组（UI 现在不调用，保留兼容）。
- **当前目录**：`resolveSessionCwd(session, workingDirectory)`：优先 `ctx.get('workingDirectory').get(session)`，服务缺失/抛错/空时回落 `session.header.cwd`；`getSessionCwd`、`/diff`、`collectSkills` 共用。
- **Git**：一条 `bash -c` 跑 `symbolic-ref` / `rev-parse` / `status --porcelain=v1 -b` / `diff --numstat` / `log`，`__HUD_[BHSLN]__` 分隔。status 与 numstat 都加 `-c core.quotePath=false`（中文文件路径不变成 `\346...` 转义，文件行可点并正确匹配 +/-）；client 的 `unquoteGitPath` 作为 host 未重启时的兜底。`collectGitCount`（轻量）与 `collectGit`（完整：当前仓库、一级子仓库、extraRepos 及其子仓库；当前仓库 `active:true`，关注仓库 `extra:true`，其子仓库带 `parent`）。仓库判定用 `git -C $d rev-parse --is-inside-work-tree`（**不能**用 `[ -d $d/.git ]`：链接 worktree 的 .git 是文件）。
- **MCP**：`ctx.mcpManager.list()`（管理器配置+注册，实时 status）→ `normalizeMcpServers`；再用 `ctx.get('loader').entries()` 找出**独立** `@deepseek-ai/dsh-mcp-client` 行，读 `options.config.serverName` 标 `attached`（桌面 5 个自定义 MCP 是后者；mcpManager 不含它们）。旧宿主才回落 `tools.schemas()` 的 `mcp__*`（0.3 已删）。
- **Skills**：`skills.list({cwd, scope: agent})`，cwd 用当前目录。
- **官方余额**：`credentials.resolve('DEEPSEEK_API_KEY')` → `GET https://api.deepseek.com/user/balance`，缓存/退避；失败返回 null（界面 `--`）。
- **会话统计**：客户端隐藏 input.left seat 订阅官方 `tokenUsage` / `sessionStats` / `contextPressure` / `contextBreakdown` / `plan` / `perModelUsage`，折成小对象放模块 store。`perModelUsage` 是本插件投影（stateVersion 2；view 增加 `currentModel`）。
- **本会话区**：默认两行摘要（轮/步·tok/s；总 token·缓存命中·上下文%），收缩时标题旁显示当前模型（`perModelUsage.currentModel` → `modelDisplayName`）。点击展开明细（回合/步数、解码速度、模型/工具耗时、平均首字、Token 四桶、上下文占用+构成、当前模型、计划模式、分模型>1）。页头「展开全部」一键展开所有折叠块。标题统一 12px / 500 / 次要色，正文 12px，次要 11px。

## Client 半（lib/client.js）

- 手写 `window.__ModuleLoader__.load({ id, factory })`，无构建步骤，`exports.inject = ['slots']`。
- **状态桥 + 开关按钮**：`conversation.input.left`（id `dsh-hud-state`）把 `sessionId` 与官方投影写进模块级 session store（`useSyncExternalStore`），并渲染 28px 仪表盘按钮。window 模式点击切换 store.hudOpen（默认 true）；sidebar 模式 `right.openTab('dsh-hud')` / 已展开且当前是 HUD → `right.toggleExpanded()`。shell.overlay/sidebar slot 是 root/部分 seat，没有这些 props。
- **HudView(props)**：`variant: 'window' | 'sidebar'`；两者内容完全一致。
  - hooks：store 订阅；anchor state + 观测 effect（仅 window 执行）；数据 state `{loading,data,error,sessionId}` + refreshTick；四个折叠 state（stats/mcp/more/commits）。
  - data effect：`visible && sessionId` 时 full fetch（`/api/dsh-hud?session=…` + repos localStorage）；`visible = anchor !== null && hudOpen !== false`（sidebar ≡ true）。挂载 30s 间隔（仅 `document.visibilityState==='visible'`）、window focus、visibilitychange、手动刷新；cleanup 取消计时/监听，并丢弃在途结果。hidden（会话面板关 / 按钮关）时 effect 直接返回，无请求。
  - window style：fixed left/top=panel.bottom+8/width=panel.width/maxHeight=底部到 composer seat 的余量（不再封顶 430）；独立边框圆角阴影；标题行有仪表盘图标；sidebar variant：`height:100%, overflowY:auto` 旧 tab 皮肤，无内层标题（tab 已有标题）。
  - 内容：本会话统计（默认显示当前模型，点击展开全明细）、有改动（当前仓库行的分支/未提交是独立按钮 → `ctx.get('forgeChanges').open({sessionId, source:{kind:'local'}})`，再用 `chooseForgeScope` 点官方 `[data-forge-scope]` 菜单切到 branch/uncommitted；打开后 `ensureSidebarExpanded` 展开右栏。每个脏仓库先显示汇总的「未提交 (N)」文件列表；行内状态字 + 路径 + `+n -n`；小标签统一只显示未提交（子范围标签已去掉）；当前仓库文件行可点 → `forgeChanges.open(target, { path })` → 未提交范围并选中文件）、MCP 可展开明细、余额、更多(Skills 逐行)、最近提交折叠（所有仓库最新 10 条按时间倒序，含当前仓库；新 commit 自动展开）；页脚更新时间/版本悬停/刷新。滚动条平时透明，滚动时给 `.dsh-hud-scroll` 加 `.is-scrolling`（window 与 sidebar 同一外层 div，700ms 后移除）；不预留 scrollbar gutter。HUD 窗口用官方面板材质 `--dsw-alias-bg-layer-1` + `--dsw-elevation-panel` + `--dsw-radius-lg`；所有模块统一 `.dsh-hud-block` 透明底 + `--dsw-alias-border-l2` 发丝边框圆角卡片，展开箭头统一 `▾/▸`；有改动卡片有变化自动展开，可手动折叠；每个仓库先一个汇总的「未提交 (N)」组列出全部文件（scope→uncommitted）；组前 chevron 单独折叠（内容指纹变化自动再展开）；余额并入第一张本会话卡片；样式集中在 CARD_CSS（HMR 更新时会刷新旧 style 的 textContent，切显示方式/热更新后不会丢 class 样式）。关注仓库/子仓库的行 → `sidebarRight.openTab('files',{params:{path:repo.path}})`，文件行 → `dsh-resource://file/session/<sid>/<abs>` 官方只读预览；host repo payload 带绝对 `path`。所有区块用现有线性 SVG（gauge/git/server/wallet/model/skills/history/refresh）与 DSW 主题变量。
  - **不包含**：文件树、逐文件 diff、暂存/还原、PR/评审、工作树操作（点击跳官方 Local changes）；当前会话统计/模型只是只读摘要。
- **设置**：HudSettingsCard 保留 settings.section / plugins.row.config / plugins.bundle.config 三入口。新增「显示方式」select（window 默认 / sidebar 旧），写 `localStorage['dsh-hud-display-mode']`，提示保存后刷新页面生效。其余关注仓库/提交条数/余额字段不变。
- **apply**：右侧栏 `sidebarRightTabs.register` + `sidebar.right.pane.tab` **始终注册**（切显示方式时恢复的旧 HUD 标签也能渲染，避免空标签「这类内容还没有可用的查看方式」）；`readDisplayMode() !== 'sidebar'` 时再注册 `shell.overlay` `HudView window`。input.left 状态桥 + 开关按钮总是注册。window 与旧侧栏两个 HudView 同时挂载时，`fetchSummary` 用 `summaryInFlight` 复用同一在途请求（同 sessionId），并针对 host 的 200ms 节流 429 做最多 3 次短退避；避免双视图同时请求让 host 回 429。

## 回归测试（59 条）

- `test/host-compat.test.js`：workingDirectory 优先/回落；MCP 状态归并；独立 mcp-client loader 行；host 接线静态检查。
- `test/client-forms.test.js`：默认 window 注册 input.left + shell.overlay，同时注册右栏 tab/body（旧标签恢复）；设置 sidebar 只注册右栏 tab/body、不注册 shell.overlay；input.left 渲染开关按钮并能切换 hudOpen；window 无 anchor 时返回 null；源码含 scope/模型/链接/文件行等断言。
- `test/no-watch-scan.test.js`：无同步扫描/EventSource/fs.watch；30s 轮询保留。
- 3081 实测（1.9.8）：脏仓库默认展开文件列表，未暂存含 `+n -n`；点 `lib/client.js` → Local changes 切到 Uncommitted 并选中该文件；中文路径显示正常；window↔sidebar 切换后旧 HUD 标签仍有内容。
- 3081 实测（1.9.7）：标题均 12px/500；默认显示 DeepSeek-V4.1-Flash；展开全部后窗口 682px（原封顶 430）；开关按钮可关/开窗口与右栏 HUD；分支/未提交/未跟踪分别把 Local changes 切到 branch/uncommitted 并展开右栏；Skills 逐行。
- 3081（1.9.6）实测：默认窗口紧贴官方会话面板下方（rect bottom 218 → HUD top 226，左/宽一致）；设 sidebar 后出现右侧栏 HUD 标签并能加载数据。

## 已知坑

1. `ctx.effect(fn)` 会立即执行 `fn`，注册 effect 必须用箭头函数包裹。
2. Hooks 必须全部在条件 return 之前。
3. `shell.execute(shell.resolve(request)).result()` 的 `stdout.text` 才是字符串。
4. `git log --pretty=format:%h|%s|%ct` 的 `|` 需要引号.
5. 改宿主 patch 需重启 dsh web；改 client 需刷新/HMR。
6. 手动挂载需双 entry；bundle 单 entry 即可。
7. 3081 与桌面共用 sessions，旧桌面会话不是 3081 host 的 live session（`sessions.get` 为空）→ HUD 显示不是 Git 仓库；用 3081 里新建的 live 会话。
8. 窗口模式靠 DOM `[data-session-panel]` 锚定，若官方改属性/布局要跟着改选择器；目前 0.3.0-rc.2 验证。
9. sidebar 模式在 save 后需要刷新页面（apply 时读 localStorage 决定注册）。
