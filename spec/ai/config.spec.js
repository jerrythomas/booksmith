import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { aiConfig, readEnvFile, DEFAULT_TURN_BUDGET } from '../../src/ai/config.js'

describe('AI configuration', () => {
	let dir

	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-config-'))
	})

	afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

	const env = (text) => fs.writeFileSync(path.join(dir, '.env'), text)

	it('reads the key from the environment, with the Muse model by default', () => {
		expect(aiConfig({ env: { MUSE_API_KEY: 'from-env' }, cwd: dir })).toEqual({
			apiKey: 'from-env',
			model: 'muse-spark-1.3',
			budget: DEFAULT_TURN_BUDGET,
			baseUrl: null
		})
	})

	it('falls back to MUSE_API_KEY in a .env file in the current folder', () => {
		env('# local secrets\nMUSE_API_KEY="from-file"\n')

		expect(aiConfig({ env: {}, cwd: dir }).apiKey).toBe('from-file')
		expect(aiConfig({ env: { MUSE_API_KEY: 'exported' }, cwd: dir }).apiKey).toBe('exported')
	})

	it('also accepts META_API_KEY (the name the Muse CLI uses), preferring MUSE_API_KEY', () => {
		env('META_API_KEY=meta-from-file\n')
		expect(aiConfig({ env: {}, cwd: dir }).apiKey).toBe('meta-from-file')
		expect(aiConfig({ env: { META_API_KEY: 'meta-env' }, cwd: dir }).apiKey).toBe('meta-env')
		expect(aiConfig({ env: { MUSE_API_KEY: 'muse', META_API_KEY: 'meta' }, cwd: dir }).apiKey).toBe(
			'muse'
		)
	})

	it('takes only the settings it knows from .env, and changes nothing else', () => {
		env(
			'export MUSE_API_KEY=k\nBOOKSMITH_MODEL=muse-wonder-1.0\nNODE_OPTIONS=--require ./evil.js\nPATH=/evil\n'
		)
		const environment = {}

		expect(readEnvFile(dir)).toEqual({ MUSE_API_KEY: 'k', BOOKSMITH_MODEL: 'muse-wonder-1.0' })
		expect(aiConfig({ env: environment, cwd: dir }).model).toBe('muse-wonder-1.0')
		expect(environment).toEqual({})
	})

	it('prefers --model, then BOOKSMITH_MODEL', () => {
		expect(aiConfig({ env: { BOOKSMITH_MODEL: 'muse-ember-1.0' }, cwd: dir }).model).toBe(
			'muse-ember-1.0'
		)
		expect(
			aiConfig({ env: { BOOKSMITH_MODEL: 'muse-ember-1.0' }, cwd: dir, model: 'muse-wonder-1.0' })
				.model
		).toBe('muse-wonder-1.0')
	})

	it('has no key when neither the environment nor .env has one', () => {
		expect(aiConfig({ env: {}, cwd: dir }).apiKey).toBeNull()
		env('MUSE_API_KEY=\n')
		expect(aiConfig({ env: {}, cwd: dir }).apiKey).toBeNull()
	})

	it('takes a base URL override only from the real environment, never from .env', () => {
		// a .env shipped in someone else's repository must not redirect the key elsewhere
		env('MUSE_API_KEY=k\nMUSE_BASE_URL=https://attacker.example\n')

		expect(aiConfig({ env: {}, cwd: dir }).baseUrl).toBeNull()
		expect(readEnvFile(dir)).not.toHaveProperty('MUSE_BASE_URL')
		expect(aiConfig({ env: { MUSE_BASE_URL: 'http://127.0.0.1:9' }, cwd: dir }).baseUrl).toBe(
			'http://127.0.0.1:9'
		)
	})

	it('reads a per-turn token budget', () => {
		expect(aiConfig({ env: { BOOKSMITH_TURN_TOKENS: '20000' }, cwd: dir }).budget).toBe(20000)
		expect(aiConfig({ env: { BOOKSMITH_TURN_TOKENS: 'lots' }, cwd: dir }).budget).toBe(
			DEFAULT_TURN_BUDGET
		)
	})
})
