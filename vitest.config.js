// vitest.config.ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
	test: {
		globals: true,
		include: ['**/*.{spec,spec.svelte}.[jt]s'],

		coverage: {
			reporter: ['text', 'lcov', 'html'],
			all: true,
			include: ['src'],
			exclude: ['spec', 'src/core/types.js']
		}
	}
})
