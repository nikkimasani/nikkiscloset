import { esc, num, sum, pct, today, nice, hash, bar, stars, donut, columns, decor, DARK, PASTEL, MONTHS, clamp } from './lib.js';
import { all, get, put, settings, setSettings } from './store.js';
import { A, C, FORMS, VIEWS, head, btn, select, openView, openForm, remove, saver, src, toast } from './ui.js';

const GENRES = ['Romance', 'Thriller', 'Fantasy', 'Fiction', 'Mystery', 'Self-help', 'Sci-fi', 'Non-fiction', 'Biography', 'Other'];
const FORMATS = ['Paperback', 'Hardcover', 'E-book', 'Audiobook'];
const STATUS = [['reading', 'Reading now'], ['next', 'Up next'], ['finished', 'Finished'], ['wishlist', 'Wishlist'], ['stopped', 'Didn’t finish']];
const st = { by: 'genre', q: '', year: today().slice(0, 4) };
export const progress = b => b.status === 'finished' ? 100 : clamp(pct(num(b.page), num(b.pages)), 0, 100);

export function cover(b) {
  if (src(b.photo)) return `<img class="cover" src="${esc(src(b.photo))}" alt="Cover of ${esc(b.title)}" loading="lazy">`;
  const h = hash(b.title), bg = ['#23395d', '#b83a5e', '#1f6f5c', '#d3772a', '#5b3f8c', '#161a2c', '#a3386f', '#2f6d9e'][h % 8], c = PASTEL[(h >>> 4) % 6];
  const m = [`<circle cx="50" cy="96" r="34" fill="${c}"/>`, `<path fill="${c}" d="M0 150V96l34-30 22 24 18-14 26 26v48z"/>`, `<path fill="${c}" d="M50 124S18 102 18 82a16 16 0 0 1 32-5 16 16 0 0 1 32 5c0 20-32 42-32 42z"/>`, `<g fill="${c}"><rect x="12" y="66" width="9" height="84"/><rect x="33" y="84" width="9" height="66"/><rect x="54" y="60" width="9" height="90"/><rect x="75" y="76" width="9" height="74"/></g>`][(h >>> 7) % 4];
  return `<span class="cover" style="background:${bg}" role="img" aria-label="${esc(b.title)} by ${esc(b.author)}"><svg viewBox="0 0 100 150" preserveAspectRatio="xMidYMax slice">${m}</svg><b>${esc(b.title)}</b><i>${esc(b.author)}</i></span>`;
}
const mini = (b, sub) => `<button type="button" class="mini" data-act="book" data-id="${esc(b.id)}">${cover(b)}<b>${esc(b.title)}</b><span>${sub}</span></button>`;
const group = (list, f) => { const m = new Map(); list.forEach(b => { const k = f(b) || 'Other'; m.set(k, (m.get(k) || 0) + 1); }); return m; };
const top = (list, f) => [...group(list, f)].sort((a, b) => b[1] - a[1])[0]?.[0] || 'None yet';
function parts(list, f, order) {
  const m = group(list, f), known = order.filter(k => m.has(k)), extra = [...m.keys()].filter(k => !order.includes(k));
  const out = known.filter(k => order.indexOf(k) < 5).map(k => ({ label: k, value: m.get(k), color: DARK[order.indexOf(k)] }));
  const rest = [...known.filter(k => order.indexOf(k) >= 5), ...extra].reduce((t, k) => t + m.get(k), 0);
  return rest ? [...out, { label: 'Other', value: rest, color: DARK[5] }] : out;
}
const RATE = ['5 stars', '4 stars', '3 stars', '2 stars', '1 star'];
const rate = b => b.rating ? (b.rating > 1 ? b.rating + ' stars' : '1 star') : 'Not rated';

function shelf(name, list, i) {
  const spines = [...list].sort((a, b) => a.title.localeCompare(b.title)).map(b => {
    const h = hash(b.title);
    return `<button type="button" class="spine" style="--h:${96 + h % 32}px;height:var(--h);background:${PASTEL[h % 5]}" data-act="book" data-id="${esc(b.id)}" aria-label="${esc(b.title)} by ${esc(b.author)}" data-tip="${esc(b.title)}, ${esc(b.author)}"><span>${esc(b.title)}</span></button>`;
  });
  return `<div class="shelf"><h3>${esc(name)} <small>${list.length}</small></h3><div class="plank">${spines.join('')}<span class="dec">${decor[i % 3]}</span></div></div>`;
}

