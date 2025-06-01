#!/usr/bin/env node
/* eslint-disable no-console */

import sade from 'sade'
import path from 'path'
import fs from 'fs/promises'
import { fileURLToPath } from 'url'
import pkg from '../package.json' with { type: 'json' }

import { createBook, validateBook, cleanBook } from './core/book.js'
import { saveBook, loadBook } from './core/io.js'
import { importBook, exportBook, getSupportedFormats } from './formats/index.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

/**
 * Run the Booksmith CLI
 *
 * @param {string[]} args - Command line arguments
 */
export async function runCLI(args) {
	const prog = sade('booksmith')

	prog.version(pkg.version)

	prog
		.command('init')
		.option('-f, --folder', 'Folder to initialize the project in', '.')
		.describe('Initialize a new book project')
		.action(async (opts) => {
			try {
				const fullPath = path.resolve(opts.folder)
				const book = createBook()
				await saveBook(book, fullPath)
				console.log(`Initialized new book project in ${fullPath}`)
			} catch (error) {
				console.error(`Error: ${error.message}`)
				process.exit(1)
			}
		})

	prog
		.command('import')
		.option('-s, --source', 'Source file to import')
		.option('-o, --output', 'Output directory', './book')
		.option('-f, --format', 'Source format (auto-detected if not specified)')
		.describe('Import a book from a supported format')
		.example('import -s mybook.epub -o ./my-book')
		.action(async (opts) => {
			try {
				console.log(`Importing ${opts.source}...`)
				const book = await importBook(opts.source, {
					format: opts.format
				})
				await saveBook(book, opts.output)
				console.log(`Book imported to ${opts.output}`)
			} catch (error) {
				console.error(`Error: ${error.message}`)
				process.exit(1)
			}
		})

	prog
		.command('export')
		.option('-s, --source', 'Source directory', '.')
		.option('-o, --output', 'Output file')
		.option('-f, --format', 'Output format')
		.describe('Export a book to a supported format')
		.example('export -s ./my-book -o mybook.epub')
		.action(async (opts) => {
			try {
				if (!opts.output && !opts.format) {
					throw new Error('Either output file or format must be specified')
				}

				const format = opts.format || path.extname(opts.output).substring(1)
				const outputPath = opts.output || `${path.basename(opts.source)}.${format}`

				console.log(`Exporting book to ${outputPath}...`)
				const book = await loadBook(opts.source)
				await exportBook(book, outputPath, { format })
				console.log(`Book exported to ${outputPath}`)
			} catch (error) {
				console.error(`Error: ${error.message}`)
				process.exit(1)
			}
		})

	prog
		.command('validate')
		.option('-s, --source', 'Source directory', '.')
		.describe('Validate a book')
		.action(async (opts) => {
			try {
				const book = await loadBook(opts.source)
				const results = validateBook(book)

				if (results.isValid) {
					console.log('Book is valid!')
				} else {
					console.log('Book validation failed:')
					results.issues.forEach((issue) => {
						console.log(`- ${issue.message}`)
					})
				}

				if (results.warnings.length > 0) {
					console.log('\nWarnings:')
					results.warnings.forEach((warning) => {
						console.log(`- ${warning.message}`)
					})
				}
			} catch (error) {
				console.error(`Error: ${error.message}`)
				process.exit(1)
			}
		})

	prog
		.command('clean')
		.option('-s, --source', 'Source directory', '.')
		.option('-o, --output', 'Output directory')
		.describe('Clean a book')
		.action(async (opts) => {
			try {
				const book = await loadBook(opts.source)
				const cleanedBook = cleanBook(book)

				if (opts.output) {
					await saveBook(cleanedBook, opts.output)
					console.log(`Cleaned book saved to ${opts.output}`)
				} else {
					await saveBook(cleanedBook, opts.source)
					console.log(`Book cleaned in place at ${opts.source}`)
				}
			} catch (error) {
				console.error(`Error: ${error.message}`)
				process.exit(1)
			}
		})

	prog
		.command('formats')
		.describe('List supported formats')
		.action(() => {
			const importFormats = getSupportedFormats('import')
			const exportFormats = getSupportedFormats('export')

			console.log('Supported formats:')
			console.log('  Import:', importFormats.join(', '))
			console.log('  Export:', exportFormats.join(', '))
		})

	prog.parse(args)
}

// If this script is run directly, execute CLI
if (import.meta.url === `file://${process.argv[1]}`) {
	runCLI(process.argv)
}
