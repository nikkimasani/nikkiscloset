import { store, connect, settings } from './store.js';
import { A, C, ui, drawView, openForm, openView, formState, toast } from './ui.js';
import { home } from './home.js';
import { books } from './books.js';
import { year } from './year.js';
import { recipes } from './recipes.js';
import { habits } from './habits.js';
import { moneyTab, quickAdd } from './money.js';
import { INKS } from './lib.js';

const TABS = { home: ['Home', home], books: ['Books', books], year: ['Year', year], recipes: ['Recipes', recipes], habits: ['Habits', habits], money: ['Money', moneyTab] };
const $ = id => document.getElementById(id), main = $('main');
let drawn = null, late = false;

$('tabs').innerHTML = Object.entries(TABS).map(([k, [n]]) => `<a href="#${k}">${n}</a>`).join('');
const typing = () => { const a = document.activeElement; return main.contains(a) && a.matches('input:not([type=search]),select') && a.dataset.dirty; };

function render() {
  $('note').textContent = store.note;
  if (!store.ready && !store.items.size) return;
  if (typing()) { late = true; return; }
  late = false;
  const [, view] = TABS[ui.tab], first = drawn !== ui.tab, act = document.activeElement, keep = main.contains(act) && !first ? key(act) : null, sel = keep && act.type === 'search' ? act.selectionStart : null;
  const scr = {}, quick = {}; if (!first) { main.querySelectorAll('[data-keep]').forEach(e => scr[e.dataset.keep] = e.scrollLeft); main.querySelectorAll('.quick input,.quick select,[data-add]').forEach(e => { if (e.matches('select') || e.value !== e.defaultValue) quick[e.id] = e.value; }); }
  document.documentElement.style.setProperty('--i', INKS[(settings().ink || new Date().getMonth() + 1) - 1]);
  main.innerHTML = view(); drawn = ui.tab; main.className = 't-' + ui.tab;
  charts();
  for (const id in quick) { const e = $(id); if (e && quick[id]) { const o = e.value; e.value = quick[id]; if (e.value !== quick[id]) e.value = o; } }
  main.querySelectorAll('[data-keep]').forEach(e => { if (e.dataset.keep in scr) e.scrollLeft = scr[e.dataset.keep]; });
  view.after?.(first);
  if (keep) { const e = [...main.querySelectorAll('button,input,select,a')].find(x => key(x) === keep); if (e) { e.focus({ preventScroll: true }); if (sel !== null) e.setSelectionRange(sel, sel); } }
  drawView();
  document.querySelectorAll('#tabs a').forEach(a => a.hash === '#' + ui.tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
}
const key = e => e.id || JSON.stringify([e.dataset.act, e.dataset.id, e.dataset.h, e.dataset.d, e.dataset.m, e.dataset.n, e.dataset.by, e.dataset.c]);
function charts() { const c = TABS[ui.tab][1].charts || {}; main.querySelectorAll('[data-chart]').forEach(e => { if (e.clientWidth) e.innerHTML = c[e.dataset.chart](e.clientWidth, e); }); }
let rw = main.clientWidth; new ResizeObserver(() => { if (main.clientWidth !== rw) { rw = main.clientWidth; charts(); } }).observe(main);
ui.render = render; store.onchange = render;

function route() { const t = location.hash.slice(1), old = ui.tab; ui.tab = TABS[t] ? t : 'home'; if (old !== ui.tab) { document.activeElement?.blur(); $('dlg').close(); render(); scrollTo(0, 0); } else render(); }
addEventListener('hashchange', route);

document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && A[b.dataset.act]?.(b.dataset, b) === true) render(); });
document.addEventListener('input', e => { const i = e.target; if (i.dataset.in) { if (C[i.dataset.in](i.value) === true) render(); } else if (i.dataset.ch) i.dataset.dirty = 1; });
document.addEventListener('change', e => { const i = e.target; if (!i.dataset.ch) return; delete i.dataset.dirty; if (C[i.dataset.ch](i.value, i.dataset) === true) render(); });
document.addEventListener('focusout', e => { delete e.target.dataset?.dirty; if (late) setTimeout(render); });
document.addEventListener('keydown', e => {
  const i = e.target; if (e.key !== 'Enter' || e.isComposing || !i.dataset) return;
  if (i.dataset.add) { const v = i.value.trim(); if (!v) return; e.preventDefault(); i.value = ''; const f = { task: 'addTask', mgoal: 'addMgoal', ygoal: 'addYgoal' }[i.dataset.add]; if (C[f](v, i.dataset) === false) i.value = v; }
  else if (i.dataset.ch && i.matches('input')) i.blur();
});
document.addEventListener('submit', e => { if (e.target.dataset.form === 'tx') { e.preventDefault(); quickAdd(e.target); } });

// One tooltip for every chart mark and book spine
const tip = $('tip');
const show = e => { const t = e.target.closest?.('[data-tip]'); if (!t) { tip.className = ''; return; } tip.textContent = t.dataset.tip; tip.className = 'on'; const w = tip.offsetWidth, r = t.getBoundingClientRect(), x = e.clientX ?? r.x + r.width / 2, y = e.clientY ?? r.y; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px'; tip.style.top = Math.max(8, y - tip.offsetHeight - 14) + 'px'; };
document.addEventListener('pointermove', show); document.addEventListener('pointerdown', show); addEventListener('scroll', () => tip.className = '', true);

function start(d) {
  if (d?.tab && TABS[d.tab] && !location.hash) ui.tab = d.tab; else if (TABS[location.hash.slice(1)]) ui.tab = location.hash.slice(1);
  if (d?.form || d?.view) { const old = store.onchange; store.onchange = () => { old(); if (store.ready) { store.onchange = old; try { if (d.view) openView(d.view.type, d.view.id); if (d.form) openForm(d.form.name, d.form.args, d.form.vals); } catch { } } }; }
  connect();
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ tab: ui.tab, view: ui.view, form: formState() }));
hot?.ready ? hot.ready(start) : start(hot?.data);
// A planner left open overnight moves on to the new day by itself.
let day = new Date().toDateString(); setInterval(() => { const n = new Date().toDateString(); if (n !== day) { day = n; render(); } }, 60000);
