import fs from 'fs'
import path from 'path'
import { resolvePluginName } from '../../src/lib/plugin-loader.js'

/**
 * Handle the `getplugin` and `gp` commands.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ usedPrefix: string, command: string, text: string, __dirname: string }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { usedPrefix, command, text, __dirname }) => {
	const available = Object.keys(global.plugins)
	if (!text) throw `uhm.. where the text?\n\nexample:\n${usedPrefix + command} rpg/rpg-farm`
	const pluginName = resolvePluginName(text, global.plugins)
	if (!pluginName) throw `*🗃️ NOT FOUND!*\n==================================\n\n${available.map((v) => ' ' + v.replace(/\.js$/, '')).join`\n`}`
	try {
		const content = fs.readFileSync(path.join(__dirname, pluginName), 'utf8')
		m.reply(content)
	} catch (e) {
		m.reply(e.message || String(e))
	}
}

handler.help = ['getplugin'].map((v) => v + ' <text>')
handler.tags = ['owner']
handler.command = /^(getplugin|gp)$/i
handler.owner = true

export default handler
