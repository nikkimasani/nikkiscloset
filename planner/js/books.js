import { esc, num, sum, pct, today, nice, hash, stars, tally, columns, INKS, MONTHS, clamp } from './lib.js';
import { all, get, put, settings, setSettings } from './store.js';
import { A, C, FORMS, VIEWS, head, btn, select, openView, openForm, remove, saver, src, toast } from './ui.js';

const GENRES = ['Romance', 'Thriller', 'Fantasy', 'Fiction', 'Mystery', 'Self-help', 'Sci-fi', 'Non-fiction', 'Biography', 'Other'];
const FORMATS = ['Paperback', 'Hardcover', 'E-book', 'Audiobook'];
const STATUS = [['reading', 'Reading now'], ['next', 'Up next'], ['finished', 'Finished'], ['wishlist', 'Wishlist'], ['stopped', 'Didn’t finish']];
const st = { by: 'genre', q: '', year: today().slice(0, 4) };
export const progress = b => b.status === 'finished' ? 100 : clamp(pct(num(b.page), num(b.pages)), 0, 100);

const cloth = b => INKS[hash(b.title) % 12];
export const cover = b => src(b.photo) ? `<img class="cover" src="${esc(src(b.photo))}" alt="Cover of ${esc(b.title)}">` : `<span class="cover" style="--b:${cloth(b)}" aria-hidden="true"><span><b>${esc(b.title)}</b><i>${esc(b.author)}</i></span></span>`;
// A book lying flat: as long as it has pages, inked in as far as it has been read.
export function flat(b, max) {
  const p = progress(b);
  return `<button type="button" class="flat" data-act="book" data-id="${esc(b.id)}" style="--b:${cloth(b)};width:${clamp(num(b.pages) / max * 100, 58, 100)}%" aria-label="${esc(b.title)}, ${p}% read"><i style="width:${p}%"></i><span class="t">${esc(b.title)}</span><span class="t w" style="clip-path:inset(0 ${100 - p}% 0 0)" aria-hidden="true">${esc(b.title)}</span></button>`;
}
const group = (list, f) => { const m = new Map(); list.forEach(b => { const k = f(b) || 'Other'; m.set(k, (m.get(k) || 0) + 1); }); return m; };
const top = (list, f) => [...group(list, f)].sort((a, b) => b[1] - a[1])[0]?.[0] || 'None yet';
const RATE = ['5 stars', '4 stars', '3 stars', '2 stars', '1 star'];
const rate = b => b.rating ? (b.rating > 1 ? b.rating + ' stars' : '1 star') : 'Not rated';

const spine = b => {
  const p = progress(b), ht = 132 + hash(b.title) % 44, w = clamp(Math.round(num(b.pages) / 11), 26, 60);
  return `<button type="button" class="spine" style="--b:${cloth(b)};--w:${w - 4}px;width:${w}px;height:${ht}px" data-act="book" data-id="${esc(b.id)}" aria-label="${esc(b.title)} by ${esc(b.author)}" data-tip="${esc(b.title)}, ${num(b.pages)} pages${b.status === 'finished' ? '' : `, ${p}% read`}"><i style="height:${p}%"></i><span>${esc(b.title)}</span>${p ? `<u style="height:${p}%" aria-hidden="true"><span class="w" style="height:${ht - 18}px">${esc(b.title)}</span></u>` : ''}</button>`;
};
const shelf = (name, list) => `<div class="shelf"><div class="plank">${[...list].sort((a, b) => a.title.localeCompare(b.title)).map(spine).join('')}</div><h3>${esc(name)} <small>${list.length}</small></h3></div>`;

