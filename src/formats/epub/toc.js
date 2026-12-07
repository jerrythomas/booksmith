import { escapeXml } from '../../utils.js'

/**
 * EPUB Table of Contents (TOC) generation
 *
 * This module handles generation of EPUB navigation documents
 */

/**
 * Generates a Table of Contents (TOC) document as XHTML.
 *
 * @param {Array<Object>} contents - An array of content objects with `file` and `title` properties.
 * @returns {string} - XHTML formatted TOC.
 */
export function generateTOC(contents) {
	const header = [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<!DOCTYPE html>',
		'<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">',
		'<head><title>Table of Contents</title></head><body>',
		'<nav epub:type="toc" id="toc">',
		'<h1>Table of Contents</h1>',
		'<ol>'
	].join('\n')

	const footer = `</ol></nav></body></html>`

	const items = contents
		.map((item) => {
			return `<li><a href="${escapeXml(item.file)}">${escapeXml(item.title ?? item.file)}</a></li>`
		})
		.join('\n')

	return `${header}\n${items}\n${footer}`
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
