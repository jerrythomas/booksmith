import { describe, it, expect, beforeAll } from 'vitest'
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
 * @returns {string[]} - Commands, with their subcommand when they have one
 */
function documentedCommands(markdown) {
	const blocks = markdown.match(/```[\s\S]*?```/g) ?? []
	const commands = blocks.flatMap((block) =>
		// a second lower-case word is a subcommand (`review export`); paths, [args] and flags are not
		[...block.matchAll(/^\s*booksmith\s+([a-z][\w-]*(?: [a-z]+(?=\s|$))?)/gm)].map(
			(match) => match[1]
		)
	)
	return [...new Set(commands)]
}

/**
 * The commands the CLI lists in `booksmith --help` (one process for all of them: starting the CLI
 * once per command made this spec the slowest in the suite).
 *
 * @returns {Promise<string[]>} - Command names, with their subcommand when they have one
 */
async function listedCommands() {
	const { stdout } = await run('node', [BIN, '--help'])
	const section = stdout.split('Available Commands')[1]?.split(/\n\s*\n/)[0] ?? ''
	return [...section.matchAll(/^ {4}([a-z][\w-]*(?: [a-z]+)?)(?= {2,})/gm)].map((match) => match[1])
}

describe('README', () => {
	const readme = fs.readFileSync('README.md', 'utf8')
	const commands = documentedCommands(readme)
	let listed

	beforeAll(async () => {
		listed = await listedCommands()
	})

	it('documents at least the core commands', () => {
		expect(commands).toEqual(expect.arrayContaining(['init', 'export', 'validate']))
	})

	it('reads the command list from the CLI', () => {
		expect(listed).toEqual(expect.arrayContaining(['build', 'review export', 'changes undo']))
	})

	it.each(commands)('only documents commands the CLI provides: %s', (command) => {
		expect(listed).toContain(command)
	})
})
