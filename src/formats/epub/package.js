/**
 * Reading an EPUB package. An EPUB is a zip archive from anywhere, so it is read defensively:
 * the archive is capped in entries and size before anything is decompressed, entry names that
 * would leave the archive are refused, and hrefs are resolved inside the archive with path.posix.
 */
import path from 'path'
import AdmZip from 'adm-zip'

export const LIMITS = { entries: 10_000, entry: 100 * 1024 * 1024, total: 512 * 1024 * 1024 }

/** Whether a normalised archive path stays inside the archive. */
const inside = (name) =>
	name !== '..' && !name.startsWith('../') && !path.posix.isAbsolute(name) && !/^[a-z]:/i.test(name)

/**
 * The archive path an href points at, relative to the folder holding the referring file.
 *
 * @param {string} base - Folder of the referring file inside the archive ('' for the root)
 * @param {string} href - Href as written (may carry a #fragment, %-escapes)
 * @returns {string} - Archive path, without the fragment
 */
export function resolveHref(base, href) {
	// decodeURIComponent: links escape reserved characters too (%2C, %26), which decodeURI keeps
	const plain = decodeURIComponent(String(href).split('#')[0].split('?')[0])
	const resolved = path.posix.normalize(path.posix.join(base, plain))
	if (!inside(resolved) || path.win32.isAbsolute(plain) || path.posix.isAbsolute(plain)) {
		throw new Error(`Unsafe href in EPUB: ${href}`)
	}
	return resolved
}

/** Refuses an archive beyond the limits, using sizes from its directory (before decompressing). */
function checkSize(entries, name, limits) {
	if (entries.length > limits.entries) {
		throw new Error(`${name} has more than ${limits.entries} files; it is too large to import`)
	}
	let total = 0
	for (const entry of entries) {
		const size = entry.header.size
		if (size > limits.entry)
			throw new Error(
				`${entry.entryName} is larger than ${limits.entry} bytes; ${name} is too large to import`
			)
		total += size
	}
	if (total > limits.total)
		throw new Error(`${name} expands to more than ${limits.total} bytes; it is too large to import`)
}

/** Refuses entry names that would leave the archive. */
function checkNames(entries) {
	for (const { entryName } of entries) {
		if (!inside(path.posix.normalize(entryName)))
			throw new Error(`Unsafe file name in EPUB: ${entryName}`)
	}
}

/** Decompresses every file, checking real sizes too (the directory could understate them). */
function readFiles(entries, name, limits) {
	const files = new Map()
	let total = 0
	for (const entry of entries.filter((e) => !e.isDirectory)) {
		const data = entry.getData()
		total += data.length
		if (data.length > limits.entry || total > limits.total) {
			throw new Error(`${name} expands to more than its size limits; it is too large to import`)
		}
		files.set(path.posix.normalize(entry.entryName), data)
	}
	return files
}

/** The package document's path, from META-INF/container.xml. */
function opfPathFrom(files) {
	const container = files.get('META-INF/container.xml')
	if (!container) throw new Error('Invalid EPUB: META-INF/container.xml not found')
	const match = container.toString('utf8').match(/<rootfile\b[^>]*\bfull-path="([^"]+)"/i)
	if (!match) throw new Error('Invalid EPUB: container.xml names no package document')
	return resolveHref('', match[1])
}

/** The zip archive, with a plain message when the file is not one. */
function openZip(file, name) {
	try {
		return new AdmZip(file)
	} catch (error) {
		throw new Error(`${name} is not an EPUB (not a zip archive): ${error.message}`)
	}
}

/** The folder of an archive path ('' for the root). */
export function folderOf(archivePath) {
	const dir = path.posix.dirname(archivePath)
	return dir === '.' ? '' : dir
}

/**
 * Reads an EPUB file.
 *
 * @param {string} file - Path of the .epub
 * @param {{ limits?: Partial<typeof LIMITS> }} [options] - Size limits (tests use small ones)
 * @returns {{ opf: string, opfPath: string, opfDir: string, files: Map<string, Buffer> }} - The
 *   package document, its path and folder in the archive, and every file by archive path
 */
export function readPackage(file, { limits: overrides = {} } = {}) {
	const limits = { ...LIMITS, ...overrides }
	const name = path.basename(file)
	const entries = openZip(file, name).getEntries()
	checkSize(entries, name, limits)
	checkNames(entries)
	const files = readFiles(entries, name, limits)
	const opfPath = opfPathFrom(files)
	const opf = files.get(opfPath)
	if (!opf) throw new Error(`Invalid EPUB: package document not found at ${opfPath}`)
	return { opf: opf.toString('utf8'), opfPath, opfDir: folderOf(opfPath), files }
}
