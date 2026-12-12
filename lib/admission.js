/**
 * Admission gate for the `/memory-ui` route.
 *
 * The host's web UI is served by the `connection` service, which owns the
 * Host/Origin checks and the signed browser credential. A route registered
 * through `ctx.webServer.register` sits *outside* that layer, so any page the
 * user happens to have open in the same browser could drive the memory
 * console. `requestRejection` runs the host's own checks against such a route:
 * it returns a rejection status when the request must be refused and
 * `undefined` when it may proceed.
 *
 * Older hosts and headless/tui hosts may not expose the service at all. There
 * the gate falls back to a same-origin check, which still blocks cross-site
 * browser requests while leaving loopback and LAN access working.
 */
import { Buffer } from 'node:buffer'

/** Marks "the host could not answer", so the caller falls back instead of guessing. */
const UNAVAILABLE = Symbol('admission-unavailable')

const FALLBACK_MESSAGE = '拒绝访问：请求未通过宿主准入校验'

/** Normalise whatever the host returns into `{ status, message }`, or `undefined` when admitted. */
function normalize(raw) {
  if (raw === undefined || raw === null || raw === false) return undefined
  if (raw === true) return { status: 403, message: FALLBACK_MESSAGE }
  if (typeof raw === 'number') {
    return { status: raw > 0 ? raw : 403, message: FALLBACK_MESSAGE }
  }
  if (typeof raw === 'string') return { status: 403, message: raw.slice(0, 200) }
  const status = Number(raw.status ?? raw.statusCode ?? (typeof raw.code === 'number' ? raw.code : 0))
  const message = raw.message ?? raw.body ?? raw.reason
  return {
    status: status > 0 ? status : 403,
    message: message ? String(message).slice(0, 200) : FALLBACK_MESSAGE,
  }
}

/**
 * Ask the host's Connection service whether this request may reach the route.
 * The documented argument is the request headers; a host build that expects the
 * raw request object instead is handled by the second attempt.
 */
function hostVerdict(connection, req) {
  const attempts = [req?.headers, req]
  for (const arg of attempts) {
    try {
      return normalize(connection.requestRejection(arg))
    } catch {
      // Try the next shape; if every shape throws the host is unusable here.
    }
  }
  return UNAVAILABLE
}

/**
 * Same-origin check used when the host cannot answer. A browser request carries
 * `Origin`; it must name the very host the request was addressed to. `Sec-Fetch-Site`
 * is honoured when present. Non-browser clients (curl, scripts) send neither and
 * are allowed through, exactly as before this change.
 */
export function sameOriginRejection(req) {
  const headers = req?.headers || {}
  const host = String(headers.host || '').toLowerCase()
  if (!host) return { status: 403, message: '缺少 Host 头' }
  if (String(headers['sec-fetch-site'] || '').toLowerCase() === 'cross-site') {
    return { status: 403, message: '拒绝跨站请求' }
  }
  const origin = headers.origin
  if (origin === undefined) return undefined
  let parsed
  try {
    parsed = new URL(String(origin))
  } catch {
    return { status: 403, message: 'Origin 无法解析' }
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { status: 403, message: 'Origin 协议不受支持' }
  }
  return parsed.host.toLowerCase() === host ? undefined : { status: 403, message: '拒绝跨站请求' }
}

/**
 * Build a per-request gate bound to a Context. The service is looked up on every
 * call because Cordis may expose `connection` after this plugin is applied.
 * @param {object} ctx Context that may carry the `connection` service.
 * @returns {(req: import('node:http').IncomingMessage) => { status: number, message: string } | undefined}
 */
export function createAdmissionGate(ctx) {
  return (req) => {
    let connection
    try {
      connection = typeof ctx?.get === 'function' ? ctx.get('connection') : undefined
    } catch {
      connection = undefined
    }
    if (connection && typeof connection.requestRejection === 'function') {
      const verdict = hostVerdict(connection, req)
      if (verdict !== UNAVAILABLE) return verdict
    }
    return sameOriginRejection(req)
  }
}

/** Write a rejection response without touching the config handler's body reading. */
export function deny(res, rejection) {
  const body = JSON.stringify({ status: 'error', message: rejection.message })
  res.writeHead(rejection.status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
  })
  res.end(body)
}
