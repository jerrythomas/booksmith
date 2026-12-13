import os from 'os'
import path from 'path'

/**
 * The book the browser tests read and annotate: a fresh copy of the design-docs fixture made by
 * scripts/e2e-serve.js before the preview starts, so tests never write into the repository.
 */
export const E2E_BOOK = path.join(os.tmpdir(), 'booksmith-e2e-book')
export const E2E_AUTHOR = 'E2E Reviewer'

/**
 * The emaki story the browser tests walk through (a copy of spec/fixtures/emaki-story), served
 * by scripts/e2e-serve.js on its own port, two above the main preview.
 */
export const E2E_STORY = path.join(os.tmpdir(), 'booksmith-e2e-story')
export const STORY_URL = 'http://127.0.0.1:4375'

/** The sample story in examples/emaki-story, copied and served on the port after the story's. */
export const E2E_EXAMPLE = path.join(os.tmpdir(), 'booksmith-e2e-example')
export const EXAMPLE_URL = 'http://127.0.0.1:4376'

/** A three-chapter novel (spec/fixtures/novel) for the paged layouts, served on the next port. */
export const E2E_NOVEL = path.join(os.tmpdir(), 'booksmith-e2e-novel')
export const NOVEL_URL = 'http://127.0.0.1:4377'
