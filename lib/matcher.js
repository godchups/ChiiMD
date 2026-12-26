/**
 * Pure helpers for matching plugin prefixes and commands.
 * Separated from the handler so they are easy to test and reuse.
 */

/**
 * Escape regex special characters.
 * @param {string} str
 */
export function escapeRegExp(str) {
	return String(str).replace(/[|\\{}()[\]^$+*?.]/g, '\\$&');
}

/**
 * Find the prefix that matches the message text.
 *
 * Supports three prefix forms as in the legacy contract:
 * - RegExp
 * - Array<string | RegExp>
 * - string
 *
 * @param {RegExp | Array<string | RegExp> | string | undefined} prefix
 * @param {string} text
 * @returns {[RegExpExecArray | null, RegExp]}
 */
export function findPrefixMatch(prefix, text = '') {
	if (prefix instanceof RegExp) {
		return [prefix.exec(text), prefix];
	}

	if (Array.isArray(prefix)) {
		for (const item of prefix) {
			const regex = item instanceof RegExp ? item : new RegExp(escapeRegExp(item));
			const match = regex.exec(text);
			if (match) return [match, regex];
		}
		return [null, new RegExp()];
	}

	if (typeof prefix === 'string') {
		const regex = new RegExp(escapeRegExp(prefix));
		return [regex.exec(text), regex];
	}

	return [null, new RegExp()];
}

/**
 * Split a message into a command and arguments.
 *
 * @param {string} text
 * @param {[RegExpExecArray | null, RegExp]} match
 * @returns {{ usedPrefix: string, noPrefix: string, command: string, args: string[], _args: string[], text: string } | null}
 */
export function parseCommand(text, match) {
	const usedPrefix = (match?.[0] || '')[0];
	if (!usedPrefix) return null;

	const noPrefix = text.replace(usedPrefix, '');
	const tokens = noPrefix.trim().split(' ');
	const [command, ...args] = tokens.filter((v) => v);
	const _args = tokens.slice(1);

	return {
		usedPrefix,
		noPrefix,
		command: (command || '').toLowerCase(),
		args: args || [],
		_args,
		text: _args.join(' '),
	};
}

/**
 * Check whether a command is accepted by the `plugin.command` definition.
 * Supports RegExp, arrays of string/RegExp, and string.
 *
 * @param {string} command
 * @param {RegExp | Array<string | RegExp> | string | undefined} commandSpec
 */
export function isCommandAccepted(command, commandSpec) {
	if (commandSpec instanceof RegExp) return commandSpec.test(command);

	if (Array.isArray(commandSpec)) {
		return commandSpec.some((cmd) => (cmd instanceof RegExp ? cmd.test(command) : cmd === command));
	}

	if (typeof commandSpec === 'string') return commandSpec === command;

	return false;
}
