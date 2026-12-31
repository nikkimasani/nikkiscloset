import { esc, num, sum, pct, today, nice, hash, bar, stars, tally, donut, columns, icon, COLORS, MONTHS, clamp } from './lib.js';
import { all, get, put, settings, setSettings } from './store.js';
import { A, C, FORMS, VIEWS, page, at, segs, group, btn, select, openView, openForm, remove, saver, src, toast } from './ui.js';

const GENRES = ['Romance', 'Thriller', 'Fantasy', 'Fiction', 'Mystery', 'Self-help', 'Sci-fi', 'Non-fiction', 'Biography', 'Other'];
const FORMATS = ['Paperback', 'Hardcover', 'E-book', 'Audiobook'], RATE = ['5 stars', '4 stars', '3 stars', '2 stars', '1 star'];
const STATUS = [['reading', 'Reading now'], ['next', 'Up next'], ['finished', 'Finished'], ['wishlist', 'Wishlist'], ['stopped', 'Didn’t finish']];
const st = { v: 'now', by: 'genre', q: '', year: today().slice(0, 4) };
export const progress = b => b.status === 'finished' ? 100 : clamp(pct(num(b.page), num(b.pages)), 0, 100);
const JACKET = ['#1d4568', '#7d211c', '#1b5540', '#46326f', '#8f4717', '#145564', '#3d4650', '#745818'];
export const cover = b => src(b.photo) ? `<img class="cover" src="${esc(src(b.photo))}" alt="">` : `<span class="cover" style="background:${JACKET[hash(b.title) % 8]}" aria-hidden="true"><b>${esc(b.title)}</b><i>${esc(b.author)}</i></span>`;
const cash = v => new Intl.NumberFormat(undefined, { style: 'currency', currency: settings().currency }).format(num(v));
const rate = b => b.rating ? (b.rating > 1 ? b.rating + ' stars' : '1 star') : 'Not rated';
const count = (list, f) => { const m = new Map(); list.forEach(b => { const k = f(b) || 'Other'; m.set(k, (m.get(k) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1]); };
const row = (b, right) => `<li><button type="button" class="tap" data-act="book" data-id="${esc(b.id)}">${cover(b)}<span><b>${esc(b.title)}</b><small>${esc(b.author)}</small></span><em>${right}</em></button></li>`;
const rows = (list, f, empty) => `<ul class="rows">${list.map(b => row(b, f(b))).join('') || `<li class="sub">${empty}</li>`}</ul>`;

// Your books stand lit on the middle shelves, a cubby for each genre. Unlit books are set dressing.
const BAY = [[12.2, 33.1], [39.6, 60.4], [66.5, 87.4]], FLOOR = [20.5, 27.1, 33.4, 39.8, 46.1, 52.2, 58.2, 64.5], DUST = ['#14403a', '#6e1f1c', '#1d2f4f', '#7a4a17', '#3c4a2a', '#8a6a2a'];
function shelves(B) {
  const cub = []; [2, 3, 4, 5, 1, 6, 7, 0].forEach(r => BAY.forEach(b => cub.push([r, b])));
  const by = new Map(); B.forEach(b => { const g = b.genre || 'Other'; by.has(g) || by.set(g, []); by.get(g).push(b); });
  let n = 0, out = '';
  for (const [g, L] of [...by].sort((a, b) => b[1].length - a[1].length)) {
    let x = 99, c;
    for (const b of L) {
      const w = clamp(num(b.pages) / 95, 3, 5.4), h = 4.4 + hash(b.title) % 9 / 10;
      if (!c || x + w > c[1][1]) { if (n >= cub.length) break; c = cub[n++]; x = c[1][0] + .6; }
      out += `<button type="button" class="sp${b.status === 'finished' ? '' : ' new'}" style="${at(x, FLOOR[c[0]] - h, w, h)};background-color:${JACKET[hash(b.title) % 8]}" data-act="book" data-id="${esc(b.id)}" data-tip="${esc(b.title)}" aria-label="${esc(b.title)}, ${esc(g)}"></button>`; x += w + .15;
    }
  }
  let sd = 11; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  for (; n < cub.length; n++) { const [r, [a, z]] = cub[n]; let x = a + .5; const end = z - R() * 9; while (x < end - 2) { const w = 1.3 + R() * 1.5, h = 3.6 + R() * 1.5; out += `<i class="sp old" style="${at(x.toFixed(2), (FLOOR[r] - h).toFixed(2), w.toFixed(2), h.toFixed(2))};background-color:${DUST[R() * 6 | 0]}"></i>`; x += w + .1; } }
  return out;
}

export function books() {
  const B = all('book'), done = B.filter(b => b.status === 'finished'), by = s => B.filter(b => b.status === s);
  const top = page('The library', { room: 'library', sub: `${done.length} read, ${by('reading').length} on the go`, scene: shelves(B.filter(b => b.status !== 'wishlist')), add: ['newBook', 'Add a book'], seg: segs('bookTab', [['now', 'Reading'], ['shelf', 'Shelves'], ['stats', 'My year']], st.v, 'Books') });
  if (st.v === 'now') {
    const R = by('reading');
    return top + `<div class="cols"><div>${group('Reading now', R.length ? `<ul class="rows reading">${R.map(b => `<li><button type="button" class="bare" data-act="book" data-id="${esc(b.id)}" aria-label="Open ${esc(b.title)}">${cover(b)}</button><div><b>${esc(b.title)}</b><small>${esc(b.author)}, ${progress(b)}% read</small>${bar(progress(b))}<p class="pg"><label>Page <input id="pg-${esc(b.id)}" type="number" inputmode="numeric" min="0" max="${num(b.pages)}" value="${num(b.page)}" data-ch="page" data-id="${esc(b.id)}"></label> of ${num(b.pages)}</p>${btn('finish', 'I finished it', { id: b.id }, 'pill grey')}</div></li>`).join('')}</ul>` : `<div class="blank"><p>What are you reading?</p>${btn('newBook', 'Add a book', {}, 'pill')}</div>`)}</div>
    <div>${group('Up next', rows(by('next'), b => b.pages ? `${num(b.pages)} pages` : '', 'Books you own and want to read next.'))}${group('Want to buy', rows(by('wishlist'), b => b.price ? cash(b.price) : '', 'Books you want to buy.'))}</div></div>`;
  }
  if (st.v === 'shelf') {
    const q = st.q.toLowerCase(), vis = B.filter(b => b.status !== 'wishlist' && (!q || (b.title + ' ' + b.author).toLowerCase().includes(q)));
    const f = { genre: b => b.genre || 'Other', format: b => b.format || 'Other', rating: rate }[st.by], order = { genre: GENRES, format: FORMATS, rating: RATE }[st.by];
    const names = [...new Set(vis.map(f))].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    return top + `<div class="tools"><label class="find"><span class="sr">Search books</span><input id="bk-q" type="search" placeholder="Search" value="${esc(st.q)}" data-in="bookQ"></label>${segs('shelfBy', [['genre', 'Genre'], ['format', 'Format'], ['rating', 'Rating']], st.by, 'Sort shelves by')}</div>
    ${names.map(n => { const L = vis.filter(b => f(b) === n); return `<section class="shelf"><div class="gh"><h2>${esc(n)}</h2><span class="sub">${L.length}</span></div><div class="strip" tabindex="0" data-keep="s-${esc(n)}" aria-label="${esc(n)} books">${L.map(b => `<button type="button" class="bk" data-act="book" data-id="${esc(b.id)}">${cover(b)}<b>${esc(b.title)}</b><small>${b.status === 'finished' ? (b.rating ? stars(b.rating) : 'Finished') : b.status === 'reading' ? progress(b) + '% read' : STATUS.find(s => s[0] === b.status)?.[1] || ''}</small></button>`).join('')}</div></section>`; }).join('') || `<div class="card blank"><p>${q ? 'No books match that.' : 'Your shelves are empty.'}</p></div>`}`;
  }
  const years = [...new Set([today().slice(0, 4), ...done.map(b => (b.end || '').slice(0, 4)).filter(Boolean)])].sort().reverse(), inY = done.filter(b => b.end?.startsWith(st.year)), goal = num(settings().bookGoals[st.year]) || 20;
  const month = MONTHS.map((_, i) => inY.filter(b => +b.end.slice(5, 7) === i + 1).length);
  return top + `<div class="cols"><div>${group('My goal', `<div class="pad goal">${donut([{ label: 'Finished', value: inY.length, color: COLORS[0] }], String(inY.length), `of ${goal}`, v => v, goal)}<div class="set"><label>Books I want to finish <input id="bk-goal" type="number" inputmode="numeric" min="1" value="${goal}" data-ch="bookGoal"></label>${select('bk-y', years, st.year, 'Year', 'bookYear')}</div></div>`)}
    ${group('Month by month', `<div class="pad"><div data-chart="months"></div><script type="application/json">${JSON.stringify(month)}</script></div>`)}</div>
    <div>${group('What I read', `<div class="pad">${tally(count(done, b => b.genre).slice(0, 6))}</div>`, { foot: `${sum(B, b => b.status === 'finished' ? b.pages : b.page).toLocaleString()} pages in all. Most read: ${esc(count(done, b => b.author)[0]?.[0] || 'no one yet')}.` })}${group('Favourites', rows(B.filter(b => b.fav), b => stars(b.rating), 'Open a book and press Add to favourites.'))}</div></div>`;
}
books.charts = { months: (w, el) => { const v = JSON.parse(el.nextElementSibling.textContent); return columns(w, v, MONTHS.map(m => m.slice(0, w < 480 ? 1 : 3)), i => `${MONTHS[i]}: ${v[i]} finished`); } };

VIEWS.book = id => {
  const b = get(id); if (!b) return '';
  return `<div class="bookv">${cover(b)}<div><h2>${esc(b.title)}</h2><p>${esc(b.author)}</p><div class="rate" role="group" aria-label="My rating">${[1, 2, 3, 4, 5].map(i => `<button type="button" class="${i <= b.rating ? 'on' : ''}" aria-label="${i} star${i > 1 ? 's' : ''}" aria-pressed="${i === num(b.rating)}" data-act="rate" data-id="${esc(id)}" data-n="${i}">★</button>`).join('')}</div>
    ${b.status === 'wishlist' ? '' : bar(progress(b)) + `<p class="sub">${b.status === 'finished' ? `${num(b.pages)} pages` : `Page ${num(b.page)} of ${num(b.pages)}`}</p>`}</div></div>
    <dl class="facts">${[['Shelf', STATUS.find(s => s[0] === b.status)?.[1]], ['Genre', b.genre], ['Format', b.format], ['Started', nice(b.start)], ['Finished', nice(b.end)], ['Price', b.price ? cash(b.price) : '']].filter(x => x[1]).map(([a, c]) => `<div><dt>${a}</dt><dd>${esc(c)}</dd></div>`).join('')}</dl>
    <h3>What I thought</h3><p>${b.review ? esc(b.review) : '<span class="empty">No review yet. Press Edit to write one.</span>'}</p>${b.quote ? `<h3>Favourite quote</h3><blockquote>${esc(b.quote)}</blockquote>` : ''}
    <div class="row">${b.status === 'reading' ? btn('finish', 'I finished it', { id }, 'pill') : b.status !== 'finished' ? btn('start', 'Start reading', { id }, 'pill') : ''}${btn('fav', b.fav ? 'Remove from favourites' : 'Add to favourites', { id }, 'pill grey')}${btn('editBook', 'Edit', { id }, 'pill grey')}</div>`;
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
A.shelfBy = d => { st.by = d.v; return true; }; A.bookTab = d => { st.v = d.v; return true; };
C.page = (v, d) => upd(d.id, { page: clamp(num(v), 0, num(get(d.id).pages) || 1e5) });
C.bookQ = v => { st.q = v; return true; }; C.bookYear = v => { st.year = v; return true; };
C.bookGoal = v => setSettings({ bookGoals: { ...settings().bookGoals, [st.year]: Math.max(1, Math.round(num(v))) } });
