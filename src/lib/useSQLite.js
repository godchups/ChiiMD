/**
 * @file Backwards-compatible entry point for the SQLite Baileys auth state.
 *
 * The implementation now lives in `lib/auth-state.js` so it can be shared with
 * the PostgreSQL backend. This module is kept as the stable public export.
 */

export { createAuthStateStore, useSQLiteAuthState, useAuthState } from './auth-state.js'
export { default } from './auth-state.js'
