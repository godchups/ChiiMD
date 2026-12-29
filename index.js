console.log('🐾 Starting...')

import { Worker } from 'worker_threads'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { watchFile } from 'fs'
import readline from 'readline'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ENTRY_FILE = join('src', 'main.js')
const AUTO_RESTART_DELAY_MS = 30 * 60 * 1000

const rl = readline.createInterface(process.stdin, process.stdout)

let worker = null
let restartTimer = null
let shuttingDown = false
let currentFile = ENTRY_FILE

/**
 * Start the worker for a given entry file and wire up its lifecycle handlers.
 *
 * @param {string} file - Entry file name relative to this script, usually `main.js`.
 * @returns {void}
 */
function start(file) {
	if (shuttingDown) return
	currentFile = file
	const full = join(__dirname, file)
	const child = new Worker(full)
	worker = child

	if (restartTimer) {
		clearTimeout(restartTimer)
		restartTimer = null
	}

	child.on('message', (msg) => {
		console.log('[MESSAGE]', msg)

		if (msg === 'restart' || msg === 'reset') {
			restart(currentFile)
		}
	})

	child.on('error', (err) => {
		console.error('❗ Worker error', err)
	})

	child.on('exit', (code) => {
		console.log('❗ Worker exited with code', code)
		if (worker !== child) return
		worker = null
		if (shuttingDown || code === 0) return

		restartTimer = setTimeout(() => {
			console.log('⏳ Auto restart...')
			restart(currentFile)
		}, AUTO_RESTART_DELAY_MS)
	})
}

/**
 * Terminate the current worker and start a fresh worker for the given entry file.
 *
 * @param {string} [file='main.js'] - Entry file name relative to this script.
 * @returns {void}
 */
function restart(file = ENTRY_FILE) {
	if (shuttingDown) return
	if (restartTimer) {
		clearTimeout(restartTimer)
		restartTimer = null
	}
	const previous = worker
	worker = null
	if (previous) {
		previous.removeAllListeners()
		previous.terminate().catch(() => {})
	}
	start(file)
}

/**
 * Stop the worker and terminate this supervisor process.
 *
 * @returns {void}
 */
function shutdown() {
	if (shuttingDown) return
	shuttingDown = true
	if (restartTimer) clearTimeout(restartTimer)
	const previous = worker
	worker = null
	previous?.terminate().catch(() => {})
	rl.close()
	process.exit(0)
}

rl.on('line', (line) => {
	const cmd = line.trim().toLowerCase()
	if (!cmd) return

	if (cmd === 'exit') {
		console.log('⛔ Exiting...')
		shutdown()
		return
	}
	if (cmd === 'restart' || cmd === 'reset') {
		console.log('🍃Restart...')
		restart(currentFile)
		return
	}

	worker?.postMessage(cmd)
})

watchFile(join(__dirname, ENTRY_FILE), { interval: 1000 }, (current, previous) => {
	if (current.mtimeMs === previous.mtimeMs) return
	console.log('♻️ File updated → Restarting...')
	restart(ENTRY_FILE)
})

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

start(ENTRY_FILE)
