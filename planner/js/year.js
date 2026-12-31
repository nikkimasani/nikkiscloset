import { esc, pad, num, today, daysIn, parse, nice, uid, icon, shiftMonth, inYear, nextDate, MCOL, MONTHS, DOW } from './lib.js';
import { all, get, put, settings } from './store.js';
import { A, C, FORMS, page, at, segs, group, addLine, stepper, btn, check, select, openForm, remove, saver } from './ui.js';

const st = { v: 'month', m: today().slice(0, 7), d: today() };
export const taskRow = t => `<li class="${t.done ? 'done' : ''}">${check('task', t.done, t.text, { id: t.id })}<button type="button" class="tap" data-act="editTask" data-id="${esc(t.id)}"><span>${esc(t.text)}</span></button></li>`;
export const upcoming = (n = 5) => all('date').map(e => ({ e, d: nextDate(e, today()) })).filter(x => x.d).sort((a, b) => a.d < b.d ? -1 : 1).slice(0, n);
const goalRow = g => `<li class="${g.done ? 'done' : ''}">${check('goal', g.done, g.text, { id: g.id })}<span>${esc(g.text)}</span><button type="button" class="xs" data-act="delGoal" data-id="${esc(g.id)}" aria-label="Delete ${esc(g.text)}">${icon('close')}</button></li>`;

