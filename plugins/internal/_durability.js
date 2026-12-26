/**
 * Plugin entry point for `_durability.js`; registers the lifecycle hook defined below.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {any}
 */
let handler = (m) => m;

/**
 * Update tool and armor durability, and clamp health to a valid range.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
handler.before = async function (m) {
	let user = db.data.users[m.sender];

	if (user.sword > 0) {
		if (user.sworddurability < 1) {
			user.sworddurability = 30;
			user.sword -= 1;
		}
	}
	if (user.sword == 0) {
		user.sworddurability = 0;
	}

	if (user.pickaxe > 0) {
		if (user.pickaxedurability < 1) {
			user.pickaxedurability = 30;
			user.pickaxe -= 1;
		}
	}
	if (user.pickaxe == 0) {
		user.pickaxedurability = 0;
	}

	if (user.armor > 0) {
		if (user.armordurability < 1) {
			user.armordurability = 30;
			user.armor -= 1;
		}
	}
	if (user.armor == 0) {
		user.armordurability = 0;
	}
	if (user.health > 100) {
		user.health = 100;
	}
	if (user.health < 0) {
		user.health = 0;
	}
};
export default handler;
