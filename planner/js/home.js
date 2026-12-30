import { esc, num, pct, today, nice, bar, parse, MONTHS, DOW } from './lib.js';
import { all, settings, store, backup, restore, clearSamples, setSettings } from './store.js';
import { A, FORMS, head, btn, check, openForm, toast, ui } from './ui.js';
import { cover, progress } from './books.js';
import { taskRow, upcoming } from './year.js';
import { pic } from './recipes.js';
import { habitsOf, isOn, streak } from './habits.js';
import { budget, money } from './money.js';

const st = { r: 0 };
export function home() {
  const s = settings(), t = today(), d = parse(t), h = new Date().getHours(), ts = all('task').filter(x => x.date === t), late = all('task').filter(x => x.date < t && !x.done).length;
  const H = habitsOf('day'), hd = H.filter(x => isOn(x.id, t)).length, R = all('book').filter(b => b.status === 'reading'), b = budget(), rs = all('recipe').filter(r => r.course !== 'Drink'), r = rs[(st.r + d.getDate()) % (rs.length || 1)], up = upcoming(3);
  const away = x => { const n = Math.round((parse(x) - d) / 864e5); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`; };
  return head(`Good ${h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'}${s.name ? ', ' + esc(s.name) : ''}`, `${DOW[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`) + `${s.samples !== false ? `<div class="start"><p><b>You’re looking at examples.</b> Clear them, then use the buttons below to add your own.</p>${btn('clear', 'Clear the examples', {}, 'go')}</div>` : ''}
    <div class="adds" role="group" aria-label="Add something">${[['newTask', 'Task'], ['newTx', 'Money'], ['newBook', 'Book'], ['newHabit', 'Habit', { f: 'day' }], ['newRecipe', 'Recipe'], ['newDate', 'Birthday']].map(([a, t, x]) => btn(a, `<b aria-hidden="true">+</b> ${t}`, x)).join('')}</div>
    <div class="homeg">
    <section class="h-today"><div class="row"><h2>Today</h2><a href="#year">My year</a></div><ul class="list">${ts.map(taskRow).join('') || '<li class="empty">Nothing planned. Enjoy it, or add something.</li>'}</ul><input id="home-add" type="text" placeholder="Add a task, then press enter" aria-label="Add a task for today" data-add="task" data-d="${t}">${late ? `<p><small>${late} older ${late > 1 ? 'tasks are' : 'task is'} still open. ${btn('moveLate', `Move ${late > 1 ? 'them' : 'it'} to today`, {}, 'link')}</small></p>` : ''}</section>
    <section class="h-hab"><div class="row"><h2>Habits</h2><a href="#habits">All my habits</a></div><p class="big"><b>${hd}</b> of ${H.length} done today</p><ul class="list">${H.map(x => { const o = isOn(x.id, t), n = streak(x.id); return `<li class="${o ? 'ok' : ''}">${check('tick', o, x.name, { h: x.id, m: t.slice(0, 7), d: +t.slice(8) })}<span>${esc(x.name)}</span><small>${n ? n + (n > 1 ? ' days' : ' day') : ''}</small></li>`; }).join('') || '<li class="empty">Add your first habit in the Habits tab.</li>'}</ul></section>
    <section class="h-money"><div class="row"><h2>Left to spend</h2><a href="#money">My budget</a></div><p class="huge">${money(b.left)}</p>${bar(pct(b.out, b.roll + b.spent.income), 'fat')}<p>${money(b.out, 0)} spent of ${money(b.roll + b.spent.income, 0)} that came in</p></section>
    <section class="h-up"><div class="row"><h2>Coming up</h2><a href="#year">All dates</a></div><ul class="list dates">${up.map(({ e, d }) => `<li><time>${nice(d)}</time><span>${esc(e.title)}</span><small>${away(d)}</small></li>`).join('') || '<li class="empty">Add birthdays in the Year tab.</li>'}</ul></section>
    <section class="h-read"><div class="row"><h2>What I’m reading</h2><a href="#books">My shelves</a></div><div class="minis">${R.map(x => `<button type="button" class="mini" data-act="book" data-id="${esc(x.id)}">${cover(x)}<b>${esc(x.title)}</b>${bar(progress(x))}<span>${progress(x)}%, ${Math.max(0, num(x.pages) - num(x.page))} pages left</span></button>`).join('') || '<p class="empty">Start a book from the Books tab.</p>'}</div></section>
    <section class="h-rec"><div class="row"><h2>Make this tonight</h2>${btn('shuffle', 'Another idea', {}, 'link')}</div>${r ? `<button type="button" class="bare" data-act="recipe" data-id="${esc(r.id)}">${pic(r)}<h3>${esc(r.title)}</h3><p>${num(r.prep) + num(r.cook)} min, ${num(r.protein)}g protein</p></button>` : '<p class="empty">Add a recipe and it will turn up here.</p>'}</section></div>
    <footer class="foot">${btn('name', s.name ? 'Change my name' : 'Add my name', {}, 'soft')}${btn('backup', 'Download a backup', {}, 'soft')}${btn('restore', 'Restore a backup', {}, 'soft')}<input type="file" id="bk-file" accept=".json,application/json" hidden></footer>`;
}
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
