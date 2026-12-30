// Small helpers shared by every tab: escaping, dates, money, charts and drawings.
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => iso(new Date());
export const parse = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d || 1); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const daysIn = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
export const shiftMonth = (ym, n) => { const [y, m] = ym.split('-').map(Number); return iso(new Date(y, m - 1 + n, 1)).slice(0, 7); };
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const nice = s => { if (!s) return ''; const d = parse(s); return `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`; };
export const monthName = ym => `${MONTHS[+ym.slice(5) - 1]} ${ym.slice(0, 4)}`;
export const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
export const pct = (a, b) => b > 0 ? Math.round(a / b * 100) : 0;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const sum = (a, f) => a.reduce((t, x) => t + num(f(x)), 0);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const hash = s => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
// Next time a yearly (or one-off) date comes round, from a given day.
export function nextDate(ev, from) {
  if (!ev.yearly) return ev.date >= from ? ev.date : null;
  const y = +from.slice(0, 4), a = inYear(ev, y);
  return a >= from ? a : inYear(ev, y + 1);
}
export function inYear(ev, y) {
  if (!ev.yearly) return ev.date.slice(0, 4) === String(y) ? ev.date : '';
  const md = ev.date.slice(5);
  return md === '02-29' && daysIn(`${y}-02`) < 29 ? `${y}-02-28` : `${y}-${md}`;
}

export const LIGHT = ['#2f74b5', '#c8652f', '#7a6bc0', '#b98a1a', '#149078', '#8a959b'];
export const DARK = ['#4f8fd0', '#cf7038', '#8a7ad0', '#b98a24', '#2f9c88', '#8797a0'];
export const PASTEL = ['#bccfde', '#dcc9b8', '#c3d2c4', '#e2d3a6', '#c9cbdc', '#cdd2d4'];

export const bar = (p, c = '') => `<span class="bar ${c}"><i style="width:${clamp(p, 0, 100)}%"></i></span>`;
export const stars = n => `<span class="stars" role="img" aria-label="${num(n)} out of 5 stars">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`;

// parts: [{label, value, color}]
export function donut(parts, mid, fmt = v => v) {
  const tot = sum(parts, p => p.value), R = 42, C = 2 * Math.PI * R; let at = 0;
  const seg = parts.filter(p => p.value > 0).map((p, i, all) => {
    const len = p.value / tot * C, gap = all.length > 1 ? 2.5 : 0;
    const s = `<circle r="${R}" cx="60" cy="60" stroke="${p.color}" stroke-dasharray="${Math.max(len - gap, .8)} ${C}" stroke-dashoffset="${-at}" data-tip="${esc(p.label)}: ${esc(fmt(p.value))} (${pct(p.value, tot)}%)"/>`;
    at += len; return s;
  }).join('');
  return `<div class="donut"><svg viewBox="0 0 120 120" role="img" aria-label="${esc(parts.map(p => `${p.label} ${fmt(p.value)}`).join(', ') || 'Nothing yet')}">
    <circle r="${R}" cx="60" cy="60" class="track"/>${seg}<text x="60" y="66" text-anchor="middle">${esc(mid)}</text></svg>
    <ul class="legend">${parts.map(p => `<li><b style="background:${p.color}"></b><span>${esc(p.label)}</span><em>${esc(fmt(p.value))}</em></li>`).join('')}</ul></div>`;
}
const step = max => { const p = 10 ** Math.floor(Math.log10(max || 1)); return [1, 2, 2.5, 5, 10].map(k => k * p).find(k => max / k <= 4) || p; };
export function columns(w, vals, labels, { color, tip }) {
  const h = 170, b = 24, t = 18, max = Math.max(1, ...vals), cw = w / vals.length, bw = Math.min(24, cw - 4);
  return `<svg width="${w}" height="${h}" role="img" aria-label="${esc(vals.map((v, i) => `${labels[i]} ${v}`).join(', '))}"><line class="axis" x1="0" x2="${w}" y1="${h - b}" y2="${h - b}"/>${vals.map((v, i) => {
    const bh = v / max * (h - b - t), x = i * cw + (cw - bw) / 2, y = h - b - bh, r = Math.min(4, bh);
    return `<g data-tip="${esc(tip(i))}"><rect x="${i * cw}" y="0" width="${cw}" height="${h}" fill="transparent"/>${v ? `<path fill="${color}" d="M${x} ${h - b}V${y + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${h - b}z"/><text x="${x + bw / 2}" y="${y - 5}" text-anchor="middle">${v}</text>` : ''}<text class="sub" x="${i * cw + cw / 2}" y="${h - 7}" text-anchor="middle">${esc(labels[i])}</text></g>`;
  }).join('')}</svg>`;
}
export function lines(w, series, labels, fmt) {
  const h = 230, l = 52, b = 26, t = 12, r = 10, n = labels.length;
  const top = Math.max(1, ...series.flatMap(s => s.vals)), st = step(top), max = Math.ceil(top / st) * st;
  const X = i => l + (n > 1 ? i / (n - 1) : 0) * (w - l - r), Y = v => t + (1 - v / max) * (h - t - b);
  let g = ''; for (let v = 0; v <= max + .001; v += st) g += `<line class="grid" x1="${l}" x2="${w - r}" y1="${Y(v)}" y2="${Y(v)}"/><text class="sub" x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${v >= 1000 ? v / 1000 + 'k' : v}</text>`;
  const every = Math.ceil(n / Math.max(2, Math.floor(w / 90))), cw = (w - l - r) / Math.max(1, n - 1);
  return `<svg width="${w}" height="${h}" role="img" aria-label="Daily money in and out">${g}${labels.map((x, i) => i % every ? '' : `<text class="sub" x="${X(i)}" y="${h - 6}" text-anchor="${!i ? 'start' : i > n - 3 ? 'end' : 'middle'}">${esc(x)}</text>`).join('')}
  ${series.map(s => `<path d="M${s.vals.map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('L')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round"/>`).join('')}
  ${labels.map((x, i) => `<g class="hov" data-tip="${esc(x)}: ${esc(series.map(s => `${s.name} ${fmt(s.vals[i])}`).join(', '))}"><rect x="${X(i) - cw / 2}" y="0" width="${cw}" height="${h - b}" fill="transparent"/><line x1="${X(i)}" x2="${X(i)}" y1="${t}" y2="${h - b}"/>${series.map(s => `<circle cx="${X(i)}" cy="${Y(s.vals[i])}" r="4.500" fill="${s.color}"/>`).join('')}</g>`).join('')}</svg>`;
}

