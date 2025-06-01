#!/usr/bin/env node

import path from 'path'
import { fileURLToPath } from 'url'

import { createBook, validateBook, cleanBook } from './core/book.js'
import { saveBook, loadBook } from './core/io.js'
import { importBook, exportBook } from './formats/index.js'

const __filename = fileURLToPath(import.meta.url)
// const __dirname = path.dirname(__filename)

/**
 * Main API for Booksmith
 */
export {
	// Core functionality
	createBook,
	saveBook,
	loadBook,
	validateBook,
	cleanBook,

	// Format conversion
	importBook,
	exportBook
}

// If this script is run directly, execute CLI
if (import.meta.url === `file://${process.argv[1]}`) {
	const { runCLI } = await import('./cli.js')
	runCLI(process.argv)
}
