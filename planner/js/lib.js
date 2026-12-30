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

// Each month is printed in its own ink. The page takes the ink of the current month unless one is chosen.
export const INKS = ['#a3342b', '#28508f', '#2f6b3c', '#176a78', '#a34e14', '#2a5a9c', '#7d5f0c', '#ad3a1c', '#6b4226', '#9c440d', '#434a55', '#1f4f3a'];
export const INKNAMES = ['Brick', 'Blueprint', 'Fern', 'Harbour', 'Rust', 'Denim', 'Olive', 'Vermilion', 'Walnut', 'Copper', 'Graphite', 'Bottle green'];

export const bar = (p, c = '') => `<span class="bar ${c}"><i style="width:${clamp(p, 0, 100)}%"></i></span>`;
export const stars = n => `<span class="stars" role="img" aria-label="${num(n)} out of 5 stars">${'★'.repeat(num(n))}<i>${'★'.repeat(5 - num(n))}</i></span>`;
// Rows of [label, value], longest bar full width.
export function tally(rows, fmt = v => v) {
  const max = Math.max(1, ...rows.map(r => r[1]));
  return `<ul class="tally">${rows.map(([l, v]) => `<li><span>${esc(l)}</span><i><b style="width:${v / max * 100}%"></b></i><em>${esc(fmt(v))}</em></li>`).join('')}</ul>`;
}
export function moon(s) {
  const p0 = ((Date.UTC(...s.split('-').map((x, i) => x - (i === 1))) / 864e5 + 2440588 - 2451550.1) % 29.530588 + 29.530588) % 29.530588 / 29.530588, wane = p0 > .5, p = wane ? 1 - p0 : p0, rx = Math.abs(Math.cos(2 * Math.PI * p)) * 10;
  const name = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'][Math.round(p0 * 8) % 8];
  return [`<svg class="moon" viewBox="-12 -12 24 24" aria-hidden="true"><circle r="10.5" fill="currentColor"/><path fill="var(--paper)" transform="scale(${wane ? -1 : 1} 1)" d="M0-10A10 10 0 0 1 0 10A${rx.toFixed(2)} 10 0 0 ${p < .25 ? 0 : 1} 0-10z"/></svg>`, name];
}
export const weekNo = s => { const d = parse(s); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); const a = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - a) / 864e5 - 3 + (a.getDay() + 6) % 7) / 7); };
const step = max => { const p = 10 ** Math.floor(Math.log10(max || 1)); return [1, 2, 2.5, 5, 10].map(k => k * p).find(k => max / k <= 2) || p; };
export function columns(w, vals, labels, { tip }) {
  const h = 132, b = 22, t = 18, max = Math.max(1, ...vals), cw = w / vals.length, bw = Math.min(26, cw - 6);
  return `<svg width="${w}" height="${h}" role="img" aria-label="${esc(vals.map((v, i) => `${labels[i]} ${v}`).join(', '))}"><line class="axis" x1="0" x2="${w}" y1="${h - b}" y2="${h - b}"/>${vals.map((v, i) => {
    const bh = v / max * (h - b - t), x = i * cw + (cw - bw) / 2;
    return `<g data-tip="${esc(tip(i))}"><rect x="${i * cw}" y="0" width="${cw}" height="${h}" fill="transparent"/>${v ? `<rect class="mark" x="${x}" y="${h - b - bh}" width="${bw}" height="${bh}"/><text x="${x + bw / 2}" y="${h - b - bh - 5}" text-anchor="middle">${v}</text>` : ''}<text class="sub" x="${i * cw + cw / 2}" y="${h - 5}" text-anchor="middle">${esc(labels[i])}</text></g>`;
  }).join('')}</svg>`;
}
// Money in stands above the line, money out hangs below it, on one scale.
export function flow(w, up, down, labels, fmt) {
  const h = 230, l = 46, b = 24, t = 8, n = labels.length, a = Math.max(1, ...up), z = Math.max(1, ...down), k = (h - b - t) / (a + z), y0 = t + a * k, cw = (w - l) / n, st = step(Math.max(a, z)), every = Math.ceil(n / Math.max(2, Math.floor(w / 95)));
  let g = ''; for (let v = -Math.floor(z / st) * st; v <= a; v += st) g += `<line class="${v ? 'grid' : 'axis'}" x1="${l}" x2="${w}" y1="${y0 - v * k}" y2="${y0 - v * k}"/><text class="sub" x="${l - 8}" y="${y0 - v * k + 4}" text-anchor="end">${Math.abs(v) >= 1000 ? Math.abs(v) / 1000 + 'k' : Math.abs(v)}</text>`;
  return `<svg width="${w}" height="${h}" role="img" aria-label="Money in and out for each day">${g}${labels.map((x, i) => { const X = l + i * cw; return `<g class="hov" data-tip="${esc(x)}: in ${esc(fmt(up[i]))}, out ${esc(fmt(down[i]))}"><rect class="hit" x="${X}" y="0" width="${cw}" height="${h - b}"/>${up[i] ? `<rect class="mark" x="${X + 1}" y="${y0 - up[i] * k}" width="${cw - 2}" height="${up[i] * k}"/>` : ''}${down[i] ? `<rect class="mark2" x="${X + 1}" y="${y0 + 1}" width="${cw - 2}" height="${Math.max(1.5, down[i] * k)}"/>` : ''}${i % every ? '' : `<text class="sub" x="${X}" y="${h - 5}">${esc(x)}</text>`}</g>`; }).join('')}</svg>`;
}
