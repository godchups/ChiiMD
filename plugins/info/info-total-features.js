import path from 'path'
import { fileURLToPath } from 'url'

const BANNER_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../assets/banner.png')

/**
 * Handle the `totalfeatures` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn }) => {
	const total = Object.values(global.plugins).filter((v) => v.help && v.tags).length
	await conn.adReply(m.chat, `Total Bot Features Currently: ${total}`, BANNER_PATH, m, { title: 'Total My Love For You' })
}

handler.help = ['totalfeatures']
handler.tags = ['info']
handler.command = ['totalfeatures']

export default handler