export function books() {
  const B = all('book'), done = B.filter(b => b.status === 'finished'), owned = B.filter(b => b.status !== 'wishlist');
  const years = [...new Set([today().slice(0, 4), ...done.map(b => (b.end || '').slice(0, 4)).filter(Boolean)])].sort().reverse();
  const inY = done.filter(b => b.end?.startsWith(st.year)), goal = num(settings().bookGoals[st.year]) || 20;
  const q = st.q.toLowerCase(), hit = b => !q || (b.title + ' ' + b.author).toLowerCase().includes(q);
  const f = { genre: b => b.genre || 'Other', format: b => b.format || 'Other', rating: rate }[st.by], order = { genre: GENRES, format: FORMATS, rating: RATE }[st.by];
  const vis = owned.filter(hit), names = [...group(vis, f).keys()].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  const by = s => B.filter(b => b.status === s && hit(b)), reading = by('reading'), next = by('next'), wish = by('wishlist'), fav = B.filter(b => b.fav && hit(b));
  const row = (title, list, sub, empty) => `<section><h2>${title}</h2>${list.length ? `<ul class="lines">${list.map(b => `<li><button type="button" class="line" data-act="book" data-id="${esc(b.id)}">${src(b.photo) ? cover(b) : ''}<span>${esc(b.title)}<small>${esc(b.author)}</small></span><em>${sub(b)}</em></button></li>`).join('')}</ul>` : `<p class="empty">${empty}</p>`}</section>`;
  const month = MONTHS.map((_, i) => inY.filter(b => +b.end.slice(5, 7) === i + 1).length), max = Math.max(1, ...reading.map(b => num(b.pages)));
  const counts = [...group(owned, f)].sort((a, b) => b[1] - a[1]);
  return head('Books', `${done.length} read, ${owned.length - done.length} to go`) + `<div class="tools">${btn('newBook', 'Add a book', {}, 'go')}<label class="find"><span class="sr">Search books</span><input id="bk-q" type="search" placeholder="Search title or author" value="${esc(st.q)}" data-in="bookQ"></label></div>
    <section class="shelves"><div class="case">${names.map(n => shelf(n, vis.filter(b => f(b) === n))).join('') || `<p class="empty">${q ? 'No books match that search.' : 'Your shelf is empty. Add the book you’re reading now.'}</p>`}</div>
      <div class="row"><p class="key">Thicker books have more pages. A book fills with ink as you read it.</p><div class="seg" role="group" aria-label="Group shelves by">${[['genre', 'Genre'], ['format', 'Format'], ['rating', 'Rating']].map(([k, t]) => `<button type="button" aria-pressed="${st.by === k}" data-act="shelfBy" data-by="${k}">${t}</button>`).join('')}</div></div></section>
    <div class="spread"><div><section><h2>Reading now</h2>${reading.length ? `<div class="reading">${reading.map(b => `<article>${flat(b, max)}<p class="pg"><label>I’m on page <input id="pg-${esc(b.id)}" type="number" inputmode="numeric" min="0" max="${num(b.pages)}" value="${num(b.page)}" data-ch="page" data-id="${esc(b.id)}"></label> of ${num(b.pages)}<em>${progress(b)}%</em>${btn('finish', 'Finished it', { id: b.id }, 'soft')}</p></article>`).join('')}</div>` : `<p class="empty">Nothing on the go. Open a book and press Start reading.</p>`}</section>
    <section class="goal"><div class="row"><h2>My goal</h2>${select('bk-y', years, st.year, 'Year', 'bookYear')}</div>
      <p class="big"><b>${inY.length}</b> of <input id="bk-goal" type="number" inputmode="numeric" min="1" value="${goal}" aria-label="Books I want to finish in ${esc(st.year)}" data-ch="bookGoal"> books</p><div data-chart="months"></div><script type="application/json">${JSON.stringify(month)}</script></section>
    <section><h2>What I own, by ${st.by}</h2>${tally(counts)}<p class="key">${sum(B, b => b.status === 'finished' ? b.pages : b.page).toLocaleString()} pages read. Most read author: ${esc(top(done, b => b.author))}.</p></section></div>
    <div>${row('Up next', next, b => `${num(b.pages)} pages`, 'Add books you own and want to read next.')}
    ${row('Want to buy', wish, b => b.price ? cash(b.price) : '', 'Save books you want to buy.')}
    ${row('Favourites', fav, b => stars(b.rating), 'Open a book and press Add to favourites.')}</div></div>`;
}
const cash = v => new Intl.NumberFormat(undefined, { style: 'currency', currency: settings().currency }).format(num(v));
books.charts = { months: (w, el) => { const v = JSON.parse(el.nextElementSibling.textContent); return columns(w, v, MONTHS.map(m => m.slice(0, w < 480 ? 1 : 3)), { tip: i => `${MONTHS[i]}: ${v[i]} finished` }); } };

VIEWS.book = id => {
  const b = get(id); if (!b) return '';
  return `<div class="bookv">${cover(b)}<div><h2>${esc(b.title)}</h2><p>${esc(b.author)}</p><div class="rate" role="group" aria-label="My rating">${[1, 2, 3, 4, 5].map(i => `<button type="button" class="${i <= b.rating ? 'on' : ''}" aria-label="${i} star${i > 1 ? 's' : ''}" aria-pressed="${i === num(b.rating)}" data-act="rate" data-id="${esc(id)}" data-n="${i}">★</button>`).join('')}</div>
    ${b.status === 'wishlist' ? '' : `<p>${b.status === 'finished' ? `${num(b.pages)} pages` : `Page ${num(b.page)} of ${num(b.pages)}`}</p>`}</div></div>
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
