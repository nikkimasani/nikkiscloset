import { esc, num, icon } from './lib.js';
import { all, get, put } from './store.js';
import { A, C, FORMS, VIEWS, page, at, segs, group, btn, openView, openForm, remove, saver, src, toast } from './ui.js';

const COURSES = ['Breakfast', 'Starter', 'Main', 'Side', 'Salad', 'Dessert', 'Snack', 'Drink'];
const UNITS = ['cup', 'cups', 'tsp', 'tbsp', 'g', 'kg', 'ml', 'l', 'oz', 'lb', 'clove', 'cloves', 'handful', 'pinch', 'can', 'cans', 'slice', 'slices', 'pack'];
const st = { c: 'All', q: '', serve: {}, got: new Set(), n: 0 };
export const thumb = r => src(r.photo) ? `<img class="thumb" src="${esc(src(r.photo))}" alt="">` : `<span class="thumb none">${icon('recipes')}</span>`;
const FR = { .13: '⅛', .25: '¼', .33: '⅓', .38: '⅜', .5: '½', .63: '⅝', .67: '⅔', .75: '¾', .88: '⅞' };
export const qty = n => { if (!n) return ''; const w = Math.floor(n + .001), f = Math.round((n - w) * 100) / 100, k = Object.keys(FR).find(x => Math.abs(x - f) < .011); return n >= 20 ? String(Math.round(n)) : k ? (w || '') + FR[k] : String(Math.round(n * 100) / 100); };
// "1 1/2 cups flour (Pantry)" -> {q, u, n, c}
export function parseIng(line) {
  let s = line.trim(), c = '', q = 0, u = ''; const cat = s.match(/\(([^()]+)\)\s*$/);
  if (cat) { c = cat[1]; s = s.slice(0, cat.index).trim(); }
  s = s.replace(/[¼⅓½⅔¾]/g, x => ' ' + { '¼': '1/4', '⅓': '1/3', '½': '1/2', '⅔': '2/3', '¾': '3/4' }[x]).trim();
  const m = s.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d*\.?\d+)\s*/);
  if (m) { q = m[1].split(/\s+/).reduce((t, p) => { const [a, b] = p.split('/'); return t + (b ? a / (+b || 1) : +a); }, 0); s = s.slice(m[0].length); }
  const w = s.split(/\s+/); if (m && w.length > 1 && UNITS.includes(w[0].toLowerCase())) { u = w.shift(); s = w.join(' '); }
  return { q, u, n: s, c };
}
const line = i => [qty(i.q), i.u, i.n].filter(Boolean).join(' ') + (i.c ? ` (${i.c})` : '');

