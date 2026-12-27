// Pure-logic unit tests: node --test tests/unit.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { closetInsights, costPerWear, streak, gapAnalysis, wearCountMap } from '../public/js/insights.js';
import { bandFor, parseForecast, geocode, weatherEmoji } from '../public/js/weather.js';
import { styleMe, suitsWeather } from '../public/js/stylist.js';
import { planWeek, packingList } from '../public/js/planner.js';
import { outfitMeters } from '../public/js/meters.js';
import { colorName, hexDist, toLab, unhex } from '../public/js/color.js';
import { wear, wornSlot, slotKeys, takeOff, takeOffAccessories, outfitOf } from '../public/js/data.js';

const it = (id, type, extra = {}) => ({ id, name: id, type, occasions: ['Work / Office'], color: { hex: '#222222' }, createdAt: 0, ...extra });
const closet = [
  it('t1', 'tops', { price: 20, color: { hex: '#f4f1ea' } }), it('t2', 'tops', { price: 80, color: { hex: '#e6a9b8' } }), it('t3', 'tanks', { season: 'light' }),
  it('b1', 'bottoms', { price: 60, color: { hex: '#46628f' } }), it('s1', 'skirts', { season: 'light' }), it('d1', 'dresses'),
  it('o1', 'outerwear', { season: 'warm', color: { hex: '#c19a6b' } }), it('h1', 'shoes'), it('g1', 'bags'),
];

test('cost per wear divides price by wears, and is null without a price or wears', () => {
  const c = { t1: 4 };
  assert.equal(costPerWear(closet[0], c), 5);
  assert.equal(costPerWear(closet[2], c), null);
  assert.equal(costPerWear(closet[1], c), null);
});

test('insights: value, best value, dormant pieces', () => {
  const wears = [{ date: '2026-10-20', itemIds: ['t1', 'b1'] }, { date: '2026-10-21', itemIds: ['t1'] }, { date: '2026-01-02', itemIds: ['t2'] }];
  const r = closetInsights(closet, wears, '2026-10-25');
  assert.equal(r.value, 160);
  assert.equal(r.bestValue[0].item.id, 't1');
  assert.equal(r.bestValue[0].cpw, 10);
  assert.ok(r.dormant.some((d) => d.item.id === 't2' && d.days > 90), 'worn in January → dormant');
  assert.ok(r.dormant.every((d) => d.item.id !== 't1'));
});

test('streak counts consecutive logged days, tolerating an unlogged today', () => {
  const w = (d) => ({ date: d, itemIds: ['t1'] });
  assert.equal(streak([w('2026-10-25'), w('2026-10-24'), w('2026-10-23')], '2026-10-25'), 3);
  assert.equal(streak([w('2026-10-24'), w('2026-10-23')], '2026-10-25'), 2, 'today not logged yet → streak from yesterday');
  assert.equal(streak([w('2026-10-22')], '2026-10-25'), 0);
  assert.equal(streak([w('2026-10-25'), w('2026-10-23')], '2026-10-25'), 1, 'a gap breaks it');
  assert.equal(streak([w('2026-10-31'), w('2026-11-01')], '2026-11-01'), 2, 'month boundary');
});

test('gap analysis finds what an occasion is missing', () => {
  const rows = gapAnalysis([it('t', 'tops', { occasions: ['Brunch'] }), it('h', 'shoes', { occasions: ['Brunch'] })]);
  const brunch = rows.find((r) => r.occasion === 'Brunch');
  assert.deepEqual(brunch.missing, ['a bottom']);
  const none = rows.find((r) => r.occasion === 'Travel');
  assert.ok(none.missing.includes('shoes') && none.total === 0);
  assert.equal(gapAnalysis([it('d', 'dresses', { occasions: ['GNO'] }), it('h', 'shoes', { occasions: ['GNO'] })]).find((r) => r.occasion === 'GNO').missing.length, 0, 'dress + shoes is a full outfit');
});

test('weather bands and forecast parsing', () => {
  assert.deepEqual(['0', '10', '20', '26', '35'].map((n) => bandFor(+n)), ['cold', 'cool', 'mild', 'warm', 'hot']);
  const f = parseForecast({ daily: { time: ['2026-10-25', '2026-10-26'], temperature_2m_max: [5, 31], temperature_2m_min: [1, 22], precipitation_probability_max: [80, 0], weathercode: [61, 0] } });
  assert.equal(f[0].band, 'cold'); assert.equal(f[0].rain, 80); assert.equal(f[1].band, 'hot');
  assert.throws(() => parseForecast({}), /unexpected/);
  assert.equal(weatherEmoji(0), '☀️');
});

test('geocode returns the first hit and a friendly error for none', async () => {
  const ok = async () => ({ ok: true, json: async () => ({ results: [{ name: 'Houston', admin1: 'Texas', latitude: 29.7, longitude: -95.3 }] }) });
  assert.deepEqual(await geocode('Houston', ok), { lat: 29.7, lon: -95.3, name: 'Houston, Texas' });
  await assert.rejects(geocode('zzzz', async () => ({ ok: true, json: async () => ({}) })), /No place called/);
});

test('weather rules: cold needs warm pieces, hot needs light ones', () => {
  assert.ok(suitsWeather({ season: 'warm' }, 'cold') && !suitsWeather({ season: 'light' }, 'cold'));
  assert.ok(suitsWeather({ season: 'light' }, 'hot') && !suitsWeather({ season: 'warm' }, 'hot'));
  assert.ok(suitsWeather({}, 'cold'), 'unlabelled = all-season');
});

test('Style me adds outerwear when cold or rainy, and skips it when hot', () => {
  let cold = 0, hot = 0;
  for (let n = 0; n < 40; n++) { if (styleMe(closet, '', {}, { band: 'cold' }).outer) cold++; if (styleMe(closet, '', {}, { band: 'hot' }).outer) hot++; }
  assert.equal(cold, 40); assert.equal(hot, 0);
  assert.ok(styleMe(closet, '', {}, { band: 'mild', rain: 90 }).outer, 'rain → layer');
});

test('week plan: one outfit per day, respects weather, avoids repeating pieces', () => {
  const days = ['2026-10-26', '2026-10-27', '2026-10-28'].map((date, n) => ({ date, band: n === 0 ? 'cold' : 'mild', rain: 0 }));
  const plan = planWeek(closet, days, {}, '');
  assert.equal(plan.length, 3);
  assert.ok(plan[0].outfit.outer, 'cold day gets a coat');
  assert.ok(plan.every((p) => Object.keys(p.outfit).length >= 2));
});

test('packing list: right counts, layers for cold, reports what is missing', () => {
  const r = packingList(closet, { days: 5, band: 'cold' });
  assert.ok(r.list.outer.length === 1 && r.list.shoes.length >= 1 && r.list.bag.length === 1);
  assert.ok(r.list.top.length >= 1 && r.outfits >= 1);
  const tiny = packingList([it('t', 'tops')], { days: 7, band: 'mild' });
  assert.ok(tiny.missing.some((m) => m.slot === 'bottom') && tiny.missing.some((m) => m.slot === 'top'));
});

test('outfit meters: neutrals harmonise, three loud hues do not, mood fit counts tagged pieces', () => {
  const p = (hex, occ = ['Brunch']) => ({ id: hex, color: { hex }, occasions: occ });
  assert.equal(outfitMeters({ top: p('#222222'), bottom: p('#f4f1ea') }, '', {}).harmony, 100);
  assert.ok(outfitMeters({ a: p('#ff0000'), b: p('#00ff00'), c: p('#0000ff') }, '', {}).harmony <= 50);
  assert.equal(outfitMeters({ top: p('#222222'), bottom: p('#f4f1ea', ['Work / Office']) }, 'Brunch', {}).fit, 50);
  assert.equal(outfitMeters({}, '', {}), null);
});

test('colour helpers', () => {
  assert.equal(colorName('#46628f'), 'Denim');
  assert.ok(hexDist('#000000', '#ffffff') > 90 && hexDist('#123456', '#123456') === 0);
  assert.ok(toLab(unhex('#ffffff'))[0] > 99);
});

test('wearing a dress removes top and bottom, and tapping again takes it off', () => {
  let o = wear({}, { id: 't', type: 'tops' }); o = wear(o, { id: 'b', type: 'bottoms' });
  o = wear(o, { id: 'd', type: 'dresses' });
  assert.deepEqual(o, { dress: 'd' });
  assert.deepEqual(wear(o, { id: 'd', type: 'dresses' }), {});
});

test('several accessories are worn at once, one of each kind; a second pair of earrings replaces the first', () => {
  const acc = (id, kind) => ({ id, type: 'accessories', acc: kind });
  let o = wear({}, { id: 't', type: 'tops' });
  for (const a of [acc('hoops', 'earrings'), acc('chain', 'necklace'), acc('watch', 'watch'), acc('cuff', 'bracelet'), acc('shades', 'sunglasses'), acc('hat', 'hat')]) o = wear(o, a);
  assert.deepEqual(o, { top: 't', 'acc:earrings': 'hoops', 'acc:neck': 'chain', 'acc:watch': 'watch', 'acc:bracelet': 'cuff', 'acc:sunglasses': 'shades', 'acc:head': 'hat' });
  o = wear(o, acc('pearls', 'earrings')); assert.equal(o['acc:earrings'], 'pearls');
  o = wear(o, acc('scarf', 'scarf')); assert.equal(o['acc:neck'], 'chain'); assert.equal(o['acc:neck~2'], 'scarf', 'a scarf goes on with the necklace');
  o = wear(o, acc('watch', 'watch')); assert.ok(!('acc:watch' in o), 'tapping one again takes just that one off');
  assert.equal(wear({ acc: 'old' }, { id: 'old', type: 'accessories', acc: 'rings' }).acc, undefined, 'an outfit saved before still takes its accessory off');
  assert.equal(wornSlot({ type: 'accessories' }), 'acc:other');
  assert.deepEqual(slotKeys({ 'acc:watch': 1, shoes: 1, top: 1, bag: 1 }), ['top', 'shoes', 'bag', 'acc:watch']);
});

test('necklaces, bracelets and rings layer; taking one off moves the rest up; all accessories come off at once', () => {
  const acc = (id, kind) => ({ id, type: 'accessories', acc: kind });
  let o = { top: 't', bag: 'g' };
  for (const id of ['n1', 'n2', 'n3']) o = wear(o, acc(id, 'necklace'));
  assert.deepEqual([o['acc:neck'], o['acc:neck~2'], o['acc:neck~3']], ['n1', 'n2', 'n3']);
  o = wear(o, acc('n4', 'necklace')); assert.equal(o['acc:neck~3'], 'n4', 'a fourth replaces the top layer');
  o = wear(o, acc('r1', 'rings')); o = wear(o, acc('r2', 'rings')); assert.equal(o['acc:rings~2'], 'r2', 'a ring on each hand');
  o = wear(o, acc('n1', 'necklace')); assert.deepEqual([o['acc:neck'], o['acc:neck~2'], o['acc:neck~3']], ['n2', 'n4', undefined], 'tapping one off moves the rest up');
  assert.deepEqual(takeOff(o, 'n2')['acc:neck'], 'n4');
  assert.deepEqual(slotKeys({ 'acc:neck~2': 1, 'acc:neck': 1, top: 1 }), ['top', 'acc:neck', 'acc:neck~2']);
  assert.deepEqual(takeOffAccessories(o), { top: 't', bag: 'g' }, 'All off keeps the clothes and the bag');
  assert.deepEqual(outfitOf([acc('a', 'bracelet'), acc('b', 'bracelet'), { id: 't', type: 'tops' }, null]), { 'acc:bracelet': 'a', 'acc:bracelet~2': 'b', top: 't' }, 'a saved look with two bracelets keeps both');
});

test('wear counts', () => assert.deepEqual(wearCountMap([{ itemIds: ['a', 'b'] }, { itemIds: ['a'] }]), { a: 2, b: 1 }));

// ── AI helper endpoints (pure parts) ──
import { parseTags, extractOgImage, pinUrlOk, handleSegment, handleTag, handlePin, samPrompts } from '../lib/ai.js';

test('auto-tag parser keeps only values the app accepts', () => {
  const t = parseTags('Sure! ```json\n{"name":"Satin <b>cami</b>","type":"tanks","season":"light","occasions":["GNO","Bogus","Date Night"],"brand":"Zara"}\n```');
  assert.deepEqual(t, { name: 'Satin cami', brand: 'Zara', type: 'tanks', season: 'light', occasions: ['GNO', 'Date Night'] });
  assert.equal(parseTags('{"type":"spaceship","season":"monsoon"}').type, null);
  assert.equal(parseTags('{"type":"tops"}').season, null);
  assert.throws(() => parseTags('no json here'), /didn’t include details/);
  assert.throws(() => parseTags('{type: tops, oops}'), /readable/);
});

test('Pinterest import only trusts Pinterest hosts', () => {
  for (const ok of ['https://www.pinterest.com/pin/123/', 'https://pin.it/abc', 'https://i.pinimg.com/736x/a.jpg', 'https://uk.pinterest.co.uk/pin/1']) assert.ok(pinUrlOk(ok), ok);
  for (const bad of ['http://pinterest.com/pin/1', 'https://evil.com/pinterest.com', 'https://pinterest.com.evil.com/x', 'https://localhost/x', 'file:///etc/passwd', 'not a url', 'https://169.254.169.254/']) assert.ok(!pinUrlOk(bad), bad);
  assert.ok(pinUrlOk('http://localhost:5198/pin/1', ['localhost:5198']), 'test allow-list works');
});

