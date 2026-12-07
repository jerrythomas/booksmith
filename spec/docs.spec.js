import { describe, it, expect } from 'vitest'
import { execFile } from 'child_process'
import { promisify } from 'util'
import fs from 'fs'
import path from 'path'

const run = promisify(execFile)
const BIN = path.resolve('src', 'bin.js')

/**
 * Collects the distinct `booksmith <command>` invocations shown in a Markdown file's code blocks.
 *
 * @param {string} markdown - Markdown source
 * @returns {string[]} - Command names
 */
function documentedCommands(markdown) {
	const blocks = markdown.match(/```[\s\S]*?```/g) ?? []
	const commands = blocks.flatMap((block) =>
		[...block.matchAll(/^\s*booksmith\s+([a-z][\w-]*)/gm)].map((match) => match[1])
	)
	return [...new Set(commands)]
}

describe('README', () => {
	const readme = fs.readFileSync('README.md', 'utf8')
	const commands = documentedCommands(readme)

	it('documents at least the core commands', () => {
		expect(commands).toEqual(expect.arrayContaining(['init', 'export', 'validate']))
	})

	it.each(commands)('only documents commands the CLI provides: %s', async (command) => {
		const result = await run('node', [BIN, command, '--help']).catch((error) => error)
		expect(result.code ?? 0).toBe(0)
	})
})
