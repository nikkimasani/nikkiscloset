// Taxonomy. Each clothing type maps to a mannequin "slot"; the slot decides where it's drawn
// and what it replaces (a dress occupies top + bottom).
export const OCCASIONS = [
  'Work / Office', 'Date Night', 'GNO', 'Casual Outing', 'Brunch', 'Dinner',
  'Workout', 'Travel', 'Formal / Event', 'Lounge',
];

/** How an occasion is shown. Pieces, looks and backups are stored with 'GNO', so only its label differs. */
export const occLabel = (o) => (o === 'GNO' ? 'Night Out' : o);

export const OCCASION_EMOJI = {
  'Work / Office': '💼', 'Date Night': '🌹', GNO: '🥂', 'Casual Outing': '🛍️', Brunch: '🥐',
  Dinner: '🍽️', Workout: '🏋️', Travel: '✈️', 'Formal / Event': '✨', Lounge: '🛋️',
};

export const TYPES = {
  tops:        { label: 'Tops',        slot: 'top',    emoji: '👚' },
  tanks:       { label: 'Tank Tops',   slot: 'top',    emoji: '🎽' },
  bodysuits:   { label: 'Bodysuits',   slot: 'top',    emoji: '🩱' },
  bottoms:     { label: 'Bottoms',     slot: 'bottom', emoji: '👖' },
  skirts:      { label: 'Skirts',      slot: 'bottom', emoji: '🩳' },
  dresses:     { label: 'Dresses',     slot: 'dress',  emoji: '👗' },
  outerwear:   { label: 'Outerwear',   slot: 'outer',  emoji: '🧥' },
  shoes:       { label: 'Shoes',       slot: 'shoes',  emoji: '👠' },
  bags:        { label: 'Bags',        slot: 'bag',    emoji: '👜' },
  accessories: { label: 'Accessories', slot: 'acc',    emoji: '💍' },
};

// How warm a piece is, used with the weather. 'all' fits anything.
export const SEASONS = [['light', '☀️ Light / summer'], ['all', '🍂 All-season'], ['warm', '❄️ Warm / winter']];

export const EYES = ['#2b1d17', '#5a3a22', '#2e6f4f', '#2f6fb3', '#6b7280', '#7a4cc2'];
export const LIPS = ['#c4505f', '#a8324a', '#e07a8a', '#7a2d3a', '#d9857a', '#f0a3b2'];
// Rooms: 'auto' follows the season. [label, emoji]
export const ROOMS = { pastel: ['Pastel bedroom', '🪴'], studio: ['Studio', '🪞'], night: ['Night in', '🌙'], spring: ['Spring', '🌷'], autumn: ['Autumn', '🍂'], winter: ['Winter', '🎄'] };
export const seasonRoom = (month /* 0-11 */) => (month >= 2 && month <= 4 ? 'spring' : month <= 7 && month >= 5 ? 'pastel' : month >= 8 && month <= 10 ? 'autumn' : 'winter');

export const SLOTS = ['dress', 'top', 'bottom', 'outer', 'shoes', 'bag', 'acc'];
export const SLOT_LABEL = { dress: 'Dress', top: 'Top', bottom: 'Bottom', outer: 'Outerwear', shoes: 'Shoes', bag: 'Bag', acc: 'Accessory' };

// Paint order, back to front.
export const Z = ['shoes', 'bottom', 'dress', 'top', 'outer', 'bag', 'acc'];

export const SKIN = ['#fbe3d3', '#f6d9c4', '#eec3a0', '#e0ac82', '#d9a074', '#c68a5e', '#b97a50', '#8a5636', '#6d4228', '#4a2c1a'];
export const HAIR = ['#1f1612', '#4a2e1e', '#7a4a26', '#a8321f', '#d6b370', '#efe3c0', '#3a3a46', '#c9c9d4', '#e8639a', '#7c4dff', '#2fa8e0', '#22b573'];
export const HAIR_STYLES = [['long', '💁‍♀️ Long'], ['bob', '👩 Bob'], ['pixie', '✂️ Pixie'], ['bun', '🎀 Bun'], ['pony', '🐴 Ponytail'], ['curly', '🌀 Curly']];
// Body types = presets for the five shape sliders (1 = default figure)
export const BODY_TYPES = {
  Petite: { shoulders: .95, hips: .98, torso: .92, legs: .86, build: .95 },
  Average: { shoulders: 1, hips: 1, torso: 1, legs: 1, build: 1 },
  Tall: { shoulders: 1, hips: 1, torso: 1.05, legs: 1.14, build: 1 },
  Athletic: { shoulders: 1.12, hips: .96, torso: 1, legs: 1.04, build: 1.06 },
  Pear: { shoulders: .94, hips: 1.18, torso: 1, legs: 1, build: 1.05 },
  Hourglass: { shoulders: 1.04, hips: 1.14, torso: .98, legs: 1, build: 1.04 },
  Curvy: { shoulders: 1.02, hips: 1.22, torso: .98, legs: .98, build: 1.16 },
  'Plus size': { shoulders: 1.06, hips: 1.3, torso: 1, legs: .98, build: 1.3 },
};

