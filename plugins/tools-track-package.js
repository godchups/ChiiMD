const couriers = [
  { code: "jne", name: "JNE Express" },
  { code: "pos", name: "POS Indonesia" },
  { code: "jnt", name: "J&T Express" },
  { code: "jnt_cargo", name: "J&T Cargo" },
  { code: "sicepat", name: "SiCepat" },
  { code: "tiki", name: "TIKI" },
  { code: "anteraja", name: "AnterAja" },
  { code: "wahana", name: "Wahana" },
  { code: "ninja", name: "Ninja Express" },
  { code: "lion", name: "Lion Parcel" },
  { code: "pcp", name: "PCP Express" },
  { code: "jet", name: "JET Express" },
  { code: "rex", name: "REX Express" },
  { code: "first", name: "First Logistics" },
  { code: "ide", name: "ID Express" },
  { code: "spx", name: "Shopee Express" },
  { code: "kgx", name: "KGXpress" },
  { code: "sap", name: "SAP Express" },
  { code: "rpx", name: "RPX" },
  { code: "lex", name: "Lazada Express" },
  { code: "indah_cargo", name: "Indah Cargo" },
  { code: "dakota", name: "Dakota Cargo" },
  { code: "kurir_tokopedia", name: "Tokopedia Courier" }
]

/**
 * Handle the `trackpackage` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`, `args`, `usedPrefix`, `command`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn, args, usedPrefix, command }) => {
const apiKey = 'f76b9f991fe424356b9c6da407792b1d1fbf33ad7a197bd0755b557a05461262' 
  if (!args[0]) {
    return m.reply(`Enter tracking number\nExample:\n${usedPrefix + command} 81902xxxx`)
  }

  if (args.length == 1) {

    let trackingNumber = args[0]

    let buttons = [
      {
        name: "single_select",
        buttonParamsJson: JSON.stringify({
          title: "Select Courier",
          sections: [
            {
              title: "Courier List",
              rows: couriers.map(v => ({
                title: v.name,
                description: `Track package via ${v.name}`,
                id: `${usedPrefix + command} ${v.code} ${trackingNumber}`
              }))
            }
          ]
        })
      }
    ]

    return conn.sendButton(
      m.chat,
      {
        text: `📦 *TRACK PACKAGE*\n\nTracking Number: *${trackingNumber}*\n\nPlease select a shipping courier.`,
        footer: "Package Tracking",
        buttons
      },
      { quoted: m }
    )
  }

  let courier = args[0].toLowerCase()
  let trackingNumber = args[1]

  if (!couriers.find(v => v.code == courier)) {
    return m.reply(`Courier *${courier}* is not available`)
  }

  if (!trackingNumber) {
    return m.reply(`Enter tracking number\nExample:\n${usedPrefix + command} ${courier} 81902xxxx`)
  }

  try {

    let res = await fetch(`https://api.binderbyte.com/v1/track?api_key=${apiKey}&courier=${courier}&awb=${trackingNumber}`)
    let apiResponse = await res.json()

    let text = `📦 *TRACKING RESULT*\n\n`
    text += `Status: ${apiResponse.status}\n`
    text += `Message: ${apiResponse.message}\n\n`

    text += `*Summary*\n`
    text += `AWB: ${apiResponse.data.summary.awb}\n`
    text += `Courier: ${apiResponse.data.summary.courier}\n`
    text += `Service: ${apiResponse.data.summary.service}\n`
    text += `Status: ${apiResponse.data.summary.status}\n`
    text += `Date: ${apiResponse.data.summary.date}\n`
    text += `Description: ${apiResponse.data.summary.desc}\n`
    text += `Cost: ${apiResponse.data.summary.amount}\n`
    text += `Weight: ${apiResponse.data.summary.weight}\n\n`

    text += `*Details*\n`
    text += `Origin: ${apiResponse.data.detail.origin}\n`
    text += `Destination: ${apiResponse.data.detail.destination}\n`
    text += `Sender: ${apiResponse.data.detail.shipper}\n`
    text += `Receiver: ${apiResponse.data.detail.receiver}\n\n`

    text += `*History*\n`
    apiResponse.data.history.forEach((v, i) => {
      text += `${i + 1}. ${v.date}\n`
      text += `   ${v.desc}\n`
      text += `   ${v.location}\n\n`
    })

    conn.sendMessage(m.chat, { text: text }, { quoted: m })

  } catch {
    m.reply('Tracking number not found or API error')
  }

}

handler.help = ['trackpackage']
handler.tags = ['tools']
handler.command = /^trackpackage$/i

export default handler
