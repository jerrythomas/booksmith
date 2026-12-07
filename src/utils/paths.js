import fs from 'fs'
import path from 'path'

/**
 * Resolves a file inside a root folder, following symlinks, and rejects any path that ends up
 * outside it.
 *
 * @param {string} root - Folder the file must stay inside
 * @param {string} file - Path relative to the root
 * @returns {string} - Real absolute path
 */
export function resolveInside(root, file) {
	const realRoot = fs.realpathSync(root)
	// Containment is enforced just below (and tested); the resolve itself is intentional.
	// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
	const target = fs.realpathSync(path.resolve(realRoot, file))
	const relative = path.relative(realRoot, target)

	if (relative.startsWith('..') || path.isAbsolute(relative)) {
		throw new Error(`Asset ${file} is outside the book folder`)
	}
	return target
}

/** Files the AI and the change pipeline may write: pages, diagrams, images and book.json. */
const WRITABLE = /\.(md|svg|png|jpe?g|gif|webp|avif)$/i

/** The deepest part of `target` that exists on disk, with its real (symlink-free) path. */
function realExisting(target) {
	let current = target
	while (!fs.existsSync(current)) {
		const parent = path.dirname(current)
		if (parent === current) break
		current = parent
	}
	return fs.realpathSync(current)
}

/** Throws unless a relative path is a plain, non-empty string with no NUL or drive letter. */
const INVALID = [
	(file) => typeof file !== 'string' || !file.trim(),
	(file) => file.includes('\0'),
	(file) => path.isAbsolute(file) || path.win32.isAbsolute(file)
]

function checkRelative(file) {
	if (INVALID.some((test) => test(file))) throw new Error(`Invalid path: ${JSON.stringify(file)}`)
}

/** Throws unless the file may be written: an allowed type, outside any hidden folder. */
function checkWritable(relative) {
	const parts = relative.split(path.sep)
	const hidden = parts.some((part) => part.startsWith('.'))
	const allowed = WRITABLE.test(relative) || relative === 'book.json'
	if (hidden || !allowed) throw new Error(`${relative} cannot be written`)
}

/** Whether `candidate` is strictly inside `root`. */
function isInside(root, candidate) {
	const relative = path.relative(root, candidate)
	return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)
}

/** Throws unless the target, and the real path of whatever part of it exists, are in the root. */
function checkContained(realRoot, target, file) {
	const existing = realExisting(target)
	const contained =
		isInside(realRoot, target) && (existing === realRoot || isInside(realRoot, existing))
	if (!contained) throw new Error(`${file} is outside the book folder`)
}

/**
 * Resolves a book-relative path for reading or (with `write`) writing, and rejects anything that
 * could reach outside the book: absolute paths, `..` escapes, and symlinks (of the file or of
 * any folder above it) leading out. Unlike resolveInside, the file need not exist yet. Writes
 * are further limited to pages, diagrams, images and book.json, never inside hidden folders
 * such as .booksmith or .git.
 *
 * @param {string} root - Book folder
 * @param {string} file - Path relative to the root, `/`-separated
 * @param {{ write?: boolean }} [options] - Whether the path will be written
 * @returns {string} - Absolute path inside the real root
 */
export function resolveInRoot(root, file, { write = false } = {}) {
	checkRelative(file)
	const realRoot = fs.realpathSync(root)
	// Containment is checked just below, on the real path; the resolve itself is intentional.
	// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
	const target = path.resolve(realRoot, file)
	checkContained(realRoot, target, file)
	if (write) checkWritable(path.relative(realRoot, target))
	return target
}
