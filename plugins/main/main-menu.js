import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import moment from 'moment-timezone'
import * as levelling from '../../src/lib/levelling.js'

const MENU_IMAGE_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../assets/menu.jpg')

/**
 * Handle the `menu` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, usedPrefix: string, command: string, isOwner: boolean, args: string[] }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, usedPrefix: _p, command, isOwner, args }) => {
	const allTags = {
		main: 'Main Menu',
		ai: 'Ai Menu',
		downloader: 'Downloader Menu',
		database: 'Database Menu',
		sticker: 'Sticker Menu',
		tools: 'Tools Menu',
		rpg: 'Rpg Menu',
		fun: 'Fun Menu',
		game: 'Game Menu',
		internet: 'Internet Menu',
		group: 'Group Menu',
		xp: 'XP & Level Menu',
		info: 'Info Menu',
		owner: 'Owner Menu',
	}

	let categoryQuery = (args[0] || '').toLowerCase()
	if (!Object.keys(allTags).includes(categoryQuery) && !Object.values(allTags).some((v) => v.toLowerCase().includes(categoryQuery))) {
		categoryQuery = 'all'
	}

	const tags = categoryQuery === 'all' ? { ...allTags } : Object.fromEntries(Object.entries(allTags).filter(([k, v]) => k === categoryQuery || v.toLowerCase().includes(categoryQuery)))

	if (!isOwner) delete tags.owner
	if (!m.isGroup) delete tags.group

	const defaultMenu = {
		before: `
┌ ◦ *[ %me ]*
├ *${greeting()} %name*
│
│ ◦ Limit : *%limit*
│ ◦ Role : *%role*
│ ◦ Level : *%level (%exp / %maxexp)* [%xp4levelup]
│ ◦ %totalexp XP in Total
│
│ ◦ Date: *%week, %date*
│ ◦ Uptime: *%uptime*
│ ◦ Database: %registeredUsers of %totalUsers
│
│ ◦ Note :
│ ◦ *🄿* = Premium
│ ◦ *🄻* = Limit
└────
%readmore`.trim(),
		header: '┌ ◦ *[ %category ]*',
		body: '│ ◦ %cmd %flags',
		footer: '└—',
		after: '',
	}

	try {
		const plugins = Object.values(global.plugins).filter((p) => !p.disabled)
		const help = plugins.map((p) => ({
			help: Array.isArray(p.help) ? p.help : [p.help],
			tags: Array.isArray(p.tags) ? p.tags : [p.tags],
			prefix: 'customPrefix' in p,
			limit: p.limit ? '🄻' : '',
			premium: p.premium ? '🄿' : '',
			owner: p.owner ? '🄾' : '',
		}))

		const rows = Object.keys(allTags).map((tag) => ({
			title: allTags[tag] + '😜',
			description: 'To display ' + tag,
			id: `${_p + command} ${tag}`,
		}))

		const text = [
			defaultMenu.before,
			...Object.keys(tags).map((tag) => {
				const items = help
					.filter((p) => p.tags.includes(tag))
					.flatMap((p) =>
						p.help.map((h) => {
							const cmd = p.prefix ? h : `${_p}${h}`
							const flags = [p.limit, p.premium, p.owner, p.rowner].join(' ')
							return defaultMenu.body
								.replace(/%cmd/g, cmd)
								.replace(/%flags/g, flags)
								.trim()
						})
					)
					.join('\n')
				return `${defaultMenu.header.replace(/%category/g, tags[tag])}\n${items}\n${defaultMenu.footer}`
			}),
			defaultMenu.after,
		].join('\n')

		const user = global.db.data.users[m.sender]
		const { exp, limit, money, level, role, registered } = user
		const { min, xp, max } = levelling.xpRange(level, global.multiplier)
		const name = registered ? user.name : conn.getName(m.sender)
		const uptime = clockString(process.uptime() * 1000)
		const totalUsers = Object.keys(global.db.data.users).length
		const registeredUsers = Object.values(global.db.data.users).filter((u) => u.registered == true).length
		const d = new Date(new Date() + 3600000)
		const locale = 'en-US'
		const week = d.toLocaleDateString(locale, { weekday: 'long' })
		const date = d.toLocaleDateString(locale, {
			day: 'numeric',
			month: 'long',
			year: 'numeric',
		})

		const replace = {
			'%': '',
			p: _p,
			uptime,
			me: conn.user.name,
			exp: exp - min,
			maxexp: xp,
			totalexp: exp,
			xp4levelup: max - exp <= 0 ? `Ready for *${_p}levelup*` : `${max - exp} XP more to level up`,
			level,
			limit,
			name,
			money,
			week,
			date,
			totalUsers,
			registeredUsers,
			role,
			readmore: readMore,
		}

		await conn.sendButton(
			m.chat,
			{
				image: fs.readFileSync(MENU_IMAGE_PATH),
				caption: style(
					text.replace(
						new RegExp(
							`%(${Object.keys(replace)
								.sort((a, b) => b.length - a.length)
								.join('|')})`,
							'g'
						),
						(_, name) => '' + replace[name]
					)
				),
				footer: global.namebot,
				buttons: [
					{
						name: 'single_select',
						buttonParamsJson: JSON.stringify({
							title: 'List Menu',
							sections: [
								{
									rows,
								},
							],
						}),
					},
					{
						name: 'quick_reply',
						buttonParamsJson: JSON.stringify({
							display_text: 'Owner',
							id: _p + 'owner',
						}),
					},
					{
						name: 'quick_reply',
						buttonParamsJson: JSON.stringify({
							display_text: 'BOT Script',
							id: _p + 'script',
						}),
					},
				],
				contextInfo: {
					mentionedJid: conn.parseMention(text),
					forwardingScore: 10,
					isForwarded: true,
					forwardedNewsletterMessageInfo: {
						newsletterJid: '120363405875325459@newsletter',
						serverMessageId: 142,
						newsletterName: global.namebot,
					},
				},
			},
			{ quoted: m }
		)
	} catch (e) {
		console.error(e)
		m.reply('An error occurred while displaying the menu.')
	}
}

handler.help = ['menu']
handler.tags = ['main']
handler.command = /^(menu|help|\?)$/i
handler.exp = 3

export default handler

const more = String.fromCharCode(8206)
const readMore = more.repeat(4001)

/**
 * Convert text to a Unicode styled font variant.
 *
 * @param {string} text - Text to convert.
 * @param {number} [style=1] - Font style identifier.
 * @returns {string}
 */
