import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// 2026-12-14 回归：DSH 0.3.0 升级后 macOS TCC 校验变慢时，HUD 旧版的
// watchTree 在 HTTP 处理器里同步 readdirSync + fs.watch 上百个目录，卡死 host 主线程。
const read = (name) => readFileSync(new URL('../lib/' + name, import.meta.url), 'utf8')
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

test('host: no synchronous directory scans or fs.watch in request path', () => {
  const src = stripComments(read('index.js'))
  for (const forbidden of ['readdirSync', 'statSync', 'existsSync', 'watch(', 'sseClients', 'watchTree']) {
    assert.equal(src.includes(forbidden), false, 'unexpected synchronous watcher code: ' + forbidden)
  }
  assert.equal(src.includes('/api/dsh-hud/events'), false)
})

test('host: repo scanning is async', () => {
  const src = stripComments(read('index.js'))
  assert.match(src, /async function scanSubRepos\(/)
  assert.match(src, /await scanSubRepos\(cwd\)/)
  assert.match(src, /await scanSubRepos\(extra\)/)
})

test('client: no EventSource; polling stays', () => {
  const src = stripComments(read('client.js'))
  assert.equal(src.includes('EventSource'), false)
  assert.equal(src.includes('/api/dsh-hud/events'), false)
  assert.match(src, /setInterval\([\s\S]*?30000\)/)
})
