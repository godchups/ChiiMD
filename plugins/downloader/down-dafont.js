import * as cheerio from 'cheerio'

/**
 * Handle the `dafont` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, args: string[] }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, args }) => {
	const cmd = args[0]?.toLowerCase()

	if (!cmd)
		throw `*Use One of These Commands*

1 *.dafont search [font_name]*
   To search for fonts by name.

2 *.dafont dl [download_link]*
   To download a font from a search result link.

*Example :*
.dafont search fancy
.dafont dl https://dl.dafont.com/dl/?f=fancy_nancy_2`

	switch (cmd) {
		case 'search': {
			if (!args[1]) throw 'What Do You Want to Search on Dafont?'
			const query = args[1]
			try {
				m.reply('🔍 Searching fonts...')

				const result = await dafont(query)
				if (!result.length) throw `Font "${query}" not found`

				let text = `*『 DAFONT SEARCH 』*`

				result.slice(0, 10).forEach((font, i) => {
					text += `

*${i + 1}. ${font.name}*
✍️ Creator : ${font.creator}
⬇️ Download : ${font.total_down}
🔗 ${font.link}`
				})

				text += `\n\nUse:\n*.dafont dl [download_link]*`
				m.reply(text)
			} catch (e) {
				console.error(e)
				m.reply('❌ Error while searching for fonts')
			}
			break
		}

		case 'dl': {
			if (!args[1]) throw 'Where Is the Link?'
			const url = args[1]
			if (!url.startsWith('https://dl.dafont.com/')) throw '❌ Invalid link'

			try {
				m.reply('⬇️ Downloading font...')

				const res = await fetch(url)
				if (!res.ok) throw `An error occurred ${res.statusText}`

				const buffer = Buffer.from(await res.arrayBuffer())
				const name = url.split('=').pop()
				await conn.sendMessage(
					m.chat,
					{
						document: buffer,
						mimetype: 'application/zip',
						fileName: `${name}.zip`,
					},
					{ quoted: m }
				)
			} catch (e) {
				console.error(e)
				m.reply('❌ Failed to download font')
			}
			break
		}

		default:
			m.reply('*Available Subcommands:*\n.dafont search\n.dafont dl')
	}
}

/**
 * Search DaFont for fonts matching a query and return their metadata.
 *
 * @param {string} query - Search keyword.
 * @returns {Promise<Array<{ name: string, creator: string, total_down: string, link: string }>>}
 */
async function dafont(query) {
	const res = await fetch('https://www.dafont.com/search.php?q=' + encodeURIComponent(query))
	if (!res.ok) throw new Error(`Status ${res.status}`)

	const data = await res.text()
	const $ = cheerio.load(data)
	const result = []

	$('.lv1left.dfbg').each((_, el) => {
		const text = $(el).text().replace(/\s+/g, ' ').trim()
		const name = text.split(' by ')[0]
		const creator = text.split(' by ')[1] || '-'
		const total_down = $(el).parent().find('.light').first().text().trim()
		const link = $(el).parent().find('a.dl').attr('href')

		if (link) {
			result.push({
				name,
				creator,
				total_down,
				link: 'https:' + link,
			})
		}
	})

	return result
}

handler.help = ['dafont']
handler.tags = ['downloader']
handler.command = /^dafont$/i

export default handler
