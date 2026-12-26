# Arsitektur & Panduan Refactoring ChiiMD

Dokumen ini menjelaskan struktur core ChiiBot setelah refactoring, alasan desainnya, serta aturan pengembangan agar perubahan berikutnya tetap aman dan mudah diuji.

## 1. Tujuan Refactoring

1. **Memisahkan tanggung jawab (separation of concerns)**: bootstrap koneksi, database, plugin loader, pencocokan command, dan handler tidak lagi bercampur dalam file besar.
2. **Menjaga kompatibilitas plugin**: seluruh kontrak lama (`global.db`, `global.plugins`, `conn`, `m.reply`, `handler.before`, `handler.all`, dll.) tetap tersedia.
3. **Mudah diuji**: logika murni dipindahkan ke modul `lib/` yang bisa diuji tanpa koneksi WhatsApp.
4. **Lebih tahan error**: kegagalan satu plugin tidak menghentikan plugin lain; error database saat auto-save dicatat tanpa membuat proses crash.
5. **Dependensi transparan**: package yang di-import langsung oleh core dicantumkan di `package.json`.
6. **Dokumentasi akurat**: cara kerja, struktur folder, dan cara menambah fitur dijelaskan sesuai kode sebenarnya.

## 2. Alur Startup

```
index.js (worker supervisor, restart & console command)
└── main.js (worker process)
    ├── config.js                    → global config (owner, prefix, teks, dll.)
    ├── lib/simple.js               → protoType(), serialize(), makeWASocket()
    ├── lib/database-store.js       → buka data/database.db (SQLite WAL)
    ├── lib/useSQLite.js            → auth state di sessions/auth.db
    ├── lib/connection.js           → opsi koneksi + event connection.update
    ├── lib/plugin-loader.js        → muat & reload plugins/*
    ├── lib/connection.js + handler  → wiring event Baileys
    └── handler.js                   → dispatch pesan ke plugin
```

Ringkas per tahap:

1. `index.js` menjalankan `main.js` di dalam `worker_threads.Worker` dan mengatur restart/reset/exit. Perubahan `main.js` memicu restart otomatis.
2. `main.js` pertama-tama memuat `config.js`, lalu memasang helper kompatibilitas `global.__filename`, `global.__dirname`, `global.__require`, `protoType()`, dan `serialize()`.
3. **Database utama** dibuka oleh `createDatabaseStore({ dbFile: 'data/database.db' })`. Data disimpan sebagai JSON pada tabel `database` (`id = 1`) dengan pragma WAL. Auto-save berjalan setiap 5 detik dan sekaligus membersihkan file temporary lama.
4. **Auth WhatsApp** disimpan terpisah di `sessions/auth.db` melalui `useSQLiteAuthState('sessions')`.
5. `buildConnectionOptions()` membuat opsi Baileys; `createConnectionUpdateHandler()` menangani event `connection.update` (connecting, open, status online, disconnect 401/403/408/428/515).
6. `loadPlugins()` memuat semua file `plugins/*.js` secara terisolasi. Plugin virtual `__Sc__By__AgusXzz__` (`script`/`sc`) tetap didaftarkan di sini.
7. `global.reloadHandler()` mengikat event Baileys ke fungsi di `handler.js` dan memasang template pesan grup pada koneksi (`conn.welcome`, `conn.bye`, dst.).
8. `handler.js` menerima `messages.upsert`, menormalisasi data user/chat/settings, mengeksekusi hook plugin (`all`, `before`, handler utama, `after`), lalu mencatat statistik dan log.

## 3. Struktur Folder

