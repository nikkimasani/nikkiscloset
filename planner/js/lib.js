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

export const COLORS = ['#0a78f0', '#e8590c', '#2b9e5b', '#8a5be0', '#d99a00', '#8e8e93'];
// Months are colour-coded, in the order of the year.
export const MCOL = ['#0062cc', '#c42f60', '#1f7d45', '#8f5e00', '#7a4bd0', '#94593a', '#08709a', '#c03c08', '#367c28', '#7f5400', '#5d47bb', '#b92424'];

const I = {
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', books: '<path d="M5 4h4v16H5zM9 4h4v16H9zM14 5.500l3.800-1 3.700 15-3.800 1z"/>', year: '<path d="M4 6h16v14H4zM4 10.500h16M8.500 3.500V8M15.500 3.500V8"/>', recipes: '<path d="M7 3v7M4.500 3v5a2.500 2.500 0 0 0 5 0V3M7 10.500V21M17 21v-7h-3V8c0-3 1.500-5 3-5z"/>',
  habits: '<circle cx="12" cy="12" r="8.500"/><path d="M8.300 12.300l2.600 2.600 5-5.500"/>', money: '<path d="M3 6h18v12H3zM3 10h18M6.500 14.500H10"/>', plus: '<path d="M12 5v14M5 12h14"/>', next: '<path d="M9 5l7 7-7 7"/>', prev: '<path d="M15 5l-7 7 7 7"/>', photo: '<path d="M4 7.500h4L9.500 5h5L16 7.500h4V19H4z"/><circle cx="12" cy="13" r="3.500"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
};
export const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
export const bar = (p, c = '') => `<span class="bar ${c}"><i style="width:${clamp(p, 0, 100)}%"></i></span>`;
export const stars = n => `<span class="stars" role="img" aria-label="${num(n)} out of 5 stars">${'★'.repeat(num(n))}<i>${'★'.repeat(5 - num(n))}</i></span>`;
export function tally(rows, fmt = v => v) {
  const max = Math.max(1, ...rows.map(r => r[1]));
  return `<ul class="tally">${rows.map(([l, v]) => `<li><span>${esc(l)}</span><em>${esc(fmt(v))}</em>${bar(v / max * 100)}</li>`).join('')}</ul>`;
}
// parts: [{label, value, color}], one part makes a progress ring.
export function donut(parts, mid, sub = '', tip = v => v, total) {
  const tot = total || sum(parts, p => p.value) || 1, C = 2 * Math.PI * 42; let at = 0;
  const seg = parts.filter(p => p.value > 0).map((p, i, all) => { const len = Math.min(1, p.value / tot) * C, x = `<circle r="42" cx="60" cy="60" stroke="${p.color}" stroke-dasharray="${Math.max(len - (all.length > 1 ? 2 : 0), .8)} ${C}" stroke-dashoffset="${-at}" data-tip="${esc(p.label)}: ${esc(tip(p.value))}"/>`; at += len; return x; }).join('');
  return `<svg class="donut" viewBox="0 0 120 120" role="img" aria-label="${esc(parts.map(p => `${p.label} ${tip(p.value)}`).join(', '))}"><circle class="track" r="42" cx="60" cy="60"/>${seg}<text x="60" y="${sub ? 62 : 66}" text-anchor="middle">${esc(mid)}</text>${sub ? `<text class="sub" x="60" y="76" text-anchor="middle">${esc(sub)}</text>` : ''}</svg>`;
}
const step = max => { const p = 10 ** Math.floor(Math.log10(max || 1)); return [1, 2, 2.5, 5, 10].map(k => k * p).find(k => max / k <= 2) || p; };
const cap = (x, y, w, h, r = Math.min(4, w / 2, Math.abs(h))) => h >= 0 ? `M${x} ${y}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z` : `M${x} ${y}v${-h - r}q0 ${r} ${r} ${r}h${w - 2 * r}q${r} 0 ${r} ${-r}v${h + r}z`;
export function columns(w, vals, labels, tip) {
  const h = 140, b = 24, t = 18, max = Math.max(1, ...vals), cw = w / vals.length, bw = Math.min(22, cw - 6);
  return `<svg width="${w}" height="${h}" role="img" aria-label="${esc(vals.map((v, i) => `${labels[i]} ${v}`).join(', '))}"><line class="axis" x1="0" x2="${w}" y1="${h - b}" y2="${h - b}"/>${vals.map((v, i) => {
    const bh = v / max * (h - b - t), x = i * cw + (cw - bw) / 2;
    return `<g data-tip="${esc(tip(i))}"><rect x="${i * cw}" y="0" width="${cw}" height="${h}" fill="transparent"/>${v ? `<path fill="${COLORS[0]}" d="${cap(x, h - b, bw, bh)}"/><text x="${x + bw / 2}" y="${h - b - bh - 6}" text-anchor="middle">${v}</text>` : ''}<text class="sub" x="${i * cw + cw / 2}" y="${h - 6}" text-anchor="middle">${esc(labels[i])}</text></g>`;
  }).join('')}</svg>`;
}
// Money in stands above the line, money out hangs below it, on one scale.
export function flow(w, up, down, labels, fmt) {
  const h = 220, l = 34, b = 24, t = 8, n = labels.length, a = Math.max(1, ...up), z = Math.max(1, ...down), k = (h - b - t) / (a + z), y0 = t + a * k, cw = (w - l) / n, st = step(Math.max(a, z)), every = Math.ceil(n / Math.max(2, Math.floor(w / 90)));
  let g = ''; for (let v = -Math.floor(z / st) * st; v <= a; v += st) g += `<line class="${v ? 'grid' : 'axis'}" x1="${l}" x2="${w}" y1="${y0 - v * k}" y2="${y0 - v * k}"/><text class="sub" x="${l - 8}" y="${y0 - v * k + 4}" text-anchor="end">${Math.abs(v) >= 1000 ? Math.abs(v) / 1000 + 'k' : Math.abs(v)}</text>`;
  return `<svg width="${w}" height="${h}" role="img" aria-label="Money in and out for each day">${g}${labels.map((x, i) => { const X = l + i * cw, W = Math.max(2, cw - 2); return `<g class="hov" data-tip="${esc(x)}: in ${esc(fmt(up[i]))}, out ${esc(fmt(down[i]))}"><rect class="hit" x="${X}" y="0" width="${cw}" height="${h - b}"/>${up[i] ? `<path fill="${COLORS[2]}" d="${cap(X + 1, y0, W, up[i] * k)}"/>` : ''}${down[i] ? `<path fill="${COLORS[1]}" d="${cap(X + 1, y0, W, -Math.max(2, down[i] * k))}"/>` : ''}${i % every ? '' : `<text class="sub" x="${X}" y="${h - 5}">${esc(x)}</text>`}</g>`; }).join('')}</svg>`;
}
