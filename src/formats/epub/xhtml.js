import { escapeXml } from '../../utils.js'

const MARKDOWN_EXTENSION = /\.(md|markdown)$/i

/**
 * Maps a Markdown content path to the path of its packaged XHTML document.
 *
 * @param {string} file - Content path, e.g. `contents/01-preface.md`
 * @returns {string} - XHTML path, e.g. `contents/01-preface.xhtml`
 */
export function toXhtmlPath(file) {
	return file.replace(MARKDOWN_EXTENSION, '.xhtml')
}

/**
 * Wraps rendered XHTML body content in a standalone EPUB content document.
 *
 * @param {{ title?: string, language?: string, body: string, styles?: string[] }} page - Title,
 *   language, the body markup produced by the renderer's EPUB target, and the stylesheets to
 *   link (paths relative to the document)
 * @returns {string} - Serialized XHTML document
 */
export function xhtmlDocument({ title, language = 'en', body, styles = [] }) {
	const lang = escapeXml(language)
	const links = styles.map(
		(href) => `<link rel="stylesheet" type="text/css" href="${escapeXml(href)}"/>`
	)
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<!DOCTYPE html>',
		`<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${lang}" xml:lang="${lang}">`,
		`<head><meta charset="utf-8"/><title>${escapeXml(title ?? '')}</title>${links.join('')}</head>`,
		`<body>${body}</body>`,
		'</html>',
		''
	].join('\n')
}