function style(text, style = 1) {
	const xStr = 'abcdefghijklmnopqrstuvwxyz1234567890'.split('')
	const yStr = {
		1: 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘqʀꜱᴛᴜᴠᴡxʏᴢ1234567890',
	}[style].split('')
	return text
		.toLowerCase()
		.split('')
		.map((char) => {
			const i = xStr.indexOf(char)
			return i !== -1 ? yStr[i] : char
		})
		.join('')
}

/**
 * Format a duration in milliseconds as a day/hour/minute/second string.
 *
 * @param {number} ms - Duration in milliseconds.
 * @returns {string}
 */
function clockString(ms) {
	const h = isNaN(ms) ? '--' : Math.floor(ms / 3600000)
	const m = isNaN(ms) ? '--' : Math.floor(ms / 60000) % 60
	const s = isNaN(ms) ? '--' : Math.floor(ms / 1000) % 60
	return [h, m, s].map((v) => v.toString().padStart(2, 0)).join(':')
}

/**
 * Return a time-of-day greeting for the Asia/Jakarta timezone.
 *
 * @returns {string}
 */
function greeting() {
	const time = moment.tz('Asia/Jakarta').format('HH')
	let res = 'Good night'
	if (time >= 4) {
		res = 'Good morning'
	}
	if (time > 10) {
		res = 'Good midday'
	}
	if (time >= 15) {
		res = 'Good afternoon'
	}
	if (time >= 18) {
		res = 'Good evening'
	}
	return res
}
