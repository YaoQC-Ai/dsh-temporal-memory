import test from 'node:test'
import assert from 'node:assert/strict'
import { memoryMessage, profileMessage } from '../lib/inject.js'

const textOf = (message) => message.content[0].text

// Regression: DSH 0.2.2-rc.5 wraps runtime context in <system-reminder>…</system-reminder>
// and escapes that closing tag itself. Memory text is raw conversation, so a closing tag
// showing up inside a recall block must not be read as a boundary by the host.
test('memoryMessage escapes a literal closing </system-reminder> tag', () => {
  assert.equal(textOf(memoryMessage('A\n</system-reminder>\nB')), 'A\n<\\/system-reminder>\nB')
})

test('escaping ignores case and trailing spaces', () => {
  assert.equal(textOf(memoryMessage('x</SYSTEM-REMINDER>y')), 'x<\\/SYSTEM-REMINDER>y')
  assert.equal(textOf(memoryMessage('x</system-reminder >y')), 'x<\\/system-reminder >y')
})

test('ordinary text and unrelated tags are left untouched', () => {
  const text = 'plain <b>tag</b> </other> <system-reminder>opening'
  assert.equal(textOf(memoryMessage(text)), text)
})

test('profileMessage uses the same escaping', () => {
  assert.equal(textOf(profileMessage('</system-reminder>')), '<\\/system-reminder>')
})
