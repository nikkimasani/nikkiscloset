// The dress-up figure. The body is a picture (assets/avatar/base.png) shown exactly as it is; nothing here draws a body.
// config.json next to it holds coordinates laid over that picture (shoulders, waist, hips, feet...) and the rules that turn them into a
// box for each kind of clothing. Layer order: base picture -> clothing -> hair -> accessories.
import { slotOf } from './data.js';
import { pivotOf } from './garment.js';
import { sleevesFromName } from './landmarks.js';

export const DEFAULT_PACK = 'base';
const packs = new Map();
const num = (n) => Math.round(n * 10) / 10;

/** Fetch the base picture's config (cached). Resolves to the pack, or null if it can't be loaded. */
/** Your own model ("Make my model"): its picture replaces base.png; the points and rules stay (its outline matches the standard figure). */
let myBody = null;
export function setMyBody(href, tag) { myBody = href ? { href, tag } : null; }
export function loadPack(id = DEFAULT_PACK) {
  if (packs.has(id)) return packs.get(id).promise;
  const entry = { pack: null };
  entry.promise = (async () => {
    const base = '/assets/avatar/', meta = await (await fetch(base + 'config.json')).json(), files = {};
    await Promise.all(Object.values(meta.layers).map(async (f) => { const r = await fetch(base + f, { method: 'HEAD' }); if (!r.ok) throw new Error(f); files[f] = base + f + (meta.version ? `?v=${meta.version}` : ''); })); // (the version makes a phone fetch a replaced picture instead of its cached copy)
    if (myBody) { files[meta.layers.body] = myBody.href; meta.id = `${meta.id}:me-${myBody.tag}`; } // (a new id refits pieces fitted to the old picture)
    return (entry.pack = withPoints({ ...meta, files, base }));
  })().catch(() => { packs.delete(id); return null; });
  packs.set(id, entry);
  return entry.promise;
}
export const getPack = (id = DEFAULT_PACK) => packs.get(id)?.pack || null;

/** The hairstyle to draw: { href, size, marks, m, tone } (its picture, landmarks in its own pixels and an optional colour matrix), or null for
 *  the base picture's own slicked-back hair. overrides: { styleId: marks } saved from "Adjust fit". */
export function hairOf(pack, style, color, overrides = {}) {
  const h = pack?.hair, st = h?.styles.find((s) => s.id === style);
  if (!st || st.id === 'none' || !st.size) return null;
  const v = pack.version ? `?v=${pack.version}` : '';
  return { id: st.id, href: `${pack.base}hair/${st.id}.png${v}`, fill: st.fill ? `${pack.base}hair/${st.id}-fill.png${v}` : '', size: st.size, marks: { ...st.marks, ...(overrides[st.id] || {}) }, m: h.colors.find((c) => c.id === color)?.m || null, tone: st.tone || '#2a1c12' };
}
/** Where a hairstyle goes: scaled so its temples span her temples, placed so its hairline sits on hers, and stretched up or down (a little)
 *  so its crown sits on her crown. Returns [sx, sy, tx, ty] for matrix(sx 0 0 sy tx ty). */
export function hairPlacement(pack, marks) {
  const P = pack.points, M = marks;
  const sx = (P.templeR[0] - P.templeL[0]) / Math.max(4, M.templeR[0] - M.templeL[0]);
  const syRaw = (P.hairline[1] - P.crown[1]) / Math.max(4, M.hairline[1] - M.crown[1]), sy = Math.min(sx * 1.2, Math.max(sx * 0.85, syRaw));
  const mx = (M.templeL[0] + M.templeR[0]) / 2, px = (P.templeL[0] + P.templeR[0]) / 2;
  return [sx, sy, px - mx * sx, P.hairline[1] - M.hairline[1] * sy];
}

/* ── body points -> a box for each kind of clothing ── */
const pairOf = (P, k) => (k === 'neck' || k === 'hairline' || k === 'crotch' ? [P[k], P[k]] : [P[k + 'L'], P[k + 'R']]);
/** The distance between a body part's left and right point. */
export const bodyWidth = (P, k) => { const [a, b] = pairOf(P, k); return Math.abs(b[0] - a[0]); };
/** The height of a level on the body (the average of its left and right points). */
export const levelY = (P, k) => { const [a, b] = pairOf(P, k); return (a[1] + b[1]) / 2; };
const centreX = (P, c) => (Array.isArray(c) ? P[c[0]][0] + c[1] : (([a, b]) => (a[0] + b[0]) / 2)(pairOf(P, c)));
/**
 * Turn the picture's body points and the placement rules (both in config.json) into { type: {x, y, w, h, align} }.
 * Widths come from the body (shoulders for shirts and coats, hips for trousers, skirts and dresses...), so a different picture only needs new points.
 */
