/**
 * Handle the `checkspirit` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`, `usedPrefix`, `command`, `text`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn, usedPrefix, command, text }) => {
	conn.spirit = conn.spirit || {};

	if (!text) throw `Enter your name!\n\nExample:\n${usedPrefix + command} Abay gay`;

	let data = conn.spirit[text] || pickRandom(spiritList);
	conn.spirit[text] = data;

	let result = `
👤 Name: *${text}*
🔮 Your spirit companion is: *${data.name}*

📖 Explanation:
${data.description}
  `.trim();

	await m.reply(result);
};

handler.help = ['checkspirit'];
handler.tags = ['fun'];
handler.command = /^checkspirit$/i;

export default handler;

/**
 * Pick a random item from a list.
 * @param {Array<any>} list - Items to choose from.
 * @returns {any}
 */
function pickRandom(list) {
	return list[Math.floor(Math.random() * list.length)];
}

const spiritList = [
	{ name: 'Swamp Cat', description: 'Roams the swamp, loves meowing together with a swamp ghost' },
	{ name: 'Ocean Monitor Lizard', description: 'Has gills, but is allergic to water' },
	{ name: 'Electric Fan', description: 'Loves to spin but stays in one place' },
	{ name: 'Farhan Kebab', description: 'Just hearing the name makes you hungry' },
	{ name: 'Rossi on a Pedicab', description: 'MotoGP champion but rides a pedicab' },
	{ name: 'Indomaret Clerk', description: 'Never runs out of smiles, just like a discount promo' },
	{ name: 'Treasure Chest', description: 'Can hold gold, can also hold debt' },
	{ name: 'Funny Female Ghost', description: 'Loves cracking jokes, makes the money-stealing imp laugh' },
	{ name: 'Three-Headed Shrouded Ghost', description: 'Lots of heads, but still empty inside' },
	{ name: 'Old Man Yunus', description: 'A legendary old man, can play soccer while flying' },
	{ name: 'Charger Plug', description: 'Can charge batteries, but tends to overheat' },
	{ name: 'Green Banana', description: 'Deceptively sweet, just like an ex' },
	{ name: 'Red Zebra', description: 'Rare, only shows up when you owe money' },
	{ name: 'Wet Towel', description: 'Always sticks around, especially after a shower' },
	{ name: 'Money-Stealing Imp', description: 'Expert in the black economy. Master of the empty wallet' },
	{ name: 'Horse Dick', description: 'The most "overpowered" mystical power' },
	{ name: 'Goat Torpedo', description: 'Can explode if poked' },
	{ name: 'Black Ant', description: 'Small but loves causing trouble in the kitchen' },
	{ name: 'Red Dragon', description: 'Likes to appear when the power goes out' },
	{ name: 'Barbie', description: 'Pretty but cannot cook' },
	{ name: 'Handsome Ogre Ghost', description: 'The boy-band version of an ogre ghost' },
	{ name: 'Hexing Kid', description: "Small but pulls out the neighbor's gray hairs" },
	{ name: 'Missing Underwear', description: 'The biggest source of mystery in the boarding house' },
	{ name: 'Spilled Milk', description: 'Likes making the floor slippery and hearts anxious' },
	{ name: 'Flying Snakehead Fish', description: 'Flies when sleepy' },
	{ name: 'Smelly Pillow', description: 'A shield for sleep and a paralyzer for enemies' },
	{ name: 'Magic Spatula', description: 'If thrown, it comes back by itself' },
	{ name: 'Knock-Off Flying Broom', description: 'Can only hover 3 cm' },
	{ name: 'Lion with Glasses', description: 'Nearsighted eyes, but still fierce' },
	{ name: 'Ogre Ghost Fashion Week', description: 'Scary but stylish' },
	{ name: 'Reborn Ghost Granny', description: 'The young version, addicted to TikTok' },
	{ name: 'Magical Eraser', description: 'Can erase memories of an ex' },
	{ name: 'Flying Wok', description: 'The ultimate mom weapon' },
	{ name: 'Cute Frog', description: 'Its croak makes people fall in love' },
	{ name: 'Mystical Fritter', description: 'If burned, it releases a mantra' },
	{ name: 'Refillable Water Bottle', description: 'Pure, but beware of bacteria' },
	{ name: 'Haunted Fridge', description: 'Little inside, lots of noise' },
	{ name: 'Ghostly Flip-Flops', description: 'The pain goes straight to the heart' },
	{ name: 'Unstable Crab', description: 'Sometimes pinches, sometimes cries' },
	{ name: 'Dried Toothpaste', description: 'Useless but still in the bathroom' },
	{ name: "Devil's Rambutan", description: 'Fine thorns, horror inside' },
	{ name: 'Flying Satay', description: "Can disappear if you don't watch it" },
	{ name: 'Bitter Coffee', description: 'Brews both heartache and clarity' },
	{ name: 'Waiting Spiced Drink', description: 'Warm, but gives you chills' },
	{ name: 'Bloody Green Jelly', description: 'Bought in another realm' },
	{ name: 'Snake-Head Meatball', description: 'Chewy, but sharp' },
	{ name: 'Magic Screwdriver', description: "Can open up people's fate" },
	{ name: 'Broken TV', description: 'Ant-like picture, imp inside' },
	{ name: 'Used Tissue', description: 'The spirit of an ex who is hard to forget' },
	{ name: 'Leaky Tent', description: 'Keeps you close to water and suffering' },
	{ name: 'Crying Piggy Bank', description: 'When opened, it is full of debt' },
	{ name: 'Five-Legged Chicken', description: 'Runs fast, confused about shoes' },
	{ name: 'Living Potato', description: 'Fry it a little and it runs away' },
	{ name: 'Mystical Chopsticks', description: 'Great for attracting negative energy' },
	{ name: 'Cracked Glass', description: 'Easily broken, like our relationship' },
	{ name: 'Anti-Soulmate Hat', description: 'Wear it = single for life' },
	{ name: 'Possessed Flashlight', description: 'Sometimes turns on, sometimes prays by itself' },
	{ name: 'Cursed Tie', description: 'Whoever wears it becomes lovesick' },
	{ name: 'Mystical Fried Noodles', description: 'Smells delicious, makes you forget the world' },
	{ name: 'Alien Pancake', description: 'A taste unknown to humankind' },
	{ name: 'Laggy Phone', description: 'A spirit of god-level patience' },
	{ name: 'Lost TV Remote', description: 'Can show up in the fridge' },
	{ name: 'Dim Lamp', description: 'Creates a horror aura even in daylight' },
	{ name: 'Magic Rat', description: 'Can steal instant noodles' },
	{ name: 'Misty Clothesline', description: 'Disappears when it rains' },
	{ name: 'Heavenly-Scented Jacket', description: 'The smell is strange but soothing to the heart' },
	{ name: 'Mystery Doll', description: 'Its smile tortures the soul' },
	{ name: 'Female Ghost Horn', description: 'One honk and the neighbors faint' },
	{ name: 'Failed Mosquito Repellent', description: 'The more you use it, the more mosquitoes there are' },
	{ name: 'Short-Tempered Lighter', description: "Only lights up when you don't need it" },
	{ name: 'Magic Mirror', description: 'When you look, your face turns into your ex' },
	{ name: 'Magical Face Powder', description: 'Apply it and it vanishes, your face vanishes too' },
];
