/* eslint-disable no-console */

import sade from 'sade'
import fs from 'fs'
import path from 'path'
import pkg from '../package.json' with { type: 'json' }

import { createBook, validateBook, cleanBook } from './core/book.js'
import { saveBook, loadBook } from './core/io.js'
import { importBook, writeImportedBook, exportBook, getSupportedFormats } from './formats/index.js'
import { startPreview, remoteHostWarning } from './serve/preview.js'
import { resolveAuthor, gitUserName } from './review/author.js'
import { exportPacket, listAnnotations } from './review/commands.js'
import { listChanges, showChange, undoChange } from './changes/commands.js'
import { runAiCommand } from './ai/command.js'
import { aiConfig } from './ai/config.js'
import { MISSING_KEY } from './ai/client.js'

/**
 * Initializes a new book project.
 *
 * @param {{ folder: string }} opts - CLI options
 */
async function init(opts) {
	// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- CLI argument: the user picks their own folder
	const fullPath = path.resolve(opts.folder)
	await saveBook(createBook(), fullPath)
	console.log(`Initialized new book project in ${fullPath}`)
}

/**
 * Imports a book from a supported format into a book folder.
 *
 * @param {{ source: string, output: string, format?: string, force?: boolean, styles?: boolean }}
 *   opts - CLI options; `force` imports into a folder that already has files, `styles` lists the
 *   book's stylesheets in config.styles
 */
async function importCommand(opts) {
	const book = await importBook(opts.source, { format: opts.format, styles: Boolean(opts.styles) })
	await writeImportedBook(book, opts.output, { force: Boolean(opts.force) })
	for (const warning of book.warnings ?? []) console.warn(`Warning: ${warning}`)
	console.log(`Imported ${book.metadata.title} (${book.contents.length} pages) to ${opts.output}`)
}

/**
 * Builds a book folder into an EPUB and/or a reading site. Validation warnings such as broken
 * links are printed but do not fail the build.
 *
 * @param {string} folder - Book folder
 * @param {{ epub?: string, site?: string }} opts - CLI options
 */
async function build(folder, opts) {
	if (!opts.epub && !opts.site) {
		throw new Error('Nothing to build: pass --epub <file> and/or --site <dir>')
	}

	const book = await loadBook(folder)
	validateBook(book).warnings.forEach((warning) => console.warn(`Warning: ${warning.message}`))
	if (opts.epub) {
		await exportBook(book, opts.epub, { format: 'epub' })
		console.log(`Built ${opts.epub}`)
	}
	if (opts.site) {
		const onWarning = (message) => console.warn(`Warning: ${message}`)
		await exportBook(book, opts.site, { format: 'site', onWarning })
		console.log(`Built site in ${opts.site}`)
	}
}

/**
 * Serves a live preview of a book folder until interrupted.
 *
 * @param {string} folder - Book folder
 * @param {{ port: number, host: string, poll?: boolean, author?: string, model?: string }} opts -
 *   CLI options; chat uses MUSE_API_KEY (environment or .env)
 */
async function serve(folder, opts) {
	const book = await loadBook(folder)
	const ai = aiConfig({ model: opts.model })
	const preview = await startPreview({
		folder,
		port: Number(opts.port),
		host: opts.host,
		poll: Boolean(opts.poll),
		author: resolveAuthor({ flag: opts.author, git: () => gitUserName(folder) }),
		ai,
		onError: (error) => console.error(`Error: annotation request failed: ${error.message}`),
		onWarning: (message) => console.warn(`Warning: ${message}`)
	})
	const warning = remoteHostWarning(opts.host)
	if (warning) console.warn(warning)
	console.log(`Serving ${book.metadata.title} at ${preview.url} (Ctrl-C to stop)`)
	console.log(ai.apiKey ? `Chat: Muse (${ai.model})` : `Chat is off: ${MISSING_KEY}`)

	process.once('SIGINT', async () => {
		await preview.close()
		process.exit(0)
	})
}

/**
 * Exports a book folder to a supported format.
 *
 * @param {{ source: string, output?: string, format?: string }} opts - CLI options
 */
async function exportCommand(opts) {
	if (!opts.output && !opts.format) {
		throw new Error('Either output file or format must be specified')
	}

	const format = opts.format || path.extname(opts.output).substring(1)
	// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- CLI argument: the user picks their own folder
	const outputPath = opts.output || `${path.basename(path.resolve(opts.source))}.${format}`

	console.log(`Exporting book to ${outputPath}...`)
	const book = await loadBook(opts.source)
	await exportBook(book, outputPath, { format })
	console.log(`Book exported to ${outputPath}`)
}