// Drawings
export const plant = `<svg viewBox="0 0 40 56" aria-hidden="true"><path fill="#5f9b74" d="M20 36C8 34 5 22 8 12c8 4 12 12 12 24zM20 36c12-2 15-14 12-24-8 4-12 12-12 24zM17 36c-3-12 0-24 3-30 3 6 6 18 3 30z"/><path fill="#f4eee6" d="M9 35h22l-3 21H12z"/></svg>`;
const food = {
  waffle: `<rect x="42" y="38" width="76" height="68" rx="16" fill="#d9943f"/><path stroke="#b87327" stroke-width="5" d="M61 40v64M80 38v68M99 40v64M44 55h72M42 72h76M44 89h72"/><path fill="#8dbb58" d="M58 56q26-22 44 4-20 12-44-4z"/><path fill="#c9de8b" d="M66 56q17-12 29 3-13 6-29-3z"/><circle cx="60" cy="86" r="8" fill="#dc4a3d"/><circle cx="96" cy="88" r="9" fill="#dc4a3d"/>`,
  peppers: [[55, 52, '#e4572e'], [104, 54, '#f2b632'], [57, 98, '#f2b632'], [104, 98, '#e4572e']].map(([x, y, c]) => `<path fill="${c}" d="M${x - 21} ${y}c-2-20 12-22 21-15 9-7 23-5 21 15 0 16-10 21-21 21s-21-5-21-21z"/><circle cx="${x}" cy="${y + 2}" r="13" fill="#fff7e3"/><circle cx="${x}" cy="${y + 2}" r="6.500" fill="#f5b51f"/>`).join(''),
  eggs: [[58, 60], [84, 52], [104, 72], [66, 84], [92, 92], [78, 70]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="19" ry="14" fill="${i % 2 ? '#fbd74e' : '#f6c52f'}"/>`).join('') + `<g fill="#5d9c4c">${[[60, 56], [88, 60], [76, 82], [98, 84], [70, 70]].map(([x, y]) => `<rect x="${x}" y="${y}" width="7" height="3" rx="1.500"/>`).join('')}</g>`,
  toast: `<path fill="#c98a4b" d="M36 74c0-26 20-36 44-36s44 10 44 36-20 34-44 34-44-8-44-34z"/><path fill="#fff9ee" d="M45 74c0-20 16-27 35-27s35 7 35 27-16 25-35 25-35-5-35-25z"/>${[[62, 66], [82, 60], [98, 74], [74, 84], [92, 90]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="#e0483c"/><circle cx="${x - 2}" cy="${y - 2}" r="2.500" fill="#f7a69a"/>`).join('')}<path fill="#4f9b58" d="M68 72q10-12 18 0-9 9-18 0zM54 80q8-8 14 0-7 7-14 0z"/>`,
  soup: `<circle cx="80" cy="73" r="44" fill="#3f4a5a"/><circle cx="80" cy="73" r="37" fill="#e26a2c"/><path fill="none" stroke="#fff3dc" stroke-width="5" stroke-linecap="round" d="M58 72c6-18 40-20 42 0 1 14-24 16-26 3"/><path fill="#4f9b58" d="M84 58q8-12 16 0-8 8-16 0zM62 90q8-9 15 0-7 7-15 0z"/>`,
  bowl: `<path fill="#fbe3a2" d="M42 73h76c0 24-16 36-38 36S42 97 42 73z"/><circle cx="60" cy="68" r="15" fill="#7fb069"/><circle cx="84" cy="62" r="17" fill="#e4572e"/><circle cx="104" cy="70" r="13" fill="#f2b632"/>`,
  cake: `<path fill="#f7c6d9" d="M44 62l72-14v18H44z"/><path fill="#8a5536" d="M44 66h72v13H44zM44 85h72v15H44z"/><path fill="#fff3ea" d="M44 79h72v7H44z"/><circle cx="101" cy="45" r="8" fill="#d62f4b"/>`,
  drink: `<path fill="#dfeadb" d="M55 38h50l-7 72H62z"/><path fill="#7da65a" d="M57 56h46l-5 48H62z"/><g fill="#eef6e6" opacity=".8"><rect x="64" y="60" width="13" height="13" rx="3"/><rect x="82" y="66" width="13" height="13" rx="3"/></g><path stroke="#8a959b" stroke-width="5" d="M92 24L82 90"/>`,
};
export const FOODS = Object.keys(food);
export const dish = (k, i = 0) => `<svg class="dish" viewBox="0 0 160 146" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect x="-80" y="-80" width="320" height="320" fill="${PASTEL[i % 6]}"/>${k === 'drink' ? '' : '<circle cx="80" cy="76" r="62" fill="#00000014"/><circle cx="80" cy="73" r="61" fill="#fff"/><circle cx="80" cy="73" r="50" fill="#f4f1ee"/>'}${food[k] || food.bowl}</svg>`;