export function year() {
  const y = +st.m.slice(0, 4), now = today(), ws = num(settings().weekStart), tasks = {}, dates = {};
  all('task').forEach(t => { (tasks[t.date] ||= []).push(t); });
  const evs = all('date').map(e => ({ e, d: inYear(e, y) })).filter(x => x.d).sort((a, b) => a.d < b.d ? -1 : 1); evs.forEach(x => (dates[x.d] ||= []).push(x.e));
  const wall = MONTHS.map((m, i) => { const k = `${y}-${pad(i + 1)}`, T = Object.keys(tasks).filter(d => d.startsWith(k)).flatMap(d => tasks[d]), left = T.filter(t => !t.done).length, ev = evs.filter(x => x.d.startsWith(k)).length;
    return `<button type="button" class="fr ${k === now.slice(0, 7) ? 'lit' : ''} ${st.v === 'month' && k === st.m ? 'on' : ''}" style="${at(7.4 + (i % 3) * 30.6, 19.5 + Math.floor(i / 3) * 10.93, 24, 7.6)}" data-act="toMonth" data-m="${k}" aria-label="Open ${m} ${y}"><b>${m}</b><span>${left ? `${left} to do` : T.length ? 'All done' : ''}${ev ? `<i>${ev} ${ev > 1 ? 'dates' : 'date'}</i>` : ''}</span></button>`; }).join('');
  const top = page('The study', { room: 'study', sub: String(y), scene: wall, add: st.v === 'dates' ? ['newDate', 'Add a birthday or date'] : ['newTask', 'Add a task'], seg: segs('calTab', [['month', 'Month'], ['year', 'Year'], ['dates', 'Birthdays']], st.v, 'Calendar') });
  const grid = (k, big) => { const n = daysIn(k), off = (parse(k + '-01').getDay() - ws + 7) % 7;
    return `<div class="g ${big ? 'big' : ''}">${Array.from({ length: 7 }, (_, i) => `<i>${DOW[(i + ws) % 7][0]}</i>`).join('')}${'<span></span>'.repeat(off)}${Array.from({ length: n }, (_, d) => {
      const s = `${k}-${pad(d + 1)}`, ev = dates[s], ts = tasks[s], c = `${s === now ? 'now' : ''} ${big && s === st.d ? 'sel' : ''}`;
      return big ? `<button type="button" class="${c}" data-act="day" data-d="${s}" aria-pressed="${s === st.d}" aria-label="${nice(s)}${ev ? ', ' + esc(ev.map(e => e.title).join(', ')) : ''}${ts ? `, ${ts.length} to do` : ''}"><b>${d + 1}</b><u>${ev ? '<i class="ev"></i>' : ''}${ts ? '<i></i>' : ''}</u></button>` : `<span class="${c} ${ev ? 'ev' : ''}">${d + 1}</span>`;
    }).join('')}</div>`; };
  if (st.v === 'month') {
    const k = st.m, i = +k.slice(5) - 1, sel = st.d.startsWith(k) ? st.d : k + '-01', d = parse(sel), mt = Object.keys(tasks).filter(x => x.startsWith(k)).sort().flatMap(x => tasks[x]), dn = mt.filter(t => t.done).length, mg = all('mgoal').filter(g => g.month === k), rest = mt.filter(t => t.date !== sel);
    return top + `<div class="cols" style="--m:${MCOL[i]}"><div>${group('', `<div class="pad">${stepper('mo', `${MONTHS[i]} ${y}`)}${grid(k, 1)}</div>`)}
      ${group(`${DOW[d.getDay()]}, ${nice(sel)}`, `<ul class="rows">${(dates[sel] || []).map(e => `<li><button type="button" class="tap" data-act="editDate" data-id="${esc(e.id)}"><span class="evt">${esc(e.title)}</span></button></li>`).join('')}${(tasks[sel] || []).map(taskRow).join('')}${addLine('day-add', 'task', 'Add a task', `data-d="${sel}"`)}</ul>`, { cls: 'day' })}</div>
      <div>${group(`My focus for ${MONTHS[i]}`, `<ul class="rows"><li><input id="focus-${k}" class="plainin" type="text" value="${esc(get(`focus-${k}`)?.text ?? get(`s-focus-${k}`)?.text ?? '')}" placeholder="What matters this month?" aria-label="Focus for ${MONTHS[i]}" data-ch="focus" data-m="${k}"></li></ul>`)}
      ${group('Goals this month', `<ul class="rows">${mg.map(goalRow).join('')}${addLine('mg-' + k, 'mgoal', 'Add a goal', `data-m="${k}"`)}</ul>`)}
      ${rest.length ? group('The rest of the month', `<ul class="rows">${rest.map(t => taskRow(t).replace('</span></button>', `</span><em>${nice(t.date)}</em></button>`)).join('')}</ul>`, { right: `<span class="sub">${dn} of ${mt.length} done</span>` }) : ''}</div></div>`;
  }
  if (st.v === 'year') {
    const goals = all('ygoal').filter(g => +g.year === y), gd = goals.filter(g => g.done).length, days = daysIn(`${y}-02`) === 29 ? 366 : 365, gone = now < `${y}-01-01` ? 0 : now > `${y}-12-31` ? days : Math.round((parse(now) - new Date(y, 0, 1)) / 864e5) + 1;
    return top + `${group('', `<div class="pad">${stepper('mo', y, 12)}<div class="cals">${MONTHS.map((m, i) => `<button type="button" class="cal" style="--m:${MCOL[i]}" data-act="toMonth" data-m="${y}-${pad(i + 1)}" aria-label="Open ${m}"><b>${m}</b>${grid(`${y}-${pad(i + 1)}`)}</button>`).join('')}</div></div>`, { foot: `${gone} of ${days} days gone. Coloured days are birthdays and holidays.` })}
      ${group(`My goals for ${y}`, `<ul class="rows">${goals.map(goalRow).join('')}${addLine('yg-add', 'ygoal', 'Add a goal')}</ul>`, { right: goals.length ? `<span class="sub">${gd} of ${goals.length} done</span>` : '' })}`;
  }
  return top + group('', `<ul class="rows">${evs.map(({ e, d }) => `<li><button type="button" class="tap" data-act="editDate" data-id="${esc(e.id)}"><time style="color:${MCOL[+d.slice(5, 7) - 1]}"><b>${+d.slice(8)}</b>${MONTHS[+d.slice(5, 7) - 1].slice(0, 3)}</time><span>${esc(e.title)}<small>${e.type === 'birthday' ? 'Birthday' : e.type === 'holiday' ? 'Holiday' : ''}</small></span>${icon('next')}</button></li>`).join('') || `<li class="sub">Add a birthday so you don’t forget it.</li>`}</ul>`) + group('', `<div class="pad">${select('wk', [[0, 'Sunday'], [1, 'Monday']], ws, 'Weeks start on', 'weekStart')}</div>`);
}
A.calTab = d => { st.v = d.v; return true; };
A.toMonth = d => { st.v = 'month'; st.m = d.m; return true; };
A.mo = d => { st.m = shiftMonth(st.m, +d.n); return true; };
A.day = d => { st.d = d.d; st.m = d.d.slice(0, 7); return true; };
A.task = d => { const t = get(d.id); put({ ...t, done: !t.done }); }; A.goal = A.task;
A.delGoal = d => remove(d.id, 'the goal');
A.newDate = () => openForm('date', {}); A.editDate = d => openForm('date', { id: d.id });
A.newTask = () => openForm('task', { d: st.v === 'month' && st.d.startsWith(st.m) ? st.d : today() }); A.editTask = d => openForm('task', { id: d.id });
C.focus = (v, d) => { const s = get(`s-focus-${d.m}`); put({ id: s ? s.id : `focus-${d.m}`, k: 'focus', month: d.m, text: v.trim(), mine: true }); };
C.addTask = (text, d) => put({ id: uid(), k: 'task', date: d.d, text, done: false });
C.addMgoal = (text, d) => put({ id: uid(), k: 'mgoal', month: d.m, text, done: false });
C.addYgoal = text => put({ id: uid(), k: 'ygoal', year: st.m.slice(0, 4), text, done: false });
FORMS.task = ({ id, d }) => { const t = get(id); return { title: t ? 'Edit task' : 'New task', values: t || { date: d }, fields: [{ key: 'text', label: 'Task', need: 'a task', req: 1, wide: 1 }, { key: 'date', label: 'Day', type: 'date', req: 1 }], save: saver('task', t, t ? {} : { done: false }), del: t && (() => remove(id, 'the task')) }; };
FORMS.date = ({ id, date }) => {
  const e = get(id);
  return { title: e ? 'Edit date' : 'New date', values: e || { type: 'birthday', yearly: true, date: date || today() }, fields: [{ key: 'title', label: 'What is it?', need: 'a name', req: 1, wide: 1, hint: 'Mom’s birthday' }, { key: 'date', label: 'Date', type: 'date', req: 1 }, { key: 'type', label: 'Kind', type: 'select', opts: [['birthday', 'Birthday'], ['holiday', 'Holiday'], ['other', 'Something else']] }, { key: 'yearly', label: 'Comes round every year', type: 'check' }], save: saver('date', e), del: e && (() => remove(id, e.title)) };
};