/**
 * Prints a list of validation messages under a heading.
 *
 * @param {string} heading - Heading line
 * @param {Array<{ message: string }>} items - Issues or warnings
 */
function printList(heading, items) {
	console.log(heading)
	items.forEach((item) => console.log(`- ${item.message}`))
}

/**
 * Validates a book folder and reports issues. Exits non-zero when the book is invalid.
 *
 * @param {{ source: string }} opts - CLI options
 */
async function validate(opts) {
	const results = validateBook(await loadBook(opts.source))

	if (results.warnings.length > 0) printList('Warnings:', results.warnings)
	if (!results.isValid) {
		printList('Book validation failed:', results.issues)
		throw new Error(`${results.issues.length} validation issue(s) found`)
	}
	console.log('Book is valid!')
}

/**
 * Cleans a book folder, in place or into a new folder.
 *
 * @param {{ source: string, output?: string }} opts - CLI options
 */
async function clean(opts) {
	const target = opts.output ?? opts.source
	await saveBook(cleanBook(await loadBook(opts.source)), target)
	console.log(
		opts.output ? `Cleaned book saved to ${target}` : `Book cleaned in place at ${target}`
	)
}

/**
 * Lists the formats available for import and export.
 */
function formats() {
	console.log('Supported formats:')
	console.log('  Import:', getSupportedFormats('import').join(', '))
	console.log('  Export:', getSupportedFormats('export').join(', '))
}

/**
 * Registers `booksmith import`.
 *
 * @param {import('sade').Sade} prog - Program to extend
 */
function registerImportCommand(prog) {
	prog
		.command('import')
		.option('-s, --source', 'Source file to import')
		.option('-o, --output', 'Output directory', './book')
		.option('-f, --format', 'Source format (auto-detected if not specified)')
		.option('--force', 'Import into a folder that already has files')
		.option('--styles', "Use the book's own stylesheets in the EPUB and site (config.styles)")
		.describe('Import a book from a supported format (EPUB 2 or 3)')
		.example('import -s mybook.epub -o ./my-book')
		.action(importCommand)
}

/**
 * Registers the commands that create or convert books.
 *
 * @param {import('sade').Sade} prog - Program to extend
 */
function registerConversionCommands(prog) {
	prog
		.command('build [folder]')
		.option('--epub', 'EPUB file to write')
		.option('--site', 'Folder to write the reading site to')
		.describe('Build a folder of Markdown into an EPUB and/or a reading site')
		.example('build ./docs --epub docs.epub --site ./site')
		.action(build)

	prog
		.command('init')
		.option('-f, --folder', 'Folder to initialize the project in', '.')
		.describe('Initialize a new book project')
		.action(init)

	prog
		.command('export')
		.option('-s, --source', 'Source directory', '.')
		.option('-o, --output', 'Output file')
		.option('-f, --format', 'Output format')
		.describe('Export a book to a supported format')
		.example('export -s ./my-book -o mybook.epub')
		.action(exportCommand)
}

/**
 * Registers the live preview command.
 *
 * @param {import('sade').Sade} prog - Program to extend
 */
function registerPreviewCommands(prog) {
	prog
		.command('serve [folder]')
		.option('--port', 'Port to listen on', 4321)
		.option('--host', 'Interface to bind (loopback by default)', '127.0.0.1')
		.option('--poll', 'Watch by polling (network drives, containers)')
		.option('--author', 'Name on annotations (default: BOOKSMITH_AUTHOR, then git user.name)')
		.option('--model', 'Muse model for chat (default muse-spark-1.3, or BOOKSMITH_MODEL)')
		.describe('Preview a book in the browser, rebuilding as files change')
		.example('serve ./docs --port 4321')
		.action(serve)
}

/**
 * Registers the commands that inspect or tidy an existing book.
 *
 * @param {import('sade').Sade} prog - Program to extend
 */
function registerMaintenanceCommands(prog) {
	prog
		.command('validate')
		.option('-s, --source', 'Source directory', '.')
		.describe('Validate a book')
		.action(validate)

	prog
		.command('clean')
		.option('-s, --source', 'Source directory', '.')
		.option('-o, --output', 'Output directory')
		.describe('Clean a book')
		.action(clean)

	prog.command('formats').describe('List supported formats').action(formats)
}

