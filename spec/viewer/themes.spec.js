import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'

/** The custom properties set by the first rule whose selector is exactly `selector`. */
function tokens(css, selector) {
	const start = css.indexOf(`${selector}{`)
	if (start < 0) throw new Error(`no rule for ${selector}`)
	const body = css.slice(start + selector.length + 1, css.indexOf('}', start))
	return Object.fromEntries(
		body
			.split(';')
			.map((declaration) => declaration.split(':'))
			.filter(([name]) => name.startsWith('--'))
			.map(([name, ...value]) => [name, value.join(':')])
	)
}

/** sRGB relative luminance of an `oklch(L% C H)` colour. */
function luminance(value) {
	const [l, c, h] = value
		.match(/oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)/)
		.slice(1)
		.map(Number)
	const a = c * Math.cos((h * Math.PI) / 180)
	const b = c * Math.sin((h * Math.PI) / 180)
	const L = l / 100
	const lms = [
		L + 0.3963377774 * a + 0.2158037573 * b,
		L - 0.1055613458 * a - 0.0638541728 * b,
		L - 0.0894841775 * a - 1.291485548 * b
	].map((x) => x ** 3)
	const rgb = [
		4.0767416621 * lms[0] - 3.3077115913 * lms[1] + 0.2309699292 * lms[2],
		-1.2684380046 * lms[0] + 2.6097574011 * lms[1] - 0.3413193965 * lms[2],
		-0.0041960863 * lms[0] - 0.7034186147 * lms[1] + 1.707614701 * lms[2]
	].map((x) => Math.min(1, Math.max(0, x)))
	return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
}

const contrast = (one, two) => {
	const [light, dark] = [luminance(one), luminance(two)].sort((x, y) => y - x)
	return (light + 0.05) / (dark + 0.05)
}

/** Light, sepia and dark: each theme's tokens, sepia layered over light as in the browser. */
const THEMES = {
	light: (css) => tokens(css, ':root,[data-mode=light]'),
	sepia: (css) => ({
		...tokens(css, ':root,[data-mode=light]'),
		...tokens(css, '[data-skin=sepia]')
	}),
	dark: (css) => tokens(css, '[data-mode=dark]')
}

describe('reading themes', () => {
	let css

	beforeAll(() => {
		css = fs.readFileSync(path.resolve('src', 'assets', 'viewer', 'viewer.css'), 'utf8')
	})

	for (const [name, theme] of Object.entries(THEMES)) {
		it(`keep text readable on the page in ${name}`, () => {
			const t = theme(css)

			// body text (the article uses ink-mute) and headings meet WCAG AA
			expect(contrast(t['--ink'], t['--paper'])).toBeGreaterThanOrEqual(4.5)
			expect(contrast(t['--ink-mute'], t['--paper'])).toBeGreaterThanOrEqual(4.5)
			expect(contrast(t['--primary'], t['--paper'])).toBeGreaterThanOrEqual(4.5)
			// secondary text (captions, the contents list) stays legible
			expect(contrast(t['--ink-faint'], t['--paper'])).toBeGreaterThanOrEqual(3)
		})
	}

	it('give sepia a warm page of its own', () => {
		const paper = tokens(css, '[data-skin=sepia]')['--paper']
		const [, l, c, h] = paper.match(/oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)/).map(Number)

		expect(l).toBeGreaterThan(88)
		expect(c).toBeGreaterThan(0.02)
		expect(h).toBeGreaterThan(50)
		expect(h).toBeLessThan(100)
	})
})
