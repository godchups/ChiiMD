import fs from 'fs';
import { tmpdir } from 'os';
import Crypto from 'crypto';
import ff from 'fluent-ffmpeg';
import webp from 'node-webpmux';
import path from 'path';

const temp = process.platform === 'win32' ? process.env.TEMP : tmpdir();

const IMAGE_WEBP_OPTIONS = [
	'-vcodec',
	'libwebp',
	'-vf',
	"scale='min(320,iw)':min'(320,ih)':force_original_aspect_ratio=decrease,fps=15, pad=320:320:-1:-1:color=white@0.0, split [a][b]; [a] palettegen=reserve_transparent=on:transparency_color=000000 [p]; [b][p] paletteuse",
];

const VIDEO_WEBP_OPTIONS = [
	...IMAGE_WEBP_OPTIONS,
	'-loop',
	'0',
	'-ss',
	'00:00:00',
	'-t',
	'00:00:05',
	'-preset',
	'default',
	'-an',
	'-vsync',
	'0',
];

/**
 * Create a unique temporary file path in the OS temp directory.
 *
 * @param {string} ext - File extension without the leading dot.
 * @returns {string} Absolute temporary file path.
 */
function createTempPath(ext) {
	return path.join(temp, `${Crypto.randomBytes(6).readUIntLE(0, 6).toString(36)}.${ext}`);
}

/**
 * Remove a file while ignoring missing-file errors.
 *
 * @param {string} file - Path to remove.
 * @returns {Promise<void>}
 */
async function removeFile(file) {
	try {
		await fs.promises.unlink(file);
	} catch {}
}

/**
 * Convert media to WebP with FFmpeg and clean up both temporary files.
 *
 * @param {{ data: Buffer, ext?: string }} media - Media bytes and optional source extension.
 * @param {string[]} outputOptions - FFmpeg output options for the conversion.
 * @param {string} defaultExt - Extension used when `media.ext` is not provided.
 * @returns {Promise<Buffer>} The converted WebP bytes.
 */
async function convertToWebp(media, outputOptions, defaultExt) {
	const tmpFileIn = createTempPath(media?.ext || defaultExt);
	const tmpFileOut = createTempPath('webp');

	await fs.promises.writeFile(tmpFileIn, media.data);

	try {
		await new Promise((resolve, reject) => {
			ff(tmpFileIn).on('error', reject).on('end', () => resolve(true)).addOutputOptions(outputOptions).toFormat('webp').saveToFile(tmpFileOut);
		});

		return await fs.promises.readFile(tmpFileOut);
	} finally {
		await Promise.all([removeFile(tmpFileIn), removeFile(tmpFileOut)]);
	}
}

/**
 * Convert an image to a 320px WebP sticker image.
 *
 * @param {{ data: Buffer, ext?: string }} media - Image bytes and optional extension.
 * @returns {Promise<Buffer>} WebP image bytes.
 */
export async function imageToWebp(media) {
	return convertToWebp(media, IMAGE_WEBP_OPTIONS, 'png');
}

/**
 * Convert a video to a short animated WebP sticker.
 *
 * @param {{ data: Buffer, ext?: string }} media - Video bytes and optional extension.
 * @returns {Promise<Buffer>} WebP sticker bytes.
 */
export async function videoToWebp(media) {
	return convertToWebp(media, VIDEO_WEBP_OPTIONS, 'mp4');
}

/**
 * Convert media to WebP and embed WhatsApp sticker EXIF metadata.
 *
 * @param {{ data: Buffer, mimetype: string }} media - Sticker source media.
 * @param {{
 *   packId?: string,
 *   packName?: string,
 *   packPublish?: string,
 *   androidApp?: string,
 *   iOSApp?: string,
 *   emojis?: string[],
 *   isAvatar?: number,
 * } | null} metadata - Sticker pack metadata to embed.
 * @returns {Promise<Buffer>} WebP sticker with EXIF data, or the untouched WebP when metadata is empty.
 * @throws {Error} When the media MIME type is not an image, video, or WebP.
 */
export async function writeExif(media, metadata) {
	const wMedia = /webp/.test(media.mimetype) ? media.data : /image/.test(media.mimetype) ? await imageToWebp(media) : /video/.test(media.mimetype) ? await videoToWebp(media) : '';

	if (!wMedia) throw new Error(`Unsupported sticker media type: ${media.mimetype}`);

	if (!metadata || Object.keys(metadata).length === 0) return wMedia;

	const img = new webp.Image();
	const json = {
		'sticker-pack-id': metadata?.packId || `hisoka-${Date.now()}`,
		'sticker-pack-name': metadata?.packName || '',
		'sticker-pack-publisher': metadata?.packPublish || '',
		'android-app-store-link': metadata?.androidApp || 'https://play.google.com/store/apps/details?id=com.bitsmedia.android.muslimpro',
		'ios-app-store-link': metadata?.iOSApp || 'https://apps.apple.com/id/app/muslim-pro-al-quran-adzan/id388389451?|=id',
		emojis: metadata?.emojis || ['😋', '😎', '🤣', '😂', '😁'],
		'is-avatar-sticker': metadata?.isAvatar || 0,
	};
	const exifAttr = Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00]);
	const jsonBuff = Buffer.from(JSON.stringify(json), 'utf-8');
	const exif = Buffer.concat([exifAttr, jsonBuff]);
	exif.writeUIntLE(jsonBuff.length, 14, 4);
	await img.load(wMedia);
	img.exif = exif;

	return await img.save(null);
}
