const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

/**
 * A ULID: 10 characters of millisecond time then 16 random characters, in Crockford base32,
 * so ids sort by creation time. Works in Node and the browser (Web Crypto).
 *
 * @param {number} [time] - Milliseconds since the epoch
 * @returns {string} - 26-character id
 */
export function ulid(time = Date.now()) {
	let stamp = ''
	for (let rest = time, i = 0; i < 10; i++, rest = Math.floor(rest / 32)) {
		stamp = ALPHABET[rest % 32] + stamp
	}
	const random = crypto.getRandomValues(new Uint8Array(16))
	return stamp + Array.from(random, (byte) => ALPHABET[byte % 32]).join('')
}
