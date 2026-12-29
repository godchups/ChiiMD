/**
 * @file Central filesystem roots.
 *
 * The runtime lives under `src/`, while user-facing folders (`plugins/`,
 * `data/`, `sessions/`, `tmp/`, `assets/`) stay at the repository root. Deriving
 * every path from a single `ROOT_DIR` keeps the codebase robust when modules
 * move between folders.
 */

import path from 'path'
import { fileURLToPath } from 'url'

/** Directory containing this module (`src/`). */
export const SRC_DIR = path.dirname(fileURLToPath(import.meta.url))

/** Repository root (the parent of `src/`). */
export const ROOT_DIR = path.resolve(SRC_DIR, '..')

/** Resolved paths for the top-level runtime folders. */
export const paths = Object.freeze({
	data: path.join(ROOT_DIR, 'data'),
	sessions: path.join(ROOT_DIR, 'sessions'),
	tmp: path.join(ROOT_DIR, 'tmp'),
	assets: path.join(ROOT_DIR, 'assets'),
	plugins: path.join(ROOT_DIR, 'plugins'),
})
