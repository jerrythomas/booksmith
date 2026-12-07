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
