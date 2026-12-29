# KyooBot Architecture

This document describes the runtime layout, module responsibilities, and extension rules for KyooBot. The goal is a small, explicit core with a stable plugin contract and testable pure modules.

## High-level Layout

```
index.js (worker supervisor: restart, reset, exit, src/main.js watch)
└── src/main.js (worker process / composition root)
    ├── src/config.js              → layered config loader (config.json + env → typed config + legacy globals)
    ├── src/lib/config-schema.js   → config schema, validation, coercion, env override table
    ├── src/paths.js              → central filesystem roots (data, sessions, tmp, assets, plugins)
    ├── src/lib/simple.js         → Baileys socket extensions facade
    │   ├── src/lib/message.js    → message serialization (smsg / serialize)
    │   ├── src/lib/prototypes.js → legacy prototype helpers (protoType / logic)
    │   ├── src/lib/logger.js     → colored console logger
    │   └── src/lib/socket/*      → socket helpers (media, interactive, contacts, messaging)
    ├── src/lib/database-store.js → storage-backed persistence for bot data
    │   └── src/lib/db/           → storage drivers (sqlite-driver.js, postgres-driver.js, driver.js)
    ├── src/lib/auth-state.js     → Baileys auth state on any storage driver
    ├── src/lib/useSQLite.js      → backwards-compatible SQLite auth entry point
    ├── src/lib/connection.js     → connection options and connection.update lifecycle
    ├── src/lib/plugin-loader.js  → recursive plugin loading, validation, hot reload
    ├── src/lib/matcher.js        → prefix and command parsing
    ├── src/lib/database.js       → per-message default merging
    ├── src/lib/defaults.js       → persistent data schema and factories
    ├── src/lib/roles.js          → level → role table
    ├── src/lib/levelling.js      → XP curve helpers
    ├── src/lib/debug.js          → debug flag parsing and raw logging
    ├── src/lib/print.js          → incoming message log formatting
    ├── src/lib/store.js          → Baileys chat/contact/group cache synchronization
    ├── src/lib/exif.js           → sticker conversion and EXIF metadata
    ├── src/lib/converter.js      → FFmpeg media conversion
    ├── src/lib/utils.js          → shared pure helpers
    └── src/handler.js            → message dispatch and group event handlers
```

Application code lives under `src/`. User-facing folders (`plugins/`, `data/`, `sessions/`, `tmp/`, `assets/`) stay at the repository root; `src/paths.js` resolves them from a single `ROOT_DIR` so modules can move without touching path constants.

## Startup Sequence

1. `index.js` creates a `worker_threads.Worker` for `src/main.js`.
    - Messages `restart` and `reset` restart the worker.
    - `exit` terminates the worker and exits the supervisor.
    - Changes to `src/main.js` trigger a restart.
    - A crashed worker is restarted after a delay.
2. `src/main.js` imports `src/config.js`, which composes environment variables → `config.json` → defaults, validates each field through `src/lib/config-schema.js`, exports the frozen typed `config`, and publishes the legacy globals (`global.debug`, `global.owner`, `global.namebot`, `global.prefix`, `global.storage`, …) for backwards compatibility.
3. Compatibility globals are installed: `global.__filename`, `global.__dirname`, `global.__require`, then `protoType()` and `serialize()`.
4. The main database is opened at `data/database.db` (or PostgreSQL) through `createDatabaseStore`, exposed as `global.db` with `global.loadDatabase()`.
5. WhatsApp auth state is loaded from `sessions/auth.db` (or PostgreSQL) via `useAuthState`.
6. `buildConnectionOptions()` builds Baileys socket options and `makeWASocket()` creates the extended socket assigned to `global.conn`.
7. Plugins are loaded recursively from `plugins/` with `loadPlugins()` and stored in `global.plugins`.
8. `global.reloadHandler()` binds the handler module, group event handlers, connection update handler, credential saver, and call handler to the active socket. It also installs default welcome/bye/promote/demote message templates on `conn`.
9. Optional external binaries (`ffmpeg`, `ffprobe`, ImageMagick, etc.) are detected and exposed as `global.support`.
10. An auto-save timer persists the database every 5 seconds and optionally cleans temporary files.

## Plugin Contract

Every `.js` file under `plugins/` is loaded recursively. The key is its path relative to `plugins/` (for example `rpg/rpg-farm.js`).

```js
const handler = async (m, { conn, args, text, usedPrefix, command }) => {
	// ...
}

handler.help = ['example <text>']
handler.tags = ['tools']
handler.command = /^example$/i

export default handler
```

Recognized metadata:

