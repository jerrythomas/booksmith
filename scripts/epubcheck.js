/**
 * Test helper: fetches the official W3C epubcheck release (pinned version, verified sha256)
 * into .cache/epubcheck and runs it against an EPUB file. Requires Java 11+ on the PATH.
 */
import { createHash } from 'crypto'
import { execFile } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { promisify } from 'util'
import AdmZip from 'adm-zip'

const VERSION = '5.4.0'
const SHA256 = '33350c61038e71dfb3d45a76aed04bf5481e6d5500cb780f6e98db8bbd15a28c'
const URL = `https://github.com/w3c/epubcheck/releases/download/v${VERSION}/epubcheck-${VERSION}.zip`
const CACHE = path.resolve('.cache', 'epubcheck', VERSION)
const JAR = path.join(CACHE, `epubcheck-${VERSION}`, 'epubcheck.jar')

const run = promisify(execFile)

/**
 * Downloads the release archive and checks it against the pinned sha256.
 *
 * @returns {Promise<Buffer>} - Verified zip archive
 */
async function download() {
	const response = await fetch(URL)
	if (!response.ok) throw new Error(`epubcheck download failed: HTTP ${response.status}`)

	const archive = Buffer.from(await response.arrayBuffer())
	const digest = createHash('sha256').update(archive).digest('hex')
	if (digest !== SHA256) {
		throw new Error(`epubcheck ${VERSION} checksum mismatch: expected ${SHA256}, got ${digest}`)
	}
	return archive
}

/**
 * Makes sure the pinned epubcheck jar is available locally.
 *
 * @returns {Promise<string>} - Path to epubcheck.jar
 */
export async function ensureEpubcheck() {
	if (!fs.existsSync(JAR)) {
		new AdmZip(await download()).extractAllTo(CACHE, true)
	}
	return JAR
}

/**
 * Runs epubcheck on an EPUB and returns its messages, split by severity.
 *
 * @param {string} epubPath - EPUB file to check
 * @returns {Promise<{ errors: Array<Object>, warnings: Array<Object> }>} - Error/fatal and warning messages
 */
export async function runEpubcheck(epubPath) {
	const jar = await ensureEpubcheck()
	const reportPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'epubcheck-')), 'report.json')

	// epubcheck exits non-zero when it finds errors; the JSON report is the result either way
	await run('java', ['-jar', jar, epubPath, '--json', reportPath]).catch(() => {})
	const { messages } = JSON.parse(fs.readFileSync(reportPath, 'utf8'))
	fs.rmSync(path.dirname(reportPath), { recursive: true, force: true })

	const summarize = ({ ID, severity, message, locations }) => ({ ID, severity, message, locations })
	return {
		errors: messages.filter((m) => ['ERROR', 'FATAL'].includes(m.severity)).map(summarize),
		warnings: messages.filter((m) => m.severity === 'WARNING').map(summarize)
	}
}
