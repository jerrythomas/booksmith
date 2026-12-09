import { escapeXml } from '../../utils.js'
import { toXhtmlPath } from './xhtml.js'

/**
 * EPUB Table of Contents (TOC) generation
 *
 * This module handles generation of EPUB navigation documents
 */

/**
 * One navigation entry: a link to its page, or (for a section without a page) a heading span,
 * followed by its nested entries.
 *
 * @param {Object} node - Nav node (`title`, optional `path`, `children`)
 * @returns {string} - `<li>` markup
 */
function navItem(node) {
	const title = escapeXml(node.title || node.path)
	const label = node.path
		? `<a href="${escapeXml(toXhtmlPath(node.path))}">${title}</a>`
		: `<span>${title}</span>`
	const children = node.children?.length ? `<ol>${node.children.map(navItem).join('')}</ol>` : ''
	return `<li>${label}${children}</li>`
}

/**
 * Generates the EPUB navigation document (toc.xhtml). It follows the book's nav tree when there
 * is one, otherwise it lists the content items in order.
 *
 * @param {Array<Object>} contents - Packaged content items (`file` already .xhtml, `title`)
 * @param {Array<Object>} [nav] - Book nav tree (source `.md` paths)
 * @returns {string} - XHTML navigation document
 */
export function generateTOC(contents, nav) {
	const entries = Array.isArray(nav)
		? nav.map(navItem)
		: contents.map(
				(item) =>
					`<li><a href="${escapeXml(item.file)}">${escapeXml(item.title ?? item.file)}</a></li>`
			)

	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<!DOCTYPE html>',
		'<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">',
		'<head><title>Table of Contents</title></head><body>',
		'<nav epub:type="toc" id="toc">',
		'<h1>Table of Contents</h1>',
		'<ol>',
		...entries,
		'</ol></nav></body></html>'
	].join('\n')
}

/**
 * Analyzes hierarchical content structure and generates a nested TOC
 *
 * @param {Array<Object>} contents - An array of content objects
 * @param {Object} options - Options for TOC generation
 * @returns {string} - XHTML formatted hierarchical TOC
 */
export function generateHierarchicalTOC(contents, options = {}) {
	// This is a placeholder for future implementation
	// For now, just use the flat TOC
	return generateTOC(contents, options)
}

// No default export needed as we're using named exports