| Field                | Meaning                                                                              |
| -------------------- | ------------------------------------------------------------------------------------ |
| `help`               | Help entries shown in the menu.                                                      |
| `tags`               | Menu categories; `admin` plugins are skipped by the dispatcher.                      |
| `command`            | String, RegExp, or array of accepted commands.                                       |
| `customPrefix`       | Overrides the global prefix for this plugin.                                         |
| `disabled`           | Skips the plugin entirely.                                                           |
| `fail`               | Custom permission failure handler; defaults to `global.dfail`.                       |
| `owner` / `rowner`   | Requires owner / root owner.                                                         |
| `premium`            | Requires premium status.                                                             |
| `group` / `private`  | Requires a group / private chat.                                                     |
| `admin` / `botAdmin` | Requires group admin / bot admin.                                                    |
| `register`           | Requires a registered user.                                                          |
| `limit`              | Consumes a user limit when the command is allowed.                                   |
| `level`              | Minimum user level.                                                                  |
| `exp`                | XP awarded for the command (default 17).                                             |
| `all(m, ctx)`        | Runs for every message before command matching.                                      |
| `before(m, ctx)`     | Runs before command matching; returning `true` skips this plugin's command handling. |
| `after(m, ctx)`      | Runs in `finally` after the plugin handler.                                          |

The plugin context contains: `match`, `usedPrefix`, `noPrefix`, `command`, `args`, `_args`, `text`, `conn`, `participants`, `groupMetadata`, `user`, `bot`, `isROwner`, `isOwner`, `isRAdmin`, `isAdmin`, `isBotAdmin`, `isPrems`, `chatUpdate`, `__dirname`, `__filename`.

Hook calls (`all`, `before`, main handler, `after`) are invoked with `this === conn` for backwards compatibility. New code should prefer the explicit `conn` field in the context.

### Adding a Plugin

1. Create `plugins/<category>/<category>-<name>.js`.
2. Export a default handler function.
3. Attach at least `help`, `tags`, and `command` metadata for command plugins.
4. Access persistent state through `global.db.data` and `src/lib/defaults.js` schema.
5. Put reusable pure logic in `src/lib/` and add a test in `test/`.

## Message Dispatch

`src/handler.js` processes each `messages.upsert` event in this order:

1. Push the messages into the chat cache (`conn.pushMessage`).
2. Serialize the latest message with `smsg()`.
3. Load the database if needed and merge defaults for the sender, chat, and bot settings (`src/lib/database.js`).
4. Ignore broadcast/newsletter senders, compute owner/premium status, apply `gconly` and `public` settings, and ignore Baileys-generated messages.
5. For each loaded plugin:
    - call `plugin.all` if present (errors are isolated and reported to developers),
    - skip `admin`-tagged plugins,
    - compute prefix match and call `plugin.before` if present,
    - parse the command (`src/lib/matcher.js`) and check `plugin.command`,
    - reject banned chats (except the delete tool),
    - check permission requirements,
    - apply XP, limit, and level rules,
    - run the plugin handler,
    - run `plugin.after` and report limit usage,
    - stop after the first matching plugin.
6. Update user XP/limit, plugin statistics, print the message log, and mark the message read when `autoread` is enabled.

Errors thrown by a plugin are replied to the chat; full error details are sent to owners marked as developer (`global.owner` entries with `isDeveloper === true`).

## Configuration

Configuration is layered, highest priority first:

| Layer              | Source                                                    |
| ------------------ | --------------------------------------------------------- |
| Environment        | `ENV_OVERRIDES` in `src/lib/config-schema.js` (e.g. `BOT_NAME`, `OWNERS`, `DATABASE_URL`, `DEBUG`) |
| `config.json`      | Local, git-ignored file (copy of `config.example.json`)    |
| Defaults           | `FIELDS` in `src/lib/config-schema.js`                     |

`buildConfig()` deep-merges the layers, then coerces every field (strings trimmed, numbers bounded, owners normalized, storage aliases mapped). Problems are collected as `errors`/`warnings` strings that name the exact config path; invalid fields fall back to their default so the bot can still start. The result is deep-frozen and exported as `config`; `applyConfigGlobals()` mirrors it onto the legacy `global.*` names. `config.schema.json` documents every field for editor validation.

## Persistent Data

`global.db.data` has the following top-level namespaces (see `src/lib/defaults.js`):

```js
{
  users:    { [jid]: { ...DEFAULT_USER, ...customFields } },
  chats:    { [jid]: { ...DEFAULT_CHAT, ...customFields } },
  settings: { [jid]: { ...DEFAULT_SETTINGS } },
  stats:    { [pluginName]: { total, success, last, lastSuccess } },
  msgs:     {},
  sticker:  { [hash]: { text, mentionedJid, creator, at, locked } }
}
```

