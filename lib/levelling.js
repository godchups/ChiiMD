/**
 * Growth curve constant used to calculate XP requirements per level.
 * @type {number}
 */
export const growth = Math.pow(Math.PI / Math.E, 1.618) * Math.E * 0.75;

/**
 * Calculate the XP range needed to reach the next level.
 *
 * @param {number} level - Starting level; negative values are rejected.
 * @param {number} [multiplier=global.multiplier || 1] - XP curve multiplier.
 * @returns {{ min: number, max: number, xp: number }} Minimum XP, maximum XP, and XP span for the level.
 * @throws {TypeError} When `level` is negative.
 */
export function xpRange(level, multiplier = global.multiplier || 1) {
	if (level < 0) throw new TypeError('level cannot be negative value');
	level = Math.floor(level);
	let min = level === 0 ? 0 : Math.round(Math.pow(level, growth) * multiplier) + 1;
	let max = Math.round(Math.pow(++level, growth) * multiplier);
	return {
		min,
		max,
		xp: max - min,
	};
}
/**
 * Determine the level reached for a given amount of XP.
 *
 * @param {number} xp - Total XP; `Infinity` and `NaN` are preserved as special results.
 * @param {number} [multiplier=global.multiplier || 1] - XP curve multiplier.
 * @returns {number} The current level, `-1` for non-positive XP, or the special `Infinity`/`NaN` result.
 */
export function findLevel(xp, multiplier = global.multiplier || 1) {
	if (xp === Infinity) return Infinity;
	if (isNaN(xp)) return NaN;
	if (xp <= 0) return -1;
	let level = 0;
	do level++;
	while (xpRange(level, multiplier).min <= xp);
	return --level;
}
/**
 * Check whether the given XP is enough to advance past a level.
 *
 * @param {number} level - Current level.
 * @param {number} xp - Total XP.
 * @param {number} [multiplier=global.multiplier || 1] - XP curve multiplier.
 * @returns {boolean} `true` when the user can level up.
 */
export function canLevelUp(level, xp, multiplier = global.multiplier || 1) {
	if (level < 0) return false;
	if (xp === Infinity) return true;
	if (isNaN(xp)) return false;
	if (xp <= 0) return false;
	return level < findLevel(xp, multiplier);
}
