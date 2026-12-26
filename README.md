<p align="center">
  <img src="assets/thumbnail.jpg" alt="ChiiBot Banner" width="400"/>
</p>

<h1 align="center">ChiiBot - Multi-Device WhatsApp Bot</h1>

<p align="center">
  <a href="https://github.com/AgusXzz/ChiiMD"><img src="https://img.shields.io/github/stars/AgusXzz/ChiiMD?style=for-the-badge&logo=github&color=ffc107" alt="Stars"></a>
  <a href="https://github.com/AgusXzz/ChiiMD/network/members"><img src="https://img.shields.io/github/forks/AgusXzz/ChiiMD?style=for-the-badge&logo=github&color=9c27b0" alt="Forks"></a>
  <a href="https://github.com/AgusXzz/ChiiMD/issues"><img src="https://img.shields.io/github/issues/AgusXzz/ChiiMD?style=for-the-badge&logo=github&color=red" alt="Issues"></a>
  <a href="https://github.com/AgusXzz/ChiiMD/blob/main/LICENSE"><img src="https://img.shields.io/github/license/AgusXzz/ChiiMD?style=for-the-badge&logo=github&color=blue" alt="License"></a>
</p>

<p align="center">
  <a href="https://chat.whatsapp.com/ELDiJRVGKAk5BpQ0o9cSr9?mode=hqrc"><img src="https://img.shields.io/badge/GROUP%20WHATSAPP-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Group WhatsApp"></a>
  <a href="https://whatsapp.com/channel/0029Vb5rT77Ae5Vqi7s27P3L"><img src="https://img.shields.io/badge/CHANNEL%20WHATSAPP-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Channel WhatsApp"></a>
</p>

<p align="center">
  <strong>ChiiBot</strong> is a modern WhatsApp bot built with <strong><a href="https://github.com/WhiskeySockets/Baileys">Baileys</a></strong> with Multi-Device support. The bot is designed to provide an easy-to-use, lightweight, and easy-to-extend experience.
</p>

---

## 📝 Table of Contents

