// Actions, dialogs and forms. Buttons carry data-act="name", inputs that save carry data-ch="name".
import { esc, uid, icon } from './lib.js';
import { store, put, del, get } from './store.js';

export const A = {}, C = {}, FORMS = {}, VIEWS = {};
const $ = id => document.getElementById(id);
export const ui = { tab: 'home', view: null, form: null, render() { } };

let tt;
export function toast(msg, undo) {
  const t = $('toast'); clearTimeout(tt);
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Undo</button>' : ''}`;
  if (undo) t.firstElementChild.nextElementSibling.onclick = () => { undo(); t.className = ''; };
  if (t.showPopover) { t.popover = 'manual'; if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); } // above any open dialog
  t.className = 'on'; tt = setTimeout(() => t.className = '', undo ? 7000 : 4000);
}
store.onerror = m => toast(m);
export function remove(ids, label) {
  const old = [ids].flat().map(get).filter(Boolean);
  if (del(...old.map(d => d.id))) toast(`Deleted ${label}`, () => put(...old));
}

// Every tab is a room. `scene` is what stands in it; the lists follow underneath.
export const page = (title, { room, sub = '', scene = '', add, seg = '' } = {}) => `<div class="room r-${room}"><div class="pic"><img src="rooms/${room}.jpg" alt="" width="760" height="1352">${scene}</div><header><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</header></div>
  ${seg || add ? `<div class="bar2">${seg}${add ? `<button type="button" class="plus" data-act="${add[0]}"${Object.entries(add[2] || {}).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')} aria-label="${esc(add[1])}">${icon('plus')}</button>` : ''}</div>` : ''}`;
