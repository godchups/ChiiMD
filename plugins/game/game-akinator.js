import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const { Akinator } = require('@aqul/akinator-api')
/**
 * Handle the `akinator`, `aki` commands.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn }) => {
let id = m.chat
if (!conn.akinator) conn.akinator = new Map()
if (conn.akinator.has(id)) {
return m.reply('🎯 An Akinator game is already running in this chat.\nPress *Give Up* to stop.')
}
try {
const api = new Akinator({
region: 'id',
childMode: true
})
await api.start()
conn.akinator.set(id, api)
const progress = Math.round(api.progress)
await conn.sendButton(m.chat, {
image: { url: 'https://raw.githubusercontent.com/Furqan-si/file-random/main/CD1D1464333.jpeg' },
body: `🎩 *Akinator*\nThink of a person/anime character or anything and I will guess it\n\n${api.question}\n\n📊 Progress : ${progress}%`,
footer: "Choose an answer:",
buttons: [
{ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: "Yes", id: "1" }) },
{ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: "No", id: "2" }) },
{ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: "Don't know", id: "3" }) },
{ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: "Maybe", id: "4" }) },
{ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: "Probably not", id: "5" }) },
{ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: "🚪 Give Up", id: "giveup" }) }
]
}, { quoted: m }) 
} catch (e) { 
  console.error(e)
m.reply('❌ Failed to start Akinator.')
}

}

/**
 * Continue an active Akinator game from the user's next reply.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
handler.before = async function (m) {

let id = m.chat

if (!this.akinator || !this.akinator.has(id)) return
if (!m.text) return

const session = this.akinator.get(id)
if (!session || session.processing) return

session.processing = true
const api = session

if (/give\s*up/i.test(m.text)) {
this.akinator.delete(id)
session.processing = false
return m.reply('🚪 Akinator game stopped.')
}

const answerMap = {
'1': 0,
'2': 1,
'3': 2,
'4': 3,
'5': 4,
'yes': 0,
'no': 1,
"don't know": 2,
'maybe': 3,
'probably not': 4
}

let answer = answerMap[m.text.toLowerCase().trim()]

if (answer === undefined) {
session.processing = false
return
}

try {

await api.answer(answer)

if (api.isWin) {

let caption = `🎉 *Akinator guessed it!*\n\n`
caption += `👤 *${api.sugestion_name}*\n`

if (api.sugestion_desc) caption += `${api.sugestion_desc}\n`

await this.sendButton(m.chat, {
image: { url: api.sugestion_photo },
body: caption,
footer: "Game finished",
buttons: [
{
name: "quick_reply",
buttonParamsJson: JSON.stringify({
display_text: "Play Again",
id: ".akinator"
})
}
]
}, { quoted: m })

this.akinator.delete(id)

} else {

const progress = Math.round(api.progress)

await this.sendButton(m.chat, {
body: `🎩 *Akinator*\n\n${api.question}\n\n📊 Progress : ${progress}%`,
footer: "Choose an answer:",
buttons: [
{ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: "Yes", id: "1" }) },
{ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: "No", id: "2" }) },
{ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: "Don't know", id: "3" }) },
{ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: "Maybe", id: "4" }) },
{ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: "Probably not", id: "5" }) },
{ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: "🚪 Give Up", id: "giveup" }) }
]
}, { quoted: m })

}

} catch (e) {

console.error(e)
m.reply('❌ An error occurred. Game stopped.')
this.akinator.delete(id)

}

session.processing = false

}

handler.help = ['akinator','aki']
handler.tags = ['game']
handler.command = /^(akinator|aki)$/i
handler.limit = true

export default handler
