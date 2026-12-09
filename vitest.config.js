import { defineConfig } from 'vitest/config'

export default defineConfig({
	test: {
		globals: true,
		// rebuilds src/assets/viewer before every run so specs never use a stale viewer
		globalSetup: ['scripts/vitest-setup.js'],
		include: ['**/*.{spec,spec.svelte}.[jt]s'],

		coverage: {
			reporter: ['text', 'lcov', 'html'],
			include: ['src/**/*.js'],
			exclude: ['src/core/types.js', 'src/assets/viewer/**']
		}
	}
})
