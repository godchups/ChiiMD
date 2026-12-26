/**
 * @file Level-based user role table, data-driven so roles can be tuned without changing plugin logic.
 */

/**
 * Ordered role tiers; each tier applies up to and including its `max` level.
 * @type {ReadonlyArray<{ max: number, role: string }>}
 */
export const ROLE_TIERS = Object.freeze([
	{ max: 2, role: 'Newbie ㋡' },
	{ max: 4, role: 'Beginner 1 ⚊¹' },
	{ max: 6, role: 'Beginner 2 ⚊²' },
	{ max: 8, role: 'Beginner 3 ⚊³' },
	{ max: 10, role: 'Beginner 4 ⚊⁴' },
	{ max: 20, role: 'Adventurer 1 ⚌¹' },
	{ max: 30, role: 'Adventurer 2 ⚌²' },
	{ max: 40, role: 'Adventurer 3 ⚌³' },
	{ max: 50, role: 'Adventurer 4 ⚌⁴' },
	{ max: 60, role: 'Adventurer 5 ⚌⁵' },
	{ max: 70, role: 'Fighter 1 ☰¹' },
	{ max: 80, role: 'Fighter 2 ☰²' },
	{ max: 90, role: 'Fighter 3 ☰³' },
	{ max: 100, role: 'Fighter 4 ☰⁴' },
	{ max: 110, role: 'Fighter 5 ☰⁵' },
	{ max: 120, role: 'Brigand 1 ≣¹' },
	{ max: 130, role: 'Brigand 2 ≣²' },
	{ max: 140, role: 'Brigand 3 ≣³' },
	{ max: 150, role: 'Brigand 4 ≣⁴' },
	{ max: 160, role: 'Brigand 5 ≣⁵' },
	{ max: 170, role: 'Swordsman 1 ﹀¹' },
	{ max: 180, role: 'Swordsman 2 ﹀²' },
	{ max: 190, role: 'Swordsman 3 ﹀³' },
	{ max: 200, role: 'Swordsman 4 ﹀⁴' },
	{ max: 210, role: 'Swordsman 5 ﹀⁵' },
	{ max: 220, role: 'Brigand 1 ︾¹' },
	{ max: 230, role: 'Brigand 2 ︾²' },
	{ max: 240, role: 'Brigand 3 ︾³' },
	{ max: 250, role: 'Brigand 4 ︾⁴' },
	{ max: 260, role: 'Brigand 5 ︾⁵' },
	{ max: 270, role: '2nd Lt. Grade 1 ♢¹' },
	{ max: 280, role: '2nd Lt. Grade 2 ♢²' },
	{ max: 290, role: '2nd Lt. Grade 3 ♢³' },
	{ max: 300, role: '2nd Lt. Grade 4 ♢⁴' },
	{ max: 310, role: '2nd Lt. Grade 5 ♢⁵' },
	{ max: 320, role: '1st Lt. Grade 1 ♢♢¹' },
	{ max: 330, role: '1st Lt. Grade 2 ♢♢²' },
	{ max: 340, role: '1st Lt. Grade 3 ♢♢³' },
	{ max: 350, role: '1st Lt. Grade 4 ♢♢⁴' },
	{ max: 360, role: '1st Lt. Grade 5 ♢♢⁵' },
	{ max: 370, role: 'Major Grade 1 ✷¹' },
	{ max: 380, role: 'Major Grade 2 ✷²' },
	{ max: 390, role: 'Major Grade 3 ✷³' },
	{ max: 400, role: 'Major Grade 4 ✷⁴' },
	{ max: 410, role: 'Major Grade 5 ✷⁵' },
	{ max: 420, role: 'Colonel Grade 1 ✷✷¹' },
	{ max: 430, role: 'Colonel Grade 2 ✷✷²' },
	{ max: 440, role: 'Colonel Grade 3 ✷✷³' },
	{ max: 450, role: 'Colonel Grade 4 ✷✷⁴' },
	{ max: 460, role: 'Colonel Grade 5 ✷✷⁵' },
	{ max: 470, role: 'Brigadier Early ✰' },
	{ max: 480, role: 'Brigadier Silver ✩' },
	{ max: 490, role: 'Brigadier gold ✯' },
	{ max: 500, role: 'Brigadier Platinum ✬' },
	{ max: 600, role: 'Brigadier Diamond ✪' },
	{ max: 700, role: 'Hero ' },
	{ max: 800, role: 'Paladin' },
	{ max: 900, role: 'Legend' },
	{ max: 1000, role: 'Demigod' },
]);

/**
 * Role granted when the level exceeds every configured tier.
 * @type {string}
 */
export const DEFAULT_ROLE = ' 𖤐 G O D 𖤐';

/**
 * Resolve the role name for a user level.
 *
 * @param {number} level - User level.
 * @returns {string} The matching role name, or {@link DEFAULT_ROLE} above the highest tier.
 */
export function getRole(level) {
	for (const tier of ROLE_TIERS) {
		if (level <= tier.max) return tier.role;
	}
	return DEFAULT_ROLE;
}
