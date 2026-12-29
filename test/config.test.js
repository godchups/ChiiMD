import test from 'node:test'
import assert from 'node:assert/strict'
import { buildConfig, buildPrefixRegExp, createDefaultConfig, normalizeOwner, normalizeOwners, normalizePhone, normalizeStorageKind } from '../src/lib/config-schema.js'

test('defaults are complete and valid', () => {
	const { config, errors, warnings } = buildConfig()

	assert.deepEqual(errors, [])
	assert.deepEqual(warnings, [])
	assert.equal(config.bot.name, 'KyooBot - MD')
	assert.equal(config.leveling.multiplier, 38)
	assert.equal(config.storage.database, 'sqlite')
	assert.deepEqual(config.owners, [])
	assert.ok(config.commands.prefixes.includes('.'))
	assert.ok(Object.isFrozen(config) === false) // buildConfig returns a plain object
})

test('createDefaultConfig returns a fresh copy each time', () => {
	const a = createDefaultConfig()
	const b = createDefaultConfig()

	assert.notEqual(a, b)
	assert.notEqual(a.bot, b.bot)
	assert.deepEqual(a, b)
})

test('file values override defaults and env overrides file', () => {
	const { config, errors } = buildConfig({
		file: { bot: { name: 'FromFile' }, leveling: { multiplier: 10 } },
		env: { BOT_NAME: 'FromEnv' },
	})

	assert.deepEqual(errors, [])
	assert.equal(config.bot.name, 'FromEnv')
	assert.equal(config.leveling.multiplier, 10)
	assert.equal(config.bot.author, 'Agus')
})

test('owner entries accept arrays, objects, and phone strings', () => {
	assert.deepEqual(normalizeOwner('62 812-3456-7890:Dev:true'), {
		jid: '6281234567890@s.whatsapp.net',
		number: '6281234567890',
		name: 'Dev',
		isDeveloper: true,
	})
	assert.equal(normalizeOwner({ number: '62811', developer: 'yes' }).isDeveloper, true)
	assert.equal(normalizeOwner('62822').name, '62822')
	assert.equal(normalizeOwner('62822').isDeveloper, false)

	const owners = normalizeOwners('62811,62822@s.whatsapp.net, ,')
	assert.deepEqual(
		owners.map((owner) => owner.number),
		['62811', '62822']
	)
	assert.equal(normalizePhone('+62 812 abc'), '62812')
	assert.equal(normalizePhone(undefined), '')
})

test('storage kinds are normalized and invalid kinds are reported', () => {
	assert.equal(normalizeStorageKind(' PostgreSQL '), 'postgres')
	assert.equal(normalizeStorageKind(''), 'sqlite')
	assert.equal(normalizeStorageKind('mysql'), 'mysql')

	const { config, errors } = buildConfig({ file: { storage: { auth: 'mysql' } } })
	assert.equal(errors.length, 1)
	assert.match(errors[0], /storage\.auth/)
	assert.equal(config.storage.auth, 'sqlite')
})

test('numeric fields reject non-numbers and enforce bounds', () => {
	const { config, errors } = buildConfig({ file: { leveling: { multiplier: 'abc' }, payment: { expiryMinutes: 2.5 } } })

	assert.equal(errors.length, 2)
	assert.equal(config.leveling.multiplier, 38)
	assert.equal(config.payment.expiryMinutes, 30)

	const ok = buildConfig({ env: { LEVEL_MULTIPLIER: '50' } })
	assert.equal(ok.config.leveling.multiplier, 50)
	assert.deepEqual(ok.errors, [])
})

test('unknown sections produce warnings but do not fail', () => {
	const { warnings, errors } = buildConfig({ file: { typo: { a: 1 } } })
	assert.deepEqual(errors, [])
	assert.equal(warnings.length, 1)
	assert.match(warnings[0], /typo/)
})

test('non-object config documents are rejected', () => {
	const { errors } = buildConfig({ file: ['nope'] })
	assert.equal(errors.length, 1)
})

test('prefix characters build a working regex', () => {
	const { config } = buildConfig({ file: { commands: { prefixes: ['.', '!', '-'] } } })
	const regex = buildPrefixRegExp(config.commands.prefixes)

	assert.equal('.menu'.match(regex)[0], '.')
	assert.equal('!ping'.match(regex)[0], '!')
	assert.equal('-x'.match(regex)[0], '-')
	assert.equal('menu'.match(regex), null)
})

test('empty prefix list is rejected', () => {
	const { errors } = buildConfig({ file: { commands: { prefixes: [] } } })
	assert.equal(errors.length, 1)
})
