import cp, { exec as _exec } from 'child_process'
import { promisify } from 'util'

const exec = promisify(_exec).bind(cp)

/**
 * Handle the `$` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, command: string, text: string }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, command, text }) => {
	if (global.conn.user.jid != conn.user.jid) return
	const { key } = await m.reply('Executing...')
	let output
	try {
		output = await exec(command.trimStart() + ' ' + text.trimEnd())
	} catch (e) {
		output = e
	} finally {
		const { stdout, stderr } = output
		if (stdout.trim()) m.edit(stdout, key)
		if (stderr.trim()) m.reply(stderr)
	}
}

handler.help = ['$']
handler.tags = ['owner']
handler.customPrefix = /^[$] /
handler.command = new RegExp()
handler.owner = true

export default handler
