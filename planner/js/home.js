import { esc, num, today, nice, addDays, parse, moon, weekNo, INKNAMES, MONTHS } from './lib.js';
import { all, settings, store, backup, restore, clearSamples, setSettings } from './store.js';
import { A, C, FORMS, btn, check, select, openForm, toast } from './ui.js';
import { flat } from './books.js';
import { taskRow, upcoming } from './year.js';
import { habitsOf, isOn } from './habits.js';
import { budget, money, txForm, txLine } from './money.js';

const st = { r: 0 };
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export function home() {
  const s = settings(), t = today(), d = parse(t), ts = all('task').filter(x => x.date === t), late = all('task').filter(x => x.date < t && !x.done).length;
  const H = habitsOf('day'), hd = H.filter(x => isOn(x.id, t)).length, R = all('book').filter(b => b.status === 'reading'), b = budget(), rs = all('recipe').filter(r => r.course !== 'Drink'), r = rs[(st.r + d.getDate()) % (rs.length || 1)];
  const away = x => { const n = Math.round((parse(x) - d) / 864e5); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`; }, wk = [6, 5, 4, 3, 2, 1].map(n => addDays(t, -n)), [m, mn] = moon(t), max = Math.max(1, ...R.map(x => num(x.pages)));
  const recent = b.tx.filter(x => x.date <= t).sort((x, y) => x.date < y.date ? 1 : -1).slice(0, 3), left = Math.round((new Date(d.getFullYear(), 11, 31) - d) / 864e5);
  return `${s.samples !== false ? `<p class="eg">These pages are filled in with examples. ${btn('clear', 'Clear them and start mine', {}, 'soft')}</p>` : ''}
  <div class="diary"><div class="pageL"><header class="date"><h1><span class="sr">${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} </span>${d.getDate()}</h1><div><b>${DAYS[d.getDay()]}</b><p>${MONTHS[d.getMonth()]} ${d.getFullYear()}</p><p>${s.name ? esc(s.name) + '’s day. ' : ''}Week ${weekNo(t)}, ${left} ${left === 1 ? 'day' : 'days'} left this year</p><p class="mn">${m}${mn}</p></div></header>
    <section class="h-today"><h2>To do</h2><ul class="lines">${ts.map(taskRow).join('')}<li class="write"><span class="box" aria-hidden="true"></span><input id="home-add" type="text" placeholder="Write the next thing here" aria-label="Add a task for today" data-add="task" data-d="${t}" autocomplete="off"></li>${'<li aria-hidden="true"></li>'.repeat(Math.max(0, 4 - ts.length))}</ul>${late ? `<p class="key">${late} older ${late > 1 ? 'tasks are' : 'task is'} still open. ${btn('moveLate', `Move ${late > 1 ? 'them' : 'it'} to today`, {}, 'soft')}</p>` : ''}</section>
    <section class="h-hab"><div class="row"><h2>Habits</h2><p class="big">${hd} of ${H.length} today</p></div><ul class="lines">${H.map(x => `<li><span class="hn">${esc(x.name)}</span><span class="wk7" aria-hidden="true">${wk.map(q => `<i class="${isOn(x.id, q) ? 'on' : ''}" data-tip="${nice(q)}"></i>`).join('')}</span>${check('tick', isOn(x.id, t), x.name + ' today', { h: x.id, m: t.slice(0, 7), d: +t.slice(8) })}</li>`).join('')}</ul>${btn('newHabit', 'Add a habit', { f: 'day' }, 'soft')}</section>
    <section class="h-rec"><h2>Dinner idea</h2>${r ? `<button type="button" class="line" data-act="recipe" data-id="${esc(r.id)}"><span>${esc(r.title)}</span><em>${num(r.prep) + num(r.cook)} minutes</em></button>${btn('shuffle', 'Something else', {}, 'soft')}` : btn('newRecipe', 'Add a recipe', {}, 'soft')}</section></div>
  <div class="pageR"><section class="h-money"><div class="row"><h2>Left to spend</h2></div><p class="huge">${money(b.left)}</p>${txForm(t)}<ul class="lines">${recent.map(txLine).join('')}</ul></section>
    <section class="h-read"><h2>Reading</h2>${R.length ? `<div class="stack">${R.map(x => flat(x, max)).join('')}</div>` : '<p class="empty">Nothing on the go.</p>'}${btn('newBook', 'Add a book', {}, 'soft')}</section>
    <section class="h-up"><h2>Coming up</h2><ul class="lines">${upcoming(3).map(({ e, d: x }) => `<li><time>${nice(x)}</time><span>${esc(e.title)}</span><em>${away(x)}</em></li>`).join('')}</ul>${btn('newDate', 'Add a birthday or date', {}, 'soft')}</section></div></div>
    <footer class="foot">${select('ink', [['', 'Changes each month'], ...INKNAMES.map((n, i) => [i + 1, n])], s.ink || '', 'Ink', 'ink')}${btn('name', s.name ? 'Change my name' : 'Put my name in it', {}, 'soft')}${btn('backup', 'Download a backup', {}, 'soft')}${btn('restore', 'Restore a backup', {}, 'soft')}<input type="file" id="bk-file" accept=".json,application/json" hidden></footer>`;
}
C.ink = v => setSettings({ ink: +v || 0 });
A.shuffle = () => { st.r++; return true; };
A.moveLate = async () => { const t = today(), { put } = await import('./store.js'), old = all('task').filter(x => x.date < t && !x.done); if (put(...old.map(x => ({ ...x, date: t })))) toast(`Moved ${old.length} to today`, () => put(...old)); };
A.name = () => openForm('name'); A.clear = () => openForm('clear');
FORMS.name = () => ({ title: 'What should I call you?', values: { name: settings().name }, fields: [{ key: 'name', label: 'First name', wide: 1 }], save: o => setSettings(o) });
FORMS.clear = () => ({ title: 'Clear the examples?', intro: 'This empties the planner so it’s all yours. Anything you added, or edited and saved, stays. Ticks and star ratings on the examples go with them. This can’t be undone.', action: 'Clear the examples', values: {}, fields: [], save: () => { clearSamples(); toast('All clear. It’s yours now.'); } });
A.backup = async () => {
  const data = backup(), filename = `all-of-it-${today()}.json`;
  if (window.claude?.use) { const dl = await window.claude.use('downloads').catch(() => null); if (dl) { try { await dl.save({ filename, data }); toast('Backup saved'); } catch { toast('The backup wasn’t saved'); } return; } return toast('Downloads aren’t available in this view'); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
A.restore = () => { const f = document.getElementById('bk-file'); f.onchange = async () => { const x = f.files[0]; if (!x) return; try { toast(`Restored ${restore(await x.text())} entries`); } catch { toast('That file isn’t a backup from this planner'); } }; f.click(); };
