import { createBook, validateBook, cleanBook } from './core/book.js'
import { saveBook, loadBook } from './core/io.js'
import { importBook, exportBook } from './formats/index.js'
import { runCLI } from './cli.js'

/**
 * Main API for Booksmith. The `booksmith` command lives in ./bin.js.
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
	exportBook,

	// Command line
	runCLI
}