export function books() {
  const B = all('book'), done = B.filter(b => b.status === 'finished'), owned = B.filter(b => b.status !== 'wishlist');
  const years = [...new Set([today().slice(0, 4), ...done.map(b => (b.end || '').slice(0, 4)).filter(Boolean)])].sort().reverse();
  const inY = done.filter(b => b.end?.startsWith(st.year)), goal = num(settings().bookGoals[st.year]) || 20;
  const q = st.q.toLowerCase(), hit = b => !q || (b.title + ' ' + b.author).toLowerCase().includes(q);
  const f = { genre: b => b.genre || 'Other', format: b => b.format || 'Other', rating: rate }[st.by], order = { genre: GENRES, format: FORMATS, rating: RATE }[st.by];
  const vis = owned.filter(hit), names = [...group(vis, f).keys()].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  const by = s => B.filter(b => b.status === s && hit(b)), reading = by('reading'), next = by('next'), wish = by('wishlist'), fav = B.filter(b => b.fav && hit(b));
  const row = (title, list, sub, empty) => `<section class="panel"><h2>${title}</h2>${list.length ? `<div class="minis">${list.map(b => mini(b, sub(b))).join('')}</div>` : `<p class="empty">${empty}</p>`}</section>`;
  const month = MONTHS.map((_, i) => inY.filter(b => +b.end.slice(5, 7) === i + 1).length);
  return head('Book tracker', 'Every book I read', 'heart') + `<div class="navy">
    <div class="tools">${btn('newBook', 'Add a book', {}, 'go')}<label class="find"><span class="sr">Search books</span><input id="bk-q" type="search" placeholder="Search title or author" value="${esc(st.q)}" data-in="bookQ"></label></div>
    <dl class="kpis">${[['In my library', owned.length], ['Finished', done.length], ['Pages read', sum(B, b => b.status === 'finished' ? b.pages : b.page).toLocaleString()], ['Top genre', top(done, b => b.genre)], ['Top format', top(done, b => b.format)], ['Top author', top(done, b => b.author)]].map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
    <section class="panel"><h2>What I’m reading</h2>${reading.length ? `<div class="reading">${reading.map(b => `<article><button type="button" class="bare" data-act="book" data-id="${esc(b.id)}">${cover(b)}</button><div><h3>${esc(b.title)}</h3><p>${esc(b.author)}</p>${bar(progress(b))}
      <p class="pg"><label>Page <input id="pg-${esc(b.id)}" type="number" inputmode="numeric" min="0" max="${num(b.pages)}" value="${num(b.page)}" data-ch="page" data-id="${esc(b.id)}"></label> of ${num(b.pages)}, ${progress(b)}%</p>${btn('finish', 'I finished it', { id: b.id }, 'soft')}</div></article>`).join('')}</div>` : `<p class="empty">Nothing on the go. Open a book from Up next and press Start reading.</p>`}</section>
    <section class="panel goal"><div class="row"><h2>My goal</h2>${select('bk-y', years, st.year, 'Year', 'bookYear')}</div>
      <p class="big"><b>${inY.length}</b> of <input id="bk-goal" type="number" inputmode="numeric" min="1" value="${goal}" aria-label="Books I want to finish in ${esc(st.year)}" data-ch="bookGoal"> books finished in ${esc(st.year)}</p>${bar(pct(inY.length, goal), 'fat')}
      <div data-chart="months"></div><script type="application/json">${JSON.stringify(month)}</script></section>
    <section class="shelves"><div class="row"><h2>My shelves</h2><div class="seg" role="group" aria-label="Group shelves by">${[['genre', 'Genre'], ['format', 'Format'], ['rating', 'Rating']].map(([k, t]) => `<button type="button" aria-pressed="${st.by === k}" data-act="shelfBy" data-by="${k}">${t}</button>`).join('')}</div></div>
      <div class="split"><div class="case">${names.map((n, i) => shelf(n, vis.filter(b => f(b) === n), i)).join('') || `<p class="empty">${q ? 'No books match that search.' : 'Your shelves are empty. Add your first book above.'}</p>`}</div>
      <div class="panel">${donut(parts(owned, f, order.filter(x => x !== 'Other')), owned.length)}</div></div></section>
    ${row('Up next', next, b => esc(b.author), 'Add books you own and want to read next.')}
    ${row('Wishlist', wish, b => b.price ? `<strong>${cash(b.price)}</strong>` : esc(b.author), 'Save books you want to buy.')}
    ${row('My favourites', fav, b => stars(b.rating), 'Open a book and press Add to favourites.')}</div>`;
}
const cash = v => new Intl.NumberFormat(undefined, { style: 'currency', currency: settings().currency }).format(num(v));
books.charts = { months: (w, el) => { const v = JSON.parse(el.nextElementSibling.textContent); return columns(w, v, MONTHS.map(m => m.slice(0, w < 480 ? 1 : 3)), { color: DARK[0], tip: i => `${MONTHS[i]}: ${v[i]} finished` }); } };