export function recipes() {
  const R = all('recipe'), q = st.q.toLowerCase(), cs = ['All', 'Favourites', ...COURSES.filter(c => R.some(r => r.course === c))];
  const list = R.filter(r => (st.c === 'All' || (st.c === 'Favourites' ? r.fav : r.course === st.c)) && (!q || (r.title + ' ' + r.ingredients.map(i => i.n).join(' ')).toLowerCase().includes(q)));
  const eat = R.filter(r => r.course !== 'Drink'), pot = eat[(new Date().getDate() + st.n) % (eat.length || 1)];
  return page('The kitchen', { room: 'kitchen', sub: `${R.length} recipes`, scene: pot ? `<span class="steam" style="${at(30, 52, 18, 9)}" aria-hidden="true"><i></i><i></i><i></i></span><div class="slate"><button type="button" class="bare" data-act="recipe" data-id="${esc(pot.id)}"><small>On the stove tonight</small><b>${esc(pot.title)}</b></button>${btn('stir', 'Swap', {}, 'link')}</div>` : '' }) + `<div class="tools"><label class="find"><span class="sr">Search recipes</span><input id="rc-q" type="search" placeholder="Search" value="${esc(st.q)}" data-in="recQ"></label>${btn('pick', 'Pick for me', {}, 'pill grey')}<button type="button" class="plus" data-act="newRecipe" aria-label="Add a recipe">${icon('plus')}</button></div>
    <div class="chips" data-keep="chips">${segs('course', cs.map(c => [c, c]), st.c, 'Course')}</div>
    <div class="recs">${COURSES.filter(c => list.some(r => r.course === c)).map(c => group(c, `<ul class="rows">${list.filter(r => r.course === c).map(r => `<li><button type="button" class="tap" data-act="recipe" data-id="${esc(r.id)}">${thumb(r)}<span><b>${esc(r.title)}</b><small>${num(r.prep) + num(r.cook)} min, ${num(r.cal)} calories, ${num(r.protein)}g protein</small></span>${icon('next')}</button></li>`).join('')}</ul>`)).join('') || `<div class="card blank"><p>${R.length ? 'No recipes match that.' : 'Add the dish you make most often.'}</p>${R.length ? '' : btn('newRecipe', 'Add a recipe', {}, 'pill')}</div>`}</div>`;
}
VIEWS.recipe = id => {
  const r = get(id); if (!r) return ''; const s = st.serve[id] || num(r.servings) || 1, k = s / (num(r.servings) || 1);
  return `${src(r.photo) ? `<img class="dish" src="${esc(src(r.photo))}" alt="${esc(r.title)}">` : ''}<div><h2>${esc(r.title)}</h2><p class="sub">${esc(r.course)}, ${num(r.prep)} min to prep, ${num(r.cook)} min to cook</p></div>
    <dl class="facts">${[['Calories', num(r.cal)], ['Protein', num(r.protein) + 'g'], ['Carbs', num(r.carbs) + 'g'], ['Fat', num(r.fat) + 'g'], ['Fiber', num(r.fiber) + 'g']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
    <section><div class="gh"><h3>Ingredients</h3><div class="step"><button type="button" data-act="serve" data-id="${esc(id)}" data-n="${s - 1}" aria-label="Fewer servings">−</button><b>${s} serving${s > 1 ? 's' : ''}</b><button type="button" data-act="serve" data-id="${esc(id)}" data-n="${s + 1}" aria-label="More servings">+</button></div></div><ul class="rows ing">${r.ingredients.map((i, n) => `<li class="${st.got.has(id + n) ? 'done' : ''}">${btn('got', `<span>${esc(i.n)}</span><em>${qty(i.q * k)} ${esc(i.u)}</em>`, { id: id + n }, 'tap')}</li>`).join('')}</ul></section>
    <section><h3>Steps</h3><ol class="steps">${r.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol></section>
    <div class="acts">${r.photo ? '' : btn('editRecipe', 'Add a photo', { id }, 'pill')}${btn('favR', r.fav ? 'Remove from favourites' : 'Add to favourites', { id }, 'pill grey')}${btn('editRecipe', 'Edit', { id }, 'pill grey')}${/^https:\/\//.test(r.link || '') ? `<a href="${esc(r.link)}" target="_blank" rel="noopener">Original recipe</a>` : ''}</div>`;
};
FORMS.recipe = ({ id }) => {
  const r = get(id);
  return {
    title: r ? 'Edit recipe' : 'New recipe', values: r ? { ...r, ing: r.ingredients.map(line).join('\n'), how: r.steps.join('\n') } : { course: 'Main', servings: 2 }, fields: [
      { key: 'title', label: 'Name', req: 1, wide: 1 }, { key: 'photo', label: 'Photo', type: 'photo' }, { key: 'course', label: 'Course', type: 'select', opts: COURSES }, { key: 'servings', label: 'Servings', type: 'number', min: 1 }, { key: 'prep', label: 'Prep minutes', type: 'number' }, { key: 'cook', label: 'Cook minutes', type: 'number' },
      { key: 'cal', label: 'Calories a serving', type: 'number' }, { key: 'protein', label: 'Protein (g)', type: 'number' }, { key: 'carbs', label: 'Carbs (g)', type: 'number' }, { key: 'fat', label: 'Fat (g)', type: 'number' }, { key: 'fiber', label: 'Fiber (g)', type: 'number' },
      { key: 'ing', label: 'Ingredients, one on each line', type: 'area', rows: 6, wide: 1, hint: '2 cups chopped veggies (Vegetables)\n1/2 tsp salt' }, { key: 'how', label: 'Steps, one on each line', type: 'area', rows: 6, wide: 1 }, { key: 'link', label: 'Link', type: 'url', wide: 1, hint: 'https://' }],
    save: ({ ing, how, ...o }) => { const L = t => t.split('\n').map(x => x.trim()).filter(Boolean); return saver('recipe', r)({ ...o, servings: Math.max(1, Math.round(num(o.servings))), ingredients: L(ing).map(parseIng), steps: L(how) }); }, del: r && (() => remove(id, r.title)),
  };
};
A.recipe = d => openView('recipe', d.id); A.newRecipe = () => openForm('recipe'); A.editRecipe = d => openForm('recipe', { id: d.id });
A.course = d => { st.c = d.v; return true; }; A.serve = d => { st.serve[d.id] = Math.min(50, Math.max(1, +d.n)); return true; };
A.got = d => { st.got.has(d.id) ? st.got.delete(d.id) : st.got.add(d.id); return true; };
A.favR = d => { const r = get(d.id); put({ ...r, fav: !r.fav }); };
A.stir = () => { st.n++; return true; };
A.pick = () => { const R = all('recipe').filter(r => r.course !== 'Drink'); R.length ? openView('recipe', R[Math.floor(Math.random() * R.length)].id) : toast('Add a recipe first'); };
C.recQ = v => { st.q = v; return true; };
