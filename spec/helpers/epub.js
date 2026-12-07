/**
 * Builds small EPUB archives from XHTML strings for the import tests, so every scenario is
 * readable in the test that uses it and no downloaded book is needed.
 */
import fs from 'fs'
import os from 'os'
import path from 'path'
import AdmZip from 'adm-zip'

const XHTML = 'application/xhtml+xml'

/** A minimal XHTML page. */
export const page = (title, body) =>
	`<?xml version="1.0" encoding="UTF-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>${title}</title></head><body>${body}</body></html>`

/** An EPUB3 navigation document from a nested list of [title, href, children?]. */
export function navDocument(entries) {
	const list = (items) =>
		`<ol>${items
			.map(
				([title, href, children]) =>
					`<li><a href="${href}">${title}</a>${children ? list(children) : ''}</li>`
			)
			.join('')}</ol>`
	return page('Contents', `<nav epub:type="toc" id="toc"><h1>Contents</h1>${list(entries)}</nav>`)
}

/** An EPUB2 NCX from a nested list of [title, href, children?]. */
export function ncxDocument(entries) {
	let order = 0
	const points = (items) =>
		items
			.map(([title, href, children]) => {
				order += 1
				return `<navPoint id="p${order}" playOrder="${order}"><navLabel><text>${title}</text></navLabel><content src="${href}"/>${children ? points(children) : ''}</navPoint>`
			})
			.join('')
	return `<?xml version="1.0" encoding="UTF-8"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head/><docTitle><text>Book</text></docTitle><navMap>${points(entries)}</navMap></ncx>`
}

const escapeXml = (text) =>
	String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

/** The OPF package document. */
function opfDocument({ version, metadata, items, spine, ncx }) {
	const dc = Object.entries(metadata)
		.map(([key, value]) =>
			key.startsWith('meta:') ? value : `<dc:${key}>${escapeXml(value)}</dc:${key}>`
		)
		.join('')
	const manifest = items
		.map(
			(item) =>
				`<item id="${item.id}" href="${item.href}" media-type="${item.type}"${item.properties ? ` properties="${item.properties}"` : ''}/>`
		)
		.join('')
	const refs = spine.map((id) => `<itemref idref="${id}"/>`).join('')
	return `<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="${version}" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf"><dc:identifier id="id">urn:uuid:00000000-0000-4000-8000-000000000000</dc:identifier>${dc}</metadata><manifest>${manifest}</manifest><spine${ncx ? ' toc="ncx"' : ''}>${refs}</spine></package>`
}

const TYPES = {
	'.xhtml': XHTML,
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.css': 'text/css',
	'.ncx': 'application/x-dtbncx+xml'
}
const typeOf = (href) => TYPES[path.extname(href)] ?? 'application/octet-stream'

/** Adds the navigation document (EPUB 3) or NCX (EPUB 2) for a TOC. */
function withToc(files, items, toc, version) {
	if (!toc) return files
	const [href, id, properties, content] =
		version === 3
			? ['nav.xhtml', 'nav', 'nav', navDocument(toc)]
			: ['toc.ncx', 'ncx', undefined, ncxDocument(toc)]
	items.push({ id, href, type: typeOf(href), properties })
	return { ...files, [href]: content }
}

const CONTAINER =
	'<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'

/** The archive: mimetype, container, package document, files, and any raw entries. */
function archive(opf, files, raw) {
	const zip = new AdmZip()
	zip.addFile('mimetype', Buffer.from('application/epub+zip'))
	zip.addFile('META-INF/container.xml', Buffer.from(CONTAINER))
	// a raw package document replaces the generated one (to test hostile manifests)
	if (!('OEBPS/content.opf' in raw)) zip.addFile('OEBPS/content.opf', Buffer.from(opf))
	for (const [href, content] of Object.entries(files))
		zip.addFile(`OEBPS/${href}`, Buffer.from(content))
	for (const [name, content] of Object.entries(raw)) {
		// set the name after adding: addFile strips '../', but a hostile archive can contain it
		zip.addFile('raw-entry', Buffer.from(content))
		zip.getEntry('raw-entry').entryName = name
	}
	return zip
}

/** Declares the cover: an EPUB 3 item property, or (EPUB 2) a meta naming the item. */
function declareCover(items, cover, version) {
	const item = items.find((candidate) => candidate.href === cover)
	if (!item) return {}
	if (version === 3) {
		item.properties = 'cover-image'
		return {}
	}
	return { 'meta:cover': `<meta name="cover" content="${item.id}"/>` }
}

