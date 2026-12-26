
/**
 * @file Pure helpers for matching plugin prefixes and commands.
 * Separated from the handler so they are easy to test and reuse.
 */

/**
 * Escape regex special characters in a string.
 *
 * @param {string} str - Raw string to escape.
 * @returns {string} A string safe to embed in a regular expression.
 */
export function escapeRegExp(str) {
	return String(str).replace(/[|\\{}()[\]^$+*?.]/g, '\\$&');
}

/**
 * Find the prefix that matches the start of a message.
 *
 * Supports RegExp, arrays of strings/RegExps (first match wins), and plain strings.
 *
 * @param {RegExp | Array<string | RegExp> | string | undefined} prefix - Configured prefix definition.
 * @param {string} [text=''] - Message text to test.
 * @returns {[RegExpExecArray | null, RegExp]} The match and the RegExp that produced it.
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
 * Split a message into its prefix, command, and arguments.
 *
 * @param {string} text - Full message text.
 * @param {[RegExpExecArray | null, RegExp]} match - Result from {@link findPrefixMatch}.
 * @returns {{ usedPrefix: string, noPrefix: string, command: string, args: string[], _args: string[], text: string } | null} Parsed command data, or `null` when no prefix matched.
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
 * Check whether a command is accepted by a `plugin.command` definition.
 *
 * @param {string} command - Lower-cased command name.
 * @param {RegExp | Array<string | RegExp> | string | undefined} commandSpec - Accepted command definition.
 * @returns {boolean} `true` when the command matches the specification.
 */
export function isCommandAccepted(command, commandSpec) {
	if (commandSpec instanceof RegExp) return commandSpec.test(command);

	if (Array.isArray(commandSpec)) {
		return commandSpec.some((cmd) => (cmd instanceof RegExp ? cmd.test(command) : cmd === command));
	}

	if (typeof commandSpec === 'string') return commandSpec === command;

	return false;
}
