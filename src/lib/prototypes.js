import util from 'util'
import { fileTypeFromBuffer } from 'file-type'
import { jidDecode } from 'baileys'

/**
 * Check whether the bound string or number parses as an integer.
 *
 * @this {string | number}
 * @returns {boolean} `true` when `parseInt` produces a valid number.
 */
function isNumber() {
	const int = parseInt(this)
	return typeof int === 'number' && !isNaN(int)
}

/**
 * Pick a random element from an array/string or a random integer below a number.
 *
 * @this {number | string | any[]}
 * @returns {any} A random member or integer.
 */
function getRandom() {
	if (Array.isArray(this) || typeof this === 'string' || this instanceof String) {
		return this[Math.floor(Math.random() * this.length)]
	}
	return Math.floor(Math.random() * this)
}

/**
 * Return the output paired with the first input deeply equal to `check`.
 *
 * @param {any} check - Value to compare against each input.
 * @param {any[]} inp - Candidate inputs.
 * @param {any[]} out - Outputs matching `inp` by index.
 * @returns {any | null} The matching output, or `null` when nothing matches.
 * @throws {Error} When `inp` and `out` have different lengths.
 */
export function logic(check, inp, out) {
	if (inp.length !== out.length) throw new Error('Input and Output must have same length')
	for (const i in inp) if (util.isDeepStrictEqual(check, inp[i])) return out[i]
	return null
}

/**
 * Install legacy prototype helpers used by plugins and Baileys utilities.
 *
 * Adds Buffer/ArrayBuffer conversions, file-type detection, string/JID helpers,
 * and duration formatting.
 *
 * @returns {void}
 */
export function protoType() {
	/**
	 * Convert this Buffer into an ArrayBuffer by copying its bytes.
	 *
	 * @this {Buffer}
	 * @returns {ArrayBuffer}
	 */
	Buffer.prototype.toArrayBuffer = function toArrayBufferV2() {
		const ab = new ArrayBuffer(this.length)
		const view = new Uint8Array(ab)
		for (let i = 0; i < this.length; ++i) {
			view[i] = this[i]
		}
		return ab
	}
	/**
	 * Convert this Buffer into an ArrayBuffer view without copying.
	 *
	 * @this {Buffer}
	 * @returns {ArrayBuffer}
	 */
	Buffer.prototype.toArrayBufferV2 = function toArrayBuffer() {
		return this.buffer.slice(this.byteOffset, this.byteOffset + this.byteLength)
	}
	/**
	 * Convert this ArrayBuffer into a Buffer.
	 *
	 * @this {ArrayBuffer}
	 * @returns {Buffer}
	 */
	ArrayBuffer.prototype.toBuffer = function toBuffer() {
		return Buffer.from(new Uint8Array(this))
	}
	/**
	 * Detect the file type from the bytes of this Uint8Array, ArrayBuffer, or Buffer.
	 *
	 * @this {Uint8Array | ArrayBuffer | Buffer}
	 * @returns {Promise<import('file-type').FileTypeResult | undefined>}
	 */
	Uint8Array.prototype.getFileType =
		ArrayBuffer.prototype.getFileType =
		Buffer.prototype.getFileType =
			async function getFileType() {
				return await fileTypeFromBuffer(this)
			}
	/**
	 * Check whether this string or number parses as an integer.
	 *
	 * @this {string | number}
	 * @returns {boolean}
	 */
	String.prototype.isNumber = Number.prototype.isNumber = isNumber
	/**
	 * Capitalize the first character of this string.
	 *
	 * @this {string}
	 * @returns {string}
	 */
	String.prototype.capitalize = function capitalize() {
		return this.charAt(0).toUpperCase() + this.slice(1, this.length)
	}
	/**
	 * Capitalize the first character of every space-separated word.
	 *
	 * @this {string}
	 * @returns {string}
	 */
	String.prototype.capitalizeV2 = function capitalizeV2() {
		const str = this.split(' ')
		return str.map((v) => v.capitalize()).join(' ')
	}
	/**
	 * Strip the device suffix from this JID and trim surrounding whitespace.
	 *
	 * @this {string}
	 * @returns {string}
	 */
	String.prototype.decodeJid = function decodeJid() {
		if (/:\d+@/gi.test(this)) {
			const decode = jidDecode(this) || {}
			return ((decode.user && decode.server && decode.user + '@' + decode.server) || this).trim()
		} else return this.trim()
	}
	/**
	 * Format this millisecond duration as a readable days/hours/minutes/seconds string.
	 *
	 * @this {number}
	 * @returns {string}
	 */
	Number.prototype.toTimeString = function toTimeString() {
		const seconds = Math.floor((this / 1000) % 60)
		const minutes = Math.floor((this / (60 * 1000)) % 60)
		const hours = Math.floor((this / (60 * 60 * 1000)) % 24)
		const days = Math.floor(this / (24 * 60 * 60 * 1000))
		return ((days ? `${days} days ` : '') + (hours ? `${hours} hours ` : '') + (minutes ? `${minutes} minutes ` : '') + (seconds ? `${seconds} seconds` : '')).trim()
	}
	/**
	 * Pick a random element from this string/array or a random integer below this number.
	 *
	 * @this {number | string | any[]}
	 * @returns {any}
	 */
	Number.prototype.getRandom = String.prototype.getRandom = Array.prototype.getRandom = getRandom
}
