# ChiiMD Architecture & Refactoring Guide

This document explains the ChiiBot core structure after refactoring, the reasoning behind its design, and development rules to keep future changes safe and easy to test.

## 1. Refactoring Goals

1. **Separation of concerns**: connection bootstrap, database, plugin loader, command matching, and handler are no longer mixed together in one large file.
2. **Maintain plugin compatibility**: all legacy contracts (`global.db`, `global.plugins`, `conn`, `m.reply`, `handler.before`, `handler.all`, etc.) remain available.
3. **Easy to test**: pure logic is moved into `lib/` modules that can be tested without a WhatsApp connection.
4. **More resilient**: a single plugin failure does not stop other plugins; database errors during auto-save are logged without crashing the process.
5. **Transparent dependencies**: packages imported directly by the core are listed in `package.json`.
6. **Accurate documentation**: how things work, the folder structure, and how to add features are explained according to the actual code.

## 2. Startup Flow

```
index.js (worker supervisor, restart & console command)
└── main.js (worker process)
    ├── config.js                    → global config (owner, prefix, text, etc.)
    ├── lib/simple.js               → protoType(), serialize(), makeWASocket()
    ├── lib/database-store.js       → opens data/database.db (SQLite WAL)
    ├── lib/useSQLite.js            → auth state in sessions/auth.db
    ├── lib/connection.js           → connection options + connection.update event
    ├── lib/plugin-loader.js        → loads & reloads plugins/*
    ├── lib/connection.js + handler  → Baileys event wiring
    └── handler.js                   → dispatches messages to plugins
```

Summary by stage:

1. `index.js` runs `main.js` inside a `worker_threads.Worker` and manages restart/reset/exit. Changes to `main.js` trigger an automatic restart.
2. `main.js` first loads `config.js`, then installs the compatibility helpers `global.__filename`, `global.__dirname`, `global.__require`, `protoType()`, and `serialize()`.
3. **Main database** is opened by `createDatabaseStore({ dbFile: 'data/database.db' })`. Data is stored as JSON in the `database` table (`id = 1`) with the WAL pragma. Auto-save runs every 5 seconds and also cleans up old temporary files.
4. **WhatsApp auth** is stored separately in `sessions/auth.db` via `useSQLiteAuthState('sessions')`.
5. `buildConnectionOptions()` builds the Baileys options; `createConnectionUpdateHandler()` handles the `connection.update` event (connecting, open, online status, disconnect 401/403/408/428/515).
6. `loadPlugins()` loads all `plugins/*.js` files in isolation. The virtual plugin `__Sc__By__AgusXzz__` (`script`/`sc`) is still registered here.
7. `global.reloadHandler()` binds Baileys events to functions in `handler.js` and installs group message templates on the connection (`conn.welcome`, `conn.bye`, etc.).
8. `handler.js` receives `messages.upsert`, normalizes user/chat/settings data, runs plugin hooks (`all`, `before`, main handler, `after`), then records statistics and logs.

## 3. Folder Structure

| Path | Role |
| --- | --- |
| `index.js` | Worker supervisor, automatic restart, console commands (`restart`, `reset`, `exit`). |
| `main.js` | Composition root: global configuration, connection, DB, plugins, event wiring. |
| `handler.js` | Message dispatcher, permission checks, statistics, group event handlers. |
| `config.js` | Global bot configuration (owner, pairing number, prefix, text templates, etc.). |
| `lib/defaults.js` | Default schema & factories for user, chat, settings, database. |
| `lib/database.js` | Per-message normalization of user/chat/settings data (merges defaults without overwriting existing data). |
| `lib/database-store.js` | SQLite persistence, auto-save, load/save/close. |
| `lib/useSQLite.js` | Baileys auth state in SQLite (creds + keys). |
| `lib/connection.js` | Factory for connection options and the `connection.update` handler. |
| `lib/plugin-loader.js` | Load, reload, syntax validation, and plugin error isolation. |
| `lib/matcher.js` | Pure functions for prefix, command parsing, and `plugin.command` validation. |
| `lib/roles.js` | Level → user role table (replaces the nested ternary in `plugins/_role.js`). |
| `lib/simple.js` | Baileys socket extensions (`makeWASocket`, `smsg`, `serialize`, media helpers). |
| `lib/print.js` | Formatting for incoming message logs. |
| `lib/converter.js` | Media conversion with FFmpeg. |
| `lib/exif.js` | WebP sticker creation + EXIF metadata. |
| `lib/store.js` | Baileys chat/contact/group cache synchronization. |
| `lib/levelling.js` | XP and level calculations. |
| `plugins/*.js` | Feature plugins (flat directory; the file name determines the group through a name prefix, e.g. `rpg-`, `owner-`). |
| `test/*.test.js` | Unit tests using `node:test`. |
| `docs/ARCHITECTURE.md` | This document. |