test('og:image extraction handles attribute order and entities', () => {
  assert.equal(extractOgImage('<meta property="og:image" content="https://i.pinimg.com/a.jpg?x=1&amp;y=2">'), 'https://i.pinimg.com/a.jpg?x=1&y=2');
  assert.equal(extractOgImage("<meta content='https://i.pinimg.com/b.jpg' name='twitter:image'>"), 'https://i.pinimg.com/b.jpg');
  assert.equal(extractOgImage('<html></html>'), null);
});

test('AI endpoints fail closed and demand the passcode', async () => {
  const req = (pass) => new Request('http://x/api/tag', { method: 'POST', headers: { 'x-app-passcode': pass ?? '' }, body: '{}' });
  for (const h of [handleSegment, handleTag, handlePin]) {
    assert.equal((await h(req('x'), {})).status, 503, 'unconfigured');
    assert.equal((await h(req('wrong'), { FAL_KEY: 'k', APP_PASSCODE: 'right' })).status, 401, 'wrong passcode');
    assert.equal((await h(new Request('http://x', { method: 'GET' }), { FAL_KEY: 'k', APP_PASSCODE: 'right' })).status, 405);
  }
  const bad = await handleSegment(new Request('http://x', { method: 'POST', headers: { 'x-app-passcode': 'right' }, body: JSON.stringify({ image: 'http://evil/x.png', w: 10, h: 10, pos: [[0.5, 0.5]] }) }), { FAL_KEY: 'k', APP_PASSCODE: 'right' });
  assert.equal(bad.status, 400, 'URLs are not accepted as images');
  const none = await handleSegment(new Request('http://x', { method: 'POST', headers: { 'x-app-passcode': 'right' }, body: JSON.stringify({ image: 'data:image/png;base64,AAAA', w: 10, h: 10, pos: [], neg: [[0.1, 0.1]] }) }), { FAL_KEY: 'k', APP_PASSCODE: 'right' });
  assert.equal(none.status, 400, 'at least one keep tap');
});

test('SAM 2 taps become pixel point prompts (1 = keep, 0 = remove); junk is dropped', () => {
  assert.deepEqual(samPrompts([[0.5, 0.5], [2, 0], ['x', 1]], [[0, 1]], 101, 201), [{ x: 50, y: 100, label: 1 }, { x: 0, y: 200, label: 0 }]);
  assert.equal(samPrompts(Array(30).fill([0.1, 0.1]), [], 10, 10).length, 12, 'capped');
});

import { matchInspo } from '../public/js/stylist.js';
test('inspo matching copes with a picture that has no usable colours', () => {
  assert.deepEqual(matchInspo(closet, [], { wanted: ['top', 'bottom'], occasion: '' }), { picks: {}, gaps: [] });
});

// ── item intake helpers and the product-page importer ──
import { guessType, tidyTitle, firstLink, deepLink } from '../public/js/intake.js';
import { publicUrlOk, extractProduct, handleProduct } from '../lib/ai.js';

test('category guess reads the words, most specific first', () => {
  assert.equal(guessType('Satin Cami Top'), 'tanks');
  assert.equal(guessType('Denim Mini Skirt'), 'skirts');
  assert.equal(guessType('sweater dress'), 'dresses');
  assert.equal(guessType('Wide-Leg Jeans'), 'bottoms');
  assert.equal(guessType('Cropped denim jacket'), 'outerwear');
  assert.equal(guessType('IMG_2041'), null);
  assert.equal(guessType('Leather Crossbody Bag'), 'bags');
  assert.equal(guessType('Chunky White Sneakers'), 'shoes');
});

test('page titles are tidied and shared text yields its link', () => {
  assert.equal(tidyTitle('Satin Cami Top | ZARA United States', 'Zara'), 'Satin Cami Top');
  assert.equal(tidyTitle('Buy Linen Shirt - Nordstrom'), 'Linen Shirt');
  assert.equal(tidyTitle('Zara Pleated Skirt', 'Zara'), 'Pleated Skirt');
  assert.equal(firstLink('Look at this! https://shop.example.com/p/1?x=2. so cute'), 'https://shop.example.com/p/1?x=2');
  assert.equal(firstLink('no link'), '');
  assert.deepEqual(deepLink('?add=link&u=https%3A%2F%2Fa.com%2Fp'), { mode: 'link', url: 'https://a.com/p' });
  assert.equal(deepLink('?add=evil'), null);
  assert.equal(deepLink(''), null);
});

test('product importer refuses private and non-https addresses', () => {
  for (const u of ['https://shop.example.com/p/1', 'https://www.zara.com/us/en/x.html']) assert.ok(publicUrlOk(u), u);
  for (const u of ['http://shop.com/p', 'https://127.0.0.1/', 'https://10.0.0.5/x', 'https://[::1]/', 'https://localhost/', 'https://router.local/', 'https://a.internal/x', 'https://user:pw@shop.com/', 'https://shop.com:8443/', 'file:///etc/passwd', 'javascript:alert(1)', 'https://metadata/']) assert.ok(!publicUrlOk(u), u);
  assert.ok(publicUrlOk('http://localhost:5198/p', ['localhost:5198']));
});

test('product page details come from JSON-LD first, then meta tags', () => {
  const ld = '<script type="application/ld+json">{"@graph":[{"@type":"Product","name":"Linen Shirt","brand":{"@type":"Brand","name":"Everlane"},"image":["https://cdn.x.com/a.jpg"],"offers":{"@type":"Offer","price":"68.00"}}]}</script>';
  assert.deepEqual(extractProduct(ld), { title: 'Linen Shirt', brand: 'Everlane', price: 68, image: 'https://cdn.x.com/a.jpg' });
  const meta = '<title>Plain page</title><meta property="og:title" content="Wool &amp; Silk Scarf"><meta property="og:image" content="/img/s.png"><meta property="product:price:amount" content="1,250.50">';
  const m = extractProduct(meta);
  assert.equal(m.title, 'Wool & Silk Scarf'); assert.equal(m.image, '/img/s.png'); assert.equal(m.price, 1250.5); assert.equal(m.brand, '');
  assert.equal(extractProduct('<html></html>').image, null);
});

test('product endpoint demands the passcode but not a fal key', async () => {
  const req = (pass, url = 'https://shop.example.com/p') => new Request('http://x/api/product', { method: 'POST', headers: { 'x-app-passcode': pass ?? '' }, body: JSON.stringify({ url }) });
  assert.equal((await handleProduct(req('x'), {})).status, 503);
  assert.equal((await handleProduct(req('wrong'), { APP_PASSCODE: 'right' })).status, 401);
  assert.equal((await handleProduct(req('right', 'https://127.0.0.1/x'), { APP_PASSCODE: 'right' })).status, 400);
  assert.equal((await handleProduct(new Request('http://x', { method: 'GET' }), { APP_PASSCODE: 'right' })).status, 405);
});

// ── the dress-up figure: a picture shown as it is, plus points and rules for the clothes ──
import { dollSVG, fitOf, garmentTransform, isTuckable, deriveAnchors, withPoints, bodyWidth, levelY, contentBox, imageRect, bagBody, bagStyle, tuckCut } from '../public/js/doll.js';
import { readFileSync, existsSync } from 'node:fs';
const config = JSON.parse(readFileSync(new URL('../public/assets/avatar/config.json', import.meta.url), 'utf8'));
const pack = { ...withPoints(config), files: { 'base.png': '/assets/avatar/base.png' }, base: '/assets/avatar/' };
const mkItem = (id, type, extra = {}) => ({ id, type, name: id, ...extra });
const urls = new Map([['t', 'blob:t'], ['b', 'blob:b'], ['j', 'blob:j']]);
const slotsIn = (svg) => [...svg.matchAll(/data-slot="(\w+)"/g)].map((m) => m[1]);

test('base.png is shown unchanged: the picture is an <image> at its own size and nothing draws a body', () => {
  assert.ok(existsSync(new URL('../public/assets/avatar/base.png', import.meta.url)), 'base.png is in the repo');
  const png = readFileSync(new URL('../public/assets/avatar/base.png', import.meta.url));
  assert.equal(png.readUInt32BE(16), config.size[0]); assert.equal(png.readUInt32BE(20), config.size[1]); // the config's size is the picture's real size
  const svg = dollSVG({ pack, items: {}, urls });
  assert.match(svg, /<image class="basepic" href="\/assets\/avatar\/base\.png" x="0" y="0" width="896" height="1776"\/>/);
  assert.match(svg, /viewBox="0 -110 896 1886"/); // (room above the head for a bun or a ponytail)
  assert.ok(!/<(path|circle|ellipse|polygon)\b/.test(svg), 'no code-drawn shapes');
});

test('the config gives every clothing type a box, worked out from the body points', async () => {
  const { TYPES } = await import('../public/js/data.js');
  for (const t of Object.keys(TYPES)) { const a = pack.anchors[t]; assert.ok(a && a.w > 50 && a.h > 50, `box for ${t}`); assert.ok(a.x >= 0 && a.x + a.w <= 896 + 1 && a.y + a.h <= 1776 + 120, `${t} stays on the picture`); }
  const P = config.points, shoulder = bodyWidth(P, 'shoulder'), hip = bodyWidth(P, 'hip');
  assert.ok(shoulder > 300 && hip > 300, 'widths come from the left and right points');
  assert.equal(pack.anchors.tops.w, Math.round(shoulder * config.rules.tops.w[1] * 10) / 10, 'shirts are sized by the shoulders');
  assert.equal(pack.anchors.bottoms.w, Math.round(hip * config.rules.bottoms.w[1] * 10) / 10, 'trousers are sized by the hips');
  assert.ok(Math.abs(pack.anchors.tops.x + pack.anchors.tops.w / 2 - (P.shoulderL[0] + P.shoulderR[0]) / 2) < 0.2, 'a shirt is centred on the shoulders');
  assert.equal(pack.anchors.shoes.y + pack.anchors.shoes.h, levelY(P, 'foot') + config.rules.shoes.y1[1], 'shoes end at the feet');
  // moving the points moves the clothes, with no other change
  const wider = deriveAnchors({ ...P, shoulderL: [P.shoulderL[0] - 50, P.shoulderL[1]], shoulderR: [P.shoulderR[0] + 50, P.shoulderR[1]] }, config.rules);
  assert.ok(wider.tops.w > pack.anchors.tops.w + 100 && wider.bottoms.w === pack.anchors.bottoms.w);
});

test('layers stack as base, clothes, then accessories, and tucking swaps top and bottom', () => {
  const items = { top: mkItem('t', 'tops'), bottom: mkItem('b', 'bottoms'), outer: mkItem('j', 'outerwear') };
  assert.deepEqual(slotsIn(dollSVG({ pack, items, urls })), ['bottom', 'top', 'outer']);
  const tucked = { ...items, top: { ...items.top, fit: { base: { tuck: true } } } };
  const svg = dollSVG({ pack, items: tucked, urls });
  assert.deepEqual(slotsIn(svg), ['top', 'bottom', 'outer']);
  assert.match(svg, /clip-path="url\(#tuckclip-\d+\)"/);
  const body = svg.indexOf('class="basepic"'), first = svg.indexOf('class="gar'); assert.ok(body > 0 && body < first, 'the picture is under the clothes');
  assert.match(svg, /filter="url\(#gfx-\d+\)"/); assert.match(svg, /<filter id="gfx-\d+"/); // feathered edge and soft shadow
});

test('a tucked top hides below the bottoms\' own waistband right across, so nothing shows beside them at her hips (sleeves are drawn again)', () => {
  const svg = dollSVG({ pack, items: { top: mkItem('t', 'tops', { fit: { base: { tuck: true } } }), bottom: mkItem('b', 'bottoms', { wornBox: { x: 300, y: 690, w: 300, h: 500 } }) }, urls });
  assert.match(svg, new RegExp(`<clipPath id="tuckclip-\\d+" clip-rule="evenodd"><path clip-rule="evenodd" d="M0 0H\\d+V\\d+H0Z M0 706H${pack.size[0]}V\\d+H0Z"/>`));
  assert.ok(pack.points.hipL[0] > 0 && pack.points.hipR[0] < pack.size[0], 'her hips are inside the cut');
});

test('a tucked top keeps its sleeves: drawn again inside her forearms, elbow to hand, with no id of its own', () => {
  const svg = dollSVG({ pack, items: { top: mkItem('t', 'tops', { fit: { base: { tuck: true } } }), bottom: mkItem('b', 'bottoms') }, urls });
  const clip = svg.match(/<clipPath id="sleeveclip-\d+"><path d="([^"]+)"\/>/); assert.ok(clip, 'a sleeve clip, with its own id (armclip is the bag strap\'s)');
  assert.equal((clip[1].match(/M/g) || []).length, 2, 'one band for each forearm');
  assert.equal((svg.match(/data-slot="top"/g) || []).length, 1, 'the top is still one piece to tap');
  assert.ok(!/sleeveclip/.test(dollSVG({ pack, items: { top: mkItem('t', 'tops'), bottom: mkItem('b', 'bottoms') }, urls })), 'an untucked top is drawn once');
});

