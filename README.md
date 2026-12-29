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

Edit `src/config.js` to set your pairing number, owner, and bot details, then start the bot:

```bash
npm start
```

On first run, a pairing code appears in the terminal. Open **WhatsApp → Linked Devices → Link with phone number** and enter the code to connect.

### Storage Backend

Bot data and the WhatsApp session can be stored in **SQLite** (default) or **PostgreSQL**. Configure it in `src/config.js`:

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

Global settings live in `src/config.js`:

```js
global.pairingNumber = '6281234567890'
global.owner = [['6281234567890', 'Owner Name', true]]

global.namebot = 'KyooBot - MD'
global.author = 'Agus'
global.source = 'https://chat.whatsapp.com/...'

global.wait = 'Loading...'
global.error = 'An Error Occurred...'

global.stickpack = 'Created By'
global.stickauth = global.namebot
global.multiplier = 38 // Higher values make leveling slower
```

- `pairingNumber` — Phone number used to request the pairing code.
- `owner` — `[number, name, isDeveloper]` entries; developers receive plugin error reports.
- `stickpack` / `stickauth` — Default sticker metadata.
- `multiplier` — XP multiplier used by the leveling system.

The command prefix is configured in `src/main.js` and supports characters such as `.`, `!`, `/`, `#`, and `?` by default. Changes to `src/config.js` are watched automatically.

### Debug Mode

Debug mode prints detailed logs: raw Baileys events and messages (full content, no truncation), parsed message metadata, plugin dispatch/result/error with duration, connection/group/call/delete events, and Baileys internal debug logs. Enable it in any of these ways:

```bash
npm run debug                 # node index.js --debug
node index.js --debug
DEBUG=true npm start
KYOO_DEBUG=1 npm start
```

You can also set `global.debug = true` in `src/config.js`. Debug mode is off by default. When disabled, the detailed raw logs and Baileys debug output are not printed.

## Project Structure

```text
KyooBot/
├── src/            # Application source
│   ├── main.js     # Application bootstrap (composition root)
│   ├── handler.js  # Message dispatcher
│   ├── config.js   # Bot configuration
│   ├── paths.js    # Central filesystem roots
│   └── lib/        # Core runtime: connection, database, plugin loader, debug logger, socket helpers
├── plugins/        # Feature modules grouped by category (ai, downloader, rpg, group, ...)
├── test/           # Automated tests using the built-in node:test runner
├── docs/           # Architecture and developer documentation
├── assets/         # Static images and media
├── data/           # Runtime: SQLite database (auto-created)
├── sessions/       # Runtime: WhatsApp auth state (auto-created)
├── index.js        # Worker supervisor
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

The main database is stored at `data/database.db` and autosaved every 5 seconds. WhatsApp credentials are stored at `sessions/auth.db`. Both can instead use PostgreSQL via `global.storage` in `src/config.js` (see [Storage Backend](#storage-backend)). Plugin and core modules are documented in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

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