| Path | Peran |
| --- | --- |
| `index.js` | Supervisor worker, restart otomatis, console command (`restart`, `reset`, `exit`). |
| `main.js` | Composition root: konfigurasi global, koneksi, DB, plugin, wiring event. |
| `handler.js` | Dispatcher pesan, permission check, statistik, handler event grup. |
| `config.js` | Konfigurasi global bot (owner, pairing number, prefix, template teks, dll.). |
| `lib/defaults.js` | Skema & factory default untuk user, chat, settings, database. |
| `lib/database.js` | Normalisasi data user/chat/settings per pesan (merge default tanpa menimpa data lama). |
| `lib/database-store.js` | Persistensi SQLite, auto-save, load/save/close. |
| `lib/useSQLite.js` | Auth state Baileys di SQLite (creds + keys). |
| `lib/connection.js` | Factory opsi koneksi dan handler `connection.update`. |
| `lib/plugin-loader.js` | Load, reload, validasi syntax, dan isolasi error plugin. |
| `lib/matcher.js` | Fungsi murni prefix, parsing command, dan validasi `plugin.command`. |
| `lib/roles.js` | Tabel level → role user (menggantikan ternary bersarang di `plugins/_role.js`). |
| `lib/simple.js` | Ekstensi socket Baileys (`makeWASocket`, `smsg`, `serialize`, helper media). |
| `lib/print.js` | Format log pesan masuk. |
| `lib/converter.js` | Konversi media dengan FFmpeg. |
| `lib/exif.js` | Pembuatan sticker WebP + metadata EXIF. |
| `lib/store.js` | Sinkronisasi cache chat/contact/grup Baileys. |
| `lib/levelling.js` | Perhitungan XP dan level. |
| `plugins/*.js` | Plugin fitur (flat directory; nama file menentukan kelompok lewat prefix nama, mis. `rpg-`, `owner-`). |
| `test/*.test.js` | Unit test memakai `node:test`. |
| `docs/ARCHITECTURE.md` | Dokumen ini. |

## 4. Model Data

Data persisten berada di `global.db.data`:

```
{
  users:     { [jid]: { ...DEFAULT_USER, ...fieldTambahan } },
  chats:     { [jid]: { ...DEFAULT_CHAT, ...fieldTambahan } },
  settings:  { [jid]: { ...DEFAULT_SETTINGS } },
  stats:     { [plugin]: { total, success, last, lastSuccess } },
  msgs:      {},
  sticker:   { [hash]: { text, mentionedJid, creator, at, locked } }
}
```

Aturan migrasi data:

- `DEFAULT_USER`, `DEFAULT_CHAT`, `DEFAULT_SETTINGS` di `lib/defaults.js` adalah sumber kebenaran skema.
- `ensureUser`, `ensureChat`, `ensureSettings` menggabungkan default dengan data lama: **field baru otomatis ditambahkan dan nilai lama tidak ditimpa**, termasuk field tambahan yang tidak ada di default.
- User hanya dibuat untuk JID personal `@s.whatsapp.net`; chat grup dibuat ketika `m.isGroup` bernilai true; settings dibuat untuk JID bot.
- Jangan mengubah objek default secara langsung; selalu gunakan factory (`createDefaultUser`, `createDefaultChat`, `createDefaultSettings`, `createDefaultDatabase`).

## 5. Kontrak Plugin

Plugin tetap berupa file ESM di `plugins/` dengan bentuk lama:

```js
const handler = async (m, { conn, args, text, usedPrefix, command }) => {
	// ...
};

handler.help = ['contoh'];
handler.tags = ['tools'];
handler.command = /^contoh$/i;
handler.group = false;
handler.owner = false;
handler.limit = false;

export default handler;
```

Yang dicatat loader:

- Ekspor `default` dipakai jika ada; jika tidak, seluruh namespace module dianggap plugin.
- Metadata yang dikenali handler: `help`, `tags`, `command`, `customPrefix`, `disabled`, `fail`, `rowner`, `owner`, `premium`, `group`, `botAdmin`, `admin`, `private`, `register`, `limit`, `level`, `exp`.
- Hook opsional: `all(m, context)` (dipanggil untuk semua pesan), `before(m, context)` (dikembalikan `true` untuk menghentikan plugin berikutnya), `after(m, context)`.
- `context` berisi `conn`, `match`, `usedPrefix`, `noPrefix`, `command`, `args`, `_args`, `text`, `participants`, `groupMetadata`, `user`, `bot`, `isROwner`, `isOwner`, `isRAdmin`, `isAdmin`, `isBotAdmin`, `isPrems`, `chatUpdate`, `__dirname`, `__filename`.
- Prefix bisa berupa string, RegExp, atau array string/RegExp. `lib/matcher.js` menangani semuanya; untuk array, prefix pertama yang benar-benar cocok yang dipakai.
- Error saat memuat plugin dicatat ke logger dan plugin yang gagal dilewati. Error saat plugin berjalan dikirim ke developer yang ditandai `isDeveloper` di `global.owner` (jika `e.name` ada) dan dibalas ke chat.

