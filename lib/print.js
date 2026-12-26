import { watchFile } from 'fs'
import chalk from 'chalk'
import { WAMessageStubType } from 'baileys'
import PhoneNumber from 'awesome-phonenumber'

/**
 * Format a JID as an international phone number, falling back to its local part.
 *
 * @param {string | undefined} jid - JID to format.
 * @returns {string} International number or the raw local part.
 */
function formatPhone(jid) {
	const local = String(jid || '').split('@')[0]
	if (!local) return ''
	try {
		return PhoneNumber('+' + local).getNumber('international') || local
	} catch {
		return local
	}
}

/**
 * Estimate the displayed size of a message.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Serialized message.
 * @returns {number} Size in bytes/characters.
 */
function messageSize(m) {
	if (!m.msg) return m.text ? m.text.length : 0
	if (m.msg.vcard) return m.msg.vcard.length
	if (m.msg.fileLength) return m.msg.fileLength.low || m.msg.fileLength
	if (m.msg.axolotlSenderKeyDistributionMessage) return m.msg.axolotlSenderKeyDistributionMessage.length
	return m.text ? m.text.length : 0
}

/**
 * Print a formatted log entry for an incoming message.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming message with serialized helpers attached.
 * @param {import('baileys').WASocket | { user: any }} [conn={ user: {} }] - Active connection used for contact names.
 * @returns {Promise<void>}
 */
export default async function printMessage(m, conn = { user: {} }) {
	const _name = conn.getName?.(m.sender)
	const sender = formatPhone(m.sender) + (_name ? ' ~' + _name : '')
	const chat = conn.getName?.(m.chat)
	const user = global.db?.data?.users?.[m.sender]
	const mentioned = m?.message?.[m.mtype]?.contextInfo?.mentionedJid ?? []
	const me = formatPhone(conn.user?.jid)
	const filesize = messageSize(m) || 0

	console.log(
		`
\n▣ ${chalk.redBright('%s')}\n│⏰ ${chalk.black(chalk.bgYellow('%s'))}\n│📑 ${chalk.black(chalk.bgGreen('%s'))}\n│📊 ${chalk.magenta('%s [%s %sB]')}
│📤 ${chalk.green('%s')}\n│📃 ${chalk.yellow('%s%s')}\n│📥 ${chalk.green('%s')}\n│💬 ${chalk.black(chalk.bgYellow('%s'))}
▣──────···
`.trim(),
		me + ' ~' + conn.user?.name,
		(m.messageTimestamp ? new Date(1000 * (m.messageTimestamp.low || m.messageTimestamp)) : new Date()).toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }),
		m.messageStubType ? WAMessageStubType[m.messageStubType] : '',
		filesize,
		filesize === 0 ? 0 : (filesize / 1009 ** Math.floor(Math.log(filesize) / Math.log(1000))).toFixed(1),
		['', ...'KMGTP'][Math.floor(Math.log(filesize) / Math.log(1000))] || '',
		sender,
		m ? m.exp : '?',
		user ? '|' + user?.exp + '|' + user?.limit : '' + ('|' + user?.level),
		m.chat + (chat ? ' ~' + chat : ''),
		m.mtype
			? m.mtype
					.replace(/message$/i, '')
					.replace('audio', m.msg?.ptt ? 'PTT' : 'audio')
					.replace(/^./, (v) => v.toUpperCase())
			: ''
	)

	if (typeof m.text === 'string' && m.text) {
		let log = m.text.replace(/\u200e+/g, '')
		const mdRegex = /(?<=(?:^|[\s\n])\S?)(?:([*_~])(.+?)\1|```((?:.||[\n\r])+?)```)(?=\S?(?:[\s\n]|$))/g
		/**
		 * Create a replacer that converts simple WhatsApp markdown to chalk colors.
		 *
		 * @param {number} [depth=4] - Remaining nesting depth for formatted markdown.
		 * @returns {(match: string, type: string, text: string | undefined, monospace: string | undefined) => string} Replacer callback for `mdRegex`.
		 */
		const mdFormat =
			(depth = 4) =>
			(_, type, text, monospace) => {
				const types = {
					_: 'italic',
					'*': 'bold',
					'~': 'strikethrough',
				}
				text = text || monospace
				return !types[type] || depth < 1 ? text : chalk[types[type]](text.replace(mdRegex, mdFormat(depth - 1)))
			}
		log = log.replace(mdRegex, mdFormat(4))
		if (mentioned) for (const users of mentioned) log = log.replace('@' + users.split('@')[0], chalk.blueBright('@' + conn.getName(users)))
		console.log(m.error != null ? chalk.red(log) : m.isCommand ? chalk.yellow(log) : log)
	}

	if (m.messageStubParameters) {
		console.log(
			m.messageStubParameters
				.map((jid) => {
					jid = conn.decodeJid(jid)
					const name = conn.getName(jid)
					return chalk.gray(formatPhone(jid) + (name ? ' ~' + name : ''))
				})
				.join(', ')
		)
	}

	if (/document/i.test(m.mtype)) console.log(`🗂️ ${m.msg.fileName || m.msg.displayName || 'Document'}`)
	else if (/ContactsArray/i.test(m.mtype)) console.log('👨‍👩‍👧‍👦 ')
	else if (/contact/i.test(m.mtype)) console.log(`👨 ${m.msg.displayName || ''}`)
	else if (/audio/i.test(m.mtype)) {
		const duration = m.msg.seconds
		console.log(
			`${m.msg.ptt ? '🎤 (PTT ' : '🎵 ('}AUDIO) ${Math.floor(duration / 60)
				.toString()
				.padStart(2, 0)}:${(duration % 60).toString().padStart(2, 0)}`
		)
	}
	console.log()
}

const file = global.__filename(import.meta.url)
watchFile(file, () => {
	console.log(chalk.redBright("Update 'lib/print.js'"))
})
