import { esc, num, pct, today, nice, parse, bar, icon, MONTHS } from './lib.js';
import { all, settings, backup, restore, clearSamples, setSettings } from './store.js';
import { A, FORMS, page, at, group, addLine, btn, check, openForm, toast } from './ui.js';
import { cover, progress } from './books.js';
import { taskRow, upcoming } from './year.js';
import { thumb } from './recipes.js';
import { habitsOf, isOn, streak } from './habits.js';
import { budget, money } from './money.js';

const st = { r: 0 }, DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const more = (t, l) => `<a href="#${t}">${l}</a>`;
export function home() {
  const s = settings(), t = today(), d = parse(t), ts = all('task').filter(x => x.date === t), late = all('task').filter(x => x.date < t && !x.done).length;
  const H = habitsOf('day'), R = all('book').filter(b => b.status === 'reading'), b = budget(), rs = all('recipe').filter(r => r.course !== 'Drink'), r = rs[(st.r + d.getDate()) % (rs.length || 1)], had = b.roll + b.spent.income;
  const away = x => { const n = Math.round((parse(x) - d) / 864e5); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `${n} days`; };
  const h = new Date().getHours(), open = ts.filter(x => !x.done).length;
  return page(`Good ${h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'}${s.name ? `, ${esc(s.name)}` : ''}`, { room: 'hall', sub: open ? `${open} ${open === 1 ? 'thing' : 'things'} to do today` : 'Nothing left to do today', scene: `<div class="mirror" style="${at(38, 24, 24, 26)}"><span>${DAYS[d.getDay()]}</span><b>${d.getDate()}</b><span>${MONTHS[d.getMonth()]}</span></div>` }) + `
  ${s.samples !== false ? `<div class="card eg"><p>Everything here is an example, so you can look around.</p>${btn('clear', 'Start with my own', {}, 'pill')}</div>` : ''}
  <div class="cols"><div>
    ${group('To do', `<ul class="rows">${ts.map(taskRow).join('')}${addLine('home-add', 'task', 'Add a task', `data-d="${t}"`)}</ul>`, { cls: 'h-today', right: more('year', 'The study'), foot: late ? `${late} older ${late > 1 ? 'tasks' : 'task'} not done. ${btn('moveLate', 'Move to today', {}, 'link')}` : '' })}
    ${group('Habits', H.length ? `<ul class="rows">${H.map(x => { const o = isOn(x.id, t), n = streak(x.id); return `<li>${check('tick', o, x.name, { h: x.id, m: t.slice(0, 7), d: +t.slice(8) })}<span>${esc(x.name)}</span><em>${n > 1 ? n + ' day streak' : ''}</em></li>`; }).join('')}</ul>` : `<div class="blank"><p>What do you want to do every day?</p>${btn('newHabit', 'Add a habit', { f: 'day' }, 'pill')}</div>`, { cls: 'h-hab', right: more('habits', 'See all') })}
  </div><div>
    ${group('Left to spend', `<div class="pad"><p class="huge">${money(b.left)}</p>${bar(pct(b.out, had), 'green')}<p class="sub">${money(b.out, 0)} spent of ${money(had, 0)}</p>${btn('newTx', 'Add spending', {}, 'pill')}</div>`, { cls: 'h-money', right: more('money', 'See all') })}
    ${group('Reading', R.length ? `<ul class="rows">${R.map(x => `<li><button type="button" class="tap" data-act="book" data-id="${esc(x.id)}">${cover(x)}<span><b>${esc(x.title)}</b><small>${esc(x.author)}</small>${bar(progress(x))}</span><em>${progress(x)}%</em></button></li>`).join('')}</ul>` : `<div class="blank"><p>What are you reading?</p>${btn('newBook', 'Add a book', {}, 'pill')}</div>`, { right: more('books', 'See all') })}
    ${r ? group('Dinner idea', `<ul class="rows"><li><button type="button" class="tap" data-act="recipe" data-id="${esc(r.id)}">${thumb(r)}<span><b>${esc(r.title)}</b><small>${num(r.prep) + num(r.cook)} min, ${num(r.protein)}g protein</small></span>${icon('next')}</button></li></ul>`, { right: btn('shuffle', 'Another', {}, 'link') }) : ''}
    ${group('Coming up', `<ul class="rows">${upcoming(3).map(({ e, d: x }) => `<li><span>${esc(e.title)}<small>${nice(x)}</small></span><em>${away(x)}</em></li>`).join('') || `<li><span class="sub">No birthdays yet</span>${btn('newDate', 'Add', {}, 'link')}</li>`}</ul>`)}
  </div></div>
  ${group('Settings', `<ul class="rows"><li>${btn('name', `<span>My name</span><em>${esc(s.name) || 'Add'}</em>`, {}, 'tap')}</li><li>${btn('backup', '<span>Download a backup</span>', {}, 'tap')}</li><li>${btn('restore', '<span>Restore a backup</span>', {}, 'tap')}</li></ul><input type="file" id="bk-file" accept=".json,application/json" hidden>`)}`;
}
A.shuffle = () => { st.r++; return true; };
A.moveLate = async () => { const t = today(), { put } = await import('./store.js'), old = all('task').filter(x => x.date < t && !x.done); if (put(...old.map(x => ({ ...x, date: t })))) toast(`Moved ${old.length} to today`, () => put(...old)); };
A.name = () => openForm('name'); A.clear = () => openForm('clear');
FORMS.name = () => ({ title: 'What should I call you?', values: { name: settings().name }, fields: [{ key: 'name', label: 'First name', wide: 1 }], save: o => setSettings(o) });
FORMS.clear = () => ({ title: 'Start with your own?', intro: 'This empties the planner so it’s all yours. Anything you added, or edited and saved, stays. Ticks and star ratings on the examples go with them. This can’t be undone.', action: 'Clear', values: {}, fields: [], save: () => { clearSamples(); toast('All clear. It’s yours now.'); } });
A.backup = async () => {
  const data = backup(), filename = `all-of-it-${today()}.json`;
  if (window.claude?.use) { const dl = await window.claude.use('downloads').catch(() => null); if (dl) { try { await dl.save({ filename, data }); toast('Backup saved'); } catch { toast('The backup wasn’t saved'); } return; } return toast('Downloads aren’t available in this view'); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
A.restore = () => { const f = document.getElementById('bk-file'); f.onchange = async () => { const x = f.files[0]; if (!x) return; try { toast(`Restored ${restore(await x.text())} entries`); } catch { toast('That file isn’t a backup from this planner'); } }; f.click(); };
