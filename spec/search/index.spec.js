import { describe, it, expect, beforeAll } from 'vitest'
import path from 'path'
import { loadBook } from '../../src/core/io.js'
import { buildSearchIndex, loadSearchIndex, search } from '../../src/search/index.js'

/** Queries chosen up front, each with the section a reader would expect first. */
const SEEDED = {
	[path.join('spec', 'fixtures', 'design-docs')]: [
		['dead letter', '02-architecture/01-data-flow#queues'],
		['ledger', '02-architecture/01-data-flow#queues'],
		['card issuing', '01-overview#non-goals'],
		['settle every payment', '01-overview#goals'],
		['small services', '02-architecture/README#architecture']
	],
	docs: [
		['vector embedding', 'requirements#vector-embedding-support'],
		['performance considerations', 'design#performance-considerations'],
		['front matter example', 'README#front-matter-example'],
		['import process', 'README#import-process'],
		['decisions needed', 'roadmap#5-decisions-needed-each-has-a-recommendation']
	]
}

describe('search index', () => {
	const indexes = {}

	beforeAll(async () => {
		for (const folder of Object.keys(SEEDED)) {
			// serialise and reload, exactly as the browser will
			indexes[folder] = loadSearchIndex(buildSearchIndex(await loadBook(folder)))
		}
	})

	for (const [folder, queries] of Object.entries(SEEDED)) {
		describe(folder, () => {
			it.each(queries)('ranks the expected section first for "%s"', (query, expected) => {
				expect(search(indexes[folder], query)[0]?.id).toBe(expected)
			})
		})
	}

	it('returns where each hit leads, its titles and a snippet', () => {
		const [hit] = search(indexes[path.join('spec', 'fixtures', 'design-docs')], 'dead letter')

		expect(hit).toEqual(
			expect.objectContaining({
				route: '/02-architecture/01-data-flow/#queues',
				page: 'Data Flow',
				section: 'Queues'
			})
		)
		expect(hit.snippet).toContain('dead-letter')
		expect(hit.snippet.length).toBeLessThanOrEqual(160)
	})

	it('finds partial words and small typos', () => {
		const index = indexes[path.join('spec', 'fixtures', 'design-docs')]

		// the section titled 'Settlement' outranks body text containing 'settle' (titles are boosted)
		expect(search(index, 'settl')[0]?.id).toBe('02-architecture/01-data-flow#settlement')
		expect(search(index, 'ledgr')[0]?.id).toBe('02-architecture/01-data-flow#queues')
	})
})
