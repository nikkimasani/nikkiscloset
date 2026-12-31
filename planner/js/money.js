import { esc, num, sum, pct, today, uid, pad, daysIn, shiftMonth, monthName, addDays, nice, bar, tally, donut, flow, icon, COLORS, clamp } from './lib.js';
import { all, get, put, del, settings, setSettings } from './store.js';
import { A, C, FORMS, page, at, segs, group, stepper, btn, check, select, openForm, remove, saver, toast } from './ui.js';

export const G = [['income', 'Income'], ['expense', 'Expenses'], ['bill', 'Bills'], ['debt', 'Debt'], ['saving', 'Savings']];
export const money = (v, d = 2) => new Intl.NumberFormat(undefined, { style: 'currency', currency: settings().currency, minimumFractionDigits: d, maximumFractionDigits: d }).format(num(v));
const startDay = () => clamp(Math.round(num(settings().startDay)) || 1, 1, 28);
const current = () => { const t = today(); return +t.slice(8) >= startDay() ? t.slice(0, 7) : shiftMonth(t.slice(0, 7), -1); };
const st = { v: 'now', m: null, q: '' };
export function budget(ym = current()) {
  const sd = pad(startDay()), from = `${ym}-${sd}`, to = addDays(`${shiftMonth(ym, 1)}-${sd}`, -1);
  const tx = all('tx').filter(t => t.date >= from && t.date <= to), cats = all('cat').sort((a, b) => num(a.order) - num(b.order)), by = {}, spent = {}, plan = {};
  tx.forEach(t => { by[t.cat] = (by[t.cat] || 0) + num(t.amount); });
  G.forEach(([g]) => { const cs = cats.filter(c => c.group === g); spent[g] = sum(cs, c => by[c.id]); plan[g] = sum(cs, c => c.budget); });
  spent.expense += sum(tx.filter(t => !get(t.cat)), t => t.amount);
  const rollDoc = get(`roll-${ym}`) || get(`s-roll-${ym}`), roll = num(rollDoc?.amount), out = spent.expense + spent.bill + spent.debt + spent.saving, pout = plan.expense + plan.bill + plan.debt + plan.saving;
  return { ym, from, to, tx, cats, by, spent, plan, roll, out, pout, left: roll + spent.income - out, pleft: roll + plan.income - pout };
}
const COL = { expense: COLORS[0], bill: COLORS[1], saving: COLORS[2], debt: COLORS[3] };
export function moneyTab() {
  st.m ||= current();
  const b = budget(st.m), { spent, plan, by, cats, tx, roll } = b, s = settings(), had = spent.income + roll;
  const lvl = clamp(had > 0 ? b.left / had : 0, 0, 1);
  const top = page('The vault', { room: 'vault', scene: `<img class="gold" src="rooms/vault-gold.webp" alt="" style="clip-path:inset(${(67.4 - lvl * 15.2).toFixed(1)}% 0 0 0)"><div class="engr"><span>Left to spend</span><b>${money(b.left)}</b><span>${had > 0 ? `${Math.round(lvl * 100)}% of the gold is still here` : 'Add your income to fill the vault'}</span></div>`, add: ['newTx', 'Add money in or out'], seg: segs('monTab', [['now', 'Overview'], ['plan', 'Budget'], ['list', 'Entries']], st.v, 'Money') }) + stepper('bm', monthName(st.m));
  if (!cats.length) return top + `<div class="card blank"><p>Start with common categories like rent and groceries. Then tap each one to put in your own amount.</p>${btn('starters', 'Set up my budget', {}, 'pill')}</div>`;
  if (st.v === 'now') {
    const big = cats.filter(c => ['expense', 'bill', 'debt'].includes(c.group) && by[c.id] > 0).sort((x, y) => by[y.id] - by[x.id]).slice(0, 10), inNow = today() >= b.from && today() <= b.to, days = Math.max(1, Math.round((new Date(b.to) - new Date(today())) / 864e5) + 1);
    const parts = ['expense', 'bill', 'saving', 'debt'].map(g => ({ label: G.find(x => x[0] === g)[1], value: Math.round(spent[g] * 100) / 100, color: COL[g] }));
    return top + `<div class="cols"><div>${group('This month', `<div class="pad">${bar(pct(b.out, had), 'green')}<dl class="two"><div><dt>Came in</dt><dd>${money(had)}</dd></div><div><dt>Spent</dt><dd>${money(b.out)}</dd></div></dl></div>`, { cls: 'left', foot: b.left < 0 ? 'You’ve spent more than came in.' : inNow && days === 1 ? 'Today is the last day of this month’s budget.' : inNow ? `About ${money(b.left / days)} a day until ${nice(b.to)}.` : '' })}
      ${group('Where it goes', `<div class="pad pie">${donut(parts, money(b.out, 0), 'spent', v => money(v, 0))}<ul class="legend">${parts.map(p => `<li><i style="background:${p.color}"></i><span>${p.label}</span><em>${money(p.value, 0)}</em></li>`).join('')}</ul></div>`)}</div>
      <div>${group('Biggest spends', `<div class="pad">${big.length ? tally(big.map(c => [c.name, by[c.id]]), v => money(v, 0)) : '<p class="sub">Your top 10 will show here.</p>'}</div>`)}</div></div>
      ${group('Day by day', `<div class="pad"><ul class="legend in"><li><i style="background:${COLORS[0]}"></i><span>In</span></li><li><i style="background:${COLORS[1]}"></i><span>Out</span></li></ul><div data-chart="daily"></div></div>`)}`;
  }
  if (st.v === 'plan') {
    const table = ([g, name]) => group(name, `<ul class="rows">${cats.filter(c => c.group === g).map(c => { const v = num(by[c.id]), over = g !== 'income' && g !== 'saving' && v > num(c.budget) + .004; return `<li>${g === 'bill' ? check('payBill', v > 0, `${c.name} paid`, { id: c.id }) : ''}<button type="button" class="tap cat" data-act="editCat" data-id="${esc(c.id)}"><span>${esc(c.name)}${c.due ? `<small>Due on day ${c.due}</small>` : ''}</span><em class="${over ? 'over' : ''}">${money(v, 0)}<small>of ${money(c.budget, 0)}${over ? ', over' : ''}</small></em>${bar(pct(v, num(c.budget)), over ? 'red' : '')}</button></li>`; }).join('')}<li>${btn('newCat', `${icon('plus')}<span>Add to ${name.toLowerCase()}</span>`, { g }, 'tap addrow')}</li></ul>`, { cls: 'gt', right: `<span class="sub">${money(spent[g], 0)} of ${money(plan[g], 0)}</span>` });
    return top + `<div class="recs">${G.map(table).join('')}${group('This month', `<ul class="rows"><li><label class="inrow"><span>Carried over</span><input id="roll" type="number" inputmode="decimal" step="any" value="${roll}" data-ch="roll"></label></li><li>${btn('carry', '<span class="blue">Use what was left last month</span>', {}, 'tap')}</li><li><span>Not planned yet</span><em>${money(b.pleft, 0)}</em></li></ul>`)}
      ${group('Settings', `<div class="pad set">${select('cur', ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'INR', 'NZD', 'CHF', 'JPY', 'MXN', 'BRL', 'AED', 'SGD', 'ZAR'], s.currency, 'Currency', 'currency')}${select('sd', Array.from({ length: 28 }, (_, i) => i + 1), startDay(), 'My month starts on day', 'startDay')}</div>`)}</div>`;
  }
  const q = st.q.toLowerCase(), list = tx.filter(t => !q || ((t.note || '') + ' ' + (get(t.cat)?.name || '')).toLowerCase().includes(q)).sort((x, y) => x.date < y.date ? 1 : x.date > y.date ? -1 : 0), dates = [...new Set(list.map(t => t.date))];
  return top + `<div class="tools"><label class="find"><span class="sr">Search entries</span><input id="tx-q" type="search" placeholder="Search" value="${esc(st.q)}" data-in="txQ"></label></div>${dates.map(d => group(nice(d), `<ul class="rows">${list.filter(t => t.date === d).map(txRow).join('')}</ul>`, { cls: 'txs' })).join('') || `<div class="card blank"><p>${q ? 'Nothing matches that.' : 'Nothing yet this month.'}</p>${q ? '' : btn('newTx', 'Add spending', {}, 'pill')}</div>`}`;
}
const txRow = t => { const c = get(t.cat), i = c?.group === 'income'; return `<li><button type="button" class="tap" data-act="editTx" data-id="${esc(t.id)}"><span>${esc(t.note || c?.name || 'No category')}${t.note ? `<small>${esc(c?.name || 'No category')}</small>` : ''}</span><em class="${i ? 'inc' : 'amt'}">${i ? '+' : ''}${money(t.amount)}</em></button></li>`; };
moneyTab.charts = { daily: w => {
  const b = budget(st.m), days = []; for (let d = b.from; d <= b.to; d = addDays(d, 1)) days.push(d);
  const inc = {}, out = {}; b.tx.forEach(t => { const o = get(t.cat)?.group === 'income' ? inc : out; o[t.date] = (o[t.date] || 0) + num(t.amount); });
  return flow(w, days.map(d => inc[d] || 0), days.map(d => out[d] || 0), days.map(nice), money);
} };
A.bm = d => { st.m = shiftMonth(st.m, +d.n); return true; }; A.monTab = d => { st.v = d.v; return true; };
A.newCat = d => openForm('cat', { g: d.g }); A.editCat = d => openForm('cat', { id: d.id }); A.newTx = () => { if (!all('cat').length) starters(); openForm('tx'); }; A.starters = () => starters(); A.editTx = d => openForm('tx', { id: d.id });
A.payBill = d => {
  const b = budget(st.m), c = get(d.id), paid = b.tx.filter(t => t.cat === d.id);
  if (paid.length) { if (del(...paid.map(t => t.id))) toast(`${c.name} marked as not paid`, () => put(...paid)); return; }
  if (!num(c.budget)) return toast(`Add an amount to ${c.name} first`);
  let date = `${st.m}-${pad(Math.min(num(c.due) || 1, daysIn(st.m)))}`; if (date < b.from) { const n = shiftMonth(st.m, 1); date = `${n}-${pad(Math.min(num(c.due) || 1, daysIn(n)))}`; }
  if (put({ id: uid(), k: 'tx', cat: c.id, date, amount: num(c.budget), note: '' })) toast(`${c.name} paid, ${money(c.budget)}`);
};
// Common categories with no amounts, for a budget that starts empty.
const starters = () => put(...[['income', 'Salary'], ['income', 'Other income'], ['expense', 'Groceries'], ['expense', 'Dining out'], ['expense', 'Shopping'], ['expense', 'Transportation'], ['expense', 'Everything else'], ['bill', 'Rent'], ['bill', 'Electricity'], ['bill', 'Internet'], ['bill', 'Phone'], ['debt', 'Credit card'], ['saving', 'Savings']].map(([group, name], i) => ({ id: uid() + i, k: 'cat', group, name, budget: 0, due: '', order: i, mine: true })));
const setRoll = v => put({ id: get(`s-roll-${st.m}`) ? `s-roll-${st.m}` : `roll-${st.m}`, k: 'roll', ym: st.m, amount: Math.round(num(v) * 100) / 100 });
A.carry = () => { const v = budget(shiftMonth(st.m, -1)).left; if (setRoll(v)) toast(`Carried over ${money(v)}`); };
C.roll = setRoll; C.currency = v => setSettings({ currency: v }); C.startDay = v => { st.m = null; setSettings({ startDay: +v }); }; C.txQ = v => { st.q = v; return true; };
FORMS.cat = ({ id, g }) => {
  const c = get(id), used = all('tx').filter(t => t.cat === id), group = c?.group || g;
  return { title: c ? `Edit ${c.name}` : `New ${G.find(x => x[0] === group)[1].toLowerCase()}`, values: c || { group }, fields: [{ key: 'name', label: 'Name', req: 1, wide: 1 }, { key: 'budget', label: group === 'income' ? 'Expected each month' : 'Budget each month', type: 'number' }, { key: 'group', label: 'Group', type: 'select', opts: G }, { key: 'due', label: 'Due day, for bills and debt', type: 'number', min: 1, max: 31 }], save: saver('cat', c, { order: c?.order ?? all('cat').length + 20 }), del: c && (() => remove([id, ...used.map(t => t.id)], used.length ? `${c.name} and its ${used.length} entries` : c.name)) };
};
FORMS.tx = ({ id }) => { const t = get(id), cats = all('cat'); return { title: t ? 'Edit entry' : 'Money in or out', values: t || { date: today(), cat: (cats.find(c => c.group === 'expense') || cats[0])?.id }, fields: [{ key: 'amount', label: 'Amount', type: 'number', req: 1 }, { key: 'date', label: 'Date', type: 'date', req: 1 }, { key: 'cat', label: 'Category', type: 'select', opts: [...(!t || get(t.cat) ? [] : [[t?.cat || '', 'No category']]), ...cats.map(c => [c.id, c.name])], wide: 1 }, { key: 'note', label: 'Note', wide: 1 }], save: saver('tx', t), del: t && (() => remove(id, 'the entry')) }; };