export const at = (x, y, w, h) => `left:${x}%;top:${y}%;width:${w}%;height:${h}%`;
export const segs = (act, opts, cur, label) => `<div class="seg" role="group" aria-label="${label}">${opts.map(([k, t]) => `<button type="button" aria-pressed="${k === cur}" data-act="${act}" data-v="${esc(k)}">${esc(t)}</button>`).join('')}</div>`;
// A titled white group of rows, as in a phone's settings.
export const group = (title, body, { right = '', foot = '', cls = '' } = {}) => `<section class="${cls}">${title ? `<div class="gh"><h2>${title}</h2>${right}</div>` : ''}<div class="card">${body}</div>${foot ? `<p class="foot">${foot}</p>` : ''}</section>`;
export const addLine = (id, add, label, data = '') => `<li class="write">${icon('plus')}<input id="${id}" type="text" placeholder="${label}" aria-label="${label}" data-add="${add}" ${data} autocomplete="off" enterkeyhint="done"></li>`;
export const stepper = (act, label, n = 1) => `<div class="step"><button type="button" data-act="${act}" data-n="${-n}" aria-label="Previous">${icon('prev')}</button><b>${label}</b><button type="button" data-act="${act}" data-n="${n}" aria-label="Next">${icon('next')}</button></div>`;
export const btn = (act, label, data = {}, cls = '') => `<button type="button" class="${cls}" data-act="${act}"${Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')}>${label}</button>`;
export const check = (act, on, label, data = {}) => `<button type="button" role="checkbox" aria-checked="${!!on}" aria-label="${esc(label)}" class="box" data-act="${act}"${Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')}></button>`;
export const select = (id, opts, val, label, ch) => `<label class="sel"><span>${label}</span><select id="${id}" data-ch="${ch}">${opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${String(v) === String(val) ? ' selected' : ''}>${esc(t)}</option>`; }).join('')}</select></label>`;

// Read-only dialogs that stay in step with the data (a book, a recipe, a day).
export function openView(type, id) { ui.view = { type, id }; drawView(); const d = $('dlg'); if (!d.open) d.showModal(); d.scrollTop = 0; }
export function drawView() {
  const d = $('dlg'); if (!ui.view) return;
  const html = VIEWS[ui.view.type]?.(ui.view.id);
  if (!html) return d.close();
  const f = d.contains(document.activeElement) && document.activeElement.id, typed = f && $(f).matches('input[type=text]') ? $(f).value : null;
  d.innerHTML = `<div class="sheet ${ui.view.type}"><button type="button" class="x" data-act="closeView" aria-label="Close">${icon('close')}</button>${html}</div>`;
  if (f && $(f)) { $(f).focus(); if (typed !== null) $(f).value = typed; }
}
A.closeView = () => $('dlg').close();
$('dlg').addEventListener('close', () => { ui.view = null; });
$('dlg').addEventListener('click', e => e.target.id === 'dlg' && e.target.close());

// Forms. FORMS.name(args) returns {title, fields, values, save, del}.
export const src = p => !p ? '' : p.startsWith('a:') ? '/_blob/' + encodeURIComponent(p.slice(2)) : p.startsWith('data:image/') ? p : '';
export function openForm(name, args = {}, vals) {
  const F = FORMS[name](args); ui.form = { name, args, photo: vals?.photo ?? F.values?.photo ?? '' };
  const v = { ...F.values, ...vals }, d = $('frm');
  d.innerHTML = `<form class="sheet form" novalidate><div class="bar3"><button type="button" class="link" id="f-no">Cancel</button><h2>${esc(F.title)}</h2><button class="link go">${esc(F.action || 'Save')}</button></div>${F.intro ? `<p>${esc(F.intro)}</p>` : ''}<div class="fields card">${F.fields.map(f => field(f, v[f.key])).join('')}</div><p class="err" role="alert"></p>
    ${F.del ? '<button type="button" class="card del" id="f-del">Delete</button>' : ''}</form>`;
  const form = d.firstElementChild, err = form.querySelector('.err');
  $('f-no').onclick = () => d.close();
  if (F.del) $('f-del').onclick = () => { d.close(); F.del(); };
  form.onsubmit = e => {
    e.preventDefault(); const o = read(F, form);
    for (const f of F.fields) if (f.req && !o[f.key] && o[f.key] !== 0) { err.textContent = `Add ${f.need || 'a ' + f.label.toLowerCase()} to save this.`; $('f-' + f.key).focus(); return; }
    if (F.save(o) !== false) d.close();
  };
  const file = form.querySelector('input[type=file]');
  if (file) file.onchange = async () => {
    if (!file.files[0]) return; const b = form.querySelector('button.go'); b.disabled = true; err.textContent = 'Adding your photo…';
    try { ui.form.photo = await keepPhoto(file.files[0]); err.textContent = ''; showPhoto(); } catch (x) { err.textContent = x.message; }
    b.disabled = false;
  };
  const showPhoto = () => { const i = form.querySelector('.photo img'); if (i) { i.src = src(ui.form.photo); i.hidden = !ui.form.photo; } };
  showPhoto(); if (!d.open) d.showModal();
}
$('frm').addEventListener('close', () => { ui.form = null; });
function read(F, form) {
  const o = {};
  for (const f of F.fields) {
    const el = form.querySelector('#f-' + f.key);
    o[f.key] = f.type === 'check' ? el.checked : f.type === 'number' ? (el.value === '' ? '' : Math.max(f.min ?? 0, Math.min(f.max ?? 1e9, parseFloat(el.value) || 0))) : f.type === 'photo' ? ui.form.photo : el.value.trim();
  }
  return o;
}
export const formState = () => ui.form && { ...ui.form, vals: read(FORMS[ui.form.name](ui.form.args), $('frm').firstElementChild) };
function field(f, v) {
  const id = 'f-' + f.key, val = esc(v ?? ''), w = f.wide ? ' class="wide"' : '';
  if (f.type === 'check') return `<label class="tick wide"><input type="checkbox" id="${id}"${v ? ' checked' : ''}> ${esc(f.label)}</label>`;
  if (f.type === 'photo') return `<label class="photo wide"><span>${esc(f.label)}</span><img alt="" hidden><input type="file" id="${id}" accept="image/*"></label>`;
  const c = f.type === 'area' ? `<textarea id="${id}" rows="${f.rows || 4}" placeholder="${esc(f.hint || '')}">${val}</textarea>`
    : f.type === 'select' ? `<select id="${id}">${f.opts.map(o => { const [a, b] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(a)}"${String(a) === String(v ?? '') ? ' selected' : ''}>${esc(b)}</option>`; }).join('')}</select>`
      : `<input id="${id}" type="${f.type || 'text'}" value="${val}"${f.type === 'number' ? ' inputmode="decimal" step="any" min="0"' : ''} placeholder="${esc(f.hint || '')}"${f.list ? ` list="${id}-l"` : ''} autocomplete="off">${f.list ? `<datalist id="${id}-l">${f.list.map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}`;
  return `<label${w}><span>${esc(f.label)}</span>${c}</label>`;
}
async function keepPhoto(file) {
  let bmp; try { bmp = await createImageBitmap(file); } catch { throw new Error('That file isn’t a picture this browser can read. Try a JPEG or PNG.'); }
  const max = store.mode === 'cloud' ? 1000 : 480, k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.max(1, bmp.width * k); c.height = Math.max(1, bmp.height * k); const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  if (store.mode !== 'cloud') return c.toDataURL('image/jpeg', .78);
  if (!store.assets) throw new Error('Photos can’t be added from this view. Everything else will still save.');
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
  try { return 'a:' + (await store.assets.upload(blob)).id; } catch { throw new Error('The photo didn’t upload. Try again.'); }
}
export const saver = (k, old, extra = {}) => o => put({ ...old, ...extra, ...o, id: old?.id || uid(), k, mine: true });
