/**
 * DSH 0.3 compatibility helpers that are pure enough to unit test.
 *
 * - The Session's current directory is a projection (workingDirectory.get);
 *   session.header.cwd stays the original project after a worktree move.
 * - MCP servers are reported by ctx.mcpManager.list(), not by scanning tool
 *   schemas (ctx.tools.schemas() is gone in 0.3 and on-demand tools are absent).
 */

/** Resolve the Session's current directory, falling back for older hosts. */
export function resolveSessionCwd(session, workingDirectory) {
  if (!session) return null
  if (workingDirectory && typeof workingDirectory.get === 'function') {
    try {
      const cwd = workingDirectory.get(session)
      if (typeof cwd === 'string' && cwd !== '') return cwd
    } catch (error) {
      // A disposed / older service must not stop the HUD Git block.
    }
  }
  const headerCwd = session.header && typeof session.header.cwd === 'string' ? session.header.cwd : ''
  return headerCwd !== '' ? headerCwd : null
}

/** Collapse the MCP manager / client status unions into four display states. */
export function normalizeMcpState(status) {
  const state = status && typeof status === 'object' ? status.state : status
  switch (state) {
    case 'connected': return 'ok'
    case 'connecting':
    case 'reconnecting': return 'connecting'
    case 'waiting-credentials':
    case 'waiting-authorization': return 'auth'
    case 'disabled': return 'disabled'
    case 'failed':
    case 'closed': return 'failed'
    default: return 'unknown'
  }
}

/** Normalize the array returned by ctx.mcpManager.list() for the client. */
export function normalizeMcpServers(list) {
  if (!Array.isArray(list)) return []
  const out = []
  for (const item of list) {
    if (!item || typeof item !== 'object' || typeof item.name !== 'string' || item.name === '') continue
    const view = {
      name: item.name,
      state: normalizeMcpState(item.status),
      configured: item.configured !== false,
    }
    const rawState = item.status && typeof item.status === 'object' ? item.status.state : undefined
    if (rawState === 'connected' && typeof item.status.toolCount === 'number') view.toolCount = item.status.toolCount
    out.push(view)
  }
  out.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  return out
}

/**
 * Standalone @deepseek-ai/dsh-mcp-client loader rows are not managed by
 * ctx.mcpManager (2026-12-14 实测：桌面 profile 的 5 个自定义 MCP 正是这种行).
 * List their configured serverName from loader entries so HUD does not drop them.
 * Their live connection state is not publicly exposed by mcp-client; label them attached.
 */
export function standaloneMcpServers(entries) {
  if (entries === undefined || entries === null) return []
  const out = []
  try {
    for (const entry of entries) {
      try {
        if (!entry || entry.disabled === true) continue
        const options = entry.options
        if (!options || options.name !== '@deepseek-ai/dsh-mcp-client') continue
        const config = options.config
        const name = config && typeof config.serverName === 'string' ? config.serverName : ''
        if (name !== '') out.push({ name, state: 'attached', configured: true })
      } catch (error) { /* a loading/disposed row must not break the list */ }
    }
  } catch (error) { /* entries iterable failure */ }
  out.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  return out
}
