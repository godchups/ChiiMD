import chalk from 'chalk'
import { format } from 'util'
import { isDebugEnabled } from './debug.js'

const JAKARTA_OFFSET = { timeZone: 'Asia/Jakarta' }

/**
 * Format the current time in the Asia/Jakarta timezone for log lines.
 *
 * @returns {string} Localized timestamp string.
 */
function localTimestamp() {
	return new Date().toLocaleString('en-US', JAKARTA_OFFSET)
}

/**
 * Create a colored console logger with timestamped log levels.
 *
 * @returns {{ info: (...args: any[]) => void, error: (...args: any[]) => void, warn: (...args: any[]) => void, trace: (...args: any[]) => void, debug: (...args: any[]) => void }} Logger methods.
 */
export function createConsoleLogger() {
	return {
		info(...args) {
			console.log(chalk.bold.bgRgb(51, 204, 51)('INFO '), `[${chalk.rgb(255, 255, 255)(localTimestamp())}]:`, chalk.cyan(format(...args)))
		},
		error(...args) {
			console.log(chalk.bold.bgRgb(247, 38, 33)('ERROR '), `[${chalk.rgb(255, 255, 255)(new Date().toUTCString())}]:`, chalk.rgb(255, 38, 0)(format(...args)))
		},
		warn(...args) {
			console.log(chalk.bold.bgRgb(255, 153, 0)('WARNING '), `[${chalk.rgb(255, 255, 255)(new Date().toUTCString())}]:`, chalk.redBright(format(...args)))
		},
		trace(...args) {
			console.log(chalk.grey('TRACE '), `[${chalk.rgb(255, 255, 255)(new Date().toUTCString())}]:`, chalk.white(format(...args)))
		},
		debug(...args) {
			if (!isDebugEnabled()) return
			console.log(chalk.bold.bgRgb(66, 167, 245)('DEBUG '), `[${chalk.rgb(255, 255, 255)(new Date().toUTCString())}]:`, chalk.white(format(...args)))
		},
	}
}
