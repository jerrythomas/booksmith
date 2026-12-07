import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { importEpub, writeImportedBook } from '../../../src/formats/epub/import.js'
import { exportEpub } from '../../../src/formats/epub/export.js'
import { loadBook } from '../../../src/core/io.js'
import { readPackage } from '../../../src/formats/epub/package.js'
import { parseOpf } from '../../../src/formats/epub/manifest.js'
import { extractTocFromEpub } from '../../../src/formats/epub/navigation.js'
import { ensureEpubcheck, runEpubcheck } from '../../../scripts/epubcheck.js'
import { SCENARIOS } from '../../helpers/epub.js'

/** Every TOC title of an EPUB, in reading order. */
function tocTitles(file) {
	const pkg = readPackage(file)
	const flat = (entries) => entries.flatMap((entry) => [entry.title, ...flat(entry.children)])
	return flat(extractTocFromEpub(pkg, parseOpf(pkg)))
}

describe('import, then export again', () => {
	let tmp

	beforeAll(async () => {
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-roundtrip-'))
		await ensureEpubcheck()
	}, 120_000)

	afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }))

	it.each([
		['minimal.epub', () => path.join('spec', 'fixtures', 'extract', 'minimal.epub')],
		['a nested TOC', SCENARIOS.nestedToc],
		['images in folders', SCENARIOS.duplicateAssets]
	])(
		'round-trips %s: the folder loads, epubcheck passes, the TOC titles match',
		async (name, source) => {
			const original = source()
			const folder = path.join(tmp, `${name.replace(/\W+/g, '-')}-book`)
			await writeImportedBook(await importEpub(original), folder)

			const book = await loadBook(folder)
			const exported = await exportEpub(book, path.join(tmp, `${name.replace(/\W+/g, '-')}.epub`))
			const report = await runEpubcheck(exported)

			expect(book.warnings ?? []).toEqual([])
			expect(report.errors).toEqual([])
			expect(tocTitles(exported)).toEqual(tocTitles(original))
		},
		60_000
	)
})
