// 客户端形态回归（v1.9.6）：默认 = 官方会话面板下方独立 HUD 窗口（shell.overlay）；
// 设置里可选旧右侧栏标签页。conversation.input.left seat 负责写入 sessionId/modelUsage，也渲染输入框 HUD 开关按钮。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const SRC = fileURLToPath(new URL('../lib/client.js', import.meta.url))
const source = readFileSync(SRC, 'utf8')

function mockReact() {
  let hookIndex = 0
  const state = []
  const api = {
    Fragment: Symbol('Fragment'),
    createElement(type, props, ...children) {
      const flat = children.flat()
      const merged = Object.assign({}, props || {})
      if (flat.length > 0) merged.children = flat.length === 1 ? flat[0] : flat
      return { type, props: merged, children: flat }
    },
    useState(initial) {
      const i = hookIndex++
      if (!(i in state)) state[i] = typeof initial === 'function' ? initial() : initial
      return [state[i], (next) => { state[i] = typeof next === 'function' ? next(state[i]) : next }]
    },
    useEffect() { hookIndex++ },
    useRef(initial) {
      const i = hookIndex++
      if (!(i in state)) state[i] = { current: initial }
      return state[i]
    },
    useSyncExternalStore(_subscribe, getSnapshot) { hookIndex++; return getSnapshot() },
    __reset() { hookIndex = 0; state.length = 0 },
  }
  return api
}

function fakeCtx() {
  const calls = { tabTypes: [], registrations: [], injects: [], effects: [], ctxInjects: [] }
  const slots = {
    inject(name, fn) { calls.injects.push(name); return fn() },
    register(options, component) {
      calls.registrations.push({ name: options.name, key: options.key, id: options.id, order: options.order, label: options.label, component })
      return () => {}
    },
  }
  const sidebarRightTabs = { register(def) { calls.tabTypes.push(def); return () => {} } }
  const ctx = {
    get(name) {
      if (name === 'slots') return slots
      if (name === 'sidebarRightTabs') return sidebarRightTabs
      if (name === 'sidebarRight') return { openTab() {}, close() {} }
      return undefined
    },
    inject(deps, cb) {
      const names = Array.isArray(deps) ? deps : [deps]
      calls.ctxInjects.push(names)
      if (names.some((n) => ctx.get(n) === undefined)) return undefined
      const scope = {}
      for (const n of names) scope[n] = ctx.get(n)
      return cb(scope)
    },
    effect(fn) { calls.effects.push(fn); return fn() },
  }
  return { ctx, calls }
}

function loadClient({ displayMode } = {}) {
  let captured = null
  const store = new Map()
  if (displayMode !== undefined) store.set('dsh-hud-display-mode', displayMode)
  const win = {
    __ModuleLoader__: { load(def) { captured = def } },
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
    addEventListener() {}, removeEventListener() {},
    innerWidth: 1440, innerHeight: 900,
  }
  const doc = {
    getElementById: () => null,
    createElement: () => ({ id: '', textContent: '', style: {} }),
    head: { appendChild() {} },
    addEventListener() {}, removeEventListener() {},
  }
  const previous = { window: globalThis.window, document: globalThis.document }
  globalThis.window = win
  globalThis.document = doc
  try {
    new Function('window', 'document', source)(win, doc)
    assert.ok(captured !== null, '客户端模块没有通过 __ModuleLoader__ 注册')
    const react = mockReact()
    const mod = captured.factory((name) => {
      if (name === 'react') return react
      throw new Error('意外的 require: ' + name)
    })
    return { mod, react, store }
  } finally {
    globalThis.window = previous.window
    globalThis.document = previous.document
  }
}

test('默认 = 下方独立窗口：input.left 状态桥 + 开关按钮 + shell.overlay；旧侧栏 tab 仍注册可恢复', () => {
  const { mod } = loadClient()
  const { ctx, calls } = fakeCtx()
  mod.apply(ctx)

  assert.equal(calls.tabTypes.length, 1)
  assert.equal(calls.registrations.some((r) => r.name === 'sidebar.right.pane.tab'), true)
  assert.equal(calls.registrations.some((r) => r.name === 'conversation.session.panel.section'), false)
  const stateSlot = calls.registrations.filter((r) => r.name === 'conversation.input.left')
  assert.equal(stateSlot.length, 1)
  assert.equal(stateSlot[0].id, 'dsh-hud-state')
  const overlay = calls.registrations.filter((r) => r.name === 'shell.overlay')
  assert.equal(overlay.length, 1)
  assert.equal(overlay[0].id, 'dsh-hud-window')
  assert.equal(calls.registrations.some((r) => r.name === 'settings.section'), true)
})

