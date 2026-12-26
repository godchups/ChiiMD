/**
 * @file Small pure helpers shared by plugins and core modules.
 */

/**
 * Pick a random element from a non-empty array.
 *
 * @template T
 * @param {T[]} list - Items to choose from.
 * @returns {T | undefined} A random item, or `undefined` when the list is empty.
 */
export function pickRandom(list) {
	if (!Array.isArray(list) || list.length === 0) return undefined
	return list[Math.floor(Math.random() * list.length)]
}

/**
 * Pick a random integer between `min` and `max` (inclusive).
 *
 * @param {number} min - Lower bound.
 * @param {number} max - Upper bound.
 * @returns {number} A random integer in the requested range.
 */
export function randomInt(min, max) {
	const low = Math.ceil(min)
	const high = Math.floor(max)
	return Math.floor(Math.random() * (high - low + 1)) + low
}

/**
 * Format a byte count into a human-readable size string.
 *
 * @param {number} bytes - Size in bytes.
 * @param {number} [decimals=2] - Maximum decimal places.
 * @returns {string} Formatted size such as `1.5 MB`.
 */
export function formatBytes(bytes, decimals = 2) {
	if (bytes === 0) return '0 Bytes'
	const k = 1024
	const dm = decimals < 0 ? 0 : decimals
	const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
	const i = Math.floor(Math.log(bytes) / Math.log(k))
	return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`
}

/**
 * Capitalize the first character of a string.
 *
 * @param {string} value - Input string.
 * @returns {string} The string with its first character uppercased.
 */
export function capitalize(value) {
	const text = String(value ?? '')
	return text.charAt(0).toUpperCase() + text.slice(1)
}

/**
 * Check whether a value can be parsed as a number.
 *
 * @param {unknown} value - Value to check.
 * @returns {boolean} `true` when `parseInt` yields a valid number.
 */
export function isNumeric(value) {
	if (value === null || value === undefined || value === '') return false
	const parsed = parseInt(String(value), 10)
	return typeof parsed === 'number' && !Number.isNaN(parsed)
}