export function deriveAnchors(points, rules) {
  const out = {};
  for (const [type, r] of Object.entries(rules)) {
    const w = bodyWidth(points, r.w[0]) * r.w[1], y0 = levelY(points, r.y0[0]) + r.y0[1], y1 = levelY(points, r.y1[0]) + r.y1[1];
    out[type] = { x: num(centreX(points, r.cx) - w / 2), y: num(y0), w: num(w), h: num(y1 - y0), align: r.align || 'xMidYMin' };
  }
  return out;
}
/** A pack gets its clothing boxes (and the tuck line) worked out from its points. */
export function withPoints(pack) {
  if (!pack.points || !pack.rules) return pack;
  return { ...pack, anchors: deriveAnchors(pack.points, pack.rules), waistY: pack.waistY ?? levelY(pack.points, 'waist') };
}
/** Where a whole cutout picture lands inside its box (it is scaled to fit and aligned): { x, y, w, h } in box units. */
export function imageRect(a, m) {
  const s = Math.min(a.w / m.iw, a.h / m.ih), w = m.iw * s, h = m.ih * s;
  return { x: /xMin/.test(a.align) ? 0 : /xMax/.test(a.align) ? a.w - w : (a.w - w) / 2, y: /YMin/.test(a.align) ? 0 : /YMax/.test(a.align) ? a.h - h : (a.h - h) / 2, w, h };
}
/** Where the visible part of a cutout sits inside its box: meta = { iw, ih, bx, by, bw, bh } (picture size and the opaque area as fractions of it). */
export function contentBox(a, m) {
  if (!m?.iw || !m?.ih) return { x: 0, y: 0, w: a.w, h: a.h };
  const r = imageRect(a, m);
  return { x: num(r.x + m.bx * r.w), y: num(r.y + m.by * r.h), w: num(m.bw * r.w), h: num(m.bh * r.h) };
}
const POINT_COLOR = { crown: '#7c3aed', temple: '#0891b2', jaw: '#b45309', nape: '#64748b', ear: '#db2777', eyes: '#0d9488', head: '#7c3aed', hand: '#65a30d', belt: '#15803d', neck: '#ff3d8b', hairline: '#a855f7', shoulder: '#ff9f1c', bust: '#e11d48', waist: '#16a34a', hip: '#2563eb', armpit: '#db2777', elbow: '#0d9488', wrist: '#65a30d', crotch: '#dc2626', waistband: '#15803d', knee: '#7c3aed', ankle: '#0891b2', foot: '#ca8a04' };
/** The debug picture: every body point, the width lines they give, and the box of each piece being worn. */
export function pointsOverlay(pack, items = {}) {
  const P = pack.points; if (!P) return '';
  const vw = pack.view[2], r = vw / 150, fs = vw / 38, sw = vw / 450;
  const lines = ['shoulder', 'armpit', 'bust', 'waist', 'waistband', 'hip', 'knee', 'ankle', 'foot'].map((k) => { const [a, b] = pairOf(P, k); return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${POINT_COLOR[k]}" stroke-width="${sw}" stroke-dasharray="${sw * 3} ${sw * 2}"/>`; }).join('');
  const dots = Object.entries(P).map(([name, [x, y]]) => {
    const k = name.replace(/[LR]$/, ''), side = /R$/.test(name) ? 1 : /L$/.test(name) ? -1 : 0, c = POINT_COLOR[k] || '#000';
    const tx = x + (side ? side * (r + sw * 2) : r * 2), anchor = side < 0 ? 'end' : 'start';
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="#fff" stroke-width="${sw}"/><text x="${tx}" y="${y + fs * 0.35}" font-size="${fs}" font-family="system-ui,sans-serif" font-weight="700" text-anchor="${anchor}" fill="${c}" stroke="#fff" stroke-width="${sw * 2.2}" paint-order="stroke">${name}</text>`;
  }).join('');
  const boxes = Object.values(items).map((it) => { const a = pack.anchors[it.type]; return a ? `<rect x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" fill="none" stroke="#0ea5e9" stroke-width="${sw}" stroke-dasharray="${sw * 4} ${sw * 3}"/>` : ''; }).join('');
  const cx = (P.shoulderL[0] + P.shoulderR[0]) / 2;
  return `<g class="pointsdbg" aria-hidden="true"><line x1="${cx}" y1="${P.hairline[1] - 20}" x2="${cx}" y2="${P.footL[1]}" stroke="#94a3b8" stroke-width="${sw}"/>${boxes}${lines}${dots}</g>`;
}

/* ── fitting: each piece remembers a small nudge on top of where the points put it ── */
export const NO_FIT = { scale: 1, dx: 0, dy: 0, rot: 0, tuck: false };
/** The remembered fit of an item for this picture (a different base picture keeps its own, because proportions differ). */
export const fitOf = (item, pack) => ({ ...NO_FIT, ...(item?.fit?.[pack.id] || {}) });
/** Can a top be tucked in or left out? Not a bodysuit: it always goes under the bottoms (left out, its seat would show over them). */
export const isTuckable = (item, pack) => !!item && item.type !== 'bodysuits' && pack.tuckable.includes(item.type);
/** Is a top tucked into the bottoms? A bodysuit always is; other tops only when you tuck them. */
export const tuckOf = (item, pack) => (item?.type === 'bodysuits' ? true : fitOf(item, pack).tuck);

/** The SVG transform that puts an item's picture on its box, then applies the remembered nudge. */
export function garmentTransform(anchor, fit) {
  const cx = anchor.x + anchor.w / 2 + fit.dx, cy = anchor.y + anchor.h / 2 + fit.dy;
  return `translate(${num(cx)} ${num(cy)}) rotate(${num(fit.rot)}) scale(${num(fit.scale * 1000) / 1000}) translate(${-anchor.w / 2} ${-anchor.h / 2})`;
}

/** Tucked in: the top hides below the bottoms' own waistband, across her hips only, so sleeves and hands stay. With the bottoms' outline
 *  (edge: { k, top } — the first opaque row of each column of their worn picture, in steps of k pixels) the cut follows their waistband, so a
 *  low-rise pair or a curved waistband leaves no gap of skin; otherwise it is a straight line just below where they start. */
export function tuckCut(pack, bottom, edge) {
  const P = pack.points, [W, H] = pack.size, bx = bottom?.wornBox, dip = 12;
  if (edge?.top?.length) {
    const cols = [...edge.top].map((y, x) => [x, y]).filter(([, y]) => y >= 0);
    if (cols.length > 4) {
      const xs = cols.map(([x]) => x), lo = Math.min(...xs), hi = Math.max(...xs), inset = Math.max(1, Math.round(10 / edge.k)), pts = [];
      for (let x = lo + inset; x <= hi - inset; x++) { // (a running median over a few columns: a stray pixel doesn't make a notch)
        const win = []; for (let d = -3; d <= 3; d++) { const y = edge.top[x + d]; if (y >= 0) win.push(y); }
        if (win.length) { win.sort((a, b) => a - b); pts.push([x * edge.k, win[win.length >> 1] * edge.k + dip]); }
      }
      if (pts.length > 1) {
        // below the waistband line the top is hidden right across her waist, short of her arms, not only under the bottoms: where their sides
        // curve down over her hips, a top wider than them would otherwise show above the curve, beside them
        const mid = pts.slice(Math.floor(pts.length / 4), Math.ceil(pts.length * 3 / 4)).map(([, y]) => y), line = Math.max(...mid); // (the lowest point of the waistband's front: never above their top edge there)
        const L = 0, R = W; // (right across: a bodysuit's legs or a top's hem wider than the bottoms at her hips would show beside them; her forearms keep their sleeves, drawn again in armBands)
        const at = new Map(pts.map(([x, y]) => [Math.round(x), y])), out = [];
        for (let x = Math.floor(L / edge.k) * edge.k; x <= R; x += edge.k) out.push([x, Math.min(at.get(Math.round(x)) ?? Infinity, line)]);
        if (out.at(-1)[0] < R) out.push([R, line]);
        return `M${out.map(([x, y]) => `${num(x)} ${num(y)}`).join('L')}L${num(R)} ${H}L${num(L)} ${H}Z`;
      }
    }
  }
  const cut = Math.round((bx?.y ?? P.belt?.[1] ?? pack.waistY) + 16), x0 = 0, x1 = W;
  return `M${x0} ${cut}H${x1}V${H}H${x0}Z`;
}
/** Her forearms, elbow to hand: a tucked top is drawn a second time inside these bands only, so a long sleeve hanging beside her hips
 *  isn't cut through by the tuck (where the bands cross the bottoms, the bottoms are drawn over it anyway). */
const ARM = 64; // half the width of a sleeve at the forearm, in the base picture's pixels
/** The second drawing of a tucked top for its sleeves: the same picture, but not a piece of its own (no id to tap, no selection box). */
const sleeveCopy = (g) => g.replace(/ class="gar[^"]*" data-id="[^"]*" data-slot="[^"]*"/, '').replace(/<rect class="selbox"[^>]*\/>/, '');
/** Everywhere but her hips below the waist: the sleeves drawn again stay off her body there (only her forearms and hands hang beside it). */
function hipOut(pack, n) {
  const P = pack.points || {}, [W, H] = pack.size; if (!P.hipL || !P.hipR) return `<clipPath id="hipout-${n}"><path d="M0 0H${W}V${H}H0Z"/></clipPath>`;
  const wl = P.waistbandL || [P.hipL[0] + 60, P.hipL[1] - 200], wr = P.waistbandR || [P.hipR[0] - 60, P.hipR[1] - 200], l = P.hipL[0] - 4, r = P.hipR[0] + 4; // (her own outline: waist, widening to the hips; her elbows sit outside it)
  return `<clipPath id="hipout-${n}" clip-rule="evenodd"><path clip-rule="evenodd" d="M0 0H${W}V${H}H0Z M${wl[0]} ${wl[1]}L${wr[0]} ${wr[1]}L${r} ${P.hipR[1]}L${r} ${H}L${l} ${H}L${l} ${P.hipL[1]}Z"/></clipPath>`;
}
export function armBands(P) {
  let d = '';
  for (const [e, h] of [[P.elbowL, P.handL || P.wristL], [P.elbowR, P.handR || P.wristR]]) {
    if (!e || !h) continue;
    const dx = h[0] - e[0], dy = h[1] - e[1], len = Math.hypot(dx, dy) || 1, nx = (-dy / len) * ARM, ny = (dx / len) * ARM;
    const up = [e[0] - (dx / len) * 90, e[1] - (dy / len) * 90]; // (from a little above the elbow, overlapping where the tuck cut starts: no seam)
    const q = [[up[0] + nx, up[1] + ny], [h[0] + nx, h[1] + ny + 30], [h[0] - nx, h[1] - ny + 30], [up[0] - nx, up[1] - ny]];
    d += `M${q.map(([x, y]) => `${num(x)} ${num(y)}`).join('L')}Z`;
  }
  return d;
}
function tuckClip(pack, bottom, n, edge) {
  const [W, H] = pack.size;
  return `<clipPath id="tuckclip-${n}" clip-rule="evenodd"><path clip-rule="evenodd" d="M0 0H${W}V${H}H0Z ${tuckCut(pack, bottom, edge)}"/></clipPath>`;
}
let uidN = 0;
/**
 * @param {{pack:object, items:Record<string,object>, urls:Map<string,string>, meta?:Map<string,object>, selected?:string, cls?:string, label?:string, debug?:boolean}} o
 *   items: slot -> item. meta: id -> { iw, ih, bx, by, bw, bh } for the dashed selection box.
 */
/** Where worn pieces should hide her own body: below the ankle her bare foot shows only inside the outline of the shoes (a shoe drawn for a heeled or
 * pointed foot otherwise leaves her flat toes and heel sticking out), and at the hips a sliver of her body outside a pair of trousers, a skirt or a
 * dress drawn a little narrower than her hips is hidden. Returns a <mask> (white = her body shows) or '' when nothing worn needs one. */
export function bodyCover(pack, items, fits, masks, n) {
  const [W, H] = pack.size, parts = [];
  const maskOf = (it) => (it && fits?.get(it.id) && masks?.get(it.id)) || null;
  const shoes = maskOf(items.shoes), ankle = pack.points.ankleL?.[1];
  if (shoes && ankle) { // one outline per foot: the convex hull of the shoe below the ankle (the skin between a sandal's straps stays)
    const { w, h, data, k } = shoes, mid = (pack.points.crotch?.[0] ?? W / 2) / k, sides = [[], []];
    for (let y = Math.floor(ankle / k) - 4; y < h; y++) for (const [side, x0, x1] of [[0, 0, Math.floor(mid)], [1, Math.ceil(mid), w]]) {
      let a = -1, b = -1; for (let x = x0; x < x1; x++) if (data[y * w + x]) { if (a < 0) a = x; b = x; }
      if (a >= 0) sides[side].push([a * k, y * k], [(b + 1) * k, y * k]);
    }
    const hulls = sides.filter((pts) => pts.length > 4).map(hull);
    // her foot is hidden only from the top of each shoe down: a low shoe (a mule, a slide) starts below her ankle, and hiding from the ankle left a gap
    const tops = sides.map((pts) => (pts.length > 4 ? Math.min(...pts.map(([, y]) => y)) : ankle)), half = mid * k;
    if (hulls.length) parts.push(`<rect x="0" y="${num(Math.max(ankle, tops[0]))}" width="${num(half)}" height="${num(H - Math.max(ankle, tops[0]))}" fill="#000"/><rect x="${num(half)}" y="${num(Math.max(ankle, tops[1]))}" width="${num(W - half)}" height="${num(H - Math.max(ankle, tops[1]))}" fill="#000"/>`, ...hulls.map((pts) => `<polygon points="${pts.map(([x, y]) => `${num(x)},${num(y)}`).join(' ')}" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round"/>`));
  }
  const low = maskOf(items.dress) || maskOf(items.bottom);
  if (low && pack.torsoRows) { // a gap of up to 34 px between the piece's edge and her hip
    const { w, h, data, k } = low;
    for (const [y, l, r] of pack.torsoRows) {
      const my = Math.round(y / k); if (my < 0 || my >= h) continue;
      let a = -1, b = -1; for (let x = 0; x < w; x++) if (data[my * w + x]) { if (a < 0) a = x; b = x; }
      if (a < 0) continue;
      const gl = a * k, gr = (b + 1) * k;
      if (gl > l && gl - l <= 34) parts.push(`<rect x="${l - 3}" y="${y - 2}" width="${num(gl - l + 4)}" height="5" fill="#000"/>`);
      if (gr < r && r - gr <= 34) parts.push(`<rect x="${num(gr - 1)}" y="${y - 2}" width="${num(r - gr + 4)}" height="5" fill="#000"/>`);
    }
  }
  if (low && pack.points.crotch) { // down each leg of a pair of trousers or a long dress: a sliver of her leg (up to 24 px) beside the piece's edge
    const { w, h, data, k } = low, start = Math.round(Math.max(pack.points.crotch[1], (pack.torsoRows?.at(-1)?.[0] ?? 0) + 4) / k), mid = Math.round(pack.points.crotch[0] / k), step = Math.max(1, Math.round(4 / k));
    // the strips stop short of the piece's hem: there they would land on her bare legs below it (a skirt, a dress, shorts), leaving blocks of the
    // background showing
    let last = -1; for (let y = h - 1; y >= 0 && last < 0; y--) for (let x = 0; x < w; x++) if (data[y * w + x]) { last = y; break; }
    const end = last >= 0 ? last - Math.ceil(36 / k) : h; // (shorts too: the strips at their hem landed on her thighs)
    for (let my = start; my < end; my += step) {
      for (const [x0, x1] of [[0, mid], [mid, w]]) {
        let a = -1, b = -1; for (let x = x0; x < x1; x++) if (data[my * w + x]) { if (a < 0) a = x; b = x; }
        if (a < 0) continue;
        const y = my * k, hh = step * k + 1;
        parts.push(`<rect x="${num(a * k - 24)}" y="${num(y)}" width="25" height="${num(hh)}" fill="#000"/><rect x="${num((b + 1) * k - 1)}" y="${num(y)}" width="25" height="${num(hh)}" fill="#000"/>`);
      }
    }
  }
  if (!parts.length) return '';
  return `<mask id="bodycover-${n}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect x="0" y="0" width="${W}" height="${H}" fill="#fff"/>${parts.join('')}</mask>`;
}
/** Shoes under long trousers or a long dress: the part of a boot above the hem is inside the trousers (or under the skirt), so only what is below
 *  each leg's hem shows; otherwise a knee-high boot drawn wider than a slim trouser leg pokes out beside it. Applies when the piece reaches below
 *  the knee. Returns a <clipPath> (or '' when the shoes show whole). */
export function shoeClip(pack, items, fits, masks, n) {
  const [W, H] = pack.size, P = pack.points, it = items.dress || items.bottom;
  const low = it && items.shoes && fits?.get(it.id) && masks?.get(it.id); if (!low || !P.kneeL) return '';
  const { w, h, data, k } = low, mid = Math.round((P.crotch?.[0] ?? W / 2) / k), knee = (P.kneeL[1] + P.kneeR[1]) / 2;
  const hems = [[0, mid], [mid, w]].map(([x0, x1]) => { for (let y = h - 1; y >= 0; y--) for (let x = x0; x < x1; x++) if (data[y * w + x]) return y * k; return -1; });
  if (!hems.some((y) => y > knee + 60)) return ''; // a short skirt or shorts: boots show whole
  const xm = mid * k, rect = (x, wd, y) => `<rect x="${num(x)}" y="${num(y)}" width="${num(wd)}" height="${num(H - y)}"/>`;
  const cut = (y) => (y > knee + 60 ? y - 14 : 0); // (a little overlap so the hem meets the shoe)
  return `<clipPath id="shoeclip-${n}" clipPathUnits="userSpaceOnUse">${rect(0, xm, cut(hems[0]))}${rect(xm, W - xm, cut(hems[1]))}</clipPath>`;
}
/** Convex hull (monotone chain) of [x, y] points. */
function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length > 1 && cross(lo.at(-2), lo.at(-1), q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length > 1 && cross(up.at(-2), up.at(-1), q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

export function dollSVG({ pack, items, urls, hair = null, meta = null, fits = null, places = null, fitBoxes = null, masks = null, base = '', selected = '', cls = '', label = '', debug = false, tuck = null }) {
  const n = ++uidN;
  const top = items.top, bottom = items.bottom; // (tuck: true/false to tuck the top in or not for this picture only, as a look on Today says; null = as she left it)
  const tucked = !!(top && bottom && (top.type === 'bodysuits' ? pack.tuckable.includes('bodysuits') : isTuckable(top, pack) && (tuck ?? tuckOf(top, pack)))), clipTop = tucked; // (a bodysuit goes under too, but is trimmed the same way: where it's wider than the trousers at her hips it would show beside them)
  const hasSleeves = !!top && (top.sleeves ?? sleevesFromName(top.type, top.name || '')) !== false; // (a tank, cami or bodysuit has no sleeves to draw again: its hips would show beside the bottoms)
  const order = tucked ? pack.tuckedOrder : pack.clothesOrder, arms = clipTop && hasSleeves && pack.points ? armBands(pack.points) : '';
  let sleeves = ''; // (a tucked top's sleeves, drawn again over the bottoms: her arms hang in front of them)
  const garment = (slot) => {
    const it = items[slot]; if (!it) return '';
    const a = pack.anchors[it.type]; if (!a) return '';
    const f = fitOf(it, pack), href = urls.get(it.id) || '', box = contentBox(a, meta?.get(it.id)), fitted = fits?.get(it.id);
    if (it.type === 'bags' && !fitted) return bagPiece(it, slot, f, selected === it.id); // a bag hangs from her hand or shoulder, at a real bag's size
    const ar = it.acc && pack.accRules?.[it.acc];
    if (ar && !fitted) return accPiece(it, { ...ar, ...(ar.variants || []).find((v) => new RegExp(v.match, 'i').test(`${it.name || ''} ${it.detail || ''}`)) }, f, selected === it.id, slot); // an accessory snaps to its body point (accRules in config.json)
    if (fitted) { // warped onto the body (garment.js): a picture the size of the base picture, nudged about its pivot
      const [px, py] = pivotOf(it.type, pack), tf = `translate(${num(f.dx)} ${num(f.dy)}) rotate(${num(f.rot)} ${num(px)} ${num(py)}) translate(${num(px)} ${num(py)}) scale(${num(f.scale * 1000) / 1000}) translate(${-num(px)} ${-num(py)})`;
      const g = `<g class="gar${selected === it.id ? ' sel' : ''}" data-id="${it.id}" data-slot="${slot}" transform="${tf}">${(() => { const pl = places?.get(it.id); return pl ? `<image href="${fitted}" x="${num(pl.x)}" y="${num(pl.y)}" width="${num(pl.w)}" height="${num(pl.h)}" preserveAspectRatio="none" filter="url(#gfx-${n})"/>` : `<image href="${fitted}" x="0" y="0" width="${pack.size[0]}" height="${pack.size[1]}" filter="url(#gfx-${n})"/>`; })()}${selected === it.id && fitBoxes?.get(it.id) ? `<rect class="selbox" x="${fitBoxes.get(it.id).x}" y="${fitBoxes.get(it.id).y}" width="${fitBoxes.get(it.id).w}" height="${fitBoxes.get(it.id).h}" rx="6" fill="none"/>` : ''}</g>`;
      return slot === 'top' && clipTop ? `<g clip-path="url(#tuckclip-${n})">${g}</g>` + (arms ? ((sleeves = `<g clip-path="url(#sleeveclip-${n})" aria-hidden="true"><g clip-path="url(#hipout-${n})">${sleeveCopy(g)}</g></g>`), '') : '') : g;
    }
    const g = `<g class="gar${selected === it.id ? ' sel' : ''}" data-id="${it.id}" data-slot="${slot}" transform="${garmentTransform(a, f)}">
      <image href="${href}" width="${a.w}" height="${a.h}" preserveAspectRatio="${a.align} meet" filter="url(#gfx-${n})"/>${selected === it.id ? `<rect class="selbox" x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="6" fill="none"/>` : ''}</g>`;
    return slot === 'top' && clipTop ? `<g clip-path="url(#tuckclip-${n})">${g}</g>` + (arms ? ((sleeves = `<g clip-path="url(#sleeveclip-${n})" aria-hidden="true"><g clip-path="url(#hipout-${n})">${sleeveCopy(g)}</g></g>`), '') : '') : g;
  };
  const accPiece = (it, r, f, sel, slot) => {
    r = layered(r, +(String(slot).split('~')[1] || 1) - 1);
    const m = meta?.get(it.id), iw = m?.iw || 1, ih = m?.ih || 1, off = r.off || [0, 0], pts = [].concat(r.at).map((k) => pack.points[k]).filter(Boolean).map(([x, y]) => [x + off[0], y + off[1]]), pair = pts.length === 2;
    // (a bracelet or watch seen from the front is a band round the wrist: its photo, taken from above, is squashed to an ellipse)
    const cw = pair ? iw / 2 : iw, w = r.w ?? (r.h * cw) / ih, h = r.squash ? w * r.squash : r.h ?? (r.w * ih) / cw, href = urls.get(it.id) || '';
    const P = pack.points, hb = r.draw === 'band' && P.templeL && P.crown; // (a headband: a band drawn over the top of her head in its colour; its photo is a side view)
    const band = hb ? (() => { const hex = it.color?.hex || '#222222', y = (P.templeL[1] + P.templeR[1]) / 2 - 8, d = `M${P.templeL[0] - 2} ${num(y)}Q${P.crown[0]} ${num(P.crown[1] - 62)} ${P.templeR[0] + 2} ${num(y)}`;
      return `<path d="${d}" fill="none" stroke="${shade(hex, 0.4)}" stroke-width="${r.w + 4}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${hex}" stroke-width="${r.w}" stroke-linecap="round"/>`; })() : '';
    const cuff = r.draw === 'cuff' && r.c ? (() => { // a watch or bracelet: the front of a band round her wrist, in the piece's metal, with a face for a watch
      const txt = `${it.name || ''} ${it.detail || ''}`, metal = /rose gold/i.test(txt) ? '#d4a08a' : /gold/i.test(txt) ? '#c9a227' : /silver|steel|chrome/i.test(txt) ? '#c6c9ce' : it.color?.hex || '#c9a227';
      const [cx0, cy0] = r.c, hw = r.w / 2 - (r.t || 6) / 2, sag = r.w * 0.16, t = r.t || 6, d = `M${-hw} 0Q0 ${num(sag)} ${hw} 0`;
      const face = r.face ? (() => { const fy = sag / 2, fw = Math.max(12, r.w * 0.36), fh = fw * 0.8; return `<rect x="${num(-fw / 2)}" y="${num(fy - fh / 2)}" width="${num(fw)}" height="${num(fh)}" rx="${num(fh * 0.3)}" fill="${shade(metal, 0.25)}"/><rect x="${num(-fw / 2 + 2)}" y="${num(fy - fh / 2 + 2)}" width="${num(fw - 4)}" height="${num(fh - 4)}" rx="${num(fh * 0.22)}" fill="${/black/i.test(txt) ? '#1d1d1f' : '#f4efe3'}"/><path d="M0 ${num(fy)}l0 ${num(-fh * 0.28)}M0 ${num(fy)}l${num(fw * 0.22)} 0" stroke="#3a3a3a" stroke-width="1.2" stroke-linecap="round"/>`; })() : '';
      return `<g transform="translate(${cx0} ${cy0}) rotate(${r.angle || 0})"><path d="${d}" transform="translate(0 2)" fill="none" stroke="#0000002e" stroke-width="${t + 3}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${shade(metal, 0.45)}" stroke-width="${t + 2}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${metal}" stroke-width="${t}" stroke-linecap="round"/><path d="M${num(-hw * 0.8)} ${num(-t * 0.18)}Q0 ${num(sag - t * 0.3)} ${num(hw * 0.8)} ${num(-t * 0.18)}" fill="none" stroke="#fff8" stroke-width="${num(Math.max(1, t * 0.22))}" stroke-linecap="round"/>${face}</g>`; })() : '';
    const strapPts = r.draw === 'strap' && r.from ? r.from.map((k) => P[k]).filter(Boolean) : [];
    const belt = strapPts.length === 2 ? (() => { // a belt: a strap round her waist (or her trousers' waistband) in its colour, with a buckle in its metal at the front
      const txt = `${it.name || ''} ${it.detail || ''}`, hex = it.color?.hex || '#3b2a20', metal = /silver|chrome|steel/i.test(txt) ? '#c6c9ce' : '#c9a227', chain = /chain/i.test(txt);
      const [[lx, ly], [rx, ry]] = strapPts, t = r.t || 16, sag = r.sag || 8, mx = (lx + rx) / 2, my = (ly + ry) / 2 + sag;
      const d = `M${num(lx - 6)} ${num(ly)}Q${num(mx)} ${num(my + sag)} ${num(rx + 6)} ${num(ry)}`;
      const bw = Math.max(18, t * 1.5), bh = t * 1.35, frame = Math.max(3, t * 0.2);
      return `<path d="${d}" transform="translate(0 2)" fill="none" stroke="#00000026" stroke-width="${t + 3}"/><path d="${d}" fill="none" stroke="${shade(hex, 0.45)}" stroke-width="${t + 2}"/>`
        + `<path d="${d}" fill="none" stroke="${chain ? metal : hex}" stroke-width="${chain ? t * 0.5 : t}"${chain ? ` stroke-dasharray="${num(t * 0.5)} ${num(t * 0.25)}"` : ''}/>`
        + `<rect x="${num(mx - bw / 2)}" y="${num(my - bh / 2)}" width="${num(bw)}" height="${num(bh)}" rx="${num(bh * 0.18)}" fill="none" stroke="${shade(metal, 0.4)}" stroke-width="${num(frame + 1.5)}"/>`
        + `<rect x="${num(mx - bw / 2)}" y="${num(my - bh / 2)}" width="${num(bw)}" height="${num(bh)}" rx="${num(bh * 0.18)}" fill="none" stroke="${metal}" stroke-width="${num(frame)}"/>`
        + `<path d="M${num(mx)} ${num(my - bh * 0.3)}V${num(my + bh * 0.3)}" stroke="${metal}" stroke-width="${num(frame * 0.8)}" stroke-linecap="round"/>`; })() : '';
    // a necklace: drawn hanging round her neck (a product photo of a necklace is a flat loop or a coil, which on her chest read as a disc):
    // a chain in its metal (pearls as beads), a choker close round the neck, layered strands, and a pendant, coin or letter at the front
    const chainPts = r.draw === 'chain' && r.from ? r.from.map((k) => P[k]).filter(Boolean) : [];
    const chain = chainPts.length === 2 ? (() => {
      const txt = `${it.name || ''} ${it.detail || ''}`, pearl = /pearl/i.test(txt), metal = pearl ? '#efe9dc' : /rose gold/i.test(txt) ? '#d4a08a' : /silver|steel|chrome|white gold/i.test(txt) ? '#c6c9ce' : /gold/i.test(txt) ? '#d4a93a' : it.color?.hex || '#d4a93a';
      const choker = /choker|collar/i.test(txt), layered = /layer|stack|multi/i.test(txt), pend = /pendant|coin|medallion|locket|initial|letter|charm|cross|heart|drop/i.test(txt), long = /long|lariat|initial|pendant|coin|medallion|locket/i.test(txt);
      const [[lx, ly], [rx, ry]] = chainPts, inset = choker ? 10 : 0, depth = (choker ? 14 : long ? 92 : 56) + (r.k || 0) * 30, t = pearl ? (choker ? 7 : 6) : choker ? 6 : /chunky|thick|curb|cuban|link/i.test(txt) ? 4.2 : 2.4;
      const strand = (dy, i) => { const x0 = lx + inset - i * 3, x1 = rx - inset + i * 3, y0 = ly + i * 2, mx = (x0 + x1) / 2, my = Math.max(ly, ry) + dy;
        const d = `M${num(x0)} ${num(y0)}C${num(x0 + 4)} ${num(my - dy * 0.15)} ${num(mx - (x1 - x0) * 0.22)} ${num(my)} ${num(mx)} ${num(my)}S${num(x1 - 4)} ${num(my - dy * 0.15)} ${num(x1)} ${num(y0)}`;
        const line = pearl ? `<path d="${d}" fill="none" stroke="${shade(metal, 0.5)}" stroke-width="${t + 1}" stroke-linecap="round" stroke-dasharray="0.1 ${t + 1.2}"/><path d="${d}" fill="none" stroke="${metal}" stroke-width="${t}" stroke-linecap="round" stroke-dasharray="0.1 ${t + 2.2}"/>`
          : `<path d="${d}" transform="translate(0 1)" fill="none" stroke="#00000030" stroke-width="${t + 1.5}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${shade(metal, 0.4)}" stroke-width="${t + 0.8}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${metal}" stroke-width="${t}" stroke-linecap="round"${t > 3 ? ` stroke-dasharray="${num(t * 1.1)} ${num(t * 0.35)}"` : ''}/>`;
        return { line, mx, my }; };
      const strands = (layered ? [0, 34, 70] : [0]).map((dy, i) => strand(depth + dy, i));
      const { mx, my } = strands[0], pr = /coin|medallion/i.test(txt) ? 11 : /initial|letter/i.test(txt) ? 8 : 6;
      const charm = pend && !layered ? `<path d="M${num(mx)} ${num(my)}v${num(pr * 0.5)}" stroke="${shade(metal, 0.4)}" stroke-width="1.6"/>` + (/initial|letter/i.test(txt) ? `<text x="${num(mx)}" y="${num(my + pr * 2.2)}" text-anchor="middle" font-family="Georgia,serif" font-size="${num(pr * 2.2)}" font-weight="700" fill="${metal}" stroke="${shade(metal, 0.45)}" stroke-width="0.6">${(it.detail || '').match(/\b([A-Z])\b/)?.[1] || 'S'}</text>` : `<circle cx="${num(mx)}" cy="${num(my + pr * 0.5 + pr)}" r="${pr}" fill="${metal}" stroke="${shade(metal, 0.45)}" stroke-width="1.2"/><circle cx="${num(mx - pr * 0.3)}" cy="${num(my + pr * 0.5 + pr * 0.7)}" r="${num(pr * 0.35)}" fill="#fff8"/>`) : '';
      return strands.map((s) => s.line).join('') + charm; })() : '';
    // sunglasses: drawn on her face, front on (product photos of sunglasses are often taken at an angle, which on her face sat askew over
    // one eye): two lenses in the frame's colour and shape, a bridge, and the arms going back to her temples
    const shades = r.draw === 'shades' && pts.length ? (() => {
      const txt = `${it.name || ''} ${it.detail || ''}`, [ex, ey] = pts[0], gap = r.gap ?? 72, lw = (r.lw ?? 60) * (/oversized/i.test(txt) ? 1.15 : 1), lh = (r.lh ?? 40) * (/oversized/i.test(txt) ? 1.15 : 1);
      const frame = /tortoise/i.test(txt) ? '#5a3418' : /white|ivory|cream/i.test(txt) ? '#f3efe7' : /gold/i.test(txt) ? '#c9a227' : /silver/i.test(txt) ? '#c6c9ce' : /brown|amber/i.test(txt) ? '#4a2c18' : it.color?.hex && !/black/i.test(txt) ? it.color.hex : '#151515';
      const shape = /cat-?eye/i.test(txt) ? 'cat' : /round|oval/i.test(txt) ? 'oval' : 'square';
      const lens = (side) => { const cx0 = ex + side * gap / 2, x0 = cx0 - lw / 2, x1 = cx0 + lw / 2, y0 = ey - lh * 0.45, y1 = ey + lh * 0.55, outer = side > 0 ? x1 : x0, inner = side > 0 ? x0 : x1;
        if (shape === 'oval') return `<ellipse cx="${num(cx0)}" cy="${num(ey + lh * 0.05)}" rx="${num(lw / 2)}" ry="${num(lh / 2)}"/>`;
        if (shape === 'cat') return `<path d="M${num(inner)} ${num(y0 + lh * 0.12)}L${num(outer + side * 6)} ${num(y0 - 6)}Q${num(outer + side * 2)} ${num(y1 - lh * 0.2)} ${num(cx0 + side * lw * 0.1)} ${num(y1)}Q${num(inner)} ${num(y1)} ${num(inner)} ${num(y0 + lh * 0.12)}Z"/>`;
        return `<rect x="${num(x0)}" y="${num(y0)}" width="${num(lw)}" height="${num(lh)}" rx="${num(lh * 0.28)}"/>`; };
      const lenses = lens(-1) + lens(1), tL = P.templeL || [ex - 66, ey], tR = P.templeR || [ex + 66, ey], top = ey - lh * 0.4;
      return `<defs><linearGradient id="lens-${n}-${it.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151515" stop-opacity="0.92"/><stop offset="1" stop-color="#3a3a3a" stop-opacity="0.82"/></linearGradient></defs>`
        + `<path d="M${num(ex - gap / 2 - lw / 2)} ${num(top)}L${num(tL[0] - 2)} ${num(top - 2)}M${num(ex + gap / 2 + lw / 2)} ${num(top)}L${num(tR[0] + 2)} ${num(top - 2)}" stroke="${shade(frame, 0.2)}" stroke-width="4" stroke-linecap="round"/>`
        + `<g fill="url(#lens-${n}-${it.id})" stroke="${frame}" stroke-width="6" stroke-linejoin="round">${lenses}</g>`
        + `<path d="M${num(ex - gap / 2 + lw / 2 - 2)} ${num(top + 4)}Q${num(ex)} ${num(top - 4)} ${num(ex + gap / 2 - lw / 2 + 2)} ${num(top + 4)}" fill="none" stroke="${frame}" stroke-width="5" stroke-linecap="round"/>`
        + `<g fill="none" stroke="#ffffff40" stroke-width="3" stroke-linecap="round"><path d="M${num(ex - gap / 2 - lw * 0.28)} ${num(ey - lh * 0.12)}l${num(lw * 0.18)} ${num(-lh * 0.12)}"/><path d="M${num(ex + gap / 2 - lw * 0.28)} ${num(ey - lh * 0.12)}l${num(lw * 0.18)} ${num(-lh * 0.12)}"/></g>`; })() : '';
    // a photo: only its visible part is placed (the picture's empty margins would push a hat off her head); a pair (earrings) is split in two
    const vb = pair ? null : { x: (m?.bx ?? 0) * iw, y: (m?.by ?? 0) * ih, w: (m?.bw ?? 1) * iw, h: (m?.bh ?? 1) * ih };
    const pw = pair ? w : r.w ?? (r.h * vb.w) / vb.h, ph = pair ? h : r.squash ? pw * r.squash : r.h ?? (r.w * vb.h) / vb.w;
    const pic = cuff || belt || chain || shades || (hb ? band : pts.map(([px, py], k) => `<svg x="${num(px - r.anchor[0] * pw)}" y="${num(py - r.anchor[1] * ph)}" width="${num(pw)}" height="${num(ph)}" viewBox="${pair ? `${num(k * cw)} 0 ${num(cw)} ${ih}` : `${num(vb.x)} ${num(vb.y)} ${num(vb.w)} ${num(vb.h)}`}" preserveAspectRatio="none" overflow="hidden"><image href="${href}" width="${iw}" height="${ih}"/></svg>`).join(''));
    const [cx, cy] = cuff ? r.c : belt ? [(strapPts[0][0] + strapPts[1][0]) / 2, (strapPts[0][1] + strapPts[1][1]) / 2] : chain ? [(chainPts[0][0] + chainPts[1][0]) / 2, chainPts[0][1] + 40] : pts[0];
    return `<g class="gar acc${sel ? ' sel' : ''}" data-id="${it.id}" data-slot="${slot}"${cuff || belt || chain || shades ? '' : ` filter="url(#gfx-${n})"`} transform="translate(${num(f.dx)} ${num(f.dy)}) rotate(${num(f.rot)} ${num(cx)} ${num(cy)}) translate(${num(cx)} ${num(cy)}) scale(${num(f.scale * 1000) / 1000}) translate(${-num(cx)} ${-num(cy)})">${pic}</g>`;
  };
  // A 2nd or 3rd layer of a kind worn several at once: a necklace hangs lower and a little wider than the one above it, a bracelet sits
  // further up her forearm, a second ring goes on her other hand.
  const layered = (r, k) => {
    if (!k) return r;
    if (r.draw === 'cuff' && r.c) { const a = ((r.angle || 0) * Math.PI) / 180, s = ((r.t || 6) + 5) * k; return { ...r, c: [r.c[0] + Math.sin(a) * s, r.c[1] - Math.cos(a) * s], w: r.w * (1 + 0.06 * k) }; }
    if (r.draw === 'chain') return { ...r, k };
    if (r.at === 'necklace') return { ...r, off: [(r.off || [0, 0])[0], (r.off || [0, 0])[1] + 24 * k], ...(r.w ? { w: r.w * (1 + 0.06 * k) } : {}) };
    if (r.at === 'handR' && pack.points.handL) return { ...r, at: 'handL' };
    return r;
  };
  // A bag: its own body (no strap or handles from the photo, see bagBody) at a real bag's size, held in her hand or hung from her shoulder by a
  // strap drawn in the bag's colour. Its nudge moves the bag; the strap stays on her shoulder.
  const bagPiece = (it, slot, f, sel) => {
    const m = meta?.get(it.id), iw = m?.iw || 1, ih = m?.ih || 1, P = pack.points, href = urls.get(it.id) || '';
    const st = bagStyle(it), R = { ...BAG_RULES[st], ...(pack.bagRules?.[st] || {}) }, all = { x: m?.bx ?? 0, y: m?.by ?? 0, w: m?.bw ?? 1, h: m?.bh ?? 1 };
    const B = m?.body && (m.body.share ?? 1) >= 0.3 ? m.body : all; // (if most of the photo isn't one solid piece, it isn't a strap that was left out: use it all)
    const crop = st === 'hand' ? { x: Math.max(0, B.x - B.w * 0.08), y: Math.min(B.y, all.y), w: B.w * 1.16, h: 0 } : { ...B }; // (a handbag keeps the handles above it)
    if (st === 'hand') { crop.w = Math.min(1 - crop.x, crop.w); crop.h = B.y + B.h - crop.y; }
    const s = (R.w * bagSize(it)) / Math.max(1, B.w * iw), w = crop.w * iw * s, h0 = crop.h * ih * s, k = Math.min(1, (R.maxH || 1e9) / h0), W = w * k, H = h0 * k;
    const bodyTop = (B.y - crop.y) * ih * s * k; // (where the bag itself starts, below any handles)
    const at = (pt, d) => [P[pt][0] + d[0], P[pt][1] + d[1]];
    const [ax, ay] = R.at ? at(R.at, R.off || [0, 0]) : [P[R.x[0]][0] + R.x[1], levelY(P, R.y[0]) + R.y[1]];
    const x = ax - W * (R.anchor?.[0] ?? 0.5), y = ay - H * (R.anchor?.[1] ?? 0); // (top-left of the bag picture, before the nudge)
    const cx = x + W / 2, cy = y + H / 2, sc = f.scale, mv = ([px, py]) => [num(cx + (px - cx) * sc + f.dx), num(cy + (py - cy) * sc + f.dy)];
    const pic = `<svg x="${num(x)}" y="${num(y)}" width="${num(W)}" height="${num(H)}" viewBox="${num(crop.x * iw)} ${num(crop.y * ih)} ${num(crop.w * iw)} ${num(crop.h * ih)}" preserveAspectRatio="none" overflow="hidden"><image href="${href}" width="${iw}" height="${ih}"/></svg>`;
    let strap = '', strapFront = '';
    if (R.strap) {
      const sh = at(R.strap, R.strapOff || [0, 0]), ends = (R.ends || [0.14, 0.86]).map((e) => mv([x + W * e, y + bodyTop + 6]));
      const chain = /chain/i.test(it.name || ''), hex = chain ? (/silver/i.test(it.name) ? '#c9ccd2' : '#c9a24a') : it.color?.hex || '#4a3426';
      const line = (e) => `M${num(sh[0])} ${num(sh[1])}Q${num((sh[0] + e[0]) / 2 + 10)} ${num((sh[1] + e[1]) / 2)} ${e[0]} ${e[1]}`;
      const paint = (d) => `<path d="${d}" fill="none" stroke="${shade(hex, 0.45)}" stroke-width="${chain ? 7 : 11}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${hex}" stroke-width="${chain ? 4.5 : 8}" stroke-linecap="round"${chain ? ' stroke-dasharray="5 3"' : ''}/>`;
      strap = paint(ends.map(line).join(''));
      // seen from the front, a shoulder bag's strap comes over her shoulder and down to the bag in front; its other end goes behind her arm
      if (R.strap === 'shoulderR' && ends.length > 1) { strapFront = paint(line(ends[0])); strap = paint(line(ends[1])); }
    }
    const bag = `<g class="gar acc bag${sel ? ' sel' : ''}" data-id="${it.id}" data-slot="${slot}" filter="url(#gfx-${n})">${strap}<g transform="translate(${num(f.dx)} ${num(f.dy)}) rotate(${num(f.rot)} ${num(cx)} ${num(cy)}) translate(${num(cx)} ${num(cy)}) scale(${num(sc * 1000) / 1000}) translate(${-num(cx)} ${-num(cy)})">${pic}</g></g>`;
    if (!underArm) return bag;
    // a bag held in her hand: her hand (and cuff) is drawn again over the handles or the clutch, so her fingers close round it
    if (HELD.includes(st)) return `${bag}<g clip-path="url(#handclip-${n})" pointer-events="none"><use href="#fig-${n}" clip-path="url(#armclip-${n})"/></g>`;
    // her arm (and its sleeve) hangs in front of the bag: the figure is drawn again over it, inside the arm's outline; the strap shows on
    // top of her shoulder and then goes behind the arm (a crossbody's strap stays in front across her chest)
    const top = R.strap === 'shoulderR' ? strapFront || `<g clip-path="url(#strapclip-${n})">${strap}</g>` : strap;
    return `${bag}<use href="#fig-${n}" clip-path="url(#armclip-${n})" pointer-events="none"/>${top}`;
  };
  const bagIt = items.bag, underArm = !!(bagIt && pack.bagArm && ['shoulder', 'cross', ...HELD].includes(bagStyle(bagIt)) && !fits?.get(bagIt.id));
  const shoeDef = shoeClip(pack, items, fits, masks, n);
  const clothes = (shoeDef ? `<defs>${shoeDef}</defs>` : '') + order.filter((k) => !(underArm && k === 'bag')).map((k) => (k === 'shoes' && shoeDef && items.shoes ? `<g clip-path="url(#shoeclip-${n})">${garment(k)}</g>` : garment(k) + (k === 'bottom' ? sleeves : ''))).join(''), bagLayer = underArm ? garment('bag') : '';
  const armDefs = underArm ? `<clipPath id="armclip-${n}"><polygon points="${pack.bagArm.map(([x, y]) => `${x},${y}`).join(' ')}"/></clipPath><clipPath id="handclip-${n}"><rect x="0" y="${(pack.points.wristR?.[1] ?? 880) - 24}" width="${pack.size[0]}" height="${pack.size[1]}"/></clipPath><clipPath id="strapclip-${n}"><rect x="0" y="-200" width="${pack.size[0]}" height="${200 + (pack.points.armpitR?.[1] ?? 540)}"/></clipPath>` : '';
  const bodyMask = bodyCover(pack, items, fits, masks, n);
  const body = pack.files[pack.layers.body] ? `${bodyMask ? `<defs>${bodyMask}</defs>` : ''}<image class="basepic" href="${base || pack.files[pack.layers.body]}" x="0" y="0" width="${pack.size[0]}" height="${pack.size[1]}"${bodyMask ? ` mask="url(#bodycover-${n})"` : ''}/>` : '';
  let hairBack = '', hairFront = '', hairDefs = '';
  if (hair && pack.points.crown) { // behind the body: the hair inside the neck column below the jaw, and a soft fill between her skull and the hair's crown
    const P = pack.points, [sx, sy, tx, ty] = hairPlacement(pack, hair.marks), img = `<image class="hairpic" href="${hair.href}" width="${hair.size[0]}" height="${hair.size[1]}" transform="matrix(${num(sx)} 0 0 ${num(sy)} ${num(tx)} ${num(ty)})"/>`;
    // hair below the jaw in a column as wide as her neck goes behind the body (her neck and chest hide it); the edges are feathered so no line shows
    const ny = (P.jawL[1] + P.jawR[1]) / 2, [nx0, nx1] = pack.hair.neck || [P.jawL[0] + 8, P.jawR[0] - 8], big = 4000, tw = (P.templeR[0] - P.templeL[0]) / 2;
    const col = `<rect x="${nx0}" y="${ny}" width="${nx1 - nx0}" height="${big}" fill="#fff" filter="url(#hairsoft-${n})"/>`;
    hairDefs = `<filter id="hairsoft-${n}" x="-50%" y="-5%" width="200%" height="110%"><feGaussianBlur stdDeviation="9"/></filter>
      <mask id="hairback-${n}" maskUnits="userSpaceOnUse" x="${-big}" y="${-big}" width="${2 * big}" height="${2 * big}">${col}</mask>
      <mask id="hairfront-${n}" maskUnits="userSpaceOnUse" x="${-big}" y="${-big}" width="${2 * big}" height="${2 * big}"><rect x="${-big}" y="${-big}" width="${2 * big}" height="${2 * big}" fill="#fff"/>${col.replace('#fff', '#000')}</mask>
      <filter id="hairfx-${n}" x="-10%" y="-10%" width="120%" height="125%" color-interpolation-filters="sRGB">${hair.m ? `<feColorMatrix type="matrix" values="${hair.m.join(' ')} 0 0 0 1 0" result="c"/>` : '<feOffset dx="0" dy="0" result="c"/>'}
        <feGaussianBlur in="SourceAlpha" stdDeviation="2"/><feOffset dy="2" result="b"/><feFlood flood-color="#1a0d06" flood-opacity=".22"/><feComposite in2="b" operator="in" result="sh"/>
        <feMerge><feMergeNode in="sh"/><feMergeNode in="c"/></feMerge></filter>
 <filter id="hairgap-${n}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="erode" radius="4" result="e"/><feGaussianBlur in="e" stdDeviation="1.5" result="b"/><feFlood flood-color="${hair.tone}"/><feComposite in2="b" operator="in"/>${hair.m ? `<feColorMatrix type="matrix" values="${hair.m.join(' ')} 0 0 0 1 0"/>` : ''}</filter>`;
    // the back of her head, in the hair's colour: the style with its face opening filled in down to her jaw, so nothing shows between face and hair
    // (a little inside the hair's own edge, and never below her jaw, where it would show beside her neck)
    hairDefs += `<linearGradient id="hairjawg-${n}" gradientUnits="userSpaceOnUse" x1="0" y1="${ny - 45}" x2="0" y2="${ny + 5}"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
      <mask id="hairjaw-${n}" maskUnits="userSpaceOnUse" x="${-big}" y="${-big}" width="${2 * big}" height="${2 * big}"><rect x="${-big}" y="${-big}" width="${2 * big}" height="${2 * big}" fill="url(#hairjawg-${n})"/></mask>`;
    const fillPic = hair.fill ? `<g mask="url(#hairjaw-${n})"><image href="${hair.fill}" width="${hair.size[0]}" height="${hair.size[1]}" transform="matrix(${num(sx)} 0 0 ${num(sy)} ${num(tx)} ${num(ty)})" filter="url(#hairgap-${n})"/></g>` : '';
    hairBack = `<g class="hairback">${fillPic}
      <g mask="url(#hairback-${n})"><g filter="url(#hairfx-${n})">${img}</g></g></g>`;
    hairFront = `<g class="hairfront" mask="url(#hairfront-${n})"><g filter="url(#hairfx-${n})">${img}</g></g>`;
  }
  const parts = underArm ? { hairBack, body: `<g id="fig-${n}">${body}${clothes}</g>`, clothes: bagLayer } : { hairBack, body, clothes };
  Object.assign(parts, { hair: hairFront, acc: Object.keys(items).filter((k) => k === 'acc' || k.startsWith('acc:')).map(garment).join('') }); // (every accessory: earrings, a necklace, a watch...)
  const [x, y, w, h] = pack.view;
  const names = Object.values(items).map((i) => i.name).filter(Boolean);
  const desc = label || (names.length ? `Model wearing ${names.join(', ')}` : 'Model with no clothes selected');
  // Clothes sit on the body: a feathered edge (so cutouts don't look pasted on) and a soft shadow underneath.
  const fx = `<filter id="gfx-${n}" x="-8%" y="-6%" width="116%" height="116%" color-interpolation-filters="sRGB">
      <feMorphology in="SourceAlpha" operator="erode" radius="0.8" result="er"/><feGaussianBlur in="er" stdDeviation="1.1" result="soft"/>
      <feComposite in="SourceGraphic" in2="soft" operator="in" result="edge"/>
      <feGaussianBlur in="soft" stdDeviation="6" result="blur"/><feOffset in="blur" dy="5" result="off"/>
      <feFlood flood-color="#2b1a22" flood-opacity=".32"/><feComposite in2="off" operator="in" result="shadow"/>
      <feMerge><feMergeNode in="shadow"/><feMergeNode in="edge"/></feMerge></filter>`;
  return `<svg class="doll ${cls}" viewBox="${x} ${y} ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${desc.replace(/"/g, '&quot;')}" data-pack="${pack.id}">
    <defs>${fx}${hairDefs}${armDefs}${clipTop ? tuckClip(pack, bottom, n, fits?.get(bottom.id) ? masks?.get(bottom.id) : null) : ''}${arms ? `<clipPath id="sleeveclip-${n}"><path d="${arms}"/></clipPath>${hipOut(pack, n)}` : ''}</defs>
    ${pack.stack.map((k) => parts[k] || '').join('')}${debug ? pointsOverlay(pack, items) : ''}</svg>`;
}

/* ── bags ── */
/** How a bag is carried, from its kind and name: held like a clutch, hung from her hand by its handles, on her shoulder, or across her body. */
export function bagStyle(it) {
  const t = `${it.name || ''} ${it.detail || ''}`;
  if (it.acc === 'clutch' || /clutch/i.test(t)) return 'clutch';
  if (/crossbody|camera bag|belt bag/i.test(t)) return 'cross';
  if (it.acc === 'handbag' || /tote|top-handle|bucket|mini bag/i.test(t)) return /tote/i.test(t) ? 'tote' : 'hand';
  return 'shoulder';
}
/** A mini bag is smaller than a usual one. */
export const bagSize = (it) => (/\bmini\b/i.test(it.name || '') ? 0.8 : /\bsmall\b/i.test(it.name || '') ? 0.86 : 1);
// Sizes are the bag's own width in base-picture pixels (her hips are about 430 across). 'at'/'off': the point the 'anchor' of the picture sits on;
// or 'x'/'y': a point beside her hip. 'strap': the shoulder point the strap goes up to.
/** Bags she holds in her hand rather than wears on her shoulder. */
export const HELD = ['hand', 'tote', 'clutch'];
export const BAG_RULES = {
  clutch: { w: 175, at: 'handR', off: [-8, -6], anchor: [0.5, 0.5] },
  hand: { w: 205, at: 'handR', off: [0, -34], anchor: [0.5, 0], maxH: 330 },
  tote: { w: 250, at: 'handR', off: [0, -34], anchor: [0.5, 0], maxH: 400 },
  shoulder: { w: 190, x: ['hipR', 22], y: ['hip', -150], anchor: [0.5, 0], maxH: 240, strap: 'shoulderR', strapOff: [-26, -2], ends: [0.16, 0.84] },
  cross: { w: 150, x: ['hipR', 6], y: ['hip', -120], anchor: [0.5, 0], maxH: 200, strap: 'shoulderL', strapOff: [44, 8], ends: [0.18] },
};
/** A darker shade of a #rrggbb colour (t = how much black to mix in). */
export function shade(hex, t) {
  const v = parseInt(String(hex).replace('#', '').padEnd(6, '0').slice(0, 6), 16), f = (c) => Math.round(c * (1 - t)).toString(16).padStart(2, '0');
  return `#${f(v >> 16)}${f((v >> 8) & 255)}${f(v & 255)}`;
}
/**
 * Where a bag's own body is in its photo, without the strap or handles: thin parts of the see-through mask are opened away (eroded, then grown
 * back) and the biggest piece left is the bag. mask: Uint8Array (1 = opaque) of W×H; r: how thick a strap may be, in mask pixels.
 * Returns { x, y, w, h } as fractions of the photo and share (how much of the opaque photo it is), or null if nothing is left.
 */
export function bagBody(mask, W, H, r) {
  const pass = (src, grow) => { // a square min (erode) or max (grow) filter, rows then columns
    const a = new Uint8Array(W * H), b = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = grow ? 0 : 1; for (let d = -r; d <= r && v === (grow ? 0 : 1); d++) { const xx = x + d, q = xx < 0 || xx >= W ? 0 : src[y * W + xx]; v = grow ? Math.max(v, q) : Math.min(v, q); } a[y * W + x] = v; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = grow ? 0 : 1; for (let d = -r; d <= r && v === (grow ? 0 : 1); d++) { const yy = y + d, q = yy < 0 || yy >= H ? 0 : a[yy * W + x]; v = grow ? Math.max(v, q) : Math.min(v, q); } b[y * W + x] = v; }
    return b;
  };
  const open = pass(pass(mask, false), true), seen = new Int32Array(W * H);
  let best = null, id = 0, total = 0;
  for (let i = 0; i < W * H; i++) total += mask[i] ? 1 : 0;
  for (let i = 0; i < W * H; i++) {
    if (!open[i] || seen[i]) continue;
    id++; let n = 0, x0 = W, y0 = H, x1 = -1, y1 = -1; const st = [i]; seen[i] = id;
    while (st.length) {
      const j = st.pop(), x = j % W, y = (j - x) / W; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const k of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, y > 0 ? j - W : -1, y < H - 1 ? j + W : -1]) if (k >= 0 && open[k] && !seen[k]) { seen[k] = id; st.push(k); }
    }
    if (!best || n > best.n) best = { n, x0, y0, x1, y1 };
  }
  return best ? { x: best.x0 / W, y: best.y0 / H, w: (best.x1 - best.x0 + 1) / W, h: (best.y1 - best.y0 + 1) / H, share: Math.round((best.n / Math.max(1, total)) * 100) / 100 } : null;
}

/** Slot of the item an element belongs to (used when you tap or drag a garment on the figure). */
export const slotFor = (item) => slotOf(item.type);
