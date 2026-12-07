import { defineConfig, devices } from '@playwright/test'

const PORT = 4373

/**
 * Browser tests run against the real `booksmith serve` on the design-docs fixture, after a fresh
 * viewer build, so they exercise the server, the live-reload channel and the shipped bundle.
 */
export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.e2e.js',
	fullyParallel: false,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? 'github' : 'list',
	use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'retain-on-failure' },
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	webServer: {
		command: `node scripts/build-viewer.js && node src/bin.js serve spec/fixtures/design-docs --port ${PORT} --poll`,
		url: `http://127.0.0.1:${PORT}/`,
		reuseExistingServer: false,
		timeout: 60_000
	}
})
