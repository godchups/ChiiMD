<p align="center">
  <img src="assets/banner.png" alt="KyooBot Banner" width="100%"/>
</p>

<p align="center">
  A lightweight, modular WhatsApp Multi-Device bot built with <a href="https://github.com/WhiskeySockets/Baileys">Baileys</a>.
</p>

<p align="center">
  <a href="https://github.com/godchups/KyooBot"><img src="https://img.shields.io/github/stars/godchups/KyooBot?style=for-the-badge&logo=github&color=ffc107" alt="Stars"></a>
  <a href="https://github.com/godchups/KyooBot/network/members"><img src="https://img.shields.io/github/forks/godchups/KyooBot?style=for-the-badge&logo=github&color=9c27b0" alt="Forks"></a>
  <a href="https://github.com/godchups/KyooBot/issues"><img src="https://img.shields.io/github/issues/godchups/KyooBot?style=for-the-badge&logo=github&color=red" alt="Issues"></a>
  <a href="https://github.com/godchups/KyooBot/blob/main/LICENSE"><img src="https://img.shields.io/github/license/godchups/KyooBot?style=for-the-badge&logo=github&color=blue" alt="License"></a>
</p>

## Overview

**KyooBot** is an open-source WhatsApp bot for Node.js with native Multi-Device support through Baileys. It is built around a plugin architecture, stores its database and WhatsApp session in SQLite, and reloads plugins automatically during development.

Whether you want to run a personal assistant in your WhatsApp chats, manage groups, or build your own commands, KyooBot provides a small core with room to extend it.

## Features

- **AI Chat** — Conversational AI powered by DeepSeek via DeepInfra.
- **Downloader** — Instagram, TikTok, YouTube (MP3/MP4/search), MediaFire, SF, and DaFont.
- **RPG System** — Farming, fishing, mining, crafting, trading, casino, and more.
- **Group Management** — Tag members, manage participants, and configure group settings.
- **Stickers & Tools** — Sticker creation, QR codes, image upscaling, web screenshots, and read-view-once.
- **XP & Registration** — User registration, levels, and experience tracking.
- **Owner Controls** — Premium management, bans, broadcasts, plugin control, and admin commands.
- **Extensible** — Hot-reloaded plugins, custom command aliases, and SQLite-backed persistence.

## Quick Start

### Requirements

