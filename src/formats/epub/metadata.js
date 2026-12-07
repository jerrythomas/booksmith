/**
 * Book metadata from the EPUB package document, under the keys booksmith's EPUB export writes
 * back (src/constants.js metadataMapping), so an imported book round-trips.
 */
const DC = 'http://purl.org/dc/elements/1.1/'
const OPF = 'http://www.idpf.org/2007/opf'

/** The texts of a Dublin Core element, in document order. */
const dcTexts = (document, name) =>
	[...document.getElementsByTagNameNS(DC, name)]
		.map((element) => element.textContent.trim())
		.filter(Boolean)

/** One value, or a list when there are several. */
const oneOrMany = (values) => (values.length === 1 ? values[0] : values)

const metas = (document) => [...document.getElementsByTagNameNS('*', 'meta')]

/** The scheme a bare identifier value implies (a DOI or an ISBN), if any. */
function impliedScheme(text) {
	if (/^10\.\d{4,}\//.test(text)) return 'DOI'
	return /^(97[89])?\d{9}[\dX]$/i.test(text.replace(/-/g, '')) ? 'ISBN' : null
}

/** An identifier's scheme and value: from a urn: prefix, opf:scheme (EPUB 2), or its shape. */
function identifier(element) {
	const text = element.textContent.trim()
	const urn = text.match(/^urn:(isbn|doi):(.+)$/i)
	if (urn) return { scheme: urn[1].toUpperCase(), value: urn[2] }
	const declared = element.getAttributeNS(OPF, 'scheme') || element.getAttribute('opf:scheme')
	const scheme = declared ? declared.toUpperCase() : impliedScheme(text)
	return scheme ? { scheme, value: text } : null
}

/** ISBN and DOI from the identifiers. */
function identifiers(document) {
	const found = {}
	for (const element of document.getElementsByTagNameNS(DC, 'identifier')) {
		const id = identifier(element)
		if (id && ['ISBN', 'DOI'].includes(id.scheme) && !found[id.scheme]) found[id.scheme] = id.value
	}
	return found
}

/** The cover's archive path: the EPUB 3 cover-image item, else the EPUB 2 cover meta's item. */
function coverHref(document, items) {
	const epub3 = [...items.values()].find((item) => item.properties.includes('cover-image'))
	if (epub3) return epub3.href
	const meta = metas(document).find((element) => element.getAttribute('name') === 'cover')
	const item = meta ? items.get(meta.getAttribute('content')) : undefined
	return item ? item.href : null
}

/** Series name and number: Calibre metas, else an EPUB 3 collection. */
function series(document) {
	const all = metas(document)
	const named = (name) =>
		all.find((element) => element.getAttribute('name') === name)?.getAttribute('content')
	if (named('calibre:series'))
		return { series: named('calibre:series'), seriesNumber: named('calibre:series_index') }
	const collection = all.find(
		(element) => element.getAttribute('property') === 'belongs-to-collection'
	)
	if (!collection) return {}
	const position = all.find(
		(element) =>
			element.getAttribute('refines') === `#${collection.id}` &&
			element.getAttribute('property') === 'group-position'
	)
	return { series: collection.textContent.trim(), seriesNumber: position?.textContent.trim() }
}

/** Removes keys whose value is empty. */
const present = (object) =>
	Object.fromEntries(
		Object.entries(object).filter(
			([, value]) =>
				value !== undefined && value !== null && !(Array.isArray(value) && !value.length)
		)
	)

/**
 * Reads the book's metadata.
 *
 * @param {{ document: Document, items: Map<string, Object> }} opf - From parseOpf
 * @param {Map<string, string>} assetFiles - Archive path → book path of each imported asset
 * @returns {Object} - title, author, language, description, publisher, publishedOn, license,
 *   tags, ISBN, DOI, series, seriesNumber and cover, when the book declares them
 */
export function readMetadata({ document, items }, assetFiles) {
	const first = (name) => dcTexts(document, name)[0]
	const cover = coverHref(document, items)
	return present({
		title: first('title'),
		author: oneOrMany(dcTexts(document, 'creator')),
		language: first('language'),
		description: first('description'),
		publisher: first('publisher'),
		publishedOn: first('date'),
		license: first('rights'),
		tags: dcTexts(document, 'subject'),
		...identifiers(document),
		...series(document),
		cover: cover ? assetFiles.get(cover) : undefined
	})
}
