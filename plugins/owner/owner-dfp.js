import path from 'path'
import { unlinkSync } from 'fs'
import { resolvePluginName } from '../../src/lib/plugin-loader.js'

/**
 * Handle the `dfp` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, usedPrefix: string, command: string, __dirname: string, args: string[] }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, usedPrefix, command, __dirname, args }) => {
	const available = Object.keys(global.plugins)
	if (!args[0]) throw `uhm.. where the text?\n\nexample:\n${usedPrefix + command} rpg/rpg-farm`
	const pluginName = resolvePluginName(args[0], global.plugins)
	if (!pluginName) throw `*🗃️ NOT FOUND!*\n==================================\n\n${available.map((v) => ' ' + v.replace(/\.js$/, '')).join`\n`}`
	const file = path.join(__dirname, pluginName)
	unlinkSync(file)
	conn.reply(m.chat, `Succes deleted "plugins/${pluginName}"`, m)
}

handler.help = ['dfp']
handler.tags = ['owner']
handler.command = /^(dfp)$/i
handler.owner = true

export default handler
