import { describe, it, expect } from 'vitest'
import { readPackage } from '../../../src/formats/epub/package.js'
import { parseOpf } from '../../../src/formats/epub/manifest.js'
import { readMetadata } from '../../../src/formats/epub/metadata.js'
import { buildEpub, page } from '../../helpers/epub.js'

const PNG = Buffer.from([137, 80, 78, 71])

/** Metadata of a generated book; assets map archive paths to book paths as the importer does. */
function metadataOf(options) {
	const pkg = readPackage(
		buildEpub({
			files: { 'a.xhtml': page('A', '<p>a</p>'), 'images/cover.png': PNG },
			spine: ['a.xhtml'],
			...options
		})
	)
	return readMetadata(parseOpf(pkg), new Map([['OEBPS/images/cover.png', 'images/cover.png']]))
}

describe('book metadata', () => {
	it('maps the Dublin Core fields to the keys export writes back', () => {
		const metadata = metadataOf({
			metadata: {
				title: 'The Ledger',
				creator: 'Ada Lovelace',
				language: 'en-GB',
				description: 'Settlement, explained.',
				publisher: 'Example Press',
				date: '2024-05-01',
				rights: 'CC BY 4.0',
				'meta:subjects': '<dc:subject>Finance</dc:subject><dc:subject>Systems</dc:subject>',
				'meta:isbn': '<dc:identifier opf:scheme="ISBN">978-3-16-148410-0</dc:identifier>'
			}
		})

		expect(metadata).toEqual(
			expect.objectContaining({
				title: 'The Ledger',
				author: 'Ada Lovelace',
				language: 'en-GB',
				description: 'Settlement, explained.',
				publisher: 'Example Press',
				publishedOn: '2024-05-01',
				license: 'CC BY 4.0',
				tags: ['Finance', 'Systems'],
				ISBN: '978-3-16-148410-0'
			})
		)
	})

	it('lists several creators', () => {
		expect(
			metadataOf({ metadata: { creator: 'A', 'meta:second': '<dc:creator>B</dc:creator>' } }).author
		).toEqual(['A', 'B'])
	})

	it.each([
		['an EPUB 3 cover-image item', 3],
		['an EPUB 2 cover meta', 2]
	])('finds the cover from %s, as a path in the book', (_name, version) => {
		expect(metadataOf({ version, cover: 'images/cover.png' }).cover).toBe('images/cover.png')
	})

	it('reads ISBNs written as URNs, and DOIs', () => {
		const metadata = metadataOf({
			metadata: {
				'meta:ids':
					'<dc:identifier>urn:isbn:9780306406157</dc:identifier><dc:identifier>urn:doi:10.1000/182</dc:identifier>'
			}
		})

		expect(metadata).toEqual(expect.objectContaining({ ISBN: '9780306406157', DOI: '10.1000/182' }))
	})

	it.each([
		[
			'Calibre',
			'<meta name="calibre:series" content="Ledgers"/><meta name="calibre:series_index" content="2"/>'
		],
		[
			'EPUB 3 collections',
			'<meta property="belongs-to-collection" id="c1">Ledgers</meta><meta refines="#c1" property="group-position">2</meta>'
		]
	])('reads %s series', (_name, xml) => {
		expect(metadataOf({ metadata: { 'meta:series': xml } })).toEqual(
			expect.objectContaining({ series: 'Ledgers', seriesNumber: '2' })
		)
	})

	it('leaves out what the book does not declare', () => {
		const metadata = metadataOf({ metadata: {} })

		expect(Object.keys(metadata).sort()).toEqual(['author', 'language', 'title'])
	})
})
