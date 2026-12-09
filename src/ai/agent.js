/**
 * One agent turn: send the conversation to the model, run the tools it asks for, send the results
 * back, and repeat until it answers without tool calls. Yields events for the chat panel or the
 * CLI. Edits are only drafted (the toolbox records them in a changeset).
 */
import { TOOLS } from './tools.js'

export const MAX_STEPS = 20
const MAX_TOKENS = 8192

/** Runs one tool call, returning its event and its tool_result block. */
async function runTool(block, toolbox) {
	const { content, isError = false } = await toolbox.run(block.name, block.input)
	return {
		event: { type: 'tool', name: block.name, input: block.input, isError },
		result: {
			type: 'tool_result',
			tool_use_id: block.id,
			content,
			...(isError && { is_error: true })
		}
	}
}

/**
 * Walks a reply's blocks in order: text becomes events, tool calls run. Collects tool results.
 *
 * @yields {Object} - Text and tool events
 */
async function* replyEvents(blocks, toolbox, results) {
	for (const block of blocks) {
		if (block.type === 'text' && block.text) yield { type: 'text', text: block.text }
		if (block.type !== 'tool_use') continue
		const { event, result } = await runTool(block, toolbox)
		results.push(result)
		yield event
	}
}

/** Adds a reply's token usage to the turn's. */
function addUsage(usage, reply) {
	usage.input_tokens += reply.usage?.input_tokens ?? 0
	usage.output_tokens += reply.usage?.output_tokens ?? 0
}

const spent = (usage) => usage.input_tokens + usage.output_tokens

/** The model's reply, or `{ error }` when the request failed. */
async function request(client, params) {
	try {
		return await client.createMessage(params)
	} catch (error) {
		return { error: error.message }
	}
}

/** Ends the turn when the model is done or over budget; otherwise queues the tool results. */
function afterReply(reply, results, { messages, budget, usage }) {
	if (reply.stop_reason !== 'tool_use' || !results.length) return { type: 'done', usage }
	messages.push({ role: 'user', content: results })
	if (spent(usage) <= budget) return null
	const reason = `Stopped at the ${budget}-token budget; the draft so far is kept.`
	return { type: 'stopped', reason, usage }
}

/**
 * One model round trip: ask, report the reply, run its tools.
 *
 * @yields {Object} - Text and tool events
 * @returns {Promise<Object|null>} - The turn's final event, or null to continue
 */
async function* runStep({ client, toolbox, system, messages, budget = Infinity }, usage) {
	const reply = await request(client, { system, messages, tools: TOOLS, max_tokens: MAX_TOKENS })
	if (reply.error) return { type: 'error', message: reply.error }
	addUsage(usage, reply)
	messages.push({ role: 'assistant', content: reply.content })
	const results = []
	yield* replyEvents(reply.content, toolbox, results)
	return afterReply(reply, results, { messages, budget, usage })
}

/**
 * Runs one turn of the conversation.
 *
 * @param {Object} options - Turn inputs
 * @param {{ createMessage: Function }} options.client - Messages client
 * @param {{ run: Function }} options.toolbox - Tools for this book and changeset
 * @param {string} options.system - System prompt
 * @param {Array<Object>} options.messages - Conversation so far (extended in place)
 * @param {number} [options.maxSteps] - Most model requests in one turn
 * @param {number} [options.budget] - Most tokens (input + output) in one turn
 * @yields {Object} - `{ type: 'text', text }`, `{ type: 'tool', name, input, isError }`, then one of
 *   `{ type: 'done', usage }`, `{ type: 'stopped', reason, usage }`, `{ type: 'error', message }`
 */
export async function* runTurn(options) {
	const { maxSteps = MAX_STEPS } = options
	const usage = { input_tokens: 0, output_tokens: 0 }
	for (let step = 0; step < maxSteps; step++) {
		const final = yield* runStep(options, usage)
		if (final) {
			yield final
			return
		}
	}
	yield {
		type: 'stopped',
		reason: `Stopped after ${maxSteps} steps; the draft so far is kept.`,
		usage
	}
}