test('a sleeveless top or bodysuit isn\'t drawn again along her arms (its hips would show beside the bottoms); a sleeved one is, never over her hips', () => {
  const bottom = mkItem('b', 'bottoms');
  for (const top of [mkItem('Black cropped tank', 'tanks'), mkItem('White crew bodysuit', 'bodysuits')]) assert.ok(!/sleeveclip/.test(dollSVG({ pack, items: { top, bottom }, urls })), top.name);
  const svg = dollSVG({ pack, items: { top: mkItem('White long-sleeve shirt', 'tops', { fit: { base: { tuck: true } } }), bottom }, urls });
  assert.match(svg, /<g clip-path="url\(#sleeveclip-\d+\)" aria-hidden="true"><g clip-path="url\(#hipout-\d+\)">/);
  assert.match(svg, /<clipPath id="hipout-\d+" clip-rule="evenodd">/);
});
test('a tucked top follows the bottoms\' waistband when their outline is known (no gap of skin over a low or curved waistband)', () => {
  const top = new Int16Array(40).fill(-1); for (let x = 5; x < 35; x++) top[x] = 190 - Math.abs(x - 20); // (higher at the sides, lower in the middle)
  const d = tuckCut(pack, null, { k: 4, top }), ys = [...d.matchAll(/(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/g)].map((m) => [+m[1], +m[2]]);
  const at = (x) => ys.find(([px]) => px === x)?.[1];
  assert.ok(Math.abs(at(80) - (190 * 4 + 12)) <= 8, `the cut sits just inside their top edge in the middle (${at(80)})`);
  assert.ok(at(40) < at(80) - 20, 'and rises with the waistband at the sides');
  assert.ok(ys.some(([x]) => x === 0) && ys.some(([x]) => x === pack.size[0]), 'right across her, past the bottoms\' own edges (a bodysuit\'s legs mustn\'t show beside them)');
  const svg = dollSVG({ pack, items: { top: mkItem('t', 'tops', { fit: { base: { tuck: true } } }), bottom: mkItem('b', 'bottoms') }, urls, fits: new Map([['t', 'blob:tf'], ['b', 'blob:bf']]), masks: new Map([['b', { k: 4, top }]]) });
  assert.match(svg, /<clipPath id="tuckclip-\d+"[^>]*><path clip-rule="evenodd" d="M0 0H896V1776H0Z M\d+ \d+L/);
});

test('a belt is drawn as a strap with a buckle: a trouser belt at the waistband, a waist belt at her natural waist', () => {
  const svgOf = (name) => dollSVG({ pack, items: { acc: mkItem(name, 'accessories', { acc: 'belt', color: { hex: '#3b2a20' } }) }, urls: new Map() });
  const trouser = svgOf('Black skinny belt'), waist = svgOf('Tan waist belt');
  assert.match(trouser, /stroke="#3b2a20"/, 'in its colour');
  assert.match(trouser, new RegExp(`M${pack.points.waistbandL[0] - 6} ${pack.points.waistbandL[1]}Q`), 'from the waistband');
  assert.match(waist, new RegExp(`M${pack.points.waistL[0] - 6} ${pack.points.waistL[1]}Q`), 'a waist belt sits higher, at her waist');
  assert.ok(!/<image/.test(trouser.split('class="gar acc')[1] || ''), 'not the coiled photo');
});
test('a 2nd necklace hangs lower, a 2nd bracelet sits up the forearm, a 2nd ring goes on the other hand', () => {
  const u = new Map([['a', 'blob:a'], ['b', 'blob:b']]), meta = new Map([['a', { iw: 100, ih: 100 }], ['b', { iw: 100, ih: 100 }]]);
  const ys = (kind) => { const svg = dollSVG({ pack, items: { 'acc:neck': mkItem('a', 'accessories', { acc: kind }), 'acc:neck~2': mkItem('b', 'accessories', { acc: kind }) }, urls: u, meta }); return ['a', 'b'].map((id) => +svg.slice(svg.indexOf(`data-id="${id}"`)).match(/<svg x="[-\d.]+" y="([-\d.]+)"/)[1]); };
  const [y1, y2] = ys('scarf'); assert.ok(y2 > y1 + 20, `a 2nd scarf lower (${y1} → ${y2})`);
  const two = dollSVG({ pack, items: { 'acc:neck': mkItem('a', 'accessories', { acc: 'necklace', name: 'Gold chain necklace' }), 'acc:neck~2': mkItem('b', 'accessories', { acc: 'necklace', name: 'Gold pendant necklace' }) }, urls: u, meta });
  const low = (id) => +two.slice(two.indexOf(`data-id="${id}"`)).match(/<path d="M[-\d.]+ [-\d.]+C[-\d.]+ [-\d.]+ [-\d.]+ [-\d.]+ [-\d.]+ ([-\d.]+)S/)[1];
  assert.ok(low('b') > low('a') + 20, `a 2nd necklace hangs lower (${low('a')} → ${low('b')})`);
  const cuffs = dollSVG({ pack, items: { 'acc:bracelet': mkItem('a', 'accessories', { acc: 'bracelet' }), 'acc:bracelet~2': mkItem('b', 'accessories', { acc: 'bracelet' }) }, urls: u, meta });
  const cy = [...cuffs.matchAll(/<g transform="translate\(([\d.]+) ([\d.]+)\) rotate/g)].map((m) => +m[2]); assert.equal(cy.length, 2); assert.ok(cy[1] < cy[0] - 5, 'further up her arm');
  const rings = dollSVG({ pack, items: { 'acc:rings': mkItem('a', 'accessories', { acc: 'rings' }), 'acc:rings~2': mkItem('b', 'accessories', { acc: 'rings' }) }, urls: u, meta });
  const rx = ['a', 'b'].map((id) => +rings.slice(rings.indexOf(`data-id="${id}"`)).match(/<svg x="([-\d.]+)"/)[1]); assert.ok(rx[1] < rx[0] - 300, 'the other hand');
});
test('sunglasses are drawn front on over her eyes (not an angled photo); a hat photo is placed by its visible part, its brim low on her forehead', () => {
  const svgOf = (k, name, meta) => dollSVG({ pack, items: { [`acc:${k}`]: mkItem('s', 'accessories', { acc: k, name }) }, urls: new Map([['s', 'blob:s']]), meta });
  const part = (svg) => svg.slice(svg.indexOf('data-id="s"'));
  const tort = part(svgOf('sunglasses', 'Tortoiseshell sunglasses'));
  assert.ok(!/<image /.test(tort.split('</g></g>')[0]), 'not the photo'); assert.match(tort, /stroke="#5a3418"/, 'a tortoiseshell frame'); assert.equal((tort.match(/<rect /g) || []).length, 2, 'two square lenses');
  assert.match(part(svgOf('sunglasses', 'White cat-eye sunglasses')), /stroke="#f3efe7"[^>]*><path d="M/, 'white cat-eye frames');
  assert.equal((part(svgOf('sunglasses', 'Black oval sunglasses')).match(/<ellipse /g) || []).length, 2, 'oval lenses');
  const P = pack.points, hat = part(svgOf('hat', 'Beige bucket hat', new Map([['s', { iw: 1000, ih: 1000, bx: 0.1, by: 0, bw: 0.8, bh: 0.5 }]])));
  const [, x, y, w, h, vb] = hat.match(/<svg x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)" viewBox="([^"]+)"/);
  assert.equal(vb, '100 0 800 500', 'only the hat, not the empty bottom of its photo'); assert.ok(Math.abs(+w / +h - 1.6) < 0.01);
  assert.ok(+y + +h > P.hairline[1] + 30 && +y + +h < P.eyes[1] - 10, `the brim comes down over her forehead, above her eyes (${+y + +h})`); assert.ok(Math.abs(+x + +w / 2 - P.head[0]) < 2);
});
test('a necklace is drawn hanging round her neck (not its flat product photo): a chain in its metal, a choker high, a coin pendant at the front, pearls as beads', () => {
  const svgOf = (name, detail = '') => dollSVG({ pack, items: { 'acc:neck': mkItem('n', 'accessories', { acc: 'necklace', name, detail }) }, urls: new Map([['n', 'blob:n']]) });
  const part = (svg) => svg.slice(svg.indexOf('data-id="n"'));
  const coin = part(svgOf('Gold coin necklace', 'gold chain necklace with a coin pendant'));
  assert.ok(!/<image /.test(coin.split('</g>')[0]), 'not the coiled photo'); assert.match(coin, /stroke="#d4a93a"/); assert.match(coin, /<circle /, 'a coin');
  const depth = (svg) => +part(svg).match(/C[-\d.]+ [-\d.]+ [-\d.]+ [-\d.]+ [-\d.]+ ([-\d.]+)S/)[1];
  assert.ok(depth(svgOf('Gold choker necklace', 'gold collar choker necklace')) < depth(svgOf('Gold chain necklace', 'gold link chain necklace')) - 25, 'a choker sits high');
  assert.match(part(svgOf('Pearl necklace', 'single strand pearl necklace')), /stroke-dasharray="0.1 /, 'pearls');
  assert.equal((part(svgOf('Gold layered necklace', 'three layered fine gold chain necklaces')).match(/stroke="#d4a93a"/g) || []).length, 3, 'three strands');
  assert.match(part(svgOf('Silver chain necklace', 'silver link chain necklace')), /stroke="#c6c9ce"/);
});
test('several accessories are drawn together, each on its own body point', () => {
  const u = new Map([['e', 'blob:e'], ['w', 'blob:w'], ['s', 'blob:s']]), meta = new Map([['e', { iw: 200, ih: 100 }], ['w', { iw: 100, ih: 100 }], ['s', { iw: 300, ih: 100 }]]);
  const svg = dollSVG({ pack, items: { 'acc:earrings': mkItem('e', 'accessories', { acc: 'earrings', name: 'Gold hoops' }), 'acc:watch': mkItem('w', 'accessories', { acc: 'watch' }), 'acc:sunglasses': mkItem('s', 'accessories', { acc: 'sunglasses' }) }, urls: u, meta });
  assert.deepEqual([...svg.matchAll(/class="gar acc[^"]*" data-id="(\w)"/g)].map((m) => m[1]), ['e', 'w', 's']);
  const watch = svg.slice(svg.indexOf('data-id="w"'), svg.indexOf('data-id="s"')), W = config.accRules.watch;
  assert.ok(watch.includes(`translate(${W.c[0]} ${W.c[1]}) rotate(${W.angle})`) && /<path d="M-[\d.]+ 0Q0 [\d.]+ [\d.]+ 0"/.test(watch) && /<rect /.test(watch) && !/<image /.test(watch), 'a watch is drawn as a band round the wrist (with a face), not its flat photo');
  assert.ok(/stroke="#c9a227"/.test(dollSVG({ pack, items: { 'acc:watch': mkItem('w', 'accessories', { acc: 'watch', name: 'Gold watch' }) }, urls: u, meta })), 'in its metal (gold)');
  const studs = dollSVG({ pack, items: { 'acc:earrings': mkItem('e', 'accessories', { acc: 'earrings', name: 'Pearl earrings' }) }, urls: u, meta });
  assert.ok(+studs.match(/<svg [^>]*width="([\d.]+)"/)[1] < 25, 'studs are smaller than hoops');
});

test('a bag: its own body is found without the strap, it is carried the way its kind is, and a shoulder bag gets a strap up to her shoulder', () => {
  const W = 60, H = 60, m = new Uint8Array(W * H);
  for (let y = 10; y < 40; y++) for (let x = 15; x < 45; x++) m[y * W + x] = 1; // the bag
  for (let x = 2; x < 58; x++) { m[50 * W + x] = 1; m[51 * W + x] = 1; } // its strap laid flat below it
  for (let y = 0; y < 51; y++) { m[y * W + 3] = 1; m[y * W + 56] = 1; }
  const { share, ...b } = bagBody(m, W, H, 2);
  assert.deepEqual(b, { x: 15 / W, y: 10 / H, w: 30 / W, h: 30 / H }); assert.ok(share > 0.6 && share < 1);
  assert.equal(bagStyle({ name: 'Black clutch', acc: 'clutch' }), 'clutch'); assert.equal(bagStyle({ name: 'Red mini crossbody', acc: 'shoulderbag' }), 'cross');
  assert.equal(bagStyle({ name: 'Black leather tote', acc: 'handbag' }), 'tote'); assert.equal(bagStyle({ name: 'Black top-handle bag', acc: 'handbag' }), 'hand');
  assert.equal(bagStyle({ name: 'Brown leather shoulder bag', acc: 'shoulderbag' }), 'shoulder');
  const u = new Map([['g', 'blob:g']]), meta = new Map([['g', { iw: 600, ih: 600, bx: 0, by: 0, bw: 1, bh: 1, body: b }]]);
  const bag = (name, acc) => dollSVG({ pack, items: { bag: mkItem('g', 'bags', { name, acc, color: { hex: '#8b4a2b' } }) }, urls: u, meta });
  const sh = bag('Brown leather shoulder bag', 'shoulderbag'), view = sh.match(/viewBox="([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)" preserveAspectRatio="none"/).slice(1).map(Number);
  assert.deepEqual(view, [150, 100, 300, 300], 'only the bag itself is drawn, not the strap in its photo');
  const P = config.points, strap = sh.match(/<path d="M([\d.]+) ([\d.]+)[LQ]/);
  assert.ok(Math.abs(strap[2] - P.shoulderR[1]) < 20 && Math.abs(strap[1] - P.shoulderR[0]) < 60, 'the strap goes up to her shoulder');
  assert.match(sh, /stroke="#8b4a2b"/, 'in the bag’s colour');
  const x = (svg) => +svg.match(/<svg x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)"/)[1], w = (svg) => +svg.match(/<svg x="[\d.-]+" y="[\d.-]+" width="([\d.]+)"/)[1];
  assert.match(sh, /<g id="fig-(\d+)">[\s\S]*class="basepic"[\s\S]*<\/g><g class="gar acc bag[\s\S]*<use href="#fig-\1" clip-path="url\(#armclip-\1\)"/, 'her arm is drawn again over a shoulder bag (it hangs behind her arm)');
  assert.match(sh, /<use href="#fig-\d+"[^>]*\/><path d="M/, 'and one strap comes over her shoulder in front of her (its other end is behind her arm)');
  const cl = bag('Black clutch', 'clutch'); assert.doesNotMatch(cl, /<path/, 'a clutch has no strap'); assert.match(cl, /<g class="gar acc bag[\s\S]*<g clip-path="url\(#handclip-(\d+)\)"[^>]*><use href="#fig-\1" clip-path="url\(#armclip-\1\)"\/><\/g>/, 'her hand is drawn again over a clutch (her fingers close round it)');
  assert.match(bag('Black top-handle bag', 'handbag'), /<use href="#fig-\d+" clip-path="url\(#armclip-\d+\)"\/>/, 'and over a top-handle bag’s handles');
  assert.ok(Math.abs(x(cl) + w(cl) / 2 - P.handR[0]) < 20, 'a clutch is in her hand');
  assert.ok(w(bag('Red mini crossbody', 'shoulderbag')) < w(bag('Brown leather shoulder bag', 'shoulderbag')), 'a mini bag is smaller');
});

test('a bodysuit always goes under the bottoms, trimmed at their waistband like a tucked top, even with an old untucked setting', () => {
  const items = { top: mkItem('s', 'bodysuits'), bottom: mkItem('b', 'bottoms') };
  const svg = dollSVG({ pack, items, urls });
  assert.deepEqual(slotsIn(svg), ['top', 'bottom']); assert.match(svg, /clip-path="url\(#tuckclip-\d+\)"/, 'trimmed so its sides never show beside narrower trousers');
  assert.deepEqual(slotsIn(dollSVG({ pack, items: { ...items, top: { ...items.top, fit: { base: { tuck: false } } } }, urls })), ['top', 'bottom']);
  assert.ok(!isTuckable(items.top, pack), 'no Tuck in / Untuck button for a bodysuit');
});

test('each piece remembers a small fit for this picture only', () => {
  const it = mkItem('t', 'tops', { fit: { base: { dx: 12, scale: 1.2 }, other: { dx: -5 } } });
  assert.equal(fitOf(it, { id: 'base' }).dx, 12); assert.equal(fitOf(it, { id: 'other' }).dx, -5); assert.equal(fitOf(it, { id: 'new' }).dx, 0);
  const a = { x: 100, y: 200, w: 300, h: 400 };
  assert.match(garmentTransform(a, { scale: 1, dx: 0, dy: 0, rot: 0 }), /^translate\(250 400\) rotate\(0\) scale\(1\) translate\(-150 -200\)$/);
  assert.ok(isTuckable(mkItem('t', 'tops'), pack) && !isTuckable(mkItem('d', 'dresses'), pack));
});

test('the dashed selection box hugs the visible part of the cutout, not the whole box', () => {
  const a = { x: 0, y: 0, w: 400, h: 400, align: 'xMidYMin' };
  const wide = { iw: 200, ih: 100, bx: 0.1, by: 0.2, bw: 0.8, bh: 0.6 };      // a wide picture in a square box: scaled to 400 x 200, top-aligned
  assert.deepEqual(imageRect(a, wide), { x: 0, y: 0, w: 400, h: 200 });
  assert.deepEqual(contentBox(a, wide), { x: 40, y: 40, w: 320, h: 120 });
  const tall = { iw: 100, ih: 200, bx: 0, by: 0, bw: 1, bh: 1 };              // a tall picture: 200 x 400, centred across
  assert.deepEqual(contentBox(a, tall), { x: 100, y: 0, w: 200, h: 400 });
  assert.deepEqual(contentBox(a, null), { x: 0, y: 0, w: 400, h: 400 }, 'unknown size: the whole box');
  const svg = dollSVG({ pack, items: { top: mkItem('t', 'tops') }, urls, meta: new Map([['t', { iw: 100, ih: 100, bx: 0.25, by: 0.25, bw: 0.5, bh: 0.5 }]]), selected: 't' });
  const box = svg.match(/class="selbox" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/);
  assert.ok(box && +box[3] < pack.anchors.tops.w, 'the box is smaller than the anchor box when the cutout has empty margins');
});

test('the debug overlay draws every point from the config', () => {
  const svg = dollSVG({ pack, items: { top: mkItem('t', 'tops') }, urls, debug: true });
  for (const name of Object.keys(config.points)) assert.ok(svg.includes(`>${name}</text>`), `${name} is labelled`);
  assert.ok(svg.includes('class="pointsdbg"')); assert.ok(!dollSVG({ pack, items: {}, urls }).includes('pointsdbg'));
});

test('every API route is registered on all three hosts (local server, Vercel, Cloudflare worker)', () => {
  const paths = (f) => [...readFileSync(new URL(f, import.meta.url), 'utf8').matchAll(/'(\/api\/\w+)'/g)].map((m) => m[1]).sort().join();
  const local = paths('../server.js');
  assert.equal(paths('../worker/index.js'), local);
  for (const route of local.split(',')) assert.ok(readFileSync(new URL(`..${route}.js`, import.meta.url), 'utf8').includes('POST') || readFileSync(new URL(`..${route}.js`, import.meta.url), 'utf8').includes('export'), `Vercel function for ${route}`);
});
test('the share-target service worker redirects to absolute URLs', () => {
  const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  assert.ok(!/Response\.redirect\((`|')\//.test(sw), 'no relative Response.redirect');
  assert.equal(new URL('/?add=shared', 'https://x.example/share').href, 'https://x.example/?add=shared');
});

// ── the game around the closet ──
import { pickTheme, rateOutfit, coinsFor, rollOver, applyRating, spendEnergy, endDay, initial, CATALOG, catalogItem, owns, buy, usePhoto } from '../public/js/game.js';
import { BACKGROUNDS, POSES } from '../public/js/photo.js';
const piece = (id, type, o = {}) => ({ id, type, name: id, occasions: [], color: { hex: '#e8dfd0' }, season: 'all', ...o });

test('the daily theme comes from an event first, then a mood, then harsh weather, then luck', () => {
  const ev = [{ date: '2026-10-26', title: 'Sam’s birthday', occasion: 'Dinner' }];
  assert.deepEqual([pickTheme({ date: '2026-10-26', events: ev, mood: 'Brunch', band: 'cold' }).source, pickTheme({ date: '2026-10-26', events: ev }).title], ['event', 'Sam’s birthday']);
  assert.equal(pickTheme({ date: 'x', events: ev, mood: 'Brunch', band: 'cold' }).source, 'mood');
  assert.equal(pickTheme({ date: 'x', band: 'cold' }).source, 'weather');
  assert.equal(pickTheme({ date: 'x', band: 'mild', rand: () => 0 }).occasion, 'Work / Office');
  assert.equal(pickTheme({ date: 'x', events: [{ date: 'x', title: 'Gala', occasion: 'Nonsense' }] }).occasion, '', 'unknown occasions are ignored');
});

test('the rating explains itself from your tags and is fair at the extremes', () => {
  const theme = { occasion: 'Brunch', title: 'Brunch' };
  const good = { top: piece('t', 'tops', { occasions: ['Brunch'] }), bottom: piece('b', 'bottoms', { occasions: ['Brunch'] }), shoes: piece('s', 'shoes', { occasions: ['Brunch'] }) };
  const r = rateOutfit({ worn: good, theme, band: 'mild' });
  assert.equal(r.stars, 5); assert.equal(r.parts.length, 5); assert.ok(r.parts.every((p) => p.got <= p.max && p.note));
  assert.equal(r.parts.reduce((s, p) => s + p.max, 0), 100);
  const bad = { top: piece('t', 'tops', { season: 'light', color: { hex: '#ff0000' } }), bottom: piece('b', 'bottoms', { season: 'light', color: { hex: '#00cc00' } }) };
  const w = rateOutfit({ worn: bad, theme, band: 'cold' }, 0);
  assert.ok(w.stars <= 2 && /Biggest win/.test(w.tip), `${w.stars} stars: ${w.tip}`);
  assert.equal(rateOutfit({ worn: {}, theme }), null);
  const wxTheme = rateOutfit({ worn: good, theme: { occasion: '', title: 'Bundle up' }, band: 'cold' });
  assert.equal(wxTheme.parts.find((p) => p.key === 'weather').max, 55, 'a weather theme leans on the weather');
});

test('coins grow with stars and streak, shrink when tired, and are only paid once per improvement', () => {
  assert.ok(coinsFor({ stars: 5 }) > coinsFor({ stars: 2 })); assert.ok(coinsFor({ stars: 3, streak: 5 }) > coinsFor({ stars: 3, streak: 0 }));
  assert.ok(coinsFor({ stars: 4, energy: 10 }) < coinsFor({ stars: 4, energy: 100 }));
  let g = rollOver(initial(), '2026-10-26', () => ({ title: 'Brunch', occasion: 'Brunch' }));
  const three = { stars: 3, score: 60 }, five = { stars: 5, score: 95 };
  let { game, paid } = applyRating(g, three); const first = paid; assert.ok(first > 0 && game.coins === first && game.day.phase === 'evening');
  ({ game, paid } = applyRating(game, three)); assert.equal(paid, 0, 'rating the same again pays nothing');
  ({ game, paid } = applyRating(game, five)); assert.equal(paid, coinsFor({ stars: 5 }) - first, 'a better look pays only the difference');
  assert.equal(game.coins, coinsFor({ stars: 5 }));
});

test('a new date starts a new day, keeps coins, and ending the day closes it', () => {
  let g = rollOver(initial(), '2026-10-26', () => ({ title: 'A', occasion: '' })); g = { ...g, coins: 40 };
  g = spendEnergy(spendEnergy(g, 8), 4); assert.equal(g.day.energy, 88);
  g = applyRating(g, { stars: 4, score: 80 }).game; assert.equal(g.day.phase, 'evening');
  g = endDay(g); assert.equal(g.day.phase, 'done'); assert.equal(g.history.length, 1);
  const next = rollOver(g, '2026-10-27', () => ({ title: 'B', occasion: '' }));
  assert.equal(next.coins, g.coins); assert.equal(next.day.theme.title, 'B'); assert.equal(next.day.energy, 100); assert.equal(rollOver(next, '2026-10-27', () => ({ title: 'Z' })).day.theme.title, 'B', 'same day: unchanged');
});

test('the shop: free things are yours, paid things need coins and are bought once', () => {
  let g = { ...initial(), coins: 100 };
  assert.ok(owns(g, 'bg:blush') && owns(g, 'pose:stand') && !owns(g, 'bg:sunset'), 'free ones are yours from the start');
  assert.equal(buy({ ...g, coins: 10 }, 'bg:sunset').ok, false, 'too poor');
  const r = buy(g, 'bg:sunset'); assert.ok(r.ok && r.game.coins === 70 && owns(r.game, 'bg:sunset')); g = r.game;
  assert.equal(buy(g, 'bg:sunset').ok, false, 'bought once');
  assert.equal(buy(g, 'nope').ok, false);
  assert.ok(CATALOG.every((c) => ['bg', 'pose'].includes(c.kind)), 'only photo-mode things are sold (no furniture: the apartment is gone)');
  assert.equal(new Set(CATALOG.map((c) => c.id)).size, CATALOG.length, 'ids are unique');
  assert.ok(catalogItem('pose:twirl'));
});

test('photo mode: every backdrop and pose for sale has a drawing, and you can only use what you own', () => {
  for (const c of CATALOG.filter((x) => x.kind === 'bg')) assert.ok(BACKGROUNDS[c.id.slice(3)], `${c.id} has a backdrop`);
  for (const c of CATALOG.filter((x) => x.kind === 'pose')) assert.ok(POSES[c.id.slice(5)], `${c.id} has a pose`);
  assert.deepEqual(Object.keys(BACKGROUNDS).sort(), CATALOG.filter((x) => x.kind === 'bg').map((x) => x.id.slice(3)).sort(), 'nothing drawn but not sold');
  let g = { ...initial(), coins: 100 };
  assert.deepEqual(g.photo, { bg: 'blush', pose: 'stand' });
  assert.equal(usePhoto(g, 'bg:sunset').photo.bg, 'blush', 'not owned: unchanged');
  g = buy(g, 'bg:sunset').game; assert.equal(usePhoto(g, 'bg:sunset').photo.bg, 'sunset'); assert.equal(usePhoto(g, 'bg:studio').photo.bg, 'studio', 'free ones are always yours');
  assert.equal(usePhoto({ ...g, photo: undefined }, 'pose:stand').photo.bg, 'blush', 'an old save without photo settings still works');
});

/* ── garment fitting ── */
import { tps, affineFit, rowRuns } from '../public/js/warp.js';
import { homography } from '../public/js/editor.js';
import { suggest, namesFor, groupOf } from '../public/js/landmarks.js';
import { alongPath, pathLength } from '../public/js/bodymap.js';

test('thin-plate spline passes through every control point', () => {
  const src = [[0, 0], [100, 0], [100, 200], [0, 200], [50, 100]], dst = [[10, 5], [120, 0], [95, 210], [-5, 190], [60, 90]], f = tps(src, dst);
  src.forEach((p, i) => { const [x, y] = f(...p); assert.ok(Math.hypot(x - dst[i][0], y - dst[i][1]) < 1e-6); });
  const a = affineFit(src.slice(0, 4), src.slice(0, 4).map(([x, y]) => [x * 2 + 3, y * 2 - 1])); assert.deepEqual(a(10, 10).map(Math.round), [23, 19]);
});
test('straightening maps the four corners of the product to a rectangle', () => {
  const q = [[100, 50], [400, 80], [380, 600], [90, 560]], f = homography(q, 300, 500);
  [[0, 0], [300, 0], [300, 500], [0, 500]].forEach((c, i) => { const [x, y] = f(...q[i]); assert.ok(Math.hypot(x - c[0], y - c[1]) < 1e-6); });
});
test('row runs find the pieces of a row, bridging 1px gaps', () => {
  const w = 20, d = new Uint8ClampedArray(w * 4); [2, 3, 4, 6, 7, 15, 16, 17, 18].forEach((x) => (d[x * 4 + 3] = 255));
  assert.deepEqual(rowRuns(d, w, 0, { gap: 1, min: 2 }), [[2, 8], [15, 19]]);
});
test('landmarks: each category has its own set, and a silhouette gives plausible ones', () => {
  assert.deepEqual(namesFor('bottoms'), ['waistL', 'waistR', 'crotch', 'hemLo', 'hemLi', 'hemRi', 'hemRo']);
  assert.ok(namesFor('dresses').includes('waistL') && namesFor('tops').includes('armpitL') && !namesFor('shoes').length);
  // a plain pair of trousers: waistband on top, two legs below a crotch
  const w = 100, h = 200, a = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = y < 60 ? (x >= 20 && x < 80 ? 1 : 0) : ((x >= 20 && x < 48) || (x >= 52 && x < 80) ? 1 : 0);
  const m = suggest('bottoms', { w, h, a }); assert.ok(m.crotch[1] > 0.25 && m.crotch[1] < 0.4 && Math.abs(m.crotch[0] - 0.5) < 0.05, `crotch ${m.crotch}`);
  assert.ok(m.hemLo[0] < m.hemLi[0] && m.hemLi[0] < m.hemRi[0] && m.hemRi[0] < m.hemRo[0] && m.hemLo[1] > 0.95);
  assert.equal(groupOf('shoes'), null);
});
test('sleeves follow the arm line', () => {
  const arm = [[0, 0], [0, 100], [0, 300]]; assert.deepEqual(alongPath(arm, 0.5).map(Math.round), [0, 150]); assert.equal(pathLength(arm), 300);
});
test('the base picture config has the armpit, crotch and arm points the fit needs', async () => {
  const c = JSON.parse((await import('node:fs')).readFileSync(new URL('../public/assets/avatar/config.json', import.meta.url), 'utf8'));
  for (const k of ['armpitL', 'armpitR', 'crotch', 'waistbandL', 'waistbandR', 'wristL', 'wristR']) assert.ok(Array.isArray(c.points[k]), k);
  assert.ok(c.arms.L.length >= 3 && c.arms.R.length >= 3); assert.deepEqual(c.clothesOrder, ['shoes', 'bottom', 'top', 'dress', 'outer', 'bag']);
});

/* ── the walk-in closet ── */
import { SECTIONS, layoutSection, artBox, trackLayout, targetFor, sectionAt } from '../public/js/closet.js';
test('closet: every section has a place along the walls, and the strip order matches', () => {
  assert.deepEqual(SECTIONS.map((s) => s.k), ['overview', 'tops', 'bottoms', 'dresses', 'outerwear', 'shoes', 'bags', 'jewelry', 'vanity', 'mirror']);
  const { at, total } = trackLayout(390, 700);
  assert.ok(at.overview.w > 390 && at.tops.w === 390 && Math.abs(total - (at.mirror.x + 390)) < 1e-6);
  for (const s of SECTIONS) assert.equal(sectionAt(targetFor(s.k, 390, 700), 390, 700), s.k === 'overview' ? 'overview' : s.k, s.k);
  const b = artBox(SECTIONS.find((s) => s.k === 'jewelry'), 390, 700); assert.ok(b.w > 390 * 1.6 && b.x <= 0 && b.x >= 390 - b.w, 'jewelry is the vanity picture zoomed into the island');
});
test('closet: pieces hang on the rails and sit on the shelves without spilling out', () => {
  const rail = SECTIONS.find((s) => s.k === 'dresses'), items = Array.from({ length: 9 }, (_, i) => ({ id: 'd' + i, ar: 0.6 }));
  const L = layoutSection(rail, items); assert.equal(L.length, 9);
  for (const p of L) { assert.ok(p.x >= 100 && p.x + p.w <= 845 && p.y > 250 && p.y + p.h < 1300, JSON.stringify(p)); assert.ok(Math.abs(p.hanger[0] - (p.x + p.w / 2)) < 1e-6); }
  const shoes = layoutSection(SECTIONS.find((s) => s.k === 'shoes'), [{ id: 's', ar: 2 }])[0]; assert.ok(shoes.w <= 0.86 * 210 + 1e-6 && shoes.y + shoes.h <= 457);
  assert.deepEqual(layoutSection(SECTIONS.find((s) => s.k === 'vanity'), [{ id: 'x', ar: 1 }]), [], 'nothing is placed where nothing belongs');
});

/* ── selection clean-up and the screenshot crop ── */
import { cleanMask } from '../public/js/cutmask.js';
import { productBox } from '../public/js/editor.js';
test('a selection keeps the garment you tapped and drops a thin stray line', () => {
  const w = 100, h = 100, data = new Uint8Array(w * h);
  for (let y = 20; y < 80; y++) for (let x = 40; x < 60; x++) data[y * w + x] = 255; // the garment
  for (let x = 0; x < 40; x++) data[78 * w + x] = 255; // a 1px divider line touching it
  for (let y = 5; y < 10; y++) for (let x = 85; x < 95; x++) data[y * w + x] = 255; // a separate speck
  const out = cleanMask({ w, h, data }, [[0.5, 0.5]]).data;
  assert.equal(out[50 * w + 50], 255); assert.equal(out[78 * w + 5], 0, 'line gone'); assert.equal(out[7 * w + 90], 0, 'speck gone');
});
test('only a phone screenshot is cropped to its product photo; a set photographed with a gap is kept whole', () => {
  const img = (w, h, bands) => { const data = new Uint8ClampedArray(w * h * 4).fill(255); for (const [y0, y1] of bands) for (let y = y0; y < y1; y++) for (let x = w * 0.1; x < w * 0.9; x++) { const o = (y * w + Math.floor(x)) * 4; data[o] = data[o + 1] = data[o + 2] = 40; } return { data, width: w, height: h }; };
  const shot = productBox(img(100, 216, [[3, 8], [30, 140], [150, 156], [170, 180]]));
  assert.deepEqual([shot[0][1], shot[2][1]], [30, 140], 'status bar, text and buttons left out');
  const set = productBox(img(100, 280, [[10, 120], [150, 270]]));
  assert.deepEqual(set, [[0, 0], [100, 0], [100, 280], [0, 280]], 'two pieces with a gap: nothing cut away');
});

/* ── hairstyles: Nikki's own pictures, laid over the head ── */
test('every hairstyle is fitted by its landmarks: temples on her temples, hairline on her hairline; hair behind the neck goes behind the body', async () => {
  const { hairOf, hairPlacement } = await import('../public/js/doll.js');
  const P = config.points;
  for (const k of ['crown', 'hairline', 'templeL', 'templeR', 'jawL', 'jawR', 'nape']) assert.ok(P[k], `head point ${k}`);
  for (const st of config.hair.styles.filter((s) => s.id !== 'none')) {
    const png = readFileSync(new URL(`../public/assets/avatar/hair/${st.id}.png`, import.meta.url));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], st.size, `${st.id}: size in the config matches the picture`);
    const [sx, sy, tx, ty] = hairPlacement(pack, st.marks), at = ([x, y]) => [x * sx + tx, y * sy + ty];
    assert.ok(Math.abs(at(st.marks.templeL)[0] - P.templeL[0]) < 0.5 && Math.abs(at(st.marks.templeR)[0] - P.templeR[0]) < 0.5, `${st.id}: temples on hers`);
    assert.ok(Math.abs(at(st.marks.hairline)[1] - P.hairline[1]) < 0.5, `${st.id}: hairline on hers`);
    assert.ok(Math.abs(at(st.marks.crown)[1] - P.crown[1]) < 2, `${st.id}: crown on hers`);
  }
  assert.equal(hairOf(pack, 'none', 'natural'), null, 'no picture for the base picture\'s own hair');
  const moved = hairOf(pack, 'bob', 'natural', { bob: { templeL: [0, 0] } });
  assert.deepEqual(moved.marks.templeL, [0, 0], 'a saved adjustment replaces that landmark');
  const svg = dollSVG({ pack, items: {}, urls, hair: hairOf(pack, 'waves', 'auburn') });
  const back = svg.indexOf('class="hairback"'), body = svg.indexOf('class="basepic"'), front = svg.indexOf('class="hairfront"');
  assert.ok(back > 0 && back < body && body < front, 'the hair behind the neck is drawn before the body, the rest after');
  assert.match(svg, /<feColorMatrix type="matrix"/, 'colour applied as a filter, the picture itself is untouched');
  assert.match(svg, /<feGaussianBlur in="SourceAlpha"/, 'a soft shadow where the hair meets the face');
});

/* ── starter closet ── */
test('the starter list: over 1,000 pieces across 7 batches, valid types and occasions, one shared image spec', async () => {
  const { ITEMS, BATCHES, promptFor, sizeFor } = await import('../public/starter/items.js');
  const { TYPES: T, OCCASIONS: O } = await import('../public/js/data.js');
  assert.ok(ITEMS.length >= 3000, `${ITEMS.length} pieces`); assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length, 'unique ids');
  for (const [b] of BATCHES) assert.ok(ITEMS.filter((i) => i.batch === b).length >= 40, b);
  for (const i of ITEMS.filter((i) => i.type === 'bags' || i.type === 'accessories')) assert.ok(i.acc, `${i.id}: snaps to a body point`);
  for (const i of ITEMS) { assert.ok(T[i.type], i.id); assert.ok(i.occasions.length && i.occasions.every((o) => O.includes(o)), i.id); assert.ok(['light', 'all', 'warm'].includes(i.season)); }
  const top = ITEMS.find((i) => i.batch === 'tops'), shoe = ITEMS.find((i) => i.batch === 'shoes');
  assert.match(promptFor(top), /^Flat lay product photo of .*, laid flat and neatly arranged, viewed from directly above, flat lay, front view, structured shape, centered, entire item visible with margin on all sides, plain pure white background, soft even lighting/);
  for (const i of ITEMS) assert.doesNotMatch(promptFor(i), /mannequin|\bmodel\b|person|dress form/i, `${i.id}: no word that makes FLUX draw a body or a form`);
  assert.deepEqual(sizeFor(top), { width: 1024, height: 1365 }); assert.deepEqual(sizeFor(shoe), { width: 1024, height: 1024 });
});
test('/api/starter only makes pieces on the list, on Cloudflare (fal only as a fallback), and reports the daily limit', async () => {
  const { handleStarter, isDailyLimit, NEURONS_EACH, nextResetUTC } = await import('../lib/ai.js');
  const env = { CF_ACCOUNT_ID: 'a', CF_API_TOKEN: 't', APP_PASSCODE: 'pw', USAGE_DISABLED: '1' };
  const call = (body, pass = 'pw', e = env) => handleStarter(new Request('http://x/api/starter', { method: 'POST', headers: { 'x-app-passcode': pass, 'content-type': 'application/json' }, body: JSON.stringify(body) }), e);
  assert.equal((await call({ id: 'a cat in a hat' })).status, 400);
  assert.equal((await call({ id: 'starter-black-fitted-tee' }, 'nope')).status, 401);
  assert.equal((await call({ id: 'starter-black-fitted-tee' }, 'pw', { APP_PASSCODE: 'pw', USAGE_DISABLED: '1' })).status, 503, 'says what to set when no engine is configured');
  assert.equal((await call({ id: 'starter-black-fitted-tee' }, 'pw', { APP_PASSCODE: 'pw', FAL_KEY: 'f', USAGE_DISABLED: '1' })).status, 503, 'no silent switch to fal (paid) when Cloudflare is not set up');
  assert.equal(NEURONS_EACH, 57.6, '4 tiles x 4.8 + 4 steps x 9.6');
  assert.ok(isDailyLimit(429, '') && isDailyLimit(400, '4006: you have used up your daily free allocation of 10,000 neurons') && !isDailyLimit(500, 'internal error'));
  assert.equal(new Date(nextResetUTC(Date.UTC(2026, 9, 26, 17, 5))).toISOString(), '2026-10-27T00:00:00.000Z');
});
test('Style me can use starter pieces but prefers your own', async () => {
  const { styleMe } = await import('../public/js/stylist.js');
  const mine = { id: 'm', type: 'tops', occasions: ['Brunch'] }, st = { id: 's', type: 'tops', occasions: ['Brunch'], source: 'starter' }, b = { id: 'b', type: 'bottoms', occasions: ['Brunch'] };
  let own = 0; for (let k = 0; k < 400; k++) if (styleMe([mine, st, b], 'Brunch').top?.id === 'm') own++;
  assert.ok(own > 280 && own < 400, `own picked ${own}/400`);
  assert.equal(styleMe([st, b], 'Brunch').top.id, 's', 'a starter piece fills the gap when you have nothing');
});
test('Style me never makes a look of a top on its own', async () => {
  const { styleMe } = await import('../public/js/stylist.js');
  const t = { id: 't', type: 'tops', occasions: ['Brunch'] }, b = { id: 'b', type: 'bottoms', occasions: ['Work / Office'] }, d = { id: 'd', type: 'dresses', occasions: [] };
  for (let k = 0; k < 50; k++) { const o = styleMe([t, b], 'Brunch'); assert.equal(o.bottom?.id, 'b', 'a bottom not tagged for it still goes with the top'); }
  for (let k = 0; k < 20; k++) { const o = styleMe([t, d], 'Brunch'); assert.ok(!o.top && o.dress?.id === 'd', 'no bottoms at all: a dress instead'); }
  assert.ok(!styleMe([t], 'Brunch').top, 'nothing to go with the top: no look');
});
test('a piece made on the model is drawn from its own picture at its place on her (nothing her size is made on opening)', () => {
  const top = mkItem('t', 'tops'), urls = new Map([['t', 'blob:t']]);
  const placed = dollSVG({ pack, items: { top }, urls, fits: new Map([['t', 'blob:t']]), places: new Map([['t', { x: 278, y: 290, w: 338, h: 460 }]]) });
  assert.match(placed, /<image href="blob:t" x="278" y="290" width="338" height="460" preserveAspectRatio="none"/);
  const full = dollSVG({ pack, items: { top }, urls, fits: new Map([['t', 'blob:fit']]) });
  assert.match(full, new RegExp(`<image href="blob:fit" x="0" y="0" width="${pack.size[0]}" height="${pack.size[1]}"`));
});
test('accessories and bags snap to their body points: earrings split onto both ears, a watch on the wrist', () => {
  const earrings = mkItem('e', 'accessories', { acc: 'earrings' }), meta = new Map([['e', { iw: 200, ih: 100 }], ['w', { iw: 100, ih: 100 }]]);
  const svg = dollSVG({ pack, items: { acc: earrings }, urls: new Map([['e', 'blob:e']]), meta });
  const pics = [...svg.matchAll(/<svg x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)" height="([\d.]+)" viewBox="([\d.]+) 0/g)].map((m) => m.slice(1).map(Number));
  const r = config.accRules.earrings, [eL, eR] = r.at.map((k) => config.points[k]);
  assert.equal(pics.length, 2, 'one half of the picture on each ear');
  assert.ok(Math.abs(pics[0][0] + r.anchor[0] * r.w - eL[0]) < 0.2 && Math.abs(pics[1][0] + r.anchor[0] * r.w - eR[0]) < 0.2, 'centred on the ear points');
  assert.deepEqual([pics[0][4], pics[1][4]], [0, 100], 'left half, right half');
  for (const k of ['head', 'eyes', 'earL', 'earR', 'necklace', 'handL', 'handR', 'belt']) assert.ok(config.points[k], `${k} point`);
  for (const [k, rule] of Object.entries(config.accRules)) if (rule.draw === 'cuff') assert.ok(rule.c?.length === 2 && rule.w > 0, `${k}: a band round the wrist`); else if (rule.draw !== 'band') for (const p of [].concat(rule.at)) assert.ok(config.points[p], `${k} -> ${p}`);
});
test('a corset or tube top sits on the bust line, its sides on the bust and waist points (not on the shoulders)', async () => {
  const { plan, isStrapless } = await import('../public/js/garment.js');
  assert.ok(isStrapless('Black strapless tube top') && isStrapless('Brown leopard corset top') && !isStrapless('White ribbed tank'));
  const cut = { width: 200, height: 300, getContext: () => ({ getImageData: () => ({ data: new Uint8ClampedArray(200 * 300 * 4).fill(255) }) }) };
  const marks = { shoulderL: [0.02, 0.02], shoulderR: [0.98, 0.02], hemL: [0.2, 0.9], hemR: [0.8, 0.9] };
  const body = { cx: 448, outlineAt: () => ({ l: 250, r: 646 }), crotchY: 900 };
  const pl = plan('tops', marks, cut, pack, body, { strapless: true }), at = (n) => pl.ctl.find((c) => c.name === n).dst;
  const P = config.points, bustY = (P.bustL[1] + P.bustR[1]) / 2;
  assert.equal(at('topL')[1], bustY - 70); assert.ok(Math.abs((at('topL')[0] + at('topR')[0]) / 2 - 448) < 0.01, 'centred on the body');
  assert.ok(Math.abs(at('topR')[0] - at('topL')[0] - (P.bustR[0] - P.bustL[0]) * 1.05) < 1, 'as wide as the bust (plus a little ease)');
  assert.ok(!pl.ctl.some((c) => c.name.startsWith('shoulder')), 'nothing pinned to the shoulders');
});
test('the Cloudflare account ID is found even when a dashboard address or spaces were pasted', async () => {
  const { cfAccount, handleStarter } = await import('../lib/ai.js');
  const id = '0123456789abcdef0123456789abcdef';
  assert.equal(cfAccount(id), id); assert.equal(cfAccount(` ${id}\n`), id);
  assert.equal(cfAccount(`https://dash.cloudflare.com/${id}/home/ai/workers-ai`), id);
  assert.equal(cfAccount('my-account'), '');
  const r = await handleStarter(new Request('http://x/api/starter', { method: 'POST', headers: { 'x-app-passcode': 'pw', 'content-type': 'application/json' }, body: JSON.stringify({ id: 'starter-black-fitted-tee' }) }), { CF_ACCOUNT_ID: 'home/ai', CF_API_TOKEN: 't', APP_PASSCODE: 'pw', USAGE_DISABLED: '1' });
  assert.equal(r.status, 503); assert.match((await r.json()).error, /32 letters and numbers/);
});
test('the AI look: the model’s answer is read, a failed look is skipped (never guessed), bad pictures are refused', async () => {
  const { parseLook, lookPrompt, handleStarter } = await import('../lib/ai.js');
  assert.deepEqual(parseLook('Sure: {"form": true, "person": false, "item": true, "note": "white dress form"}'), { form: true, person: false, item: true, note: 'white dress form' });
  assert.deepEqual(parseLook('```json\n{"form":false,"person":false,"item":false,"note":"a dress"}\n```'), { form: false, person: false, item: false, note: 'a dress' });
  assert.equal(parseLook('I cannot tell'), null); assert.equal(parseLook('{not json}'), null);
  assert.match(lookPrompt({ name: 'Ivory satin cami', detail: 'thin straps' }), /"Ivory satin cami" \(thin straps\).*dress form/s);
  const env = { CF_ACCOUNT_ID: '0123456789abcdef0123456789abcdef', CF_API_TOKEN: 't', APP_PASSCODE: 'pw', USAGE_DISABLED: '1', CF_API_BASE: 'http://127.0.0.1:9' }; // (nothing listens there)
  const call = (body, e = env) => handleStarter(new Request('http://x/api/starter', { method: 'POST', headers: { 'x-app-passcode': 'pw', 'content-type': 'application/json' }, body: JSON.stringify(body) }), e);
  const img = 'data:image/jpeg;base64,' + 'A'.repeat(100);
  let r = await call({ id: 'starter-ivory-satin-cami', look: true, image: img }); assert.equal(r.status, 200); assert.ok((await r.json()).skipped, 'Cloudflare unreachable: skipped');
  r = await call({ id: 'starter-ivory-satin-cami', look: true, image: 'https://example.com/x.jpg' }); assert.equal(r.status, 400);
  r = await call({ id: 'starter-ivory-satin-cami', look: true, image: img }, { APP_PASSCODE: 'pw', USAGE_DISABLED: '1' }); assert.ok((await r.json()).skipped, 'not set up: skipped');
});
test('light pieces are made on grey; lingerie-sounding words are left out of prompts; a refused prompt is retried plainly', async () => {
  const { starterItem, promptFor, onGrey } = await import('../public/starter/items.js');
  const { plainPrompt, isRefusal } = await import('../lib/ai.js');
  const tank = starterItem('starter-white-ribbed-tank'), tee = starterItem('starter-black-fitted-tee'), maxi = starterItem('starter-champagne-satin-slip-maxi');
  assert.ok(onGrey(tank) && !onGrey(tee));
  assert.match(promptFor(tank), /plain solid medium grey background/); assert.match(promptFor(tee), /plain pure white background/);
  assert.doesNotMatch(promptFor(maxi), /\bslip\b/i); assert.match(promptFor(maxi), /champagne satin maxi dress with spaghetti straps/);
  assert.match(plainPrompt(maxi), /^Flat lay product photo of champagne dress,/);
  assert.ok(isRefusal('8007 AiError: AiError: Input prompt contains NSFW content.')); assert.ok(!isRefusal('3040 Capacity temporarily exceeded'));
});
test('pieces made for the model: prompts, the key colour, cleaning a described piece, reading the pieces in a pin', async () => {
  const { wearPrompt, cleanPiece, parseDescribe, describePrompt } = await import('../lib/ai.js');
  const { starterItem } = await import('../public/starter/items.js');
  const tee = starterItem('starter-black-fitted-tee'), maxi = starterItem('starter-champagne-satin-slip-maxi');
  assert.match(wearPrompt(tee), /^This is a fashion figure whose body is painted flat green from the neck down, standing on a plain blue background\. Dress her in a black [^.]*\. Nothing else: no other clothing, and everything from the waist down \(no shorts, no trousers, no skirt\) stay bare green, painted flat green like the rest of her body, not skin-coloured, with no marks\. Keep the green body/);
  assert.match(wearPrompt(starterItem('starter-light-wash-wide-leg-jeans'), 'green', 'magenta'), /standing on a plain magenta background\. Dress her in light denim .*no top, no bra.* the magenta background exactly the same/);
  assert.match(wearPrompt(starterItem('starter-camel-wool-coat')), /Dress her in only a camel .*worn open\. Nothing else: .*no trousers/);
  assert.match(wearPrompt(tee, 'magenta'), /painted flat magenta/);
  assert.doesNotMatch(wearPrompt(maxi), /\bslip\b|mannequin|dress form/i);
  assert.deepEqual(cleanPiece({ name: ' Camel <b>coat</b> ', type: 'outerwear', colors: 'camel', detail: 'wrap; belted' }), { name: 'Camel b coat /b', type: 'outerwear', colors: ['camel'], detail: 'wrap belted' });
  assert.equal(cleanPiece({ name: 'Gold hoops', type: 'jewelry', colors: ['gold'] }), null, 'only kinds it can draw on her');
  assert.equal(cleanPiece({ name: 'Coat', type: 'outerwear', colors: [] }), null, 'a colour is needed');
  assert.deepEqual(parseDescribe('Here: {"pieces":[{"name":"Black tee","type":"tops","colors":["black"],"detail":"crew neck"},{"name":"x","type":"hats","colors":["red"]}]}'), [{ name: 'Black tee', type: 'tops', colors: ['black'], detail: 'crew neck' }]);
  assert.deepEqual(parseDescribe('no idea'), []);
  assert.match(describePrompt, /"type": one of \["tops"/);
});
test('wardrobe ideas: with all kinds, bags and accessories are kept too', async () => {
  const { parseDescribe } = await import('../lib/ai.js');
  const text = '{"pieces":[{"name":"Black blazer","type":"outerwear","colors":["black"],"detail":"oversized"},{"name":"Tan tote","type":"bags","colors":["tan"],"detail":"leather"},{"name":"Gold hoops","type":"accessories","colors":["gold"],"detail":"small"}]}';
  assert.deepEqual(parseDescribe(text).map((p) => p.name), ['Black blazer']);
  assert.deepEqual(parseDescribe(text, { all: true }).map((p) => p.name), ['Black blazer', 'Tan tote', 'Gold hoops']);
});
test('the green-screen key: what FLUX draws of the body is keyed, fabric is not (colours measured on real drawings)', async () => {
  const { isKeyed, keyFor } = await import('../public/js/wear.js');
  const hsvRgb = (h, s, v) => { const f = (n) => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))); }; return [f(5), f(3), f(1)]; };
  const green = keyFor({ name: 'Black mini dress', colors: ['black'] }), warm = keyFor({ name: 'Butter-yellow corset top', colors: ['butter yellow'] });
  assert.ok(isKeyed(...hsvRgb(120, 0.7, 0.75), green), 'bright green body');
  assert.ok(isKeyed(...hsvRgb(62, 0.3, 0.55), green), 'dull olive body');
  assert.ok(isKeyed(...hsvRgb(49, 0.36, 0.55), green), 'khaki legs');
  assert.ok(isKeyed(...hsvRgb(225, 0.8, 0.85), green), 'blue backdrop');
  assert.ok(!isKeyed(...hsvRgb(52, 0.13, 0.89), green), 'cream fabric with a green cast');
  assert.ok(!isKeyed(...hsvRgb(47, 0.38, 0.92), warm), 'butter-yellow satin');
  assert.ok(!isKeyed(...hsvRgb(30, 0.5, 0.7), green), 'camel');
  assert.ok(!isKeyed(10, 10, 12, green), 'black (no hue to trust)');
  assert.equal(keyFor({ name: 'Light denim maxi skirt', colors: ['light denim'] }).bg.name, 'magenta', 'denim gets a magenta backdrop');
});

import { matchPieces, pieceScore } from '../public/js/stylist.js';
import { hexOfName } from '../public/js/color.js';
test('inspo: each piece seen in a photo is matched by its own colour and kind, not the photo’s background', () => {
  assert.equal(hexOfName('powder blue'), hexOfName('light blue')); assert.ok(hexOfName('Ivory')); assert.equal(hexOfName('sparkly'), '');
  const items = [
    { id: 'a', name: 'Black satin wrap blouse', type: 'tops', color: { hex: '#1a1a1a' } }, { id: 'b', name: 'White square-neck top', type: 'tops', color: { hex: '#f5f5f2' } },
    { id: 'c', name: 'Black flare pants', type: 'bottoms', color: { hex: '#1a1a1a' } }, { id: 'd', name: 'Light blue tailored trousers', type: 'bottoms', color: { hex: '#a9c0dc' } },
    { id: 'e', name: 'Black strappy heels', type: 'shoes', color: { hex: '#1a1a1a' } }, { id: 'f', name: 'White pointed pumps', type: 'shoes', color: { hex: '#f2f0ea' } },
  ];
  const seen = matchPieces(items, [
    { name: 'White square neck top', type: 'tops', colors: ['white'], detail: 'fitted, square neckline' }, { name: 'Light blue trousers', type: 'bottoms', colors: ['light blue'], detail: 'high-waisted, tapered' },
    { name: 'White pointed heels', type: 'shoes', colors: ['white'], detail: 'pointed toe pumps' }, { name: 'White cropped cardigan', type: 'outerwear', colors: ['white'], detail: 'cropped knit' },
  ]);
  assert.deepEqual(seen.map((s) => s.best?.item.id ?? null), ['b', 'd', 'f', null]);
  assert.ok(pieceScore(items[2], { name: 'Light blue trousers', type: 'bottoms', colors: ['light blue'] }) < 60, 'black flares are not a match for light blue trousers');
});

test('her bare foot shows only inside the shoes, and a sliver of hip outside trousers drawn narrower than her is hidden', async () => {
  const { bodyCover } = await import('../public/js/doll.js');
  const k = 4, w = 224, h = 444, sh = new Uint8Array(w * h), tr = new Uint8Array(w * h);
  for (let y = 400; y < 440; y++) for (let x = 60; x < 80; x++) { sh[y * w + x] = 1; sh[y * w + x + 90] = 1; } // two small shoes below the ankle
  for (let y = 180; y < 400; y++) for (let x = 64; x < 160; x++) tr[y * w + x] = 1; // trousers spanning x 256..640
  const it = (id) => ({ id }), fits = new Map([['s', 'blob:s'], ['t', 'blob:t']]), masks = new Map([['s', { w, h, data: sh, k }], ['t', { w, h, data: tr, k }]]);
  const m = bodyCover(pack, { shoes: it('s'), bottom: it('t') }, fits, masks, 1);
  assert.match(m, /<mask id="bodycover-1"/);
  assert.equal((m.match(/<polygon /g) || []).length, 2, 'one outline per foot');
  assert.equal((m.match(/<rect x="[\d.]+" y="1600" width="[\d.]+" height="[\d.]+" fill="#000"\/>/g) || []).length, 2, 'each foot hidden from the top of its shoe down (these shoes start below the ankle), except inside the shoe');
  assert.ok(/<rect x="2\d\d" y="\d+" width="\d+(\.\d)?" height="5" fill="#000"\/>/.test(m), 'hip sliver outside the trousers hidden');
  assert.equal(bodyCover(pack, {}, fits, masks, 1), '', 'nothing worn: her body is untouched');
});

test('Vesti: "dressing for…" understands occasions and weather words', async () => {
  const { parseAsk } = await import('../public/js/stylist.js');
  assert.deepEqual(parseAsk('brunch with the girls, it’s hot'), { occasion: 'Brunch', band: 'hot', rain: 0 });
  assert.equal(parseAsk('big client meeting').occasion, 'Work / Office');
  assert.equal(parseAsk('wedding in the rain').occasion, 'Formal / Event');
  assert.equal(parseAsk('wedding in the rain').rain, 80);
  assert.equal(parseAsk('chilly errands').band, 'cool');
  assert.deepEqual(parseAsk('something nice'), { occasion: '', band: '', rain: 0 });
});

test('Vesti: daily looks are different from each other and each is wearable', async () => {
  const { dailyLooks } = await import('../public/js/stylist.js');
  const looks = dailyLooks(closet, { n: 3, band: 'mild' });
  assert.ok(looks.length >= 2);
  const keys = looks.map((o) => Object.values(o).map((i) => i.id).sort().join());
  assert.equal(new Set(keys).size, keys.length, 'no repeated look');
  for (const o of looks) assert.ok(o.dress || (o.top && o.bottom), 'a dress, or a top and a bottom');
  assert.deepEqual(dailyLooks([], {}), [], 'nothing to wear yet');
  assert.ok(dailyLooks(closet, { occasion: 'Brunch', n: 1 }).length, 'nothing tagged for the occasion → relaxed');
});

test('Vesti: loving and passing on looks steers the picks', async () => {
  const { learn, prefBoost, swapPiece } = await import('../public/js/stylist.js');
  let p = learn({}, ['t1', 'b1'], true); p = learn(p, ['t2'], false);
  const b = prefBoost(p);
  assert.ok(b.t1 > 1 && b.t2 < 1);
  const look = { top: closet[0], bottom: closet[3] };
  for (let k = 0; k < 20; k++) assert.notEqual(swapPiece(closet, look, 'top').top.id, 't1', 'a swap is always a different piece');
  assert.equal(swapPiece([closet[0]], look, 'top'), look, 'nothing else to swap in → unchanged');
});

test('Make my model: the magenta backdrop is keyed out, skin and nude fabric are kept, stray specks go', async () => {
  const { keyAmount, keyOut, overlap } = await import('../public/js/mymodel.js');
  assert.equal(keyAmount(255, 0, 255), 1);
  assert.equal(keyAmount(198, 140, 110), 0, 'skin');
  assert.equal(keyAmount(222, 184, 160), 0, 'nude fabric');
  assert.equal(keyAmount(40, 30, 28), 0, 'dark hair');
  const w = 20, h = 20, data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, fig = x >= 5 && x < 15 && y >= 2 && y < 18, speck = x === 1 && y === 1; data.set(fig || speck ? [198, 140, 110, 255] : [255, 0, 255, 255], i); }
  const img = keyOut({ data, width: w, height: h });
  assert.equal(img.data[(0 * w + 0) * 4 + 3], 0, 'backdrop transparent');
  assert.equal(img.data[(10 * w + 10) * 4 + 3], 255, 'figure solid');
  assert.equal(img.data[(1 * w + 1) * 4 + 3], 0, 'speck removed');
  assert.equal(overlap(img, img), 1);
});

test('Make my model: only her head is redrawn; the prompt keeps it in place and takes your notes (cleaned)', async () => {
  const { modelPrompt, MODEL_W, MODEL_H } = await import('../lib/ai.js');
  const p = modelPrompt('freckles <script>');
  assert.match(p, /head-and-shoulders portrait/); assert.match(p, /face of the woman in image 2/); assert.match(p, /freckles/); assert.doesNotMatch(p, /[<>]/);
  assert.match(p, /size, position and angle of her head/); assert.doesNotMatch(p, /image 3|tattoo|sports bra/);
  assert.doesNotMatch(modelPrompt(''), /Also:/); assert.deepEqual([MODEL_W, MODEL_H], [768, 768]);
});

test('Make my model: the new head blends in on an ellipse, and her skin follows its tone (within reason)', async () => {
  const { headMask, HEAD_MASK: m, toneRatio, meanColor, HEAD, CHEEKS } = await import('../public/js/mymodel.js');
  assert.equal(headMask(m.cx, m.cy), 1, 'the middle of her face is all new');
  assert.equal(headMask(m.cx + m.rx + 1, m.cy), 0, 'outside the ellipse is all her');
  const edge = headMask(m.cx + m.rx - m.soft / 2, m.cy); assert.ok(edge > 0 && edge < 1, 'soft across the edge');
  assert.ok(headMask(448, 330) === 0, 'her shoulders and chest are never replaced');
  assert.ok(CHEEKS.x >= HEAD.x && CHEEKS.y + CHEEKS.h <= HEAD.h && headMask(CHEEKS.x + CHEEKS.w / 2, CHEEKS.y + CHEEKS.h / 2) === 1, 'the face is read inside the new head');
  assert.deepEqual(toneRatio([200, 150, 120], [100, 75, 60]), [0.75, 0.75, 0.75], 'a much darker reading is held back');
  assert.deepEqual(toneRatio([200, 150, 120], [180, 135, 108]).map((x) => Math.round(x * 100) / 100), [0.9, 0.9, 0.9]);
  assert.deepEqual(toneRatio(null, [1, 2, 3]), [1, 1, 1]);
  const img = { width: 2, height: 1, data: new Uint8ClampedArray([10, 20, 30, 255, 30, 40, 50, 0]) };
  assert.deepEqual(meanColor(img, { x: 5, y: 7, w: 2, h: 1 }, 5, 7), [10, 20, 30], 'only solid pixels, at an offset');
});

test('Make my model: skin tone is read from skin only, and the new head is lined up where hers was', async () => {
  const { isSkin, skinTone, headFrame, alignHead, CROWN_Y, EYES_Y } = await import('../public/js/mymodel.js');
  assert.ok(isSkin(198, 140, 110) && isSkin(150, 100, 75), 'light and deep skin');
  assert.ok(!isSkin(40, 30, 28) && !isSkin(250, 250, 248) && !isSkin(120, 120, 125) && !isSkin(255, 0, 255), 'not hair, highlight, grey shadow or the backdrop');
  const w = 20, h = 20, data = new Uint8ClampedArray(w * h * 4);
  for (let p = 0; p < w * h; p++) data.set(p % 4 === 0 ? [40, 30, 28, 255] : [190, 135, 105, 255], p * 4); // a quarter of it dark hair
  assert.deepEqual(skinTone({ width: w, height: h, data }, { x: 0, y: 0, w, h }), [190, 135, 105], 'hair falling in the box does not darken the reading');
  assert.equal(skinTone({ width: 2, height: 2, data: new Uint8ClampedArray(16).fill(255) }, { x: 0, y: 0, w: 2, h: 2 }), null, 'too little skin: no reading');
  // a head: an oval of solid pixels; the same head drawn 10% bigger and 12 px lower lines back up
  const W = 200, H = 260, oval = (cx, top, rx, ry) => { const d = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (((x - cx) / rx) ** 2 + ((y - top - ry) / ry) ** 2 <= 1) d[(y * W + x) * 4 + 3] = 255; return { width: W, height: H, data: d }; };
  const b = headFrame(oval(100, 41, 60, 100)), n = headFrame(oval(100, 53, 66, 110));
  assert.ok(Math.abs(b.crown - 41) <= 2, 'crown found (the first row a few pixels wide)'); assert.ok(Math.abs(b.cx - 100) <= 1);
  const fit = alignHead(b, n);
  assert.ok(fit && Math.abs(fit.s - b.w / n.w) < 1e-9 && fit.s < 1, 'scaled down to her head width');
  assert.ok(Math.abs(n.crown * fit.s + fit.dy - b.crown) < 1e-9 && Math.abs(n.cx * fit.s + fit.dx - b.cx) < 1e-9, 'crown and middle land on hers');
  assert.equal(alignHead(b, { ...n, w: n.w * 2 }), null, 'a reading too far off is not trusted');
  assert.equal(EYES_Y - CROWN_Y, 112);
});

test('boots under long trousers show only below the hem; under a short skirt they show whole', async () => {
  const { shoeClip } = await import('../public/js/doll.js');
  const pack = { size: [100, 200], points: { kneeL: [40, 120], kneeR: [60, 120], crotch: [50, 90] } };
  const mk = (hem) => { const w = 100, h = 200, data = new Uint8Array(w * h); for (let y = 80; y < hem; y++) for (let x = 30; x < 70; x++) data[y * w + x] = 1; return { w, h, data, k: 1 }; };
  const items = { bottom: { id: 'b' }, shoes: { id: 's' } }, fits = new Map([['b', 'u'], ['s', 'u']]);
  const long = shoeClip(pack, items, fits, new Map([['b', mk(195)]]), 1);
  assert.match(long, /<clipPath id="shoeclip-1"/); assert.match(long, /y="180"/, 'cut 14 px above the lowest row of each leg');
  assert.equal(shoeClip(pack, items, fits, new Map([['b', mk(140)]]), 1), '', 'a hem above knee + 60: boots whole');
  assert.equal(shoeClip(pack, { bottom: { id: 'b' } }, fits, new Map([['b', mk(195)]]), 1), '', 'no shoes: nothing to clip');
});

import { recipeScore, pinLooks } from '../public/js/stylist.js';
import { PINS } from '../public/js/pins.js';
test('Today: looks from Pinterest pins, made from the wardrobe', () => {
  const it = (id, name, type, hex, season = 'all', occasions = ['Casual Outing', 'Work / Office', 'Date Night']) => ({ id, name, type, season, occasions, source: 'starter', color: { hex } });
  const satinMidi = it('sm', 'Cream satin midi skirt', 'skirts', '#efe6d2'), mini = it('mn', 'Cream mini skirt', 'skirts', '#efe6d2'), denimSkirt = it('ds', 'Light denim maxi skirt', 'skirts', '#a9c1dc');
  const piece = { name: 'Champagne satin midi skirt', type: 'skirts', colors: ['champagne'] };
  assert.ok(recipeScore(satinMidi, piece) > recipeScore(mini, piece), 'a satin midi skirt beats a mini skirt for a satin midi skirt');
  const jeans = it('lj', 'Light blue wide-leg jeans', 'bottoms', '#a9c1dc'), want = { name: 'Light blue denim jeans', type: 'bottoms', colors: ['light blue'] };
  assert.ok(recipeScore(jeans, want) > recipeScore(denimSkirt, want), 'jeans for jeans, not a denim skirt');

  const items = [it('t1', 'Black linen tank', 'tanks', '#111111'), it('t2', 'White cable-knit sweater', 'tops', '#f4f2ee', 'warm'),
    it('b1', 'White tailored slacks', 'bottoms', '#f5f4f0'), it('b2', 'Black tailored trousers', 'bottoms', '#121212'), it('s1', 'Black strappy heels', 'shoes', '#101010', 'light'),
    it('s2', 'Black ankle boots', 'shoes', '#121010', 'warm'), it('o1', 'Classic trench coat', 'outerwear', '#c8b08a'), it('g1', 'Black chain-strap bag', 'bags', '#0f0f0f')];
  const pins = [{ id: 'p1', board: 'statement', pieces: [{ name: 'Black sleeveless tank top', type: 'tanks', colors: ['black'] }, { name: 'White high-waisted trousers', type: 'bottoms', colors: ['white'] }, { name: 'Black heeled sandals', type: 'shoes', colors: ['black'] }] },
    { id: 'p2', board: 'outfits', pieces: [{ name: 'Red corset top', type: 'tops', colors: ['red'] }, { name: 'Red mini skirt', type: 'skirts', colors: ['red'] }] }];
  const hot = pinLooks(items, pins, { band: 'hot', n: 3, random: () => 0 });
  assert.equal(hot.length, 1, 'a pin with no close stand-in for a main piece is left out');
  assert.deepEqual([hot[0].look.top.id, hot[0].look.bottom.id, hot[0].look.shoes.id], ['t1', 'b1', 's1']);
  assert.ok(!hot[0].look.outer, 'no coat on a hot day');
  assert.ok(!pinLooks(items, pins, { band: 'mild', rain: 80, n: 1, random: () => 0 })[0].look.outer, 'no coat added just for a mild rainy day');
  const wet = pinLooks(items, pins, { band: 'cool', rain: 80, n: 1, random: () => 0 })[0];
  assert.equal(wet.look.outer?.id, 'o1', 'a trench on a cool rainy day');
  assert.equal(wet.look.shoes.id, 's2', 'boots, not strappy heels, in the rain');

  assert.ok(PINS.length > 40 && PINS.every((p) => p.pieces.length && p.board), 'the pins from her boards are bundled');
});

import { tuckFor, goesWith } from '../public/js/stylist.js';
test('Today: tucked in like the pin, different pins each day, pieces that go together', () => {
  const it = (id, name, type, hex, occasions = ['Casual Outing']) => ({ id, name, type, season: 'all', occasions, source: 'starter', color: { hex, name } });
  const shirt = it('s', 'White crisp button-down', 'tops', '#ffffff'), sweater = it('w', 'Cream cable-knit sweater', 'tops', '#efe6d2'), jeans = it('j', 'Light blue jeans', 'bottoms', '#a9c1dc');
  assert.equal(tuckFor({ top: shirt, bottom: jeans }), true, 'a shirt goes in with jeans');
  assert.equal(tuckFor({ top: sweater, bottom: jeans }), false, 'a chunky sweater is worn out');
  assert.equal(tuckFor({ top: shirt, bottom: jeans }, { name: 'White oversized shirt', detail: 'untucked' }), false, 'the pin says untucked');
  assert.equal(tuckFor({ top: shirt }), false, 'nothing to tuck into');

  const gym = it('g', 'Black workout leggings', 'bottoms', '#111111', ['Workout']), satin = it('st', 'Champagne satin blouse', 'tops', '#efe6d2', ['Formal / Event', 'Date Night']);
  const red = it('r', 'Red corset top', 'tops', '#c4262e', ['Date Night']), green = it('gr', 'Emerald satin skirt', 'skirts', '#3f8a4f', ['Date Night']);
  assert.ok(goesWith(shirt, jeans) > goesWith(satin, gym), 'a satin blouse and gym leggings don’t go together');
  assert.ok(goesWith(red, it('b', 'Black satin skirt', 'skirts', '#1a1a1a', ['Date Night'])) > goesWith(red, green), 'red goes with black, not with emerald');

  const items = [shirt, sweater, jeans, it('k', 'Black tailored trousers', 'bottoms', '#111111')];
  const pins = ['a', 'b', 'c', 'd'].map((id) => ({ id, board: 'outfits', pieces: [{ name: id === 'c' ? 'Cream cable sweater' : 'White button-down shirt', type: 'tops', colors: [id === 'c' ? 'cream' : 'white'] }, { name: id === 'd' ? 'Black trousers' : 'Light blue jeans', type: 'bottoms', colors: [id === 'd' ? 'black' : 'light blue'] }] }));
  let seenA = 0; for (let k = 0; k < 200; k++) if (pinLooks(items, pins, { n: 1, shown: { a: 0 } })[0].pin.id === 'a') seenA++;
  assert.ok(seenA < 20, `a pin she saw today seldom comes back (${seenA}/200)`);
});

test('Today: blue jeans in a pin are matched by denim wash, never by black or white jeans; heels are no stand-in for flats', () => {
  const it = (name, c, hex, type = 'bottoms') => ({ id: name, name, type, color: { hex, name: c }, colors: [c] });
  const pin = { name: 'Blue straight-leg jeans', type: 'bottoms', colors: ['blue'], detail: 'high-waisted, denim' };
  assert.ok(recipeScore(it('Medium-wash straight jeans', 'medium denim', '#46628f'), pin) >= 70, 'denim of the same wash');
  assert.ok(recipeScore(it('Black straight-leg jeans', 'black', '#1a1a1a'), pin) < 40, 'black jeans keep their own colour');
  assert.ok(recipeScore(it('Skinny white pants', 'white', '#f7f7f4'), { name: 'White wide-leg trousers', type: 'bottoms', colors: ['white'] }) < recipeScore(it('White wide-leg trousers', 'white', '#f7f7f4'), { name: 'White wide-leg trousers', type: 'bottoms', colors: ['white'] }), 'skinny is no stand-in for wide-leg');
});

import { mergeIndex } from '../scripts/merge-index.mjs';
test('the wardrobe list: a clash with main joins both sides instead of throwing pieces away', () => {
  const p = (t) => ({ kind: 'worn', t, v: 5 });
  const base = { version: 1, pieces: { a: p(1), b: p(1), c: p(1) }, failed: {}, blocked: {} };
  const ours = { version: 3, pieces: { a: p(1), b: p(1), c: p(5), n: p(4), f: p(4) }, failed: {}, blocked: {} };     // the branch: new n and f, c remade
  const theirs = { version: 2, pieces: { a: p(1), c: p(1) }, failed: { b: ['taken out on review'], f: ['failed before'] }, blocked: { x: 'twice' } }; // main took out b
  const { result, side } = mergeIndex(base, ours, theirs);
  assert.deepEqual(Object.keys(result.pieces).sort(), ['a', 'c', 'f', 'n'], 'new pieces stay, the one main took out goes');
  assert.equal(result.pieces.c.t, 5, 'a remade piece keeps the newer drawing');
  assert.equal(side.b, 'drop'); assert.equal(side.n, 'ours');
  assert.deepEqual(result.failed, { b: ['taken out on review'] }, 'failed list joined, minus pieces that are in');
  assert.deepEqual(result.blocked, { x: 'twice' });
});

test('the wardrobe list: an entry one side took off the failed or blocked list stays off', () => {
  const base = { pieces: {}, failed: { r: ['old'] }, blocked: { r: 'twice', k: 'twice' } };
  const ours = { pieces: {}, failed: { r: ['old'] }, blocked: { r: 'twice', k: 'twice', z: 'new' } };   // the branch still has the old lists
  const theirs = { pieces: {}, failed: { r: ['retry with the new drawing instructions'] }, blocked: { k: 'twice' } }; // main unblocked r
  const { result } = mergeIndex(base, ours, theirs);
  assert.deepEqual(result.blocked, { k: 'twice', z: 'new' });
  assert.ok(result.failed.r, 'r stays on the failed list');
});

test('shoe cut-out regions: ankle shoes start just above the ankle, cowboy boots at mid-calf, knee boots at the knee', async () => {
  const { regionFor } = await import('../public/js/wear.js');
  const P = config.points, ankle = Math.min(P.ankleL[1], P.ankleR[1]), knee = Math.min(P.kneeL[1], P.kneeR[1]);
  const y0 = (name, detail = '') => regionFor('shoes', { points: P, size: config.size }, { name, detail }).y0;
  assert.equal(y0('Black chelsea boots'), ankle - 50);
  const cowboy = y0('Cream cowboy boots', 'pointed western cowboy boots');
  assert.ok(cowboy < ankle - 50 && cowboy > knee, `mid-calf (${knee} < ${cowboy} < ${ankle - 50})`);
  assert.equal(y0('Tan boots', 'western mid-calf boots'), cowboy);
  assert.equal(y0('Black over-the-knee boots'), knee - 40);
});

test('worn prompt: strapless tops say no straps, pumps cover the whole foot, coats keep the legs bare, nothing is skin-coloured', async () => {
  const { wearPrompt } = await import('../lib/ai.js'), { starterItem } = await import('../public/starter/items.js');
  const tube = wearPrompt(starterItem('starter-black-tube-top'));
  assert.match(tube, /strapless: no straps and no sleeves/); assert.match(tube, /not skin-coloured/);
  assert.doesNotMatch(wearPrompt(starterItem('starter-camel-wool-coat')), /strapless/);
  assert.match(wearPrompt(starterItem('starter-camel-wool-coat')), /her legs all the way down/);
  assert.match(wearPrompt({ name: 'Nude kitten heels', type: 'shoes', colors: ['nude'], detail: 'pointed-toe kitten heel pumps' }), /covers her whole foot from the toes to the heel/);
  assert.doesNotMatch(wearPrompt({ name: 'White running sneakers', type: 'shoes', colors: ['white'], detail: 'lace-up running sneakers' }), /whole foot/);
  for (const p of [tube, wearPrompt(starterItem('starter-camel-wool-coat'))]) assert.doesNotMatch(p, /mannequin|dress form|\bslip\b/i);
});

test('pin stand-ins: a halter bodysuit for a halter one (not long-sleeve), pointed heels for pointed (not square-toe mules), leather for leather', async () => {
  const { recipeScore } = await import('../public/js/stylist.js');
  const blk = { hex: '#121212' }, it = (id, name, type) => ({ id, starterId: `starter-${id}`, name, type, color: blk });
  const halter = { name: 'Black halter bodysuit', type: 'bodysuits', colors: ['black'], detail: 'halter neck, fitted' };
  assert.ok(recipeScore(it('black-halter-bodysuit', 'Black halter bodysuit', 'bodysuits'), halter) > recipeScore(it('black-long-sleeve-wrap-bodysuit', 'Black long-sleeve wrap bodysuit', 'bodysuits'), halter) + 15);
  const heels = { name: 'Black pointed-toe heels', type: 'shoes', colors: ['black'], detail: 'pointed toe, stiletto heel' };
  assert.ok(recipeScore(it('black-slingback-heels', 'Black slingback heels', 'shoes'), heels) > recipeScore(it('black-square-toe-mules', 'Black square-toe mules', 'shoes'), heels) + 10);
  const skirt = { name: 'Black leather midi skirt', type: 'skirts', colors: ['black'], detail: 'high waisted, midi length' };
  assert.ok(recipeScore(it('black-leather-midi-skirt', 'Black leather midi skirt', 'skirts'), skirt) > recipeScore(it('black-linen-midi-skirt', 'Black linen midi skirt', 'skirts'), skirt) + 15);
  const shirt = { name: 'Black button-down shirt', type: 'tops', colors: ['black'], detail: 'collared, long sleeves' };
  assert.ok(recipeScore(it('black-button-down-shirt', 'Black button-down shirt', 'tops'), shirt) > recipeScore(it('black-long-sleeve-workout-top', 'Black long-sleeve workout top', 'tops'), shirt) + 20);
  const tan = { name: 'Tan heeled sandals', type: 'shoes', colors: ['tan'], detail: 'strappy, block heel' }, near = { hex: '#c08a6a' };
  assert.ok(recipeScore({ ...it('tan-strappy-heeled-sandals', 'Tan strappy heeled sandals', 'shoes'), color: near }, tan) > recipeScore({ ...it('blush-pink-strappy-heeled-sandals', 'Blush pink strappy heeled sandals', 'shoes'), color: near }, tan), 'the name says tan');
});

test('pieces in the laundry are never picked for a look', async () => {
  const { styleMe, dailyLooks, swapPiece } = await import('../public/js/stylist.js');
  const mk = (id, type, laundry) => ({ id, type, laundry, occasions: ['Casual'], color: { hex: '#222222', name: 'black' }, colors: [] });
  const items = [mk('t1', 'tops', true), mk('t2', 'tops'), mk('b1', 'bottoms'), mk('b2', 'bottoms', true)];
  for (let n = 0; n < 25; n++) { const o = styleMe(items, ''); assert.equal(o.top?.id, 't2'); assert.equal(o.bottom?.id, 'b1'); }
  assert.ok(dailyLooks(items).every((o) => Object.values(o).every((i) => !i.laundry)));
  const look = { top: items[1], bottom: items[2] };
  assert.equal(swapPiece(items, look, 'top').top.id, 't2');
});
