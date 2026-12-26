import chalk from 'chalk';
import pino from 'pino';
import { Browsers, makeCacheableSignalKeyStore } from 'baileys';
import { debugLog, isDebugEnabled } from './debug.js';

/**
 * Build the Baileys socket options used by the bot.
 *
 * @param {{
 *   state: { creds: any, keys: any },
 *   version: any,
 *   getChats?: () => Record<string, any>,
 * }} options - Auth state, WhatsApp Web version, and chat metadata lookup.
 * @returns {Record<string, any>} Options accepted by `makeWASocket`.
 */
export function buildConnectionOptions({ state, version, getChats = () => global.conn?.chats || {} }) {
	const debug = isDebugEnabled();
	return {
		auth: {
			creds: state.creds,
			keys: makeCacheableSignalKeyStore(state.keys, pino({ level: debug ? 'debug' : 'fatal' }).child({ stream: 'store' })),
		},
		version,
		logger: pino({ level: debug ? 'debug' : 'silent' }),
		browser: Browsers.ubuntu('Edge'),
		generateHighQualityLinkPreview: true,
		syncFullHistory: false,
		shouldSyncHistoryMessage: () => false,
		markOnlineOnConnect: true,
		connectTimeoutMs: 60_000,
		keepAliveIntervalMs: 30_000,
		retryRequestDelayMs: 250,
		maxMsgRetryCount: 5,
		cachedGroupMetadata: (jid) => getChats()[jid],
	};
}

/**
 * Create a Baileys `connection.update` event handler with lifecycle side effects.
 *
 * @param {{
 *   getConn: () => any,
 *   reloadHandler: (restartConnection?: boolean) => Promise<any>,
 *   restart: () => void,
 *   removeSession: () => void,
 *   exit?: (code: number) => void,
 *   logger?: Pick<Console, 'log'>,
 * }} deps - Connection accessors and supervisor actions.
 * @returns {(update: {
 *   receivedPendingNotifications?: boolean,
 *   connection?: string,
 *   lastDisconnect?: { error?: { output?: { statusCode?: number, payload?: { message?: string } } } },
 *   isOnline?: boolean,
 * }) => Promise<void>} The Baileys event handler.
 */
export function createConnectionUpdateHandler({ getConn, reloadHandler, restart, removeSession, exit = (code) => process.exit(code), logger = console }) {
	/**
	 * Handle one `connection.update` payload from Baileys.
	 *
	 * @param {{
	 *   receivedPendingNotifications?: boolean,
	 *   connection?: string,
	 *   lastDisconnect?: { error?: { output?: { statusCode?: number, payload?: { message?: string } } } },
	 *   isOnline?: boolean,
	 * }} update - Connection state update.
	 * @returns {Promise<void>}
	 */
	return async function connectionUpdate(update) {
		debugLog('event:connection.update', update);
		const { receivedPendingNotifications, connection, lastDisconnect, isOnline } = update;
		const conn = getConn();

		if (connection === 'connecting') logger.log(chalk.redBright('⚡ Activating Bot, Please wait a moment...'));

		if (connection === 'open') {
			logger.log(chalk.green('✅ Connected'));

			const newsletterJid = '120363242663441212@newsletter';
			conn.newsletterFollow(newsletterJid).catch(() => null);
			conn.newsletterFollow = () => 'Apcb';
		}

		if (isOnline === true) logger.log(chalk.green('Status Online'));
		else if (isOnline === false) logger.log(chalk.red('Status Offline'));

		if (receivedPendingNotifications) logger.log(chalk.yellow('Waiting for New Messages'));

		const output = lastDisconnect?.error?.output;
		if (output?.payload) {
			if (output.statusCode === 401) {
				logger.log(chalk.red('Session logged out. Recreate session...'));
				removeSession();
				restart();
				return;
			} else if (output.statusCode === 403) {
				logger.log(chalk.red('WhatsApp account banned :D'));
				exit(0);
				return;
			} else if (output.statusCode === 515) {
				logger.log(chalk.yellow('Restart Required, Restarting....'));
			} else if (output.statusCode === 428) {
				logger.log(chalk.yellow('Connection closed, Restarting....'));
			} else if (output.statusCode === 408) {
				logger.log(chalk.yellow('Connection timed out, Restarting....'));
			} else {
				logger.log(chalk.red(output.payload.message));
			}
			await reloadHandler(true);
		}

		if (!global.db?.data && typeof global.loadDatabase === 'function') await global.loadDatabase();
	};
}
