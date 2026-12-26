import { canLevelUp } from '../lib/levelling.js';
import { getRole } from '../lib/roles.js';

let handler = (m) => m;

handler.before = function (m) {
	let user = global.db.data.users[m.sender];
	let before = user.level * 1;
	if (user.autolevelup) {
		while (canLevelUp(user.level, user.exp, global.multiplier)) user.level++;
	}

	user.role = getRole(user.level);

	if (user.autolevelup && before !== user.level) {
		m.reply(`Congratulations, You Have Leveled Up!\n\n• Level Up : *${before}* -> *${user.level}*`);
	}

	return true;
};

export default handler;