- [✨ Key Features](#-key-features)
- [🚀 Installation & Usage](#-installation--usage)
    - [Prerequisites](#prerequisites)
    - [Installation Steps](#installation-steps)
- [💡 Usage Examples](#-usage-examples)
- [🔧 Configuration](#-configuration)
- [📂 Project Structure](#-project-structure)
- [🧪 Development](#-development)
- [🛠️ Troubleshooting](#️-troubleshooting)
- [🤝 Contributing](#-contributing)
- [📄 License](#-license)
- [🙏 Acknowledgments](#-acknowledgments)

---

## ✨ Key Features

This bot comes with a variety of features organized into plugins to make development and maintenance easier.

| Category           | Description                                                                     |
| ------------------ | ------------------------------------------------------------------------------- |
| **AI**             | Integrated with GPT, Deepseek, and Kimi for smart conversations               |
| **Downloader**     | Download media from Instagram, TikTok, YouTube (MP3/MP4), MediaFire, and more |
| **Entertainment**  | Fun commands such as `checkspirit`, `truth`, `dare`, and interactive games    |
| **Group Management** | Admin tools such as `hidetag`, `totag`, and group settings                  |
| **Utilities**       | Create stickers, QR codes, enhance image quality (`hd`), and much more        |
| **XP System**      | Registration, level-up, and XP tracking system for users                      |
| **Owner**          | Commands reserved for the bot owner (ban, premium, broadcast, etc.)           |

---

## 🚀 Installation & Usage

### Prerequisites

Make sure your system meets the following requirements:

- **Node.js** v20.x or higher
- **npm** or **yarn** as a package manager
- **Git** to clone the repository
- A stable internet connection

### Installation Steps

1. **Clone this repository:**

    ```bash
    git clone https://github.com/AgusXzz/ChiiMD.git
    cd ChiiMD
    ```

2. **Install dependencies:**

    ```bash
    npm install
    ```

    Or if you are using yarn:

    ```bash
    yarn install
    ```

3. **Configure the bot:**

    Edit the `config.js` file as needed (owner number, prefix, etc.).

4. **Run the bot:**

    ```bash
    npm start
    ```

    Or:

    ```bash
    node index.js
    ```

5. **Connect to WhatsApp:**

    Enter the pairing code shown in the terminal using your WhatsApp app to connect the bot.

---

## 💡 Usage Examples

Here are some examples of how to use the bot commands:

### Utilities

- **Creating a sticker from an image:**

    ```
    Send an image with the caption: .sticker
    ```

- **Creating a QR code:**
    ```
    .qrcode https://example.com
    ```

### Downloader

- **Downloading a TikTok video:**

    ```
    .tiktok https://www.tiktok.com/@username/video/12345
    ```

- **Downloading audio from YouTube:**
    ```
    .ytmp3 [YouTube URL]
    ```

### AI & Entertainment

- **Using AI (GPT):**

    ```
    .gpt Who invented the light bulb?
    ```

- **Finding out your spirit companion:**
    ```
    .checkspirit
    ```

### Group Management

- **Hide tag (tag all members):**
    ```
    .hidetag [message]
    ```

---

## 🔧 Configuration

You can customize various aspects of the bot through the `config.js` file. This file uses ESM and populates the `global` object before `main.js` is run:

```javascript
// config.js
global.pairingNumber = 6281234567890;

// [number, name, isDeveloper]
global.owner = [['6281234567890', 'Owner Name', true]];

global.namebot = 'ChiiBOT - MD';
global.author = 'Agus';
global.source = 'https://chat.whatsapp.com/...';

global.wait = 'Loading...';
global.error = 'An Error Occurred...';

global.stickpack = 'Created By';
global.stickauth = global.namebot;

global.multiplier = 38; // The higher this is, the harder it is to level up
```

**Configuration Parameters:**

- `global.pairingNumber`: The WhatsApp number used for the pairing code.
- `global.owner`: Array of `[number, name, isDeveloper]`; `isDeveloper: true` receives plugin error notifications.
- `global.namebot` / `global.author`: The bot's name and creator shown in messages/media.
- `global.source`: Link displayed in linked messages.
- `global.payment`: Donation integration configuration (optional).
- `global.stickpack` / `global.stickauth`: Default sticker metadata.
- `global.multiplier`: Multiplier for the XP required to level up.
- The command prefix (`global.prefix`) is set in `main.js`; by default it supports many characters such as `.`, `!`, `/`, `#`, and `?`.

Changes to `config.js` are monitored by a file watcher; however, for changes to the core structure, restart the bot (`restart` in the terminal) so all modules are reloaded cleanly.

---

## 📂 Project Structure

```
ChiiMD/
├── plugins/          # Feature plugins grouped into category subfolders
│   ├── ai/               # AI integrations
│   ├── database/         # Command aliases stored in the database
│   ├── downloader/       # Media downloaders
│   ├── fun/              # Fun commands
│   ├── game/             # Games
│   ├── group/            # Group management
│   ├── info/             # Bot and user information
│   ├── internal/         # Lifecycle hooks and internal helpers
│   ├── internet/         # Internet utilities
│   ├── main/             # Core commands (menu, enable/disable, etc.)
│   ├── owner/            # Owner-only commands
│   ├── rpg/              # RPG system
│   ├── sticker/          # Sticker creation
│   ├── tools/            # General utilities
│   └── xp/               # XP and registration system
├── lib/              # Core modules & helpers
│   ├── defaults.js       # Default schema for user, chat, settings, database
│   ├── database.js       # Per-message data normalization
│   ├── database-store.js # SQLite persistence + auto-save
│   ├── useSQLite.js     # WhatsApp auth state in SQLite
│   ├── connection.js    # Connection options + connection.update handler
│   ├── plugin-loader.js # Isolated plugin loading/reloading
│   ├── matcher.js       # Prefix, command parsing, command validation
│   ├── roles.js         # Level → user role
│   ├── simple.js        # Baileys socket extensions
│   ├── store.js         # Chat/contact/group cache synchronization
│   ├── print.js         # Incoming message log
│   ├── converter.js     # Media conversion via FFmpeg
│   ├── exif.js          # WebP sticker metadata
│   └── levelling.js     # XP & level calculation
├── assets/           # Static media assets (images, audio, etc.)
├── data/             # Runtime: database.db (created automatically, not committed)
├── sessions/         # Runtime: auth.db (created automatically, not committed)
├── config.js         # Main configuration (global)
├── index.js          # Worker supervisor
├── main.js           # Bootstraps connection, DB, plugins, and handler
├── handler.js        # Dispatches messages to plugins
├── package.json      # Project dependencies and scripts
└── README.md         # Project documentation
```

---

## 🧪 Development

```bash
npm run lint    # Check code style with ESLint
npm run format  # Format automatically with Prettier
```

- New plugins only need a `.js` file inside the matching category subfolder of `plugins/` (for example `plugins/tools/tools-example.js`) with `export default handler` and the metadata `help`, `tags`, `command`. Plugin loading is recursive, and each plugin is registered by its path relative to `plugins/` (for example `tools/tools-example.js`).
- The main database is at `data/database.db` (SQLite WAL, auto-save every 5 seconds) and the WhatsApp session is at `sessions/auth.db`.

---

## 🛠️ Troubleshooting

### Bot cannot connect to WhatsApp

- Make sure you are using the correct pairing code
- Check your internet connection
- Delete the `sessions` folder and try connecting again

### Error when installing dependencies

```bash
# Delete node_modules and package-lock.json
rm -rf node_modules package-lock.json

# Reinstall
npm install
```

### Bot crashes or errors

- Check the error logs in the terminal
- Make sure Node.js is version 20.x or higher
- Check that all dependencies are installed correctly
- Run `npm run lint` to check for code regressions

---

## 🤝 Contributing

Contributions are very welcome and appreciated! Here is how to contribute:

### For Bug Fixes & Small Improvements

1. **Fork this repository**
2. **Create a new branch:**
    ```bash
    git checkout -b fix/bug-name
    ```
3. **Commit your changes:**
    ```bash
    git commit -m "Fix: short description of the fix"
    ```
4. **Push to the branch:**
    ```bash
    git push origin fix/bug-name
    ```
5. **Open a Pull Request**

### For New Features

1. **Open an issue first** to discuss the feature you want to add
2. Once approved, follow the same steps as above with a branch:
    ```bash
    git checkout -b feat/feature-name
    ```

### Guidelines

- Use clear and descriptive commit messages
- Make sure your code follows the existing style guide (`npm run lint`)
- Update the documentation if needed, especially plugin contracts or `lib/` modules

---

## 📄 License

This project is licensed under the [MIT License](LICENSE). You are free to use, modify, and distribute this project in accordance with the license terms.

---

## 🙏 Acknowledgments

- [Baileys](https://github.com/WhiskeySockets/Baileys) - WhatsApp Web API Library
- All contributors who have helped develop this project
- The open source community for their continued support

---

## 📞 Contact & Support

If you have any questions or need help:

- **WhatsApp Group:** [Join Group](https://chat.whatsapp.com/ELDiJRVGKAk5BpQ0o9cSr9?mode=hqrc)
- **WhatsApp Channel:** [Follow Channel](https://whatsapp.com/channel/0029Vb5rT77Ae5Vqi7s27P3L)
- **Issues:** [GitHub Issues](https://github.com/AgusXzz/ChiiMD/issues)

---

<p align="center">
  <em>Made with ❤️ by <a href="https://github.com/AgusXzz">AgusXzz</a></em>
</p>

<p align="center">
  <strong>⭐ If this project is useful to you, don't forget to give it a star! ⭐</strong>
</p>