Merging rules: defaults fill missing fields, existing values and unknown fields are preserved. Never mutate the default objects; use the factory functions (`createDefaultUser`, `createDefaultChat`, `createDefaultSettings`, `createDefaultDatabase`).

Data is stored as JSON in the `database` table (`id = 1`) using SQLite WAL mode or PostgreSQL, depending on `global.storage`. Corruption in the stored JSON is logged and resets the in-memory data to defaults.

## Storage Backends

`createDatabaseStore` and `useAuthState` accept a backend `kind` and delegate to a driver from `src/lib/db/`:

| Kind       | Module                 | Notes                                                            |
| ---------- | ---------------------- | ---------------------------------------------------------------- |
| `sqlite`   | `sqlite-driver.js`     | `better-sqlite3`, WAL mode. Default. Storage at `data/`/`sessions/`. |
| `postgres` | `postgres-driver.js`   | `pg` connection pool. Optional schema via `searchPath`.          |

Both drivers implement the same async interface (`getState`, `seedState`, `setState`, `getCreds`, `setCreds`, `getKey`, `setKey`, `deleteKey`, `close`), so the store and auth layers are backend-agnostic. Backend selection is read from `storage` in `config.json` (or `STORAGE_DATABASE` / `STORAGE_AUTH` env vars) in `src/main.js`; PostgreSQL tests auto-skip unless `TEST_DATABASE_URL` is set.

## Connection Lifecycle

`src/lib/connection.js` handles `connection.update` events:

| Status | Action                                                                         |
| ------ | ------------------------------------------------------------------------------ |
| `401`  | Remove the `sessions` directory, ask the supervisor to restart, stop handling. |
| `403`  | Log that the account is banned and exit with code `0`.                         |
| `408`  | Log timeout and reload the handler with a fresh connection.                    |
| `428`  | Log connection closed and reload the handler with a fresh connection.          |
| `515`  | Log restart required and reload the handler with a fresh connection.           |
| other  | Log the error message and reload the handler with a fresh connection.          |

On `open`, the bot follows the configured newsletter channel and replaces `conn.newsletterFollow` with a no-op. Calls are rejected when `settings.anticall` is enabled.

## Socket Extensions

`makeWASocket()` in `src/lib/simple.js` wraps a Baileys socket and attaches:

- `sendMessage` — adds the bot's embedded music annotation and automatic mention parsing.
- `decodeJid`, `profilePictureUrl`, `getJid`, `parseMention`, `getName` — JID and contact helpers.
- `getFile`, `sendFile`, `sendSticker`, `sendMedia`, `downloadM`, `adReply` — media helpers with separate LRU caches for files, sent media, previews, and downloads.
- `sendAlbum`, `sendAlbumMessage`, `sendButton` — interactive/album helpers.
- `sendContact`, `reply`, `sendGroupV4Invite` — messaging helpers.
- `cMod`, `copyNForward`, `loadMessage`, `insertAllGroup`, `pushMessage`, `serializeM` — message/cache helpers.
- `logger` — colored console logger.
- `setStatus` — fallback IQ-based status setter when Baileys does not provide one.

Message-level helpers are installed on `proto.WebMessageInfo.prototype` by `serialize()` in `src/lib/message.js`: `chat`, `sender`, `mtype`, `msg`, `text`, `quoted`, `mediaType`, `download`, `reply`, `react`, `edit`, `copy`, `forward`, `copyNForward`, `cMod`, `delete`, `getQuotedObj`, etc.

## Debug Mode

Debug mode can be enabled with:

```bash
npm run debug
node index.js --debug
DEBUG=true npm start
KYOO_DEBUG=1 npm start
```

or by setting `"debug": true` in `config.json`. In debug mode, raw Baileys events and messages are printed in full (no truncation), along with parsed message metadata, plugin dispatch/done/error logs with durations, connection/call/delete events, and Baileys internal debug logs.

## Quality & Testing

```bash
npm test          # node --test (test/*.test.js)
npm run lint      # eslint .
npm run format    # prettier --write .
npm run check     # lint + tests
```

Test coverage includes:

- config layering, validation, and environment overrides,
- defaults and database default merging,
- SQLite database store round-trip and corrupted JSON recovery,
- SQLite auth state persistence,
- matcher/parsing behavior,
- plugin loader isolation and reload behavior,
- role and levelling boundaries,
- debug flag parsing and logging,
- message serialization and quoted/media helpers,
- connection status handling,
- handler command dispatch, permissions, and group welcome flow,
- shared utility helpers,
- plugin discovery/load smoke test across all plugin files.
