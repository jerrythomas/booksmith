/**
 * Who annotations made in the preview are signed by: the `--author` flag, else BOOKSMITH_AUTHOR,
 * else `git config user.name` for the book folder, else "anonymous".
 */
import { execFileSync } from 'child_process'

const runGit = (cwd) =>
	execFileSync('git', ['config', 'user.name'], {
		cwd,
		encoding: 'utf8',
		stdio: ['ignore', 'pipe', 'ignore']
	})

/**
 * The git user name for a folder, or null when there is none (no git, no repository, unset).
 *
 * @param {string} folder - Folder to ask git in
 * @param {(cwd: string) => string} [run] - Runs `git config user.name` (replaceable in tests)
 * @returns {string|null} - Name
 */
export function gitUserName(folder, run = runGit) {
	try {
		return run(folder).trim() || null
	} catch {
		return null
	}
}

const present = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null)

/**
 * The annotation author.
 *
 * @param {{ flag?: string, env?: Record<string, string>, git?: () => string|null }} sources -
 *   The flag value, the environment, and a git user name lookup
 * @returns {string} - Author name
 */
export function resolveAuthor({ flag, env = process.env, git = () => null }) {
	const sources = [() => flag, () => env.BOOKSMITH_AUTHOR, git]
	for (const source of sources) {
		const name = present(source())
		if (name) return name
	}
	return 'anonymous'
}
