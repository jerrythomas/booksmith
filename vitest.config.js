import { defineConfig } from 'vitest/config'

export default defineConfig({
	test: {
		globals: true,
		include: ['**/*.{spec,spec.svelte}.[jt]s'],

		coverage: {
			reporter: ['text', 'lcov', 'html'],
			include: ['src/**/*.js'],
			exclude: ['src/core/types.js']
		}
	}
})
