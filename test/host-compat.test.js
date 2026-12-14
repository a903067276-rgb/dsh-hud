import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolveSessionCwd, normalizeMcpState, normalizeMcpServers, standaloneMcpServers } from '../lib/host-compat.js'

test('cwd: workingDirectory projection wins over session.header.cwd (worktree move)', () => {
  const session = { header: { cwd: '/repo' } }
  const wd = { get(s) { assert.equal(s, session); return '/repo/.agents/worktrees/dsh-1234' } }
  assert.equal(resolveSessionCwd(session, wd), '/repo/.agents/worktrees/dsh-1234')
})

test('cwd: falls back to header when service is missing, empty, or throws', () => {
  const session = { header: { cwd: '/old/project' } }
  assert.equal(resolveSessionCwd(session, undefined), '/old/project')
  assert.equal(resolveSessionCwd(session, { get() { return '' } }), '/old/project')
  assert.equal(resolveSessionCwd(session, { get() { throw new Error('disposed') } }), '/old/project')
  assert.equal(resolveSessionCwd({ header: {} }, undefined), null)
  assert.equal(resolveSessionCwd(null, undefined), null)
})

test('MCP state mapping covers the manager/client union', () => {
  assert.equal(normalizeMcpState({ state: 'connected', toolCount: 3 }), 'ok')
  assert.equal(normalizeMcpState({ state: 'connecting', attempt: 0 }), 'connecting')
  assert.equal(normalizeMcpState({ state: 'reconnecting', attempt: 2, maxAttempts: 5, nextRetryAtMs: 1 }), 'connecting')
  assert.equal(normalizeMcpState({ state: 'waiting-credentials', lastError: 'x' }), 'auth')
  assert.equal(normalizeMcpState({ state: 'waiting-authorization', reason: 'revoked', lastError: 'x' }), 'auth')
  assert.equal(normalizeMcpState({ state: 'failed', reason: 'gave-up' }), 'failed')
  assert.equal(normalizeMcpState({ state: 'failed', reason: 'load', lastError: 'x' }), 'failed')
  assert.equal(normalizeMcpState({ state: 'closed', result: {} }), 'failed')
  assert.equal(normalizeMcpState({ state: 'disabled' }), 'disabled')
  assert.equal(normalizeMcpState(undefined), 'unknown')
})

test('manager list is normalized, sorted, and keeps configured=false cleanup failures', () => {
  const view = normalizeMcpServers([
    { name: 'weixin', configured: true, status: { state: 'failed', reason: 'load', lastError: 'x' } },
    { name: 'amap', configured: true, status: { state: 'connected', toolCount: 7, connectedAt: 1 } },
    { name: 'old', configured: false, status: { state: 'failed', reason: 'cleanup', result: {} } },
    { name: 'off', configured: true, status: { state: 'disabled' } },
    null,
    { name: '' },
  ])
  assert.deepEqual(view, [
    { name: 'amap', state: 'ok', configured: true, toolCount: 7 },
    { name: 'off', state: 'disabled', configured: true },
    { name: 'old', state: 'failed', configured: false },
    { name: 'weixin', state: 'failed', configured: true },
  ])
  assert.deepEqual(normalizeMcpServers(null), [])
})

test('host wiring uses current cwd, mcpManager.list, and a git probe instead of .git directory test', () => {
  const src = readFileSync(new URL('../lib/index.js', import.meta.url), 'utf8')
  assert.match(src, /ctx\.get\('workingDirectory'\)/)
  assert.match(src, /ctx\.get\('mcpManager'\)/)
  assert.match(src, /mcpManager\.list\(\)/)
  assert.match(src, /rev-parse --is-inside-work-tree/)
  assert.equal(src.includes('[ -d \"$d/.git\" ]'), false)
})

test('standalone dsh-mcp-client rows are listed as attached, enabled only', () => {
  const entries = [
    { options: { name: '@deepseek-ai/dsh-mcp-client', config: { serverName: 'weixin' } }, disabled: false },
    { options: { name: '@deepseek-ai/dsh-mcp-client', config: { serverName: 'amap' } }, disabled: false },
    { options: { name: '@deepseek-ai/dsh-mcp-client', config: { serverName: 'off' } }, disabled: true },
    { options: { name: '@deepseek-ai/dsh-manager', config: { serverName: 'nope' } }, disabled: false },
    { options: { name: '@deepseek-ai/dsh-mcp-client', config: {} }, disabled: false },
    null,
    { get options() { throw new Error('bad row') } },
  ]
  assert.deepEqual(standaloneMcpServers(entries), [
    { name: 'amap', state: 'attached', configured: true },
    { name: 'weixin', state: 'attached', configured: true },
  ])
  assert.deepEqual(standaloneMcpServers(undefined), [])
})

test('host wiring merges manager list with loader standalone MCP rows', () => {
  const src = readFileSync(new URL('../lib/index.js', import.meta.url), 'utf8')
  assert.match(src, /standaloneMcpServers\(loader\.entries\(\)\)/)
  assert.match(src, /ctx\.get\('loader'\)/)
  assert.match(src, /ctx\.get\('mcpManager'\)/)
})
