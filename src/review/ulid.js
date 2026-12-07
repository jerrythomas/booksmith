const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

let lastTime = -1
let lastRandom = []

/** The 16 random digits (base 32) of a new id. */
const freshRandom = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte % 32)

/** The previous random digits plus one, so ids made in the same millisecond keep their order. */
function increment(digits) {
	const next = [...digits]
	for (let i = next.length - 1; i >= 0; i--) {
		next[i] = (next[i] + 1) % 32
		if (next[i] !== 0) return next
	}
	return freshRandom() // all 80 bits overflowed: astronomically unlikely
}

/**
 * A ULID: 10 characters of millisecond time then 16 random characters, in Crockford base32, so
 * ids sort by creation time. Monotonic: ids made in the same millisecond (by this process) still
 * sort in the order they were made. Works in Node and the browser (Web Crypto).
 *
 * @param {number} [time] - Milliseconds since the epoch
 * @returns {string} - 26-character id
 */
export function ulid(time = Date.now()) {
	let stamp = ''
	for (let rest = time, i = 0; i < 10; i++, rest = Math.floor(rest / 32)) {
		stamp = ALPHABET[rest % 32] + stamp
	}
	lastRandom = time === lastTime ? increment(lastRandom) : freshRandom()
	lastTime = time
	return stamp + lastRandom.map((digit) => ALPHABET[digit]).join('')
}