export const slotOf = (type) => TYPES[type].slot;
// Accessories are worn several at once: earrings, necklaces, a watch, bracelets, sunglasses... Head pieces share a spot, and so do
// a necklace and a scarf, so the outfit holds them under keys like 'acc:earrings' or 'acc:head'. Some kinds layer: up to three necklaces
// (or a scarf and necklaces), three bracelets and a ring on each hand, held as 'acc:neck', 'acc:neck~2', 'acc:neck~3'.
const ACC_GROUP = { hat: 'head', headband: 'head', clip: 'head', scarf: 'neck', necklace: 'neck' };
const ACC_STACK = { neck: 3, bracelet: 3, rings: 2 };
/** The outfit key an item is worn under: its slot, or for an accessory 'acc:<kind>' (the first of a layered kind). */
export const wornSlot = (item) => { const s = slotOf(item.type); return s === 'acc' ? `acc:${ACC_GROUP[item.acc] || item.acc || 'other'}` : s; };
/** Which layer an outfit key is: 'acc:neck~2' is the 2nd necklace (1 for every other key). */
export const stackOf = (k) => +(String(k).split('~')[1] || 1);
const baseKey = (k) => String(k).split('~')[0];
/** A label for an outfit key ('acc:earrings' is an Accessory). */
export const slotLabel = (k) => SLOT_LABEL[k] || SLOT_LABEL[String(k).split(':')[0]] || k;
/** The keys of a worn map in dressing order (accessories last; layers in order). */
export const slotKeys = (worn) => Object.keys(worn).filter((k) => worn[k]).sort((a, b) => SLOTS.indexOf(a.split(':')[0]) - SLOTS.indexOf(b.split(':')[0]) || (baseKey(a) === baseKey(b) ? stackOf(a) - stackOf(b) : 0));
/** Number a layered kind's pieces 1, 2, 3 again after one is taken off (so the rest move up into its place). */
function restack(o) {
  const next = {}, groups = {};
  for (const k of Object.keys(o)) { if (!o[k]) continue; if (k.includes('~') || ACC_STACK[k.slice(4)] && k.startsWith('acc:')) (groups[baseKey(k)] ||= []).push(k); else next[k] = o[k]; }
  for (const [b, ks] of Object.entries(groups)) ks.sort((x, y) => stackOf(x) - stackOf(y)).forEach((k, i) => { next[i ? `${b}~${i + 1}` : b] = o[k]; });
  return next;
}
/** Take an item off an outfit map (under any key). */
export function takeOff(outfit, id) {
  const next = { ...outfit };
  for (const k of Object.keys(next)) if (next[k] === id) delete next[k];
  return restack(next);
}
/** Take every accessory off (bags stay). */
export const takeOffAccessories = (outfit) => Object.fromEntries(Object.entries(outfit).filter(([k]) => !k.startsWith('acc')));

/** Put an item into an outfit map, enforcing slot rules (dress vs. top/bottom). A layered accessory goes on top of the ones worn. */
export function wear(outfit, item) {
  if (Object.values(outfit).includes(item.id)) return takeOff(outfit, item.id); // tap again to take off (under any key, even an old one)
  const next = { ...outfit };
  let slot = wornSlot(item);
  const max = ACC_STACK[slot.slice(4)] && slot.startsWith('acc:') ? ACC_STACK[slot.slice(4)] : 1;
  if (max > 1) { // the next free layer, or (all full) it replaces the top one
    const keys = Array.from({ length: max }, (_, i) => (i ? `${slot}~${i + 1}` : slot));
    slot = keys.find((k) => !next[k]) || keys.at(-1);
  }
  next[slot] = item.id;
  if (slot === 'dress') { delete next.top; delete next.bottom; }
  if (slot === 'top' || slot === 'bottom') delete next.dress;
  return next;
}
/** An outfit map for a list of items (several necklaces each get their own layer). */
export const outfitOf = (items) => items.filter(Boolean).reduce((o, it) => (Object.values(o).includes(it.id) ? o : wear(o, it)), {});

// The twelve ready-made 3D characters (see avatar.js); kept here so the app doesn't load the 3D code just to list them.
export const AVATARS = ['mini_female_a', 'mini_female_b', 'mini_female_c', 'mini_female_d', 'mini_female_e', 'mini_female_f', 'mini_male_a', 'mini_male_b', 'mini_male_c', 'mini_male_d', 'mini_male_e', 'mini_male_f'];
