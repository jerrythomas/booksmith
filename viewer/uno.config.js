import { defineConfig } from 'unocss'
import { presetRokkit } from '@rokkit/unocss'
import rokkit from './rokkit.config.js'

export default defineConfig({
	presets: [presetRokkit(rokkit)]
})
