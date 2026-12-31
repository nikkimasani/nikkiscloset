import { esc, num, pct, today, daysIn, shiftMonth, monthName, addDays, parse, nice, pad, DOW } from './lib.js';
import { all, get, put, settings } from './store.js';
import { A, FORMS, page, at, segs, group, stepper, btn, check, openForm, remove, saver } from './ui.js';

const st = { v: 'week', m: today().slice(0, 7), w: 0 };
export const habitsOf = f => all('habit').filter(h => h.freq === f).sort((a, b) => num(a.order) - num(b.order));
const on = (h, m) => get(`tick-${h}-${m}`)?.on || [];
export const isOn = (h, date) => on(h, date.slice(0, 7)).includes(+date.slice(8));
export function streak(h) { let d = today(), n = 0; if (!isOn(h, d)) d = addDays(d, -1); while (isOn(h, d) && n < 3000) { n++; d = addDays(d, -1); } return n; }

export function habits() {
  const now = today(), D = habitsOf('day'), W = habitsOf('week'), R = habitsOf('month');
  const ws = num(settings().weekStart), first = addDays(now, -((parse(now).getDay() - ws + 7) % 7) + st.w * 7), days = Array.from({ length: 7 }, (_, i) => addDays(first, i));
  const m = st.v === 'week' ? (days.includes(now) ? now : days[0]).slice(0, 7) : st.m, n = daysIn(m), wk = Math.ceil(n / 7), past = m < now.slice(0, 7) ? n : m > now.slice(0, 7) ? 0 : +now.slice(8);
  const nm = h => `<button type="button" class="hn" data-act="editHabit" data-id="${esc(h.id)}">${esc(h.name)}</button>`, plus = f => btn('newHabit', 'Add', { f }, 'link');
  const empty = `<div class="blank"><p>What do you want to do every day?</p>${btn('newHabit', 'Add a habit', { f: 'day' }, 'pill')}</div>`;
  const wn = d => Math.min(5, Math.ceil(d / 7)), all31 = Array.from({ length: n }, (_, i) => i + 1);
  const lamps = days.map((d, i) => `<span class="dl ${d === now ? 'now' : ''}" style="${at(1.8 + i * 14.13, 18.2, 11.4, 3)}" aria-hidden="true">${DOW[parse(d).getDay()][0]}</span>`).join('') + D.slice(0, 5).map((h, r) => `<span class="ln" style="${at(5.2, 27.1 + r * 8.35, 80, 3)}">${esc(h.name)}</span>` + days.map((d, i) => `<button type="button" role="checkbox" class="lamp" aria-checked="${isOn(h.id, d)}" aria-label="${esc(h.name)}, ${nice(d)}" style="${at(.9 + i * 14.13, 21.4 + r * 8.35, 13.2, 6.6)}" data-act="tick" data-h="${esc(h.id)}" data-m="${d.slice(0, 7)}" data-d="${+d.slice(8)}"></button>`).join('')).join('');
  const lit = D.filter(h => isOn(h.id, now)).length;
  const top = page('The studio', { room: 'studio', sub: D.length ? `${lit} of ${D.length} lamps lit today` : 'Add a habit to light a lamp', scene: lamps, add: ['newHabit', 'Add a daily habit', { f: 'day' }], seg: segs('habTab', [['week', 'Week'], ['month', 'Month']], st.v, 'Habits') });
  const grid = L => `<table class="hwk"><thead><tr><th><span class="sr">Habit</span></th>${days.map(d => `<th class="${d === now ? 'now' : ''}">${DOW[parse(d).getDay()][0]}<b>${+d.slice(8)}</b></th>`).join('')}</tr></thead><tbody>${L.map(h => `<tr class="nmr"><th colspan="8" scope="row">${nm(h)}<em>${streak(h.id) > 1 ? streak(h.id) + ' day streak' : ''}</em></th></tr><tr><td></td>${days.map(d => `<td class="${d > now ? 'later' : ''}">${check('tick', isOn(h.id, d), `${h.name}, ${nice(d)}`, { h: h.id, m: d.slice(0, 7), d: +d.slice(8) })}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const main = st.v === 'week' ? group('', D.length ? `<div class="pad">${stepper('hw', st.w === 0 ? 'This week' : `${nice(days[0])} to ${nice(days[6])}`)}</div><ul class="rows">${D.slice(0, 5).map(h => `<li><span>${nm(h)}</span><em>${streak(h.id) > 1 ? streak(h.id) + ' day streak' : `${days.filter(d => isOn(h.id, d)).length} of 7`}</em></li>`).join('')}</ul>${D.length > 5 ? `<div class="pad">${grid(D.slice(5))}</div>` : ''}` : empty, { foot: D.length ? 'Tap a lamp on the wall to light it. Tap a name to change it.' : '' })
    : group('', D.length ? `<div class="pad">${stepper('hm', monthName(m))}<div class="scroll" data-keep="habits" id="hgrid" tabindex="0" aria-label="Habits this month"><table class="hab"><thead><tr><th class="name"></th>${Array.from({ length: wk }, (_, i) => `<th colspan="${Math.min(7, n - i * 7)}" class="w${i + 1}">${i < 4 ? 'Week ' + (i + 1) : 'Extra'}</th>`).join('')}<th></th></tr><tr><th class="name"><span class="sr">Habit</span></th>${all31.map(d => `<th class="w${wn(d)} ${`${m}-${pad(d)}` === now ? 'now' : ''}">${d}</th>`).join('')}<th>Done</th></tr></thead><tbody>${D.map(h => { const o = on(h.id, m); return `<tr><th class="name" scope="row">${nm(h)}</th>${all31.map(d => `<td class="w${wn(d)}">${check('tick', o.includes(d), `${h.name}, day ${d}`, { h: h.id, m, d })}</td>`).join('')}<td class="p">${pct(o.filter(d => d <= past).length, past)}%</td></tr>`; }).join('')}</tbody></table></div></div>` : empty);
  return top + main + `<div class="cols"><div>${group('Weekly', W.length ? `<div class="pad"><table class="wk"><thead><tr><th>Week</th>${Array.from({ length: wk }, (_, i) => `<th>${i < 4 ? i + 1 : 'Extra'}</th>`).join('')}</tr></thead><tbody>${W.map(h => `<tr><th scope="row">${nm(h)}</th>${Array.from({ length: wk }, (_, i) => `<td>${check('tick', on(h.id, m).includes(i + 1), `${h.name}, week ${i + 1}`, { h: h.id, m, d: i + 1 })}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="pad sub">For things you do once a week.</p>', { right: plus('week') })}</div>
    <div>${group('Every month', `<ul class="rows">${R.map(h => { const d = on(h.id, m).includes(1); return `<li class="${d ? 'done' : ''}">${check('tick', d, h.name, { h: h.id, m, d: 1 })}<span>${nm(h)}</span><em>${h.day ? 'by the ' + ord(h.day) : ''}</em></li>`; }).join('') || '<li class="sub">Like paying the bills.</li>'}</ul>`, { right: plus('month') })}</div></div>`;
}
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
habits.after = first => { const g = document.getElementById('hgrid'), t = g?.querySelector('th.now'); if (t && (first || st.jump)) g.scrollLeft = t.offsetLeft - g.clientWidth * .7; st.jump = false; };
A.tick = d => { const id = `tick-${d.h}-${d.m}`, o = on(d.h, d.m), n = +d.d; put({ id, k: 'tick', habit: d.h, ym: d.m, on: o.includes(n) ? o.filter(x => x !== n) : [...o, n].sort((a, b) => a - b) }); };
A.habTab = d => { st.v = d.v; st.jump = true; return true; }; A.hm = d => { st.m = shiftMonth(st.m, +d.n); return true; }; A.hw = d => { st.w += +d.n; return true; };
A.newHabit = d => openForm('habit', { f: d.f }); A.editHabit = d => openForm('habit', { id: d.id });
FORMS.habit = ({ id, f }) => {
  const h = get(id), fr = h?.freq || f;
  return {
    title: h ? 'Edit habit' : { day: 'New habit', week: 'New weekly habit', month: 'New reminder' }[fr], values: h, fields: [{ key: 'name', label: 'Name', req: 1, wide: 1 }, ...(fr === 'month' ? [{ key: 'day', label: 'Day of the month', type: 'number', min: 1, max: 31 }] : [])],
    save: saver('habit', h, { freq: fr, order: h?.order ?? all('habit').length + 10 }), del: h && (() => remove([id, ...all('tick').filter(t => t.habit === id).map(t => t.id)], h.name)),
  };
};
