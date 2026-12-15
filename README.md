# dsh-hud 📊

[English](README.md) | [简体中文](README.zh-CN.md)

![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)

> ⚠️ **Name collision**: the npm package `dsh-hud` (0.1.0, by dafei1288) is a **different, unrelated plugin**. This one ships from GitHub only.

[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)

An unofficial **HUD summary** plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (`dsh`) web.

**Default mode = a separate small window parked directly below the official session panel** (same width, 8px gap; each window keeps its own border, radius and shadow — stacked in one column but independent). It takes no right-sidebar tab. The composer tool row keeps a small gauge button that closes the HUD (or opens it again); in legacy sidebar mode it opens/collapses the HUD tab. It only summarizes what the official UI does not show at a glance: **uncommitted work across watched repos, MCP, balance, and per-model usage**.

The old **right-sidebar tab** is still available: Settings → HUD → Display mode → "右侧栏标签页（旧）" (legacy right-sidebar tab), save then refresh the page.

Session-level local changes, diffs, staging, reviews, and worktrees stay with DSH 0.3's official Forge UI. HUD only adds a "current-repo row → official Local changes" jump.

## Screenshot

![Default mode: an independent HUD window below the official session panel (DSH 0.3.0-rc.2, tested on 3081)](assets/hud-window.png)

## Features (identical in window and legacy sidebar modes)

- **Cross-repo uncommitted overview** — session directory + first-level sub-repos + `extraRepos` (including their sub-repos); one line per repo: name, branch, `↑n ↓m`, uncommitted and untracked file counts. **Branch / uncommitted** are clickable: each expands the official Local changes in the right sidebar and switches to the matching scope (branch → Branch; uncommitted → Uncommitted). Each dirty repo now leads with an aggregate **未提交 (N)** group containing all uncommitted files: status glyph + path + `+n -n` on the right. The 未提交 label opens the Local changes Uncommitted scope, and its chevron folds the group (reopening when its content changes). Small tags are unified to 未提交 only. The HUD window uses the official panel material (`--dsw-alias-bg-layer-1` + `--dsw-elevation-panel` + `--dsw-radius-lg`); every module shares the same transparent outlined card (`--dsw-alias-border-l2`) with a consistent `▾/▸` chevron; the Changes card auto-opens when it has changes and other cards start folded. Balance is merged into the first Session card.
- **Dirty repos only** — current repo first, otherwise collection order; clean repos collapse into "N clean repos". **Recent commits** shows the 10 newest commits across all repos (including the current repo), globally sorted by time, and auto-opens when a new commit appears.
- **Click the current-repo row / file → official Local changes** — the row opens the Branch scope; the counts open their own scopes; clicking a file row on the current repo opens the Uncommitted scope and selects that file (`forgeChanges.open(target, { path })`). Watched/child repos are clickable too: their row opens that repo's file tree in the right sidebar, and their file rows open a read-only file preview. Not clickable for the current repo without Forge. HUD itself shows no file tree, diff, staging, review or worktree controls.
- **MCP summary** — managed servers from `ctx.mcpManager.list()` (ok / connecting / failed / auth / disabled). Standalone `@deepseek-ai/dsh-mcp-client` rows are read from loader entries and shown as "attached" (official does not expose their live state). On-demand tools are not missed.
- **Session metrics (with balance)** — a two-line summary: turns/steps · tok/s; total tokens · cache hit · context usage, plus the balance (official DeepSeek default / custom endpoint / off). The current model (e.g. DeepSeek-V4.1-Flash) is also shown next to the title while collapsed. Click to expand all details: model/tool time, average TTFT, token buckets (uncached/cache read/cache write/output), context usage and composition (system/tools/messages), current model, plan mode, per-model breakdown (>1 model). The header's Expand all button opens every fold at once.
- **More** — skills list, collapsed, one skill per line when expanded; DSH version in footer hover.
- **Consistent linear icons / type scale** — gauge, git branch, history, MCP server, wallet, sparkle, skills bolt, refresh; official-style outline icons using DSW theme tokens. HUD and all section titles are 12px / 500 / secondary, body 12px, secondary info 11px.
- **Refresh** — window mode fetches while the HUD is open and the official session panel is visible; updates every 30s, on focus and via Refresh. No fs.watch / SSE.
- **Scrollbar** — visible only while scrolling, hidden about 0.7s after stopping; never permanently shown and no reserved gutter.
- **Settings** — Display mode, watched repos, commit count, balance options.

> **DSH 0.3 adaptation (v1.9.15 continues v1.9.6)**: current directory from `ctx.workingDirectory.get(session)` (fallback: `session.header.cwd`); linked worktrees use a git probe (`.git` is a file); MCP reads the official manager plus loader rows instead of removed `tools.schemas()`; watched-repo subrepo counting fixed.

## Install

Official **bundle plugin** format (`dsh.bundle` + `dsh.client`), installed via the official profile manager:

```sh
dsh plugin --profile web add "github:a903067276-rgb/dsh-hud#main"
```

Restart `dsh web` if the host asks.

## Usage

**Default window mode**

