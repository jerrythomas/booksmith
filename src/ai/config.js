/**
 * AI settings. The key is MUSE_API_KEY (or META_API_KEY, the name the Muse CLI uses) from the
 * environment, else from a `.env` file in the current folder; from that file only the settings below are read (nothing else in it is used,
 * and the environment is not changed), so a `.env` in someone else's book cannot set anything
 * more than these.
 */
import fs from 'fs'
import path from 'path'
import { DEFAULT_MODEL } from './client.js'

export const DEFAULT_TURN_BUDGET = 200_000
const KNOWN = ['MUSE_API_KEY', 'META_API_KEY', 'BOOKSMITH_MODEL', 'BOOKSMITH_TURN_TOKENS']
const LINE = /^\s*(?:export\s+)?([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/

/** A value without surrounding quotes. */
const unquote = (value) => value.replace(/^(['"])(.*)\1$/, '$2')

/**
 * The known settings in `<folder>/.env`.
 *
 * @param {string} folder - Folder holding the .env file
 * @returns {Record<string, string>} - Known settings that have values
 */
export function readEnvFile(folder) {
	const file = path.join(folder, '.env')
	if (!fs.existsSync(file)) return {}
	const pairs = fs
		.readFileSync(file, 'utf8')
		.split('\n')
		.map((line) => line.match(LINE))
		.filter((match) => match && KNOWN.includes(match[1]) && unquote(match[2]))
		.map(([, key, value]) => [key, unquote(value)])
	return Object.fromEntries(pairs)
}

/** The first present, non-blank value. */
const first = (...values) =>
	values.find((value) => typeof value === 'string' && value.trim()) ?? null

/** A positive whole number of tokens, else the default. */
function budgetFrom(value) {
	const tokens = Number(value)
	return Number.isInteger(tokens) && tokens > 0 ? tokens : DEFAULT_TURN_BUDGET
}

/**
 * The AI settings for a run.
 *
 * @param {{ env?: Record<string, string>, cwd?: string, model?: string }} [options] - The
 *   environment, the folder whose .env to read, and a --model flag
 * @returns {{ apiKey: string|null, model: string, budget: number, baseUrl: string|null }} -
 *   Settings (apiKey null when chat is disabled; baseUrl, from the environment only, overrides
 *   Meta's endpoint, e.g. for a proxy or a test double)
 */
export function aiConfig({ env = process.env, cwd = process.cwd(), model } = {}) {
	const file = readEnvFile(cwd)
	return {
		apiKey: first(env.MUSE_API_KEY, file.MUSE_API_KEY, env.META_API_KEY, file.META_API_KEY),
		model: first(model, env.BOOKSMITH_MODEL, file.BOOKSMITH_MODEL) ?? DEFAULT_MODEL,
		budget: budgetFrom(first(env.BOOKSMITH_TURN_TOKENS, file.BOOKSMITH_TURN_TOKENS)),
		// never from .env: a .env in someone else's repository could send the key elsewhere
		baseUrl: first(env.MUSE_BASE_URL)
	}
}
