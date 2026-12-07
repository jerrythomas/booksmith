import { defineConfig, devices } from '@playwright/test'

const PORT = 4373

/**
 * Browser tests run against the real `booksmith serve` on a fresh copy of the design-docs fixture
 * (scripts/e2e-serve.js), after a fresh viewer build, so they exercise the server, the live-reload
 * channel, the annotation API and the shipped bundle without writing into the repository.
 */
export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.e2e.js',
	// one worker: every test shares one preview and one book folder (annotations, edits)
	fullyParallel: false,
	workers: 1,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? 'github' : 'list',
	use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'retain-on-failure' },
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	webServer: {
		command: `node scripts/build-viewer.js && node scripts/e2e-serve.js ${PORT}`,
		url: `http://127.0.0.1:${PORT}/`,
		reuseExistingServer: false,
		timeout: 60_000
	}
})