1. Open a live session and click the session-panel button in the title bar (the same toggle that shows Environment / Auto computer use).
2. Once the official session panel shows, the separate HUD window sits directly below it (same width, 8px gap), with its own header (gauge icon + HUD). It uses the full available height above the composer (taller than 1.9.6, less scrolling when expanded). The small gauge button in the composer tool row closes/reopens the HUD; while closed it does not fetch. The window hides when the official panel closes.
3. Content: session metrics + balance (current model also visible while collapsed), Changes (branch / uncommitted links on the current repo open and expand the matching Local changes scope; the aggregate 未提交 (N) group lists all files, folds via its chevron and reopens when its content changes; small tags are unified to 未提交 only; clicking a file opens that file in Local changes), MCP, More (skills one per line), recent commits fold (10 newest across all repos, time-desc), footer updated time / version / Refresh.

**Legacy right-sidebar tab (setting)**

Settings → HUD → Display mode → "右侧栏标签页（旧）" → Save → refresh page. HUD then appears in the official right-sidebar tabs, with the same functions (open the right sidebar to see it). Switch back to window mode the same way. The legacy sidebar HUD tab stays registered, so an old HUD tab restored in window mode also shows content.

## Platform support

| Platform | Status |
|---|---|
| macOS | ✅ Development environment, tested on DSH 0.3.0-rc.2 |
| Linux | ⚠️ Not tested; expected to work (bash/git + DSH web APIs only) |
| Windows | ⚠️ Not tested; expected to work via DSH's Git Bash shell service |

## Requirements

- DSH web (tested on 0.3.0-rc.2; `peerDependencies` covers `^0.1.7-rc.1 || ^0.2.0-rc.1 || ^0.3.0-rc.1`). The default window mode needs the official session panel (0.3); on older 0.1.7–0.2.x hosts choose the legacy right-sidebar tab in Settings first — not tested in this round.
- `git` on PATH
- Display mode is stored in browser localStorage key `dsh-hud-display-mode` (`window` default / `sidebar`); the old `dsh-hud-panel-mode` is no longer read.
- **Maintenance policy**: follows the latest DSH release; old-host fallbacks are kept but not tested this round. The compatibility matrix only lists verified versions.

## How it works

```
┌─ Host (Node, cordis plugin) ──────┐      ┌─ Browser (client bundle) ─────────────────────┐
│  lib/index.js                     │      │  lib/client.js                                 │
│  /api/dsh-hud → repos/balance/…   │──fetch──▶  hidden input.left seat: sessionId+modelUsage │
│  /api/dsh-hud/diff (kept compat)  │      │  shell.overlay: HudView window (default)      │
│                                   │      │  sidebar.right.pane.tab: HudView sidebar (old)│
└───────────────────────────────────┘      └────────────────────────────────────────────────┘
```

Window mode reads the official session panel's DOM `[data-session-panel]` rect and pins itself 8px below it. ResizeObserver on panel + composer plus an 800ms fallback poll tracks appearance/resizes; it does not observe the whole body (that forced a layout on every streaming update and pushed the renderer to 100% CPU). The host runs git in a single `bash -c` and reads official `workingDirectory` / `mcpManager` / loader state. See [docs/architecture.md](docs/architecture.md).

## Notes

- All data is read from the running `dsh` instance. The only outbound call is the balance request (`DEEPSEEK_API_KEY` or your own configured endpoint; the key never leaves the machine).
- **`DSH_HUD_BALANCE=off`** disables the balance request entirely and shows `--`.
- **Official balance** uses `GET /user/balance`; relay keys get 401 → `--` with a 30-minute backoff after one hint. `balanceMode` accepts `off` / `official` / `custom` (with `balanceUrl`, `balanceHeader`, `balanceTokenEnv`, `balancePath`, `balanceCurrency`, `balanceScale`, `balanceSubtractPath`, `balanceExtraHeader`; presets: kimi / siliconflow / openrouter / zai / one-api / deepseek).
- **Polling only** (no fs.watch / SSE). Window mode mounts while the official panel is visible; sidebar mode mounts with its tab.
- The old `/api/dsh-hud/diff` endpoint remains for compatibility but this UI no longer calls it.
- **3081 test instance caveat**: it shares session files with the desktop, but old desktop sessions are not live sessions of the 3081 host. When `sessions.get` is empty, HUD shows "not a Git repository". Use a live session created in 3081 (Greeting).

## Development

```
lib/index.js          host — /api/dsh-hud, git collection, projection unit
lib/host-compat.js    DSH 0.3 helpers: workingDirectory / mcpManager / loader
lib/client.js         client — HudView (window / sidebar variants), final artifact, no build step
cordis.patch.yml      bundle patch
docs/                  install & architecture notes
examples/              manual double-mount example
test/                  node --test; 59 tests
```

Local test: `node --test`. For 3081: the test profile links this working copy; restart 3081, open a live session, and show/hide the official session panel. Display mode comes from browser localStorage.

## Design philosophy

- **Zero dependencies** — no runtime packages, no build step.
- **Read-only** — only reads git status, MCP/Skills/balance projections; never writes git state.
- **Independent window by default, old sidebar optional** — a second window below the official panel, no duplicate of official local changes/usage.
- **Independent community project** — not affiliated with DeepSeek or any other DSH plugin.

## Community

This is a plugin for DeepSeek Harness. Find more via the [`dsh-plugin` topic](https://github.com/topics/dsh-plugin).

## License

[MIT](LICENSE)