### Menambah Plugin Baru

1. Buat file `plugins/<kategori>-<nama>.js`.
2. Export default function (boleh `async`) dengan metadata minimal `help`, `tags`, `command`.
3. Gunakan `global.db.data` atau context untuk mengakses data/fasilitas.
4. Jangan menyimpan state permanen di variabel module kecuali memang disengaja; database tersimpan otomatis setiap 5 detik.
5. Tambahkan test untuk logika murni di `lib/`, bukan di file plugin (plugin bergantung pada `conn`/`global`).

## 6. Dispatch Pesan di `handler.js`

Urutan per pesan:

1. Abaikan pesan kosong; `pushMessage` untuk cache chat.
2. `smsg(conn, m)` menormalisasi pesan Baileys.
3. Normalisasi database (`lib/database.js`).
4. Hitung status `isROwner`, `isOwner`, `isPrems`, lalu cek `gconly` dan `public`.
5. Iterasi seluruh `global.plugins`:
   - jalankan `plugin.all` jika ada (error diisolasi),
   - lewati plugin bertag `admin`,
   - hitung `match` prefix (`lib/matcher.js`),
   - jalankan `plugin.before` jika ada,
   - lewati jika bukan function,
   - parsing command (`usedPrefix`, `command`, `args`, `text`),
   - cek kecocokan `plugin.command`,
   - cek banned chat, permission (`rowner`, `owner`, `premium`, `group`, `botAdmin`, `admin`, `private`, `register`),
   - hitung XP, cek limit & level,
   - jalankan plugin utama, tangkap error,
   - jalankan `plugin.after` di `finally`,
   - hentikan loop setelah command pertama yang cocok.
6. `finally`: update exp/limit user, statistik plugin, log pesan (`lib/print.js`), dan `readMessages` jika `autoread` aktif.

## 7. Koneksi & Error Handling

`lib/connection.js` menangani status disconnect berikut:

| Status | Aksi |
| --- | --- |
| `401` | Hapus folder `sessions`, kirim `restart` ke supervisor, berhenti. |
| `403` | Log akun dibanned lalu `exit(0)`. |
| `408` | Log timeout lalu reload handler dengan restart koneksi. |
| `428` | Log koneksi ditutup lalu reload handler dengan restart koneksi. |
| `515` | Log restart required lalu reload handler dengan restart koneksi. |
| lainnya | Log pesan error lalu reload handler dengan restart koneksi. |

Status `open` mengikuti channel newsletter resmi dan mengganti `conn.newsletterFollow` menjadi no-op agar tidak spam.
Event `call` menolak panggilan jika `settings.anticall` aktif. Handler panggilan lama sekarang dilepas sebelum dipasang ulang, sehingga reload handler tidak menggandakan listener.

## 8. Testing & Quality Gate

```bash
npm test        # node --test (test/*.test.js)
npm run lint    # eslint .
npm run format  # prettier --write .
```

Cakupan test saat ini:

- `test/defaults.test.js` — factory default tidak berbagi referensi & skema utama.
- `test/database.test.js` — merge default tanpa menimpa data lama, guard JID, normalisasi grup/settings.
- `test/database-store.test.js` — round-trip SQLite dan pemulihan JSON rusak.
- `test/matcher.test.js` — prefix string/RegExp/array, parsing command, kecocokan command.
- `test/plugin-loader.test.js` — load terisolasi, reload update/baru/hapus, cache busting, syntax error.
- `test/roles.test.js` — batas level → role persis seperti implementasi lama.
- `test/use-sqlite.test.js` — persistensi creds & key auth state.
- `test/connection.test.js` — perilaku status koneksi.
- `test/handler.test.js` — dispatch command, pengecekan permission owner, dan `participantsUpdate` welcome.

