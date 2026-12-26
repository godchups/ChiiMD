import { promises } from 'fs'
import path from 'path'
import { spawn } from 'child_process'
import { fileURLToPath } from 'url'

const TMP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../tmp')

/**
 * Run FFmpeg on a temporary file and return the converted output.
 *
 * @param {Buffer} buffer - Input media bytes.
 * @param {string[]} [args=[]] - FFmpeg arguments inserted before the output path.
 * @param {string} [ext=''] - Input file extension.
 * @param {string} [ext2=''] - Output file extension.
 * @returns {Promise<{ data: Buffer, filename: string, delete: () => Promise<void> }>} Converted media and cleanup helper.
 */
async function ffmpeg(buffer, args = [], ext = '', ext2 = '') {
	const tmp = path.join(TMP_DIR, `${Date.now()}.${ext}`)
	const out = `${tmp}.${ext2}`
	await promises.mkdir(TMP_DIR, { recursive: true })
	await promises.writeFile(tmp, buffer)

	try {
		await new Promise((resolve, reject) => {
			spawn('ffmpeg', ['-y', '-i', tmp, ...args, out])
				.on('error', reject)
				.on('close', (code) => {
					if (code !== 0) reject(new Error(`FFmpeg exited with code ${code}`))
					else resolve()
				})
		})

		const data = await promises.readFile(out)

		return {
			data,
			filename: out,
			delete() {
				return promises.unlink(out)
			},
		}
	} finally {
		try {
			await promises.unlink(tmp)
		} catch {}
	}
}

/**
 * Convert media into a WhatsApp voice note (Opus in OGG).
 *
 * @param {Buffer} buffer - Input media bytes.
 * @param {string} ext - Input file extension.
 * @returns {Promise<{ data: Buffer, filename: string, delete: () => Promise<void> }>} Converted voice note.
 */
function toPTT(buffer, ext) {
	return ffmpeg(buffer, ['-vn', '-c:a', 'libopus', '-b:a', '128k', '-vbr', 'on'], ext, 'ogg')
}

/**
 * Convert media into WhatsApp-compatible audio.
 *
 * @param {Buffer} buffer - Input media bytes.
 * @param {string} ext - Input file extension.
 * @returns {Promise<{ data: Buffer, filename: string, delete: () => Promise<void> }>} Converted audio.
 */
function toAudio(buffer, ext) {
	return ffmpeg(buffer, ['-vn', '-ar', '44100', '-ac', '2', '-b:a', '192k', '-f', 'mp3'], ext, 'opus')
}

/**
 * Convert media into an MP4 video.
 *
 * @param {Buffer} buffer - Input media bytes.
 * @param {string} ext - Input file extension.
 * @returns {Promise<{ data: Buffer, filename: string, delete: () => Promise<void> }>} Converted video.
 */
function toVideo(buffer, ext) {
	return ffmpeg(buffer, ['-c:v', 'libx264', '-c:a', 'aac', '-ab', '128k', '-ar', '44100', '-crf', '32', '-preset', 'slow'], ext, 'mp4')
}

export { toAudio, toPTT, toVideo, ffmpeg }