test('设置里选旧侧边栏 → 注册官方右栏标签页 + body；没有 shell.overlay 窗口', () => {
  const { mod } = loadClient({ displayMode: 'sidebar' })
  const { ctx, calls } = fakeCtx()
  mod.apply(ctx)

  assert.equal(calls.tabTypes.length, 1)
  const def = calls.tabTypes[0]
  assert.equal(def.id, 'dsh-hud')
  assert.equal(def.kind, 'dsh-hud')
  assert.equal(typeof def.title, 'function')
  assert.equal(def.title(), 'HUD')
  const body = calls.registrations.find((r) => r.name === 'sidebar.right.pane.tab')
  assert.ok(body)
  assert.equal(body.key, 'dsh-hud')
  assert.equal(calls.registrations.some((r) => r.name === 'shell.overlay'), false)
  assert.equal(calls.registrations.some((r) => r.name === 'conversation.input.left'), true, '状态桥保留')
})

test('input.left seat 渲染 HUD 开关按钮并可在打开/关闭间切换；shell.overlay 没有 anchor 时返回 null', () => {
  const { mod, react } = loadClient()
  const { ctx, calls } = fakeCtx()
  mod.apply(ctx)
  const stateComp = calls.registrations.find((r) => r.name === 'conversation.input.left').component
  const props = { sessionId: 'session-test', useProjection: () => ({ models: [] }) }
  react.__reset()
  const button = stateComp(props)
  assert.equal(button.type, 'button')
  assert.equal(button.props['aria-label'], 'HUD 状态面板')
  assert.ok(button.props.className.includes('dsh-hud-toggle-btn'))
  assert.equal(button.props['aria-pressed'], 'true')
  assert.equal(button.props.title, '关闭 HUD 面板')
  button.props.onClick()
  react.__reset()
  const closed = stateComp(props)
  assert.equal(closed.props['aria-pressed'], 'false')
  assert.equal(closed.props.title, '打开 HUD 面板')
  closed.props.onClick()
  react.__reset()
  assert.equal(stateComp(props).props['aria-pressed'], 'true')

  const overlayComp = calls.registrations.find((r) => r.name === 'shell.overlay').component
  react.__reset()
  let tree = overlayComp()
  assert.ok(tree && typeof tree.type === 'function')
  tree = tree.type(tree.props)
  assert.equal(tree, null, '初始没有 anchor / 官方面板隐藏时不渲染')
})

test('源码：默认窗口 + 设置可选 sidebar；包含漂亮线性图标与官方跳转；无旧浮层内联 diff', () => {
  assert.ok(source.includes('DISPLAY_MODE_KEY'))
  assert.ok(source.includes('dsh-hud-display-mode'))
  assert.ok(source.includes('sidebar.right.pane.tab'))
  assert.ok(source.includes('conversation.session.panel.section') === false)
  assert.equal(source.includes('data-dsh-hud-toggle'), false)
  assert.equal(source.includes('fetchDiff'), false)
  assert.ok(source.includes('[data-session-panel]'))
  assert.equal(source.includes('MutationObserver'), false, '不要 observe 整个 body：流式输出会触发大量强制布局')
  assert.ok(source.includes('anchorTimer'))
  assert.ok(source.includes('anchor.top +'))
  assert.ok(source.includes('forgeChanges'))
  assert.ok(source.includes('source: { kind: "local" }'))
  assert.ok(source.includes('dsh-hud-toggle-btn'))
  assert.ok(source.includes('data-forge-scope'))
  assert.ok(source.includes('chooseForgeScope'))
  assert.ok(source.includes('未跟踪'))
  assert.ok(source.includes('modelDisplayName'))
  assert.ok(source.includes('hudOpen'))
  assert.ok(source.includes('dsh-hud-file'))
  assert.ok(source.includes('summaryInFlight'))
  assert.ok(source.includes('dsh-hud-block'))
  assert.ok(source.includes('unquoteGitPath'))
  assert.ok(source.includes('openExtraFile'))
  assert.ok(source.includes('res.status === 429'))
  assert.ok(source.includes('STATUS_TEXT'))
  assert.ok(source.includes('未暂存'))
  assert.ok(source.includes('30'), 'refresh interval present')
  assert.ok(source.includes('setInterval(function ()') && source.includes('30000'))
  assert.ok(source.includes('ICON_GAUGE') && source.includes('ICON_MODEL') && source.includes('ICON_HISTORY') && source.includes('ICON_REFRESH'))
  assert.ok(source.includes('"显示方式"'))
  assert.ok(source.includes('"窗口（官方会话面板下方，默认）"'))
  assert.ok(source.includes('"右侧栏标签页（旧）"'))
})
