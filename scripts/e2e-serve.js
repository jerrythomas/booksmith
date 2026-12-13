/**
 * Starts `booksmith serve` for the browser tests on a fresh copy of the design-docs fixture
 * (see e2e/book.js), with chat talking to a fake Muse on <port + 1> (see e2e/fake-muse.js), and a
 * preview of the emaki story fixture on <port + 2>, of examples/emaki-story on <port + 3> and of the
 * novel fixture on <port + 4>.
 * Usage: node scripts/e2e-serve.js <port>
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { runCLI } from '../src/cli.js'
import { startPreview } from '../src/serve/preview.js'
import { E2E_BOOK, E2E_AUTHOR, E2E_STORY, E2E_EXAMPLE, E2E_NOVEL } from '../e2e/book.js'
import { startFakeMuse, FAKE_KEY } from '../e2e/fake-muse.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const port = process.argv[2] ?? '4373'

fs.rmSync(E2E_BOOK, { recursive: true, force: true })
fs.cpSync(path.join(root, 'spec', 'fixtures', 'design-docs'), E2E_BOOK, { recursive: true })
fs.rmSync(E2E_STORY, { recursive: true, force: true })
fs.cpSync(path.join(root, 'spec', 'fixtures', 'emaki-story'), E2E_STORY, { recursive: true })
fs.rmSync(E2E_EXAMPLE, { recursive: true, force: true })
fs.cpSync(path.join(root, 'examples', 'emaki-story'), E2E_EXAMPLE, { recursive: true })
fs.rmSync(E2E_NOVEL, { recursive: true, force: true })
fs.cpSync(path.join(root, 'spec', 'fixtures', 'novel'), E2E_NOVEL, { recursive: true })
// browser tests never use a developer's real Muse key or reach Meta: chat talks to a fake Muse
// on the next port, and the book copy (the working folder from here on) has no .env
const fakePort = Number(port) + 1
await startFakeMuse(fakePort)
process.env.MUSE_API_KEY = FAKE_KEY
process.env.META_API_KEY = ''
process.env.MUSE_BASE_URL = `http://127.0.0.1:${fakePort}`
await startPreview({ folder: E2E_STORY, port: Number(port) + 2, host: '127.0.0.1' })
await startPreview({ folder: E2E_EXAMPLE, port: Number(port) + 3, host: '127.0.0.1' })
await startPreview({ folder: E2E_NOVEL, port: Number(port) + 4, host: '127.0.0.1' })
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