VIEWS.book = id => {
  const b = get(id); if (!b) return '';
  return `<div class="bookv">${cover(b)}<div><h2>${esc(b.title)}</h2><p>${esc(b.author)}</p><div class="rate" role="group" aria-label="My rating">${[1, 2, 3, 4, 5].map(i => `<button type="button" class="${i <= b.rating ? 'on' : ''}" aria-label="${i} star${i > 1 ? 's' : ''}" aria-pressed="${i === num(b.rating)}" data-act="rate" data-id="${esc(id)}" data-n="${i}">★</button>`).join('')}</div>
    ${b.status === 'wishlist' ? '' : bar(progress(b)) + `<p>${b.status === 'finished' ? `${num(b.pages)} pages` : `Page ${num(b.page)} of ${num(b.pages)}`}</p>`}</div></div>
    <dl class="facts">${[['Shelf', STATUS.find(s => s[0] === b.status)?.[1]], ['Genre', b.genre], ['Format', b.format], ['Started', nice(b.start)], ['Finished', nice(b.end)], ['Price', b.price ? cash(b.price) : '']].filter(x => x[1]).map(([a, c]) => `<div><dt>${a}</dt><dd>${esc(c)}</dd></div>`).join('')}</dl>
    <h3>What I thought</h3><p>${b.review ? esc(b.review) : '<span class="empty">No review yet. Press Edit to write one.</span>'}</p>${b.quote ? `<h3>Favourite quote</h3><blockquote>${esc(b.quote)}</blockquote>` : ''}
    <div class="row">${b.status === 'reading' ? btn('finish', 'I finished it', { id }, 'go') : b.status !== 'finished' ? btn('start', 'Start reading', { id }, 'go') : ''}${btn('fav', b.fav ? 'Remove from favourites' : 'Add to favourites', { id }, 'soft')}${btn('editBook', 'Edit', { id }, 'soft')}</div>`;
};
FORMS.book = ({ id }) => {
  const b = get(id);
  return {
    title: b ? 'Edit book' : 'Add a book', values: b || { status: 'reading', genre: 'Fiction', format: 'Paperback' }, fields: [
      { key: 'title', label: 'Title', req: 1, wide: 1 }, { key: 'author', label: 'Author', wide: 1 }, { key: 'status', label: 'Shelf', type: 'select', opts: STATUS }, { key: 'genre', label: 'Genre', list: GENRES }, { key: 'format', label: 'Format', type: 'select', opts: FORMATS },
      { key: 'pages', label: 'Pages', type: 'number' }, { key: 'page', label: 'Page I’m on', type: 'number' }, { key: 'rating', label: 'Rating', type: 'select', opts: [[0, 'Not rated'], [5, '5 stars'], [4, '4 stars'], [3, '3 stars'], [2, '2 stars'], [1, '1 star']] },
      { key: 'start', label: 'Started', type: 'date' }, { key: 'end', label: 'Finished', type: 'date' }, { key: 'price', label: 'Price', type: 'number' }, { key: 'photo', label: 'Cover photo', type: 'photo' }, { key: 'review', label: 'What I thought', type: 'area', wide: 1 }, { key: 'quote', label: 'Favourite quote', type: 'area', rows: 2, wide: 1 }],
    save: o => { o.rating = num(o.rating); if (o.status === 'finished') { o.end ||= today(); o.page = o.pages; } else if (o.pages) o.page = Math.min(num(o.page), o.pages); return saver('book', b)(o); }, del: b && (() => remove(id, b.title)),
  };
};
const upd = (id, o) => put({ ...get(id), ...o });
A.book = d => openView('book', d.id); A.newBook = () => openForm('book'); A.editBook = d => openForm('book', { id: d.id });
A.rate = d => upd(d.id, { rating: num(get(d.id).rating) === +d.n ? 0 : +d.n });
A.fav = d => upd(d.id, { fav: !get(d.id).fav });
A.start = d => upd(d.id, { status: 'reading', start: today(), page: 0, end: '' });
A.finish = d => { const old = get(d.id); if (upd(d.id, { status: 'finished', end: today(), page: old.pages })) toast(`${old.title} is on your finished shelf`, () => put(old)); };
A.shelfBy = d => { st.by = d.by; return true; };
C.page = (v, d) => upd(d.id, { page: clamp(num(v), 0, num(get(d.id).pages) || 1e5) });
C.bookQ = v => { st.q = v; return true; }; C.bookYear = v => { st.year = v; return true; };
C.bookGoal = v => setSettings({ bookGoals: { ...settings().bookGoals, [st.year]: Math.max(1, Math.round(num(v))) } });
