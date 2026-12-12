/**
 * /memory-ui 准入层：宿主 Connection 服务优先，服务缺席时退到同源校验。
 *
 * 背景：插件用 `webServer.register` 注册 HTTP 路由，这条路径绕过宿主的
 * Host/Origin 与浏览器凭据校验，浏览器里任意网页都可能调用内存台。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createAdmissionGate, deny, sameOriginRejection } from '../lib/admission.js'

function ctxWith(connection) {
  return { get: (name) => (name === 'connection' ? connection : undefined) }
}

function req(headers) {
  return { headers }
}

test('宿主 requestRejection 返回拒绝时按状态码拒绝', () => {
  const seen = []
  const gate = createAdmissionGate(ctxWith({
    requestRejection: (arg) => {
      seen.push(arg)
      return { status: 401, message: 'no credential' }
    },
  }))
  const rejection = gate(req({ host: '127.0.0.1:1' }))
  assert.equal(rejection.status, 401)
  assert.equal(rejection.message, 'no credential')
  // 文档签名的入参是请求头
  assert.equal(seen[0].host, '127.0.0.1:1')
})

test('宿主放行（undefined）时不落到同源兜底', () => {
  const gate = createAdmissionGate(ctxWith({ requestRejection: () => undefined }))
  // 跨站头本该被兜底拦下；宿主说放行就以宿主为准
  assert.equal(gate(req({ host: '127.0.0.1:1', 'sec-fetch-site': 'cross-site' })), undefined)
})

test('数字型与布尔型拒绝状态都被归一化', () => {
  assert.equal(createAdmissionGate(ctxWith({ requestRejection: () => 403 }))(req({})).status, 403)
  const truthy = createAdmissionGate(ctxWith({ requestRejection: () => true }))(req({}))
  assert.equal(truthy.status, 403)
  assert.match(truthy.message, /准入/)
})

test('宿主校验抛错时退回同源兜底，而不是放行或崩溃', () => {
  const gate = createAdmissionGate(ctxWith({ requestRejection: () => { throw new Error('boom') } }))
  // 抛错既不放行、也不让服务整体崩：退化为同源校验
  assert.equal(gate(req({ host: '127.0.0.1:1', origin: 'http://evil.example' })).status, 403)
  assert.equal(gate({ headers: { host: '127.0.0.1:1', origin: 'http://127.0.0.1:1' } }), undefined)
})

test('没有 connection 服务：同源放行，跨站/异源/缺 Host 拒绝', () => {
  const gate = createAdmissionGate(ctxWith(undefined))
  assert.equal(gate(req({ host: '127.0.0.1:1' })), undefined)
  assert.equal(gate(req({ host: '127.0.0.1:1', origin: 'http://127.0.0.1:1' })), undefined)
  assert.equal(gate(req({ host: '192.168.1.9:1', origin: 'http://192.168.1.9:1' })), undefined)
  assert.equal(gate(req({ host: '127.0.0.1:1', origin: 'http://evil.example' })).status, 403)
  assert.equal(gate(req({ host: '127.0.0.1:1', origin: 'file://x' })).status, 403)
  assert.equal(gate(req({ host: '127.0.0.1:1', 'sec-fetch-site': 'cross-site' })).status, 403)
  assert.equal(gate(req({})).status, 403)
})

test('sameOriginRejection 容忍空请求对象', () => {
  assert.equal(sameOriginRejection(undefined).status, 403)
})

test('deny 写出 JSON 拒绝体并带 no-store', () => {
  const out = { status: 0, headers: {}, body: '' }
  out.writeHead = (status, headers) => { out.status = status; out.headers = headers }
  out.end = (chunk) => { out.body += String(chunk) }
  deny(out, { status: 403, message: '拒绝跨站请求' })
  assert.equal(out.status, 403)
  assert.match(out.headers['content-type'], /application\/json/)
  assert.equal(out.headers['cache-control'], 'no-store')
  assert.equal(JSON.parse(out.body).message, '拒绝跨站请求')
  assert.equal(out.headers['content-length'], Buffer.byteLength(out.body))
})