## 4. Data Model

Persistent data lives in `global.db.data`:

```
{
  users:     { [jid]: { ...DEFAULT_USER, ...extraField } },
  chats:     { [jid]: { ...DEFAULT_CHAT, ...extraField } },
  settings:  { [jid]: { ...DEFAULT_SETTINGS } },
  stats:     { [plugin]: { total, success, last, lastSuccess } },
  msgs:      {},
  sticker:   { [hash]: { text, mentionedJid, creator, at, locked } }
}
```

Data migration rules:

- `DEFAULT_USER`, `DEFAULT_CHAT`, `DEFAULT_SETTINGS` in `lib/defaults.js` are the source of truth for the schema.
- `ensureUser`, `ensureChat`, `ensureSettings` merge defaults with existing data: **new fields are added automatically and existing values are never overwritten**, including extra fields that are not in the defaults.
- Users are only created for personal `@s.whatsapp.net` JIDs; group chats are created when `m.isGroup` is true; settings are created for the bot JID.
- Never modify default objects directly; always use the factories (`createDefaultUser`, `createDefaultChat`, `createDefaultSettings`, `createDefaultDatabase`).

## 5. Plugin Contract

Plugins remain ESM files in `plugins/` with the same shape as before:

```js
const handler = async (m, { conn, args, text, usedPrefix, command }) => {
	// ...
};

handler.help = ['example'];
handler.tags = ['tools'];
handler.command = /^example$/i;
handler.group = false;
handler.owner = false;
handler.limit = false;

export default handler;
```

What the loader registers:

- The `default` export is used if present; otherwise, the entire module namespace is treated as the plugin.
- Metadata recognized by the handler: `help`, `tags`, `command`, `customPrefix`, `disabled`, `fail`, `rowner`, `owner`, `premium`, `group`, `botAdmin`, `admin`, `private`, `register`, `limit`, `level`, `exp`.
- Optional hooks: `all(m, context)` (called for every message), `before(m, context)` (return `true` to stop subsequent plugins), `after(m, context)`.
- `context` contains `conn`, `match`, `usedPrefix`, `noPrefix`, `command`, `args`, `_args`, `text`, `participants`, `groupMetadata`, `user`, `bot`, `isROwner`, `isOwner`, `isRAdmin`, `isAdmin`, `isBotAdmin`, `isPrems`, `chatUpdate`, `__dirname`, `__filename`.
- A prefix can be a string, a RegExp, or an array of strings/RegExps. `lib/matcher.js` handles all of them; for arrays, the first prefix that actually matches is used.
- Errors while loading a plugin are logged to the logger and the failed plugin is skipped. Errors while a plugin is running are sent to developers marked with `isDeveloper` in `global.owner` (if `e.name` exists) and replied to the chat.

### Adding a New Plugin

1. Create a file `plugins/<category>-<name>.js`.
2. Export a default function (may be `async`) with at least the metadata `help`, `tags`, `command`.
3. Use `global.db.data` or the context to access data/facilities.
4. Do not store permanent state in module variables unless intentional; the database is saved automatically every 5 seconds.
5. Add tests for pure logic in `lib/`, not in plugin files (plugins depend on `conn`/`global`).

## 6. Message Dispatch in `handler.js`

Order per message:

1. Ignore empty messages; `pushMessage` for the chat cache.
2. `smsg(conn, m)` normalizes the Baileys message.
3. Normalize the database (`lib/database.js`).
4. Compute `isROwner`, `isOwner`, `isPrems` status, then check `gconly` and `public`.
5. Iterate over all `global.plugins`:
   - run `plugin.all` if present (errors are isolated),
   - skip plugins tagged `admin`,
   - compute the prefix `match` (`lib/matcher.js`),
   - run `plugin.before` if present,
   - skip if it is not a function,
   - parse the command (`usedPrefix`, `command`, `args`, `text`),
   - check the `plugin.command` match,
   - check banned chats and permissions (`rowner`, `owner`, `premium`, `group`, `botAdmin`, `admin`, `private`, `register`),
   - compute XP, check limit & level,
   - run the main plugin, catch errors,
   - run `plugin.after` in `finally`,
   - stop the loop after the first matching command.
6. `finally`: update the user's exp/limit, plugin statistics, message log (`lib/print.js`), and `readMessages` if `autoread` is active.

## 7. Connection & Error Handling

`lib/connection.js` handles the following disconnect statuses:

