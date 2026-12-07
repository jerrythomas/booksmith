import os from 'os'
import path from 'path'

/**
 * The book the browser tests read and annotate: a fresh copy of the design-docs fixture made by
 * scripts/e2e-serve.js before the preview starts, so tests never write into the repository.
 */
export const E2E_BOOK = path.join(os.tmpdir(), 'booksmith-e2e-book')
export const E2E_AUTHOR = 'E2E Reviewer'
