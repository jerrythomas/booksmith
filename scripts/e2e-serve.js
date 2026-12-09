/**
 * Starts `booksmith serve` for the browser tests on a fresh copy of the design-docs fixture
 * (see e2e/book.js), with chat talking to a fake Muse on <port + 1> (see e2e/fake-muse.js).
 * Usage: node scripts/e2e-serve.js <port>
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { runCLI } from '../src/cli.js'
import { E2E_BOOK, E2E_AUTHOR } from '../e2e/book.js'
import { startFakeMuse, FAKE_KEY } from '../e2e/fake-muse.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const port = process.argv[2] ?? '4373'

fs.rmSync(E2E_BOOK, { recursive: true, force: true })
fs.cpSync(path.join(root, 'spec', 'fixtures', 'design-docs'), E2E_BOOK, { recursive: true })
// browser tests never use a developer's real Muse key or reach Meta: chat talks to a fake Muse
// on the next port, and the book copy (the working folder from here on) has no .env
const fakePort = Number(port) + 1
await startFakeMuse(fakePort)
process.env.MUSE_API_KEY = FAKE_KEY
process.env.META_API_KEY = ''
process.env.MUSE_BASE_URL = `http://127.0.0.1:${fakePort}`
process.chdir(E2E_BOOK)
await runCLI([
	'node',
	'booksmith',
	'serve',
	E2E_BOOK,
	'--port',
	port,
	'--poll',
	'--author',
	E2E_AUTHOR
])
