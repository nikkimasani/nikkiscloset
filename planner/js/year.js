import { esc, pad, num, pct, today, daysIn, parse, nice, uid, bar, inYear, nextDate, PASTEL, MONTHS, DOW } from './lib.js';
import { all, get, put, settings } from './store.js';
import { A, C, FORMS, VIEWS, head, btn, check, openView, openForm, remove, saver } from './ui.js';

const st = { y: +today().slice(0, 4) };
const dayName = s => { const d = parse(s); return `${DOW[d.getDay()]} ${nice(s)}`; };
export const taskRow = t => `<li class="${t.done ? 'done' : ''}">${check('task', t.done, t.text, { id: t.id })}<span>${esc(t.text)}</span></li>`;
export const upcoming = (n = 5) => all('date').map(e => ({ e, d: nextDate(e, today()) })).filter(x => x.d).sort((a, b) => a.d < b.d ? -1 : 1).slice(0, n);

export function year() {
  const y = st.y, now = today(), ws = num(settings().weekStart), tasks = {}, dates = {};
  all('task').forEach(t => { if (t.date?.startsWith(y + '-')) (tasks[t.date] ||= []).push(t); });
  const evs = all('date').map(e => ({ e, d: inYear(e, y) })).filter(x => x.d).sort((a, b) => a.d < b.d ? -1 : 1);
  evs.forEach(x => (dates[x.d] ||= []).push(x.e));
  const days = daysIn(`${y}-02`) === 29 ? 366 : 365, gone = now < `${y}-01-01` ? 0 : now > `${y}-12-31` ? days : Math.round((parse(now) - new Date(y, 0, 1)) / 864e5) + 1;
  const head7 = Array.from({ length: 7 }, (_, i) => `<i>${DOW[(i + ws) % 7][0]}</i>`).join('');
  const cal = MONTHS.map((m, i) => {
    const k = `${y}-${pad(i + 1)}`, off = (new Date(y, i, 1).getDay() - ws + 7) % 7;
    return `<div class="cal" style="--c:${PASTEL[i % 6]}"><button type="button" class="calh" data-act="toMonth" data-m="${i}">${m}</button><div class="g">${head7}${'<i></i>'.repeat(off)}${Array.from({ length: daysIn(k) }, (_, d) => {
      const s = `${k}-${pad(d + 1)}`, ev = dates[s]; return `<button type="button" class="${s === now ? 'now' : ''}${ev ? ' ev' : tasks[s] ? ' has' : ''}" data-act="day" data-d="${s}" aria-label="${m} ${d + 1}${ev ? ', ' + esc(ev.map(e => e.title).join(', ')) : ''}"${ev ? ` data-tip="${esc(ev.map(e => e.title).join(', '))}"` : ''}>${d + 1}</button>`;
    }).join('')}</div></div>`;
  }).join('');
  const goals = all('ygoal').filter(g => +g.year === y), gd = goals.filter(g => g.done).length;
  const cols = MONTHS.map((m, i) => {
    const k = `${y}-${pad(i + 1)}`, n = daysIn(k), through = now.slice(0, 7) > k ? n : now.slice(0, 7) < k ? 0 : +now.slice(8), p = pct(through, n);
    const mt = Object.keys(tasks).filter(d => d.startsWith(k)).flatMap(d => tasks[d]), mg = all('mgoal').filter(g => g.month === k), dn = mt.filter(t => t.done).length;
    return `<section class="mon" id="m-${i}" style="--c:${PASTEL[i % 6]}" aria-label="${m}"><h3>${m}</h3>
      <div class="ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="40"/><circle cx="50" cy="50" r="40" class="v" stroke-dasharray="${p * 2.513} 252"/></svg><b>${p}%</b></div><p class="c">${through} of ${n} days gone</p>
      <h4>Focus</h4><input id="focus-${k}" class="focus" type="text" value="${esc(get(`focus-${k}`)?.text ?? get(`s-focus-${k}`)?.text ?? '')}" placeholder="What matters this month?" aria-label="Focus for ${m}" data-ch="focus" data-m="${k}">
      <h4>To-do list <small>${dn} of ${mt.length} done</small></h4>${bar(pct(dn, mt.length))}
      <ol class="days">${Array.from({ length: n }, (_, d) => { const s = `${k}-${pad(d + 1)}`; return `<li class="${s === now ? 'now' : ''}"><button type="button" class="dn" data-act="day" data-d="${s}" aria-label="Open ${dayName(s)}">${DOW[new Date(y, i, d + 1).getDay()]} <b>${pad(d + 1)}</b></button><ul>${(dates[s] || []).map(e => `<li class="evt">${esc(e.title)}</li>`).join('')}${(tasks[s] || []).map(taskRow).join('')}</ul></li>`; }).join('')}</ol>
      <h4>Goals</h4><ul class="list">${mg.map(g => `<li class="${g.done ? 'done' : ''}">${check('goal', g.done, g.text, { id: g.id })}<span>${esc(g.text)}</span>${btn('delGoal', '×', { id: g.id }, 'xs')}</li>`).join('')}</ul><input id="mg-${k}" type="text" placeholder="Add a goal, then press enter" aria-label="Add a goal for ${m}" data-add="mgoal" data-m="${k}"></section>`;
  }).join('');
  return head('My whole year') + `<div class="sheetp"><div class="row"><div class="step">${btn('yr', '‹', { n: -1 }, 'sq')}<h2>${y}</h2>${btn('yr', '›', { n: 1 }, 'sq')}</div><label class="sel"><span>Week starts</span><select id="wk" data-ch="weekStart"><option value="0">Sunday</option><option value="1"${ws ? ' selected' : ''}>Monday</option></select></label></div>
    <p class="yp">${Math.floor(gone / days * 100)}% of ${y} is behind me <small>${gone} of ${days} days</small></p>${bar(pct(gone, days), 'fat yel')}
    <div class="cals">${cal}</div>
    <div class="two"><section><div class="row"><h2>Birthdays and holidays</h2>${btn('newDate', 'Add a date', {}, 'soft')}</div><ul class="list dates">${evs.map(({ e, d }) => `<li><button type="button" class="bare line" data-act="editDate" data-id="${esc(e.id)}"><time>${nice(d)}</time><span>${esc(e.title)}</span><em class="${e.type === 'birthday' ? 'bd' : 'hd'}">${e.type === 'birthday' ? 'Birthday' : e.type === 'holiday' ? 'Holiday' : 'Date'}</em></button></li>`).join('') || '<li class="empty">Add a birthday so you don’t forget it.</li>'}</ul></section>
    <section><h2>My goals</h2><p>${gd} of ${goals.length} done</p>${bar(pct(gd, goals.length), 'fat')}<ul class="list">${goals.map(g => `<li class="${g.done ? 'done' : ''}">${check('goal', g.done, g.text, { id: g.id })}<span>${esc(g.text)}</span>${btn('delGoal', '×', { id: g.id }, 'xs')}</li>`).join('')}</ul><input id="yg-add" type="text" placeholder="Add a goal, then press enter" aria-label="Add a goal for ${y}" data-add="ygoal"></section></div>
    <div class="row months-h"><h2>Month by month</h2><div>${btn('slide', '‹', { n: -1 }, 'sq')}${btn('slide', '›', { n: 1 }, 'sq')}</div></div>
    <div class="months" id="months" data-keep="months" tabindex="0" aria-label="Months">${cols}</div></div>`;
}
year.after = first => { if (first && st.y === +today().slice(0, 4)) goMonth(+today().slice(5, 7) - 1, 'auto'); };
const goMonth = (i, behavior = 'smooth') => { const w = document.getElementById('months'), m = document.getElementById('m-' + i); if (w && m) w.scrollTo({ left: m.offsetLeft - w.offsetLeft, behavior }); };
A.toMonth = d => { goMonth(+d.m, 'auto'); document.getElementById('months').scrollIntoView({ block: 'start' }); };
A.slide = d => { const w = document.getElementById('months'); w.scrollBy({ left: d.n * w.firstElementChild.offsetWidth, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
A.yr = d => { st.y += +d.n; return true; };
A.day = d => openView('day', d.d);
A.task = d => { const t = get(d.id); put({ ...t, done: !t.done }); }; A.goal = A.task;
A.delGoal = d => remove(d.id, 'the goal'); A.delTask = d => remove(d.id, 'the task');
A.newDate = d => openForm('date', { date: d.d }); A.editDate = d => openForm('date', { id: d.id });
C.focus = (v, d) => { const s = get(`s-focus-${d.m}`); put({ id: s ? s.id : `focus-${d.m}`, k: 'focus', month: d.m, text: v.trim() }); };
C.addTask = (text, d) => put({ id: uid(), k: 'task', date: d.d, text, done: false });
C.addMgoal = (text, d) => put({ id: uid(), k: 'mgoal', month: d.m, text, done: false });
C.addYgoal = text => put({ id: uid(), k: 'ygoal', year: String(st.y), text, done: false });
C.moveTask = (v, d) => v && put({ ...get(d.id), date: v });

VIEWS.day = s => {
  const d = parse(s), ts = all('task').filter(t => t.date === s), ev = all('date').filter(e => inYear(e, +s.slice(0, 4)) === s);
  return `<h2>${DOW[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}</h2>${ev.map(e => `<p class="evt">${esc(e.title)}</p>`).join('')}<ul class="list">${ts.map(t => `<li class="${t.done ? 'done' : ''}">${check('task', t.done, t.text, { id: t.id })}<span>${esc(t.text)}</span><input type="date" id="mv-${esc(t.id)}" value="${t.date}" aria-label="Move ${esc(t.text)} to another day" data-ch="moveTask" data-id="${esc(t.id)}">${btn('delTask', '×', { id: t.id }, 'xs')}</li>`).join('') || '<li class="empty">Nothing planned yet.</li>'}</ul>
  <input id="day-add" type="text" placeholder="Add a task, then press enter" aria-label="Add a task" data-add="task" data-d="${s}">${btn('newDate', 'Add a birthday or holiday', { d: s }, 'soft')}`;
};
A.newTask = () => openForm('task');
FORMS.task = () => ({ title: 'Add a task', values: { date: today() }, fields: [{ key: 'text', label: 'What do you need to do?', need: 'a task', req: 1, wide: 1 }, { key: 'date', label: 'Day', type: 'date', req: 1 }], save: saver('task', null, { done: false }) });
FORMS.date = ({ id, date }) => {
  const e = get(id);
  return { title: e ? 'Edit date' : 'Add a date', values: e || { type: 'birthday', yearly: true, date: date || today() }, fields: [{ key: 'title', label: 'What is it?', need: 'a name', req: 1, wide: 1, hint: 'Mom’s birthday' }, { key: 'date', label: 'Date', type: 'date', req: 1 }, { key: 'type', label: 'Kind', type: 'select', opts: [['birthday', 'Birthday'], ['holiday', 'Holiday'], ['other', 'Something else']] }, { key: 'yearly', label: 'Comes round every year', type: 'check' }], save: saver('date', e), del: e && (() => remove(id, e.title)) };
};