| Status | Action |
| --- | --- |
| `401` | Delete the `sessions` folder, send `restart` to the supervisor, stop. |
| `403` | Log that the account is banned, then `exit(0)`. |
| `408` | Log timeout, then reload the handler with a connection restart. |
| `428` | Log that the connection was closed, then reload the handler with a connection restart. |
| `515` | Log that a restart is required, then reload the handler with a connection restart. |
| other | Log the error message, then reload the handler with a connection restart. |

On `open`, the bot follows the official newsletter channel and replaces `conn.newsletterFollow` with a no-op to prevent spam.
The `call` event rejects calls when `settings.anticall` is active. The old call handler is now removed before being attached again, so reloading the handler does not duplicate listeners.

## 8. Testing & Quality Gate

```bash
npm test        # node --test (test/*.test.js)
npm run lint    # eslint .
npm run format  # prettier --write .
```

Current test coverage:

- `test/defaults.test.js` — default factories do not share references, and the main schema.
- `test/database.test.js` — merges defaults without overwriting existing data, JID guard, group/settings normalization.
- `test/database-store.test.js` — SQLite round-trip and recovery from corrupted JSON.
- `test/matcher.test.js` — string/RegExp/array prefixes, command parsing, command matching.
- `test/plugin-loader.test.js` — isolated loading, reload update/new/delete, cache busting, syntax error.
- `test/roles.test.js` — level → role boundaries exactly match the previous implementation.
- `test/use-sqlite.test.js` — persistence of auth state creds & keys.
- `test/connection.test.js` — connection status behavior.
- `test/handler.test.js` — command dispatch, owner permission checks, and the `participantsUpdate` welcome flow.

Contribution rules:

- All new logic that does not depend on the Baileys socket should go in `lib/`.
- Functions in `lib/` must not access `global` unless explicitly accepted as a parameter/dependency.
- Keep the existing log format and response text unless you are actually fixing a reported bug.
- Run `npm test` and `npm run lint` before committing.

## 9. Refactoring Results (Summary of Changes)

| Before | After |
| --- | --- |
| `main.js` mixed DB setup, auth, connection, plugin loader, and watcher. | `main.js` is now the composition root; responsibilities were moved to `lib/database-store.js`, `lib/connection.js`, and `lib/plugin-loader.js`. |
| The default user/chat/settings schema lived inside functions in `lib/database.js` and was rebuilt on every message. | Schema and factories live in `lib/defaults.js`; merging uses spread without mutating shared objects. |
| `handler.js` ran `await import('./lib/database.js?v=' + Date.now())` and a dynamic import of `print.js` on every message. | Static imports in `handler.js`; no per-message dynamic import overhead. |
| Prefix/command matching was written inline in the plugin loop. | `lib/matcher.js` (pure, tested). |
| User roles were a nested ternary of ±300 lines in `plugins/_role.js`. | Data-driven `lib/roles.js` with the `ROLE_TIERS` table. |
| `participantsUpdate` called `loadDatabase()` without `global.` and mixed global `conn` with `this`; promote used `user.id` inside the `user` declaration itself. | Uses `this`/`conn` consistently, `global.loadDatabase()`, and `users.id`; welcome/goodbye events are `await`ed to preserve ordering. |
| `main.js` defined `global.__require` without importing `createRequire`. | `createRequire` is imported from `module`. |
| The pairing code `try/catch` only wrapped `setTimeout`, so async errors were not caught. | The `try/catch` was moved inside the async callback. |
| `lib/exif.js` cleaned up temporary files without `await` and duplicated the conversion function. | One conversion helper, with cleanup in `finally` using `await`. |
| `package.json` did not list several packages imported directly (`pino`, `async-mutex`, `@cacheable/node-cache`, `lru-cache`, `form-data`) and had no test script. | All direct dependencies are listed, `npm test` exists, and `engines.node >= 20`. |
| No automated tests. | 31 unit tests with `node:test` covering core modules and handler dispatch. |

## 10. Current Limitations & Next Steps

- `lib/simple.js` is still large and contains many Baileys helpers. This is intentionally kept for now because all plugins depend on the established `conn` behavior; if you want to split it, do so gradually while keeping the existing named exports (`makeWASocket`, `smsg`, `serialize`, `protoType`, `logic`).
- The `global.*` contract and prototype helpers (`String.prototype.decodeJid`, etc.) are still kept for compatibility with old plugins. New plugins are encouraged to use explicit imports for utilities in `lib/`.
- `plugins/` is still a flat folder to match the loader's behavior. If you want folder-based categorization, `plugin-loader` can be made recursive without changing the plugin contract.
- `config.js` still stores sensitive configuration directly in the repository; for public deployments, it is recommended to move secrets to environment variables with fallbacks to the old values.
- The license in `package.json` (ISC) and README (MIT) still differ; this needs to be decided by the project owner.