/**
 * Writes an EPUB to a temporary file.
 *
 * @param {Object} spec - Book to build
 * @param {Record<string, string|Buffer>} spec.files - Files by path inside OEBPS/ (pages, images)
 * @param {string[]} spec.spine - Page paths in reading order
 * @param {Array} [spec.toc] - Nested [title, href, children?] entries
 * @param {2|3} [spec.version] - EPUB version (2 writes an NCX only, 3 a nav document)
 * @param {Object} [spec.metadata] - dc:* values (title, creator, language, …); `meta:*` keys are raw XML
 * @param {Record<string, string|Buffer>} [spec.raw] - Extra archive entries by exact name
 * @param {string} [spec.cover] - File to declare as the cover (EPUB 3 property, EPUB 2 meta)
 * @returns {string} - Path of the .epub file
 */
export function buildEpub({ files, spine, toc, version = 3, metadata = {}, raw = {}, cover }) {
	const meta = { title: 'Generated Book', creator: 'Test Author', language: 'en', ...metadata }
	const ids = new Map(Object.keys(files).map((href, i) => [href, `f${i + 1}`]))
	const items = [...ids].map(([href, id]) => ({ id, href, type: typeOf(href) }))
	const coverMeta = declareCover(items, cover, version)
	const allFiles = withToc(files, items, toc, version)
	const opf = opfDocument({
		version: `${version}.0`,
		metadata: { ...meta, ...coverMeta },
		items,
		spine: spine.map((href) => ids.get(href)),
		ncx: version === 2
	})
	const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-epub-')), 'book.epub')
	archive(opf, allFiles, raw).writeZip(file)
	return file
}

const PNG = Buffer.from(
	'89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082',
	'hex'
)

/** Scenario books used across the import tests. */
export const SCENARIOS = {
	nestedToc: () =>
		buildEpub({
			files: {
				'part1.xhtml': page('Part I', '<h1>Part I</h1><p>Part one opens.</p>'),
				'ch1.xhtml': page('Chapter 1', '<h1>Chapter 1</h1><p>First chapter.</p>'),
				'ch2.xhtml': page('Chapter 2', '<h1>Chapter 2</h1><p>Second chapter.</p>')
			},
			spine: ['part1.xhtml', 'ch1.xhtml', 'ch2.xhtml'],
			toc: [
				[
					'Part I',
					'part1.xhtml',
					[
						['Chapter 1', 'ch1.xhtml'],
						['Chapter 2', 'ch2.xhtml']
					]
				]
			]
		}),
	fragmentToc: () =>
		buildEpub({
			files: {
				'ch1.xhtml': page(
					'Chapter 1',
					'<h1>Chapter 1</h1><p>Opening words.</p><h2 id="s1">First section</h2><p>Alpha text.</p><h2 id="s2">Second section</h2><p>Beta text.</p>'
				)
			},
			spine: ['ch1.xhtml'],
			toc: [
				[
					'Chapter 1',
					'ch1.xhtml',
					[
						['First section', 'ch1.xhtml#s1'],
						['Second section', 'ch1.xhtml#s2']
					]
				]
			]
		}),
	ncxOnly: () =>
		buildEpub({
			version: 2,
			files: {
				'intro.xhtml': page('Introduction', '<h1>Introduction</h1><p>Hello.</p>'),
				'ch1.xhtml': page('Chapter 1', '<h1>Chapter 1</h1><p>Body.</p>')
			},
			spine: ['intro.xhtml', 'ch1.xhtml'],
			toc: [
				['Introduction', 'intro.xhtml'],
				['Part', 'ch1.xhtml', [['Chapter 1', 'ch1.xhtml']]]
			]
		}),
	duplicateAssets: () =>
		buildEpub({
			files: {
				'text/ch1.xhtml': page(
					'Chapter 1',
					'<h1>Chapter 1</h1><p><img src="../images/a/fig.png" alt="First"/></p><p><img src="../images/b/fig.png" alt="Second"/></p>'
				),
				'images/a/fig.png': PNG,
				'images/b/fig.png': Buffer.concat([PNG, Buffer.from([0])])
			},
			spine: ['text/ch1.xhtml'],
			toc: [['Chapter 1', 'text/ch1.xhtml']]
		}),
	footnotes: () =>
		buildEpub({
			files: {
				'ch1.xhtml': page(
					'Chapter 1',
					'<h1>Chapter 1</h1><p>A claim<a epub:type="noteref" href="#n1">1</a>.</p><aside epub:type="footnote" id="n1"><p>The source.</p></aside>'
				)
			},
			spine: ['ch1.xhtml'],
			toc: [['Chapter 1', 'ch1.xhtml']]
		}),
	messyMarkup: () =>
		buildEpub({
			files: {
				'ch1.xhtml': page(
					'Chapter 1',
					'<h1 class="chapter"><span class="x"><span>Chapter 1</span></span></h1><div class="para">A <span class="i">styled</span> paragraph.</div><div class="para"><span></span>Another one.</div><script>alert(1)</script><p onclick="x()">Clicked.</p>'
				)
			},
			spine: ['ch1.xhtml'],
			toc: [['Chapter 1', 'ch1.xhtml']]
		})
}
