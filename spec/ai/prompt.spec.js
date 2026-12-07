import { describe, it, expect, beforeAll } from 'vitest'
import path from 'path'
import { loadBook } from '../../src/core/io.js'
import { systemPrompt, userMessage } from '../../src/ai/prompt.js'

describe('system prompt', () => {
	let book

	beforeAll(async () => {
		book = await loadBook(path.join('spec', 'fixtures', 'design-docs'))
	})

	it('names the book, its pages, and the only way to change files', () => {
		const prompt = systemPrompt({ book })

		expect(prompt).toContain('Payments Platform')
		expect(prompt).toContain('- 02-architecture/01-data-flow.md: Data Flow')
		expect(prompt).toMatch(/only through propose_edit and propose_file/)
		expect(prompt).toMatch(/never written until a person reviews/)
		expect(prompt).toMatch(/resolves/)
	})
})

describe('user message scope', () => {
	it('sends a book-wide request as it is', () => {
		expect(userMessage('Fix typos', { type: 'book' })).toEqual({
			role: 'user',
			content: 'Fix typos'
		})
	})

	it('names the page the reader is on', () => {
		expect(userMessage('Tighten this', { type: 'page', path: '01-overview.md' }).content).toBe(
			'Scope: the page 01-overview.md.\n\nTighten this'
		)
	})

	it('quotes a selection', () => {
		expect(
			userMessage('Reword', {
				type: 'selection',
				path: '01-overview.md',
				quote: 'Settle every payment'
			}).content
		).toBe('Scope: this passage of 01-overview.md:\n> Settle every payment\n\nReword')
	})

	it('attaches a review packet and asks for the annotations to be resolved', () => {
		const packet = { v: 1, book: 'Payments Platform', count: 1, pages: [] }
		const { content } = userMessage('Address these', { type: 'book', packet })

		expect(content).toContain('Address these')
		expect(content).toContain('Review packet (JSON):')
		expect(content).toContain(JSON.stringify(packet))
		expect(content).toMatch(/list the ids it addresses in resolves/)
	})
})