- [Node.js](https://nodejs.org/) **20 or newer**
- npm or yarn
- FFmpeg and ImageMagick _(recommended for media conversion and stickers)_

### Installation

```bash
git clone https://github.com/godchups/KyooBot.git
cd KyooBot
npm install
```

Create your local configuration from the committed example, then edit it:

```bash
cp config.example.json config.json
```

Set the pairing number, owners, and bot details in `config.json`, then start the bot:

```bash
npm start
```

On first run, a pairing code appears in the terminal. Open **WhatsApp → Linked Devices → Link with phone number** and enter the code to connect.

### Storage Backend

Bot data and the WhatsApp session can be stored in **SQLite** (default) or **PostgreSQL**. Configure it in `config.json`:

```js
global.storage = {
	database: 'sqlite', // 'sqlite' | 'postgres'  → data/database.db or Postgres
	auth: 'sqlite', // 'sqlite' | 'postgres'  → sessions/auth.db or Postgres
	connectionString: process.env.DATABASE_URL || 'postgres://user:pass@localhost:5432/chiimd',
	ssl: undefined, // auto-enabled when the URL contains sslmode=require
	databaseSearchPath: undefined, // Postgres schema for bot data (optional)
	authSearchPath: undefined, // Postgres schema for auth state (optional)
}
```

PostgreSQL requires the `pg` package (already a dependency). Either set `connectionString`, or rely on the standard `PG*` / `DATABASE_URL` environment variables. To keep data and auth in one database, point both at the same URL with distinct `searchPath`/schema values. Tests for Postgres run automatically when `TEST_DATABASE_URL` is set.

## Configuration

Settings are layered, highest priority first:

1. **Environment variables** — best for secrets, Docker, and CI.
2. **`config.json`** — your local, git-ignored file (copy of `config.example.json`).
3. **Built-in defaults** — declared in `src/lib/config-schema.js`.

```json
{
	"bot": {
		"pairingNumber": "6281234567890",
		"name": "KyooBot - MD",
		"author": "Agus",
		"source": "https://chat.whatsapp.com/..."
	},
	"owners": [["6281234567890", "Owner Name", true]],
	"commands": { "prefixes": [".", "!", "/", "#", "$", "%"] },
	"leveling": { "multiplier": 38 },
	"stickers": { "packName": "Created By", "packAuthor": "KyooBot - MD" },
	"payment": { "slug": "", "apiKey": "", "expiryMinutes": 30 },
	"storage": { "database": "sqlite", "auth": "sqlite" },
	"debug": false
}
```

| Path                  | Env variable                         | Meaning                                                          |
| --------------------- | ------------------------------------ | ---------------------------------------------------------------- |
| `bot.pairingNumber`   | `BOT_PAIRING_NUMBER`                 | Phone number used to request the pairing code.                   |
| `bot.name`            | `BOT_NAME`                           | Bot display name.                                                |
| `bot.author`          | `BOT_AUTHOR`                         | Bot author shown in metadata.                                    |
| `bot.source`          | `BOT_SOURCE`                         | Link used for ad replies.                                        |
| `owners`              | `OWNERS`                             | `[number, name, isDeveloper]` entries; developers get error logs. |
| `commands.prefixes`   | `COMMAND_PREFIXES`                   | Characters accepted as command prefixes.                         |
| `leveling.multiplier` | `LEVEL_MULTIPLIER`                   | XP curve multiplier; higher means slower leveling.               |
| `stickers.*`          | `STICKER_PACK_NAME`, `STICKER_PACK_AUTHOR` | Default sticker metadata.                                  |
| `payment.*`           | `PAYMENT_SLUG`, `PAYMENT_API_KEY`, `PAYMENT_EXPIRY_MINUTES` | Pakasir QRIS donation settings.         |
| `storage.*`           | `STORAGE_DATABASE`, `STORAGE_AUTH`, `DATABASE_URL`, `STORAGE_DATABASE_SCHEMA`, `STORAGE_AUTH_SCHEMA`, `PGSSLMODE` | Storage backends. |
| `debug`               | `DEBUG`, `KYOO_DEBUG`                | Verbose debug logging.                                           |

`config.json` is validated at startup: invalid values and unknown sections are reported with the exact path, and safe defaults are used so the bot can still boot. Every field is documented in `config.schema.json`, so editors with JSON Schema support offer autocompletion and inline errors.

For environment variables, lists are comma-separated. Owners use `number:name:isDeveloper`:

```bash
OWNERS="6281234567890:Agus:true,6289876543210" BOT_NAME="MyBot" npm start
```

In code, import the typed config instead of relying on globals:

```js
import { config } from '../config.js'

console.log(config.bot.name, config.storage.database, config.commands.prefixes)
```

The legacy `global.*` names (`namebot`, `owner`, `stickpack`, `multiplier`, `payment`, `storage`, `prefix`, …) are still populated from the same config, so existing plugins keep working. Configuration is read once at startup, so restart the bot after changing `config.json`.

### Debug Mode

Debug mode prints detailed logs: raw Baileys events and messages (full content, no truncation), parsed message metadata, plugin dispatch/result/error with duration, connection/group/call/delete events, and Baileys internal debug logs. Enable it in any of these ways:

```bash
npm run debug                 # node index.js --debug
node index.js --debug
DEBUG=true npm start
KYOO_DEBUG=1 npm start
```

You can also set `"debug": true` in `config.json`. Debug mode is off by default. When disabled, the detailed raw logs and Baileys debug output are not printed.

## Project Structure

```text
KyooBot/
├── src/            # Application source
│   ├── main.js     # Application bootstrap (composition root)
│   ├── handler.js  # Message dispatcher
│   ├── config.js   # Loads config.json + env, exposes typed config and legacy globals
│   ├── paths.js    # Central filesystem roots
│   └── lib/        # Core runtime: config schema, connection, database, plugin loader, debug logger, socket helpers
├── plugins/        # Feature modules grouped by category (ai, downloader, rpg, group, ...)
├── test/           # Automated tests using the built-in node:test runner
├── docs/           # Architecture and developer documentation
├── assets/         # Static images and media
├── data/           # Runtime: SQLite database (auto-created)
├── sessions/       # Runtime: WhatsApp auth state (auto-created)
├── index.js        # Worker supervisor
├── config.json     # Local settings (git-ignored)
├── config.example.json # Template to copy
├── config.schema.json  # JSON Schema for editor validation/autocomplete
└── package.json    # Dependencies and scripts
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for a detailed overview of the startup flow, module responsibilities, plugin contract, and message dispatch pipeline.

## Writing a Plugin

Every `.js` file under `plugins/` is loaded recursively as a plugin. A plugin exports a default handler with optional metadata:

```js
let handler = async (m, { conn, text, usedPrefix, command }) => {
	if (!text) return m.reply(`Usage: ${usedPrefix}${command} <text>`)
	await m.reply(text)
}

handler.help = ['echo <text>']
handler.tags = ['tools']
handler.command = /^echo$/i

export default handler
```

Place the file in the matching category folder, for example `plugins/tools/tools-echo.js`. Plugin changes are reloaded automatically while the bot is running.

## Development

```bash
npm start         # Start the bot
npm test          # Run the automated test suite (node:test)
npm run lint      # Check code style with ESLint
npm run format    # Format the codebase with Prettier
npm run check     # Run lint and tests together
```

The main database is stored at `data/database.db` and autosaved every 5 seconds. WhatsApp credentials are stored at `sessions/auth.db`. Both can instead use PostgreSQL via `storage` in `config.json` (see [Storage Backend](#storage-backend)). Plugin and core modules are documented in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Contributing

Contributions are welcome! Fork the repository, create a branch for your changes, make sure `npm run lint` passes, and open a pull request.

For new features, please open an issue first to discuss the idea.

## Community

- **WhatsApp Group:** [Join Group](https://chat.whatsapp.com/ELDiJRVGKAk5BpQ0o9cSr9?mode=hqrc)
- **WhatsApp Channel:** [Follow Channel](https://whatsapp.com/channel/0029Vb5rT77Ae5Vqi7s27P3L)
- **Issues:** [GitHub Issues](https://github.com/godchups/KyooBot/issues)

## License

This project is licensed under the ISC License.

## Acknowledgments

- [Baileys](https://github.com/WhiskeySockets/Baileys) — WhatsApp Web API library
- All contributors and the open-source community

---

<p align="center">
  Made with ❤️ by <a href="https://github.com/AgusXzz">AgusXzz</a>
</p>
