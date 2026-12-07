import { describe, it, expect } from 'vitest'
import { resolveAuthor, gitUserName } from '../../src/review/author.js'

describe('annotation author', () => {
	const git = (name) => () => name

	it('prefers the --author flag', () => {
		expect(resolveAuthor({ flag: 'Flag', env: { BOOKSMITH_AUTHOR: 'Env' }, git: git('Git') })).toBe(
			'Flag'
		)
	})

	it('then BOOKSMITH_AUTHOR', () => {
		expect(resolveAuthor({ env: { BOOKSMITH_AUTHOR: 'Env' }, git: git('Git') })).toBe('Env')
	})

	it('then git config user.name', () => {
		expect(resolveAuthor({ env: {}, git: git('Git') })).toBe('Git')
	})

	it('else "anonymous"', () => {
		expect(resolveAuthor({ env: {}, git: git(null) })).toBe('anonymous')
	})

	it('skips blank values', () => {
		expect(resolveAuthor({ flag: ' ', env: { BOOKSMITH_AUTHOR: '' }, git: git('  Git  ') })).toBe(
			'Git'
		)
	})

	it('reads the git user name, and gives null outside a repository or without git', () => {
		expect(gitUserName(process.cwd(), () => 'Jane Doe\n')).toBe('Jane Doe')
		expect(
			gitUserName(process.cwd(), () => {
				throw new Error('not a git repository')
			})
		).toBeNull()
	})
})
