import { esc, num, pct, today, daysIn, shiftMonth, monthName, addDays, bar, pad, PASTEL } from './lib.js';
import { all, get, put, del } from './store.js';
import { A, FORMS, head, btn, check, openForm, remove, saver } from './ui.js';

const st = { m: today().slice(0, 7) }, WK = [PASTEL[1], PASTEL[0], PASTEL[2], PASTEL[3], '#dcd8dc'];
export const habitsOf = f => all('habit').filter(h => h.freq === f).sort((a, b) => num(a.order) - num(b.order));
const on = (h, m) => get(`tick-${h}-${m}`)?.on || [];
export const isOn = (h, date) => on(h, date.slice(0, 7)).includes(+date.slice(8));
export function streak(h) { let d = today(), n = 0; if (!isOn(h, d)) d = addDays(d, -1); while (isOn(h, d) && n < 3000) { n++; d = addDays(d, -1); } return n; }

export function habits() {
  const m = st.m, n = daysIn(m), now = today(), D = habitsOf('day'), W = habitsOf('week'), R = habitsOf('month'), wk = Math.ceil(n / 7);
  const past = m < now.slice(0, 7) ? n : m > now.slice(0, 7) ? 0 : +now.slice(8), wn = d => Math.min(5, Math.ceil(d / 7)) - 1, days = Array.from({ length: n }, (_, i) => i + 1);
  const total = D.reduce((t, h) => t + on(h.id, m).filter(d => d <= past).length, 0), best = D.map(h => [h, streak(h.id)]).sort((a, b) => b[1] - a[1])[0];
  const nm = h => `<button type="button" class="bare hn" data-act="editHabit" data-id="${esc(h.id)}">${esc(h.name)}</button>`;
  const add = f => btn('newHabit', 'Add', { f }, 'soft');
  return head('Habit tracker', 'All my habits', 'star') + `<div class="sheetp"><div class="row"><div class="step">${btn('hm', '‹', { n: -1 }, 'sq')}<h2>${monthName(m)}</h2>${btn('hm', '›', { n: 1 }, 'sq')}</div>${add('day').replace('Add', 'Add a daily habit')}</div>
    <dl class="kpis pale"><div><dt>Done so far</dt><dd>${pct(total, D.length * past)}%</dd></div><div><dt>Longest streak now</dt><dd>${best?.[1] ? best[1] + (best[1] > 1 ? ' days' : ' day') : 'None yet'}</dd>${best?.[1] ? `<dd class="s">${esc(best[0].name)}</dd>` : ''}</div><div><dt>Boxes ticked</dt><dd>${total}</dd></div></dl>
    <div class="scroll" data-keep="habits" id="hgrid"><table class="hab"><caption class="sr">Daily habits for ${monthName(m)}</caption><thead><tr><th class="name" rowspan="2">Daily habits</th>${[1, 2, 3, 4, 5].slice(0, wk).map((w, i) => `<th colspan="${Math.min(7, n - i * 7)}" style="background:${WK[i]}">${i < 4 ? 'Week ' + w : 'Extra'}</th>`).join('')}<th rowspan="2">Done</th></tr>
      <tr>${days.map(d => `<th class="${`${m}-${pad(d)}` === now ? 'now' : ''}" style="background:${WK[wn(d)]}">${d}</th>`).join('')}</tr></thead>
      <tbody>${D.map(h => { const o = on(h.id, m); return `<tr><th class="name" scope="row">${nm(h)}</th>${days.map(d => `<td style="background:${WK[wn(d)]}" class="${d > past ? 'later' : ''}">${check('tick', o.includes(d), `${h.name}, day ${d}`, { h: h.id, m, d })}</td>`).join('')}<td class="p">${pct(o.filter(d => d <= past).length, past)}%</td></tr>`; }).join('') || `<tr><td colspan="${n + 2}" class="empty">Add a habit and you’ll get a box for every day.</td></tr>`}</tbody>
      ${D.length ? `<tfoot><tr><th class="name" scope="row">All habits</th>${days.map(d => { const c = D.filter(h => on(h.id, m).includes(d)).length, p = pct(c, D.length); return `<td data-tip="Day ${d}: ${c} of ${D.length} done"><span class="up"><i style="height:${p}%"></i></span></td>`; }).join('')}<td></td></tr></tfoot>` : ''}</table></div>
    <div class="two"><section><div class="row"><h2>Weekly habits</h2>${add('week')}</div><table class="wk"><thead><tr><th>Habit</th>${[1, 2, 3, 4, 5].slice(0, wk).map((w, i) => `<th style="background:${WK[i]}">${i < 4 ? `<span class="lg">Week </span>${w}` : 'Extra'}</th>`).join('')}</tr></thead><tbody>${W.map(h => `<tr><th scope="row">${nm(h)}</th>${[1, 2, 3, 4, 5].slice(0, wk).map(w => `<td>${check('tick', on(h.id, m).includes(w), `${h.name}, week ${w}`, { h: h.id, m, d: w })}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="6" class="empty">For things you do once a week.</td></tr>'}</tbody></table></section>
    <section><div class="row"><h2>Monthly reminders</h2>${add('month')}</div><ul class="list">${R.map(h => { const d = on(h.id, m).includes(1); return `<li class="${d ? 'done' : ''}">${check('tick', d, h.name, { h: h.id, m, d: 1 })}<span>${nm(h)}</span><small>${h.day ? `by the ${ord(h.day)}` : ''}</small></li>`; }).join('') || '<li class="empty">Like paying the bills.</li>'}</ul></section></div>
    ${D.length ? `<section><h2>How each habit is going</h2><ul class="hs">${D.map(h => { const p = pct(on(h.id, m).filter(d => d <= past).length, past); return `<li><span>${esc(h.name)}</span>${bar(p, 'fat')}<b>${p}%</b><small>${streak(h.id)} day streak</small></li>`; }).join('')}</ul></section>` : ''}</div>`;
}
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
habits.after = first => { if (first && st.m === today().slice(0, 7)) { const g = document.getElementById('hgrid'), t = g?.querySelector('th.now'); if (t) g.scrollLeft = t.offsetLeft - g.clientWidth * .7; } };
A.tick = d => { const id = `tick-${d.h}-${d.m}`, o = on(d.h, d.m), n = +d.d; put({ id, k: 'tick', habit: d.h, ym: d.m, on: o.includes(n) ? o.filter(x => x !== n) : [...o, n].sort((a, b) => a - b) }); };
A.hm = d => { st.m = shiftMonth(st.m, +d.n); return true; };
A.newHabit = d => openForm('habit', { f: d.f }); A.editHabit = d => openForm('habit', { id: d.id });
FORMS.habit = ({ id, f }) => {
  const h = get(id), fr = h?.freq || f;
  return {
    title: h ? 'Edit habit' : { day: 'Add a daily habit', week: 'Add a weekly habit', month: 'Add a monthly reminder' }[fr], values: h, fields: [{ key: 'name', label: 'Name', req: 1, wide: 1 }, ...(fr === 'month' ? [{ key: 'day', label: 'Day of the month', type: 'number', min: 1, max: 31 }] : [])],
    save: saver('habit', h, { freq: fr, order: h?.order ?? all('habit').length + 10 }), del: h && (() => remove([id, ...all('tick').filter(t => t.habit === id).map(t => t.id)], h.name)),
  };
};
