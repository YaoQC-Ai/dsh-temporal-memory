import test from 'node:test'
import assert from 'node:assert/strict'
import { searchL0 } from '../lib/l0.js'

// Regression: once the history passed 50 sessions, scope=l0 could only reach the OLDEST 50
// sessions and returned `no_match` for anything newer — reporting "nothing there" for what was
// never searched. Sessions must be taken from the tail and the truncation must be reported.
function fakeReader(ids, marker, hitIndex) {
  return {
    available: true,
    reads: [],
    async read(id) {
      this.reads.push(id)
      const hit = ids[hitIndex] === id
      return {
        events: [{
          type: 'user/message',
          seq: 1,
          time: Date.now(),
          data: { content: [{ type: 'text', text: hit ? `hit ${marker}` : 'unrelated' }], source: { kind: 'user' } },
        }],
      }
    },
  }
}

const IDS = Array.from({ length: 60 }, (_, i) => `session-${String(i).padStart(2, '0')}`)

test('the newest sessions stay reachable when the cap is exceeded', async () => {
  const reader = fakeReader(IDS, 'zzmarker', 59)
  const res = await searchL0({ reader, sessionIds: IDS, query: 'zzmarker' })
  assert.equal(res.status, 'ok')
  assert.equal(res.total, 1)
  assert.deepEqual(res.sessions, { scanned: 50, available: 60, truncated: true })
  assert.match(res.coverage, /50\/60/)
})

test('an older session inside the window is still found', async () => {
  const reader = fakeReader(IDS, 'zzmarker', 10)
  const res = await searchL0({ reader, sessionIds: IDS, query: 'zzmarker' })
  assert.equal(res.status, 'ok')
  assert.equal(res.total, 1)
})

test('a truncated miss says so instead of claiming the text is absent', async () => {
  const reader = fakeReader(IDS, 'zzmarker', 59)
  const res = await searchL0({ reader, sessionIds: IDS, query: 'nothing-matches-this' })
  assert.equal(res.status, 'no_match')
  assert.deepEqual(res.sessions, { scanned: 50, available: 60, truncated: true })
  assert.match(res.message, /50\/60/)
})

test('no truncation is reported below the cap', async () => {
  const few = IDS.slice(0, 12)
  const reader = fakeReader(few, 'zzmarker', 0)
  const res = await searchL0({ reader, sessionIds: few, query: 'zzmarker' })
  assert.equal(res.sessions.truncated, false)
  assert.doesNotMatch(res.coverage, /仅扫描最近/)
})
