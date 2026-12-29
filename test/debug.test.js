import test from 'node:test'
import assert from 'node:assert/strict'
import { debugEvent, debugLog, formatRaw, isDebugEnabled, parseDebugFlag } from '../src/lib/debug.js'

test('parseDebugFlag understands common truthy and falsy values', () => {
	assert.equal(parseDebugFlag(true), true)
	assert.equal(parseDebugFlag(false), false)
	assert.equal(parseDebugFlag(1), true)
	assert.equal(parseDebugFlag(0), false)
	assert.equal(parseDebugFlag(undefined), false)
	assert.equal(parseDebugFlag(null), false)
	for (const value of ['', '0', 'false', 'off', 'no', 'none', ' OFF ']) {
		assert.equal(parseDebugFlag(value), false, `expected ${JSON.stringify(value)} to be false`)
	}
	for (const value of ['1', 'true', 'on', 'yes', '*']) {
		assert.equal(parseDebugFlag(value), true, `expected ${JSON.stringify(value)} to be true`)
	}
})

test('formatRaw prints unlimited depth and string length', () => {
	const deep = { a: { b: { c: 'x'.repeat(500) } } }
	const output = formatRaw(deep)
	assert.match(output, /c: 'x{500}'/)
})

test('debugLog is gated by global.debug', () => {
	const previousDebug = global.debug
	const previousLog = console.log
	const lines = []
	console.log = (...args) => lines.push(args.join(' '))

	try {
		global.debug = false
		assert.equal(isDebugEnabled(), false)
		assert.equal(debugLog('test', 'hidden'), false)
		assert.equal(lines.length, 0)

		global.debug = true
		assert.equal(isDebugEnabled(), true)
		assert.equal(debugLog('test', 'shown'), true)
		assert.equal(lines.length, 1)
		assert.match(lines[0], /\[test\]/)
		assert.match(lines[0], /shown/)

		assert.equal(debugEvent('messages.upsert', { value: 1 }), true)
		assert.equal(lines.length, 2)
		assert.match(lines[1], /\[event:messages\.upsert\]/)
	} finally {
		global.debug = previousDebug
		console.log = previousLog
	}
})
