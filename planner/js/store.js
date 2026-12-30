// One JSON document per entry. On claude.ai entries live in the viewer's private part of the
// page's database; opened anywhere else they live in this browser.
import { samples, isSample } from './samples.js';
import { today } from './lib.js';

const KEY = 'all-of-it';
export const store = { mode: 'loading', ready: false, note: '', items: new Map(), assets: null, onchange() { }, onerror() { } };
let saved = new Map(), pending = new Map(), busy = new Set(), col = null, timer;

function rebuild() {
  const cur = new Map(saved);
  for (const [id, d] of pending) d ? cur.set(id, d) : cur.delete(id);
  const m = new Map();
  if (cur.get('settings')?.samples !== false) for (const s of samples(today())) m.set(s.id, s);
  for (const [id, d] of cur) d.k === 'gone' ? m.delete(id) : m.set(id, d);
  store.items = m; store.onchange();
}
export const all = k => [...store.items.values()].filter(d => d.k === k);
export const get = id => store.items.get(id);
export const settings = () => ({ name: '', currency: 'USD', weekStart: 0, startDay: 1, bookGoals: {}, ...get('settings') });
export const setSettings = o => put({ ...settings(), ...o, id: 'settings', k: 'settings' });

export function put(...docs) {
  if (!store.ready) { store.onerror('Still loading your entries. Try again in a moment.'); return false; }
  for (const d of docs) pending.set(d.id, JSON.parse(JSON.stringify(d)));
  flush(docs.map(d => d.id)); rebuild(); return true;
}
export function del(...ids) {
  if (!store.ready) { store.onerror('Still loading your entries. Try again in a moment.'); return false; }
  const on = settings().samples !== false;
  for (const id of ids) pending.set(id, on && isSample(id) ? { id, k: 'gone' } : null);
  flush(ids); rebuild(); return true;
}
function flush(ids) {
  if (store.mode === 'local') {
    const next = new Map(saved);
    for (const [id, d] of pending) d ? next.set(id, d) : next.delete(id);
    pending.clear();
    try { localStorage.setItem(KEY, JSON.stringify([...next.values()])); }
    catch { store.onerror('This browser has no room left to save. Use a smaller photo or download a backup.'); return; }
    saved = next; return;
  }
  ids.forEach(write);
}
// One write at a time per entry; a newer edit made meanwhile goes out next.
async function write(id) {
  if (busy.has(id)) return; busy.add(id);
  while (pending.has(id)) {
    const d = pending.get(id), ref = col.doc(id), go = () => d ? ref.set(d) : ref.delete();
    try {
      try { await go(); } catch (e) { if (e?.code !== 'unavailable') throw e; await new Promise(r => setTimeout(r, 600 + Math.random() * 900)); await go(); }
      if (pending.get(id) === d) { d ? saved.set(id, d) : saved.delete(id); pending.delete(id); }
    } catch (e) {
      pending.delete(id); rebuild();
      store.onerror(e?.code === 'quota_exceeded' ? 'Your planner storage is full. Delete old entries to save new ones.' : 'That change couldn’t be saved. Check your connection and try again.');
    }
  }
  busy.delete(id);
}
function local(note) {
  clearTimeout(timer);
  store.mode = 'local'; store.note = note; saved = new Map();
  try { for (const d of JSON.parse(localStorage.getItem(KEY) || '[]')) if (d?.id) saved.set(d.id, d); } catch { store.note = 'This browser is blocking storage, so changes won’t be kept after you close the page.'; }
  store.ready = true; rebuild();
}
export async function connect() {
  const c = window.claude;
  if (!c?.use) return local('Saved in this browser only.');
  const slow = () => { store.note = 'Can’t reach your saved entries yet. Still trying.'; store.onchange(); };
  timer = setTimeout(slow, 10000);
  c.use('assets').then(a => { store.assets = a; }).catch(() => { });
  let db, id;
  try { const [d, u] = await Promise.all([c.use('db'), c.use('user')]); db = d; id = await u?.id(); } catch { }
  if (!db || !id) return local('Saved in this browser only. Sign in to Claude to keep entries across devices.');
  store.mode = 'cloud'; col = db.collection('data/users/' + id);
  col.onSnapshot(s => {
    saved = new Map(s.docs.map(d => [d.id, { ...d.data(), id: d.id }]));
    if (!s.metadata.fromCache) { clearTimeout(timer); store.ready = true; store.note = ''; }
    if (store.ready || saved.size) rebuild();
  }, () => { clearTimeout(timer); store.ready = false; store.note = 'The connection to your entries was lost. Reload the page to carry on.'; rebuild(); });
}
export function clearSamples() {
  // An example someone rewrote in a form is theirs now, so it stays.
  const orig = new Map(samples(today()).map(d => [d.id, d])), name = d => d.title ?? d.name ?? d.text ?? d.amount;
  const yours = d => d && d.k !== 'gone' && (d.mine || (orig.has(d.id) && d.k !== 'tick' && name(d) !== name(orig.get(d.id))));
  const mine = [...new Set([...saved.keys(), ...pending.keys()])].filter(id => isSample(id) && !yours(pending.get(id) || saved.get(id)));
  // Spending you logged under an example category keeps that category, as your own.
  const own = all('tx').filter(t => (!isSample(t.id) || yours(t)) && isSample(t.cat) && !yours(get(t.cat))), cats = [...new Set(own.map(t => t.cat))].map(get).filter(Boolean);
  if (own.length) put(...cats.map(c => ({ ...c, id: 'my' + c.id })), ...own.map(t => ({ ...t, cat: 'my' + t.cat })));
  if (setSettings({ samples: false }) && mine.length) del(...new Set(mine));
}
export const backup = () => JSON.stringify({ app: KEY, version: 1, items: [...store.items.values()].filter(d => settings().samples === false || !isSample(d.id) || saved.has(d.id)) }, null, 1);
const KINDS = ['book', 'date', 'ygoal', 'mgoal', 'focus', 'task', 'recipe', 'habit', 'tick', 'cat', 'tx', 'roll', 'settings'];
export function restore(text) {
  const j = JSON.parse(text);
  if (j.app !== KEY || !Array.isArray(j.items)) throw new Error('not a backup');
  const ok = j.items.filter(d => d && KINDS.includes(d.k) && /^[\w-]{1,80}$/.test(d.id));
  if (ok.length) put(...ok);
  return ok.length;
}
