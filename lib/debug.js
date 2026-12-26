import chalk from 'chalk';
import { inspect } from 'util';

const FALSE_VALUES = new Set(['', '0', 'false', 'off', 'no', 'none']);

/**
 * Parse a debug flag value into a boolean.
 *
 * Accepts booleans, numbers, and common string values such as
 * `true`, `1`, `on`, `yes`, or `*`. An empty string, `0`, `false`, `off`,
 * `no`, and `none` are treated as disabled.
 *
 * @param {unknown} value - Value to interpret as a debug flag.
 * @returns {boolean} `true` when debug mode should be enabled.
 */
export function parseDebugFlag(value) {
	if (typeof value === 'boolean') return value;
	if (typeof value === 'number') return value !== 0;
	if (value == null) return false;
	const normalized = String(value).trim().toLowerCase();
	return !FALSE_VALUES.has(normalized);
}

/**
 * Resolve whether debug mode is active.
 *
 * Debug mode can be enabled through `global.debug`, the `DEBUG` or
 * `KYOO_DEBUG` environment variables, or the `--debug` CLI flag.
 *
 * @returns {boolean} `true` when debug logging is enabled.
 */
export function isDebugEnabled() {
	if (typeof globalThis !== 'undefined' && parseDebugFlag(globalThis.debug)) return true;
	if (parseDebugFlag(process.env.DEBUG)) return true;
	if (parseDebugFlag(process.env.KYOO_DEBUG)) return true;
	if (process.argv.includes('--debug')) return true;
	return false;
}

/**
 * Format any value as a complete, expandable string for debug output.
 *
 * Unlike the default `console.log` inspection, this prints the full depth of
 * nested messages, unlimited array items, and unlimited string length.
 *
 * @param {unknown} value - Value to inspect.
 * @param {{ depth?: number | null, colors?: boolean }} [options={}] - Inspect overrides.
 * @returns {string} Human-readable representation of the value.
 */
export function formatRaw(value, options = {}) {
	return inspect(value, {
		depth: options.depth === undefined ? null : options.depth,
		colors: options.colors ?? false,
		compact: false,
		breakLength: 120,
		maxArrayLength: null,
		maxStringLength: null,
	});
}

/**
 * Log a debug message when debug mode is enabled.
 *
 * Non-string arguments are formatted with {@link formatRaw} so raw Baileys
 * messages and events are printed in full.
 *
 * @param {string} scope - Short label describing where the log came from.
 * @param {...unknown} args - Message parts or raw objects to log.
 * @returns {boolean} `true` when the log was printed, `false` when debug mode is off.
 */
export function debugLog(scope, ...args) {
	if (!isDebugEnabled()) return false;
	const timestamp = new Date().toISOString();
	const parts = args.map((arg) => (typeof arg === 'string' ? arg : formatRaw(arg)));
	console.log(chalk.bold.bgRgb(66, 167, 245)('DEBUG'), `[${chalk.white(timestamp)}]`, chalk.cyan(`[${scope}]`), ...parts);
	return true;
}

/**
 * Log a raw Baileys event payload in debug mode.
 *
 * @param {string} event - Baileys event name, for example `messages.upsert`.
 * @param {unknown} payload - Raw event payload.
 * @returns {boolean} `true` when the log was printed, `false` when debug mode is off.
 */
export function debugEvent(event, payload) {
	return debugLog(`event:${event}`, formatRaw(payload));
}

/**
 * Create a logger whose `debug` method is gated by debug mode.
 *
 * @param {string} scope - Short label included in every log line.
 * @returns {{ debug: (...args: unknown[]) => boolean }} Scoped debug logger.
 */
export function createDebugLogger(scope) {
	return {
		debug: (...args) => debugLog(scope, ...args),
	};
}
