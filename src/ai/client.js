/**
 * The Muse client: Meta's Model API in the Anthropic Messages format
 * (https://dev.meta.ai/docs/coding-agents). The Messages SDK is pointed at https://api.meta.ai and
 * authenticates with the key as a Bearer token (`authToken`); `apiKey` is set to null so an
 * ANTHROPIC_API_KEY in the environment is never sent to Meta.
 */
import Anthropic from '@anthropic-ai/sdk'

export const MUSE_BASE_URL = 'https://api.meta.ai'
export const DEFAULT_MODEL = 'muse-spark-1.3'
export const MISSING_KEY = 'Set MUSE_API_KEY before running booksmith serve'

/** Raised when AI features are used without MUSE_API_KEY. */
export class MissingKeyError extends Error {
	constructor(message = MISSING_KEY) {
		super(message)
		this.name = 'MissingKeyError'
	}
}

/**
 * A Messages client for Muse.
 *
 * @param {{ apiKey?: string, model?: string, fetch?: Function }} options - The key (from
 *   MUSE_API_KEY), the model, and a fetch implementation (tests)
 * @returns {{ model: string, createMessage: (params: Object) => Promise<Object> }} - Client
 */
export function createMuseClient({ apiKey, model = DEFAULT_MODEL, fetch } = {}) {
	if (!apiKey) throw new MissingKeyError()
	const sdk = new Anthropic({
		baseURL: MUSE_BASE_URL,
		authToken: apiKey,
		apiKey: null,
		maxRetries: 2,
		...(fetch ? { fetch } : {})
	})
	return { model, createMessage: (params) => sdk.messages.create({ model, ...params }) }
}