/**
 * Writes the review packet to a file or stdout.
 *
 * @param {string} [folder] - Book folder (default .)
 * @param {{ status?: string, format?: string, output?: string }} opts - CLI options
 */
async function reviewExport(folder = '.', opts) {
	const { text, count } = await exportPacket(folder, { status: opts.status, format: opts.format })
	if (opts.output) {
		fs.writeFileSync(opts.output, text)
		console.log(`Wrote the review packet (${count} annotations) to ${opts.output}`)
	} else {
		console.log(text.replace(/\n$/, ''))
	}
}

/**
 * Prints one line per annotation and the totals.
 *
 * @param {string} [folder] - Book folder (default .)
 */
async function reviewList(folder = '.') {
	for (const line of await listAnnotations(folder)) console.log(line)
}

/**
 * Registers the commands that inspect and undo changesets.
 *
 * @param {import('sade').Sade} prog - Program to extend
 */
function registerChangeCommands(prog) {
	const print = (lines) => lines.forEach((line) => console.log(line))
	prog
		.command('changes list [folder]')
		.describe('List changesets (drafted and saved edits)')
		.action((folder = '.') => print(listChanges(folder)))
	prog
		.command('changes show <id> [folder]')
		.describe('Show a changeset and each of its edits')
		.action((id, folder = '.') => print(showChange(folder, id)))
	prog
		.command('changes undo <id> [folder]')
		.describe('Undo a saved changeset, restoring the files it changed')
		.action((id, folder = '.') => console.log(undoChange(folder, id)))
}

/**
 * Registers `booksmith ai`.
 *
 * @param {import('sade').Sade} prog - Program to extend
 */
function registerAiCommand(prog) {
	prog
		.command('ai <instruction>')
		.option('--folder', 'Book folder', '.')
		.option('--review-packet', 'Attach a JSON review packet (from review export --format json)')
		.option('--yes', 'Save the changeset instead of leaving a draft to review')
		.option('--git', 'With --yes, commit the saved files')
		.option('--model', 'Muse model (default muse-spark-1.3, or BOOKSMITH_MODEL)')
		.option('--author', 'Name on annotations resolved by the save')
		.describe('Ask Muse to edit the book; drafts a changeset for review (needs MUSE_API_KEY)')
		.example('ai "Address the open review comments" --review-packet review.json')
		.action((instruction, opts) =>
			runAiCommand(
				instruction,
				{
					folder: opts.folder,
					reviewPacket: opts['review-packet'],
					yes: Boolean(opts.yes),
					git: Boolean(opts.git),
					model: opts.model,
					author: opts.author
				},
				{ log: (line) => console.log(line) }
			)
		)
}

/**
 * Registers the review commands.
 *
 * @param {import('sade').Sade} prog - Program to extend
 */
function registerReviewCommands(prog) {
	prog
		.command('review export [folder]')
		.option('--status', 'Only annotations with this status (open, resolved, wontfix)')
		.option('--format', 'md or json', 'md')
		.option('--output', 'Write to this file instead of stdout')
		.describe('Write the review packet: annotations grouped by page and section')
		.example('review export ./docs --status open --format json')
		.action(reviewExport)

	prog
		.command('review list [folder]')
		.describe('List annotations and their status')
		.action(reviewList)
}

/**
 * Builds the command-line program.
 *
 * @returns {import('sade').Sade} - Configured sade program
 */
function createProgram() {
	const prog = sade('booksmith').version(pkg.version)
	registerConversionCommands(prog)
	registerImportCommand(prog)
	registerPreviewCommands(prog)
	registerMaintenanceCommands(prog)
	registerReviewCommands(prog)
	registerChangeCommands(prog)
	registerAiCommand(prog)
	return prog
}

/**
 * Runs the booksmith CLI in-process.
 *
 * @param {string[]} argv - Arguments in process.argv form (`['node', 'booksmith', ...]`)
 * @returns {Promise<number>} - Exit code: 0 on success, 1 on failure (also set on process.exitCode)
 */
export async function runCLI(argv) {
	const command = createProgram().parse(argv, { lazy: true })
	if (!command) return 0 // --help or --version was printed

	try {
		await command.handler(...command.args)
		return 0
	} catch (error) {
		console.error(`Error: ${error.message}`)
		process.exitCode = 1
		return 1
	}
}