Aturan kontribusi:

- Semua logika baru yang tidak bergantung pada socket Baileys sebaiknya masuk ke `lib/`.
- Fungsi di `lib/` harus tidak mengakses `global` kecuali secara eksplisit diterima sebagai parameter/dependency.
- Pertahankan format log dan teks respons lama kecuali memang sedang memperbaiki bug yang dilaporkan.
- Jalankan `npm test` dan `npm run lint` sebelum commit.

## 9. Hasil Refactoring (Ringkasan Perubahan)

| Sebelum | Sesudah |
| --- | --- |
| `main.js` mencampur setup DB, auth, koneksi, plugin loader, dan watcher. | `main.js` menjadi composition root; tanggung jawab dipindah ke `lib/database-store.js`, `lib/connection.js`, `lib/plugin-loader.js`. |
| Skema default user/chat/settings berada di dalam fungsi `lib/database.js` dan dibuat ulang setiap pesan. | Skema dan factory ada di `lib/defaults.js`; merge memakai spread tanpa mutasi objek bersama. |
| `handler.js` melakukan `await import('./lib/database.js?v=' + Date.now())` dan dynamic import `print.js` setiap pesan. | Static import di `handler.js`; tidak ada overhead dynamic import per pesan. |
| Prefix/command matching ditulis inline di loop plugin. | `lib/matcher.js` (murni, teruji). |
| Role user berupa ternary bersarang ±300 baris di `plugins/_role.js`. | Data-driven `lib/roles.js` dengan tabel `ROLE_TIERS`. |
| `participantsUpdate` memanggil `loadDatabase()` tanpa `global.` dan memakai `conn` global campur `this`; promote memakai `user.id` di dalam deklarasi `user` sendiri. | Memakai `this`/`conn` konsisten, `global.loadDatabase()`, dan `users.id`; event welcome/goodbye di-`await` agar urutan terjaga. |
| `main.js` mendefinisikan `global.__require` tanpa mengimpor `createRequire`. | Import `createRequire` dari `module` ditambahkan. |
| Pairing code `try/catch` hanya membungkus `setTimeout`, error async tidak tertangkap. | `try/catch` dipindah ke dalam callback async. |
| `lib/exif.js` membersihkan file temporary tanpa `await` dan menduplikasi fungsi konversi. | Satu helper konversi, pembersihan `finally` dengan `await`. |
| `package.json` tidak mencantumkan beberapa paket yang di-import langsung (`pino`, `async-mutex`, `@cacheable/node-cache`, `lru-cache`, `form-data`) dan belum punya test script. | Semua dependensi langsung dicantumkan, ada `npm test`, dan `engines.node >= 20`. |
| Tidak ada test otomatis. | 31 unit test dengan `node:test` mencakup modul core dan dispatch handler. |

## 10. Batasan Saat Ini & Langkah Berikutnya

- `lib/simple.js` masih besar dan berisi banyak helper Baileys. Ini sengaja dipertahankan dulu karena seluruh plugin bergantung pada perilaku `conn` yang sudah mapan; jika ingin dipecah, lakukan bertahap dengan mempertahankan named export yang ada (`makeWASocket`, `smsg`, `serialize`, `protoType`, `logic`).
- Kontrak `global.*` dan helper prototipe (`String.prototype.decodeJid`, dll.) masih dipertahankan demi kompatibilitas plugin lama. Plugin baru disarankan memakai import eksplisit untuk util di `lib/`.
- `plugins/` masih berupa folder flat sesuai perilaku loader. Jika ingin kategorisasi folder, `plugin-loader` dapat dibuat rekursif tanpa mengubah kontrak plugin.
- `config.js` masih menyimpan konfigurasi sensitif langsung di repo; untuk deployment publik disarankan memindahkan secret ke environment variable dengan fallback ke nilai lama.
- Lisensi di `package.json` (ISC) dan README (MIT) masih berbeda; perlu ditentukan oleh pemilik proyek.
