/**
 * Handle the `hump`, `suckle`, `sniff`, `confess`, `rape` commands.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `text`, `command`).
 * @returns {Promise<any>}
 */
let handler = async (m, { text, command }) => {
	if (!text) throw 'Who is it?';
	let message;
	if (command == 'hump') {
		message = `Hurry, call me a SIMP, or a SAP. This is PURELY HOW I FEEL. I want to hump ${text}. I'm serious, her cute voice, her pretty face, and especially her stunning body turn up my desire to hump ${text}. I want to lick every layer of her skin. When I'm about to cum, I'll cum with all my heart, on her stomach, face, body, tits, even her asshole I'll cum on until the peak of climax. I'll hug her after I cum, then ask how she is, and we'll enjoy the breeze together while naked. She'll say my humping was great and tell me her feelings, say that she loves me. I'll tell her back how much I love her, and she'll kiss me on the cheek. Then we'll change clothes and spend time watching movies, cuddling and eating our favorite dish. I want ${text} to be my girlfriend, partner, wife, and my life. I love her and want her to be part of my body. Do you think this is a copypasta? Hell no, bro. I type every word expressing my feelings. Whenever you ask who she is, hear this carefully: SHE IS MY WIFE. I love ${text}, and THIS IS PURELY MY THOUGHTS AND FEELINGS.`;
	}
	if (command == 'suckle') {
		message = `TITS TITS I WANT TO SUCK TITS FROM ${text}. ${text}'S BIG FIRM TITS MAKE ME WANT TO SUCK TITS. WRAPPED IN TIGHT CLOTHES, OH SO HOT, CROOOOTOTOTOTOTOT DAMN I'M HORNY, FUCK. ${text}, PLEASE LISTEN CAREFULLY. PLEASE TAKE OFF YOUR CLOTHES FOR JUST A MOMENT PLEASSSE I'M BEGGING YOU, LET MY DRY MOUTH TASTE ${text}'S TITS. LET ME SUCK ON YOUR TITS ${text}. I'M WILLING TO GIVE ANY SACRIFICE WHATEVER IT IS, THAT MONEY I BURN ESPECIALLY JUST FOR YOU. BUT PLEASSSE TAKE OFF YOUR CLOTHES I WANT TO SUCK TITS. TITS TITSSS TITS ${text} SMELLS SO GOOOOOD`;
	}
	if (command == 'sniff') {
		message = `${text} ${text} ${text} ❤️ ❤️ ❤️ SMELLS GOOD SMELLS GOOD SMELLS GOOD SMELLS GOOD HU HA HU HA HU HA, aaaah the smell of ${text}'s hair is so good I want to sniff ${text}'s fragrant scent AAAAAAAAH ~ Her hair.... aaah I want to stroke her hair too ~~ AAAAAH ${text} was already sweet the first time she appeared in the anime ❤️ ❤️ ❤️ SO sweet AAAAAAAAH ${text} AAAAA CUUUUUUUUUUUUUUUUUTE............ ${text} AAAAAAAAAAAAAAAAAAAAGH ❤️ ❤️ ❤️ what ? ${text} isn't real ? You say it's just a delusion ? no, no no no no NOOOOOO I DON'T BELIEVE SHE'S REAL NOOOOOOOOOOOOOOOO I DON'T GIVE A DAMN !! I DON'T CARE ABOUT REALITY, THE POINT IS I DON'T CARE. ❤️ ❤️ ❤️ ${text} my ... ${text} is staring at me on the laptop, ${text} .. do you believe me ? aaaaaaaaaaah thank goodness ${text} I don't want to let go of ${text} aaaaaah ❤️ ❤️ ❤️ YEAAAAAAAAAAAH I STILL HAVE ${text} EVEN IF IT'S NOT THE SAME AAAAAAAAAAAAAAH`;
	}
	if (command == 'confess') {
		message = `I am 22 years old. I love ${text} so much, I have all of her figurines and wallpapers. I pray every night and give thanks for everything she has given me. "${text} is love," I say, "${text} is my reason to live." My friend came into my room and said "YOU'RE DELUSIONAL, YOU DOG!!". I know he's jealous of my devotion to ${text}. So I told him "SHUT UP, BITCH!!". My friend slapped my head and told me to go to sleep. My head hurt and I cried. I lay down on the cold bed, then something warm touched me. It turned out ${text} had come into my room, I was so happy to meet ${text}. She whispered in my ear, "You are my dream." With her hand she reached for me. I spread my buttocks upward for ${text}. She inserted something into my asshole. It hurt so much, but I did it for ${text}. I wanted to give ${text} pleasure. She roared like a lion as she released her love into my asshole. My friend came into my room and said "....... Dog". ${text} looked at my friend and said "It is all over." Using her power, Stellar Restoration, ${text} left my room. "${text} is love" "${text} is life".`;
	}
	if (command == 'rape') {
		message = `I REALLY WANT TO LICK *${text}*'S FEET, I REALLY WANT TO LICK EVERY PART OF HER FEET UNTIL MY SALIVA DRIPS LIKE SWEAT AND THEN FUCK HER EVERY DAY UNTIL OUR BODIES GO NUMB, OH GOD I WANT TO MAKE CHILDREN WITH *${text}* — ENOUGH FOR ONE SOCCER TEAM — AND MAKE ANOTHER SOCCER TEAM TO PLAY AGAINST THE KIDS OF THE FIRST SOCCER TEAM I MADE WITH *${text}*, I WANT TO ENTER EVERY HOLE IN HER BODY, WHETHER IT'S HER NOSTRILS, HER EYES, OR HER ASSHOLE, AND THEN I WILL BE A HUMAN WHO CANNOT LIVE IF I DON'T FUCK EVERY DAY.`;
	}
	m.reply(message);
};
handler.command = handler.help = ['hump', 'suckle', 'sniff', 'confess', 'rape'];
handler.tags = ['fun'];

export default handler;
