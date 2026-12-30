import { esc, num, sum, pct, today, uid, pad, daysIn, shiftMonth, monthName, addDays, nice, bar, donut, lines, LIGHT, clamp } from './lib.js';
import { all, get, put, del, settings, setSettings } from './store.js';
import { A, C, FORMS, head, btn, check, select, openForm, remove, saver, toast } from './ui.js';

export const G = [['income', 'Income'], ['expense', 'Expenses'], ['bill', 'Bills'], ['debt', 'Debt'], ['saving', 'Savings']];
const COL = { expense: LIGHT[0], bill: LIGHT[1], debt: LIGHT[2], saving: LIGHT[3], income: LIGHT[4] };
export const money = (v, d = 2) => new Intl.NumberFormat(undefined, { style: 'currency', currency: settings().currency, minimumFractionDigits: d, maximumFractionDigits: d }).format(num(v));
const startDay = () => clamp(Math.round(num(settings().startDay)) || 1, 1, 28);
const current = () => { const t = today(); return +t.slice(8) >= startDay() ? t.slice(0, 7) : shiftMonth(t.slice(0, 7), -1); };
const st = { m: null, q: '', more: false };
export function budget(ym = current()) {
  const sd = pad(startDay()), from = `${ym}-${sd}`, to = addDays(`${shiftMonth(ym, 1)}-${sd}`, -1);
  const tx = all('tx').filter(t => t.date >= from && t.date <= to), cats = all('cat').sort((a, b) => num(a.order) - num(b.order)), by = {}, spent = {}, plan = {};
  tx.forEach(t => { by[t.cat] = (by[t.cat] || 0) + num(t.amount); });
  G.forEach(([g]) => { const cs = cats.filter(c => c.group === g); spent[g] = sum(cs, c => by[c.id]); plan[g] = sum(cs, c => c.budget); });
  spent.expense += sum(tx.filter(t => !get(t.cat)), t => t.amount);
  const rollDoc = get(`roll-${ym}`) || get(`s-roll-${ym}`), roll = num(rollDoc?.amount), out = spent.expense + spent.bill + spent.debt + spent.saving, pout = plan.expense + plan.bill + plan.debt + plan.saving;
  return { ym, from, to, tx, cats, by, spent, plan, roll, out, pout, left: roll + spent.income - out, pleft: roll + plan.income - pout };
}
export function moneyTab() {
  st.m ||= current();
  const b = budget(st.m), { spent, plan, by, cats, tx, roll } = b, s = settings(), q = st.q.toLowerCase();
  const table = ([g, name]) => { const cs = cats.filter(c => c.group === g), inc = g === 'income';
    return `<section class="gt" style="--c:${COL[g]}"><div class="row"><h3>${name}</h3><span><b>${money(spent[g])}</b> of ${money(plan[g], 0)}</span></div><ul>${cs.map(c => { const v = num(by[c.id]), p = pct(v, num(c.budget)), over = !inc && g !== 'saving' && v > num(c.budget) + .004; return `<li>${g === 'bill' ? check('payBill', v > 0, `${c.name} paid`, { id: c.id }) : ''}<button type="button" class="bare" data-act="editCat" data-id="${esc(c.id)}"><span>${esc(c.name)}${c.due ? ` <small>due ${c.due}</small>` : ''}</span><span class="${over ? 'over' : ''}">${money(v)}<small> of ${money(c.budget, 0)}${over ? ', over' : ''}</small></span>${bar(p, over ? 'overb' : '')}</button></li>`; }).join('') || '<li class="empty">Nothing here yet.</li>'}</ul>${btn('newCat', `Add to ${name.toLowerCase()}`, { g }, 'soft')}</section>`; };
  const list = tx.filter(t => !q || ((t.note || '') + ' ' + (get(t.cat)?.name || '')).toLowerCase().includes(q)).sort((a, c) => a.date < c.date ? 1 : a.date > c.date ? -1 : 0), shown = st.more || q ? list : list.slice(0, 8);
  const top = cats.filter(c => ['expense', 'bill', 'debt'].includes(c.group) && by[c.id] > 0).sort((x, y) => by[y.id] - by[x.id]).slice(0, 10), tm = num(by[top[0]?.id]);
  const bva = [['Income', plan.income, spent.income], ['Expenses', plan.expense, spent.expense], ['Bills', plan.bill, spent.bill], ['Debt', plan.debt, spent.debt], ['Savings', plan.saving, spent.saving]], bm = Math.max(1, ...bva.flatMap(x => [x[1], x[2]]));
  const inNow = today() >= b.from && today() <= b.to;
  return head('Where my money goes') + `<div class="sheetp"><div class="row"><div class="step">${btn('bm', '‹', { n: -1 }, 'sq')}<h2>${monthName(st.m)}</h2>${btn('bm', '›', { n: 1 }, 'sq')}</div><p class="per">${nice(b.from)} to ${nice(b.to)}</p></div>
    <dl class="cards"><div style="background:#dcc9b8"><dt>What came in</dt><dd>${money(spent.income + roll)}</dd><dd class="s">${roll ? `Includes ${money(roll)} carried over` : 'Income this month'}</dd></div><div style="background:#c3d3e0"><dt>What I spent</dt><dd>${money(b.out)}</dd><dd class="s">Expenses, bills, debt and savings</dd></div><div style="background:#e6d7b0"><dt>Left to spend</dt><dd>${money(b.left)}</dd><dd class="s">${b.left < 0 ? 'You’ve spent more than came in' : inNow ? `About ${money(b.left / Math.max(1, Math.round((new Date(b.to) - new Date(today())) / 864e5) + 1))} a day` : 'At the end of the month'}</dd></div><div style="background:#cbd8cc"><dt>Left to budget</dt><dd>${money(b.pleft)}</dd><dd class="s">${b.pleft < 0 ? 'Your plan is over your income' : 'Income not planned for yet'}</dd></div></dl>
    ${cats.length ? '' : `<div class="start"><p><b>Set up your budget.</b> Begin with common categories, then tap each one to put in your own amount.</p>${btn('starters', 'Add starter categories', {}, 'go')}</div>`}
    <form class="quick" data-form="tx"><h2>Add money in or out</h2><label><span>Amount</span><input id="q-amt" type="number" inputmode="decimal" step="any" min="0" placeholder="0.00"></label><label><span>Category</span><select id="q-cat">${G.map(([g, n]) => `<optgroup label="${n}">${cats.filter(c => c.group === g).map(c => `<option value="${esc(c.id)}"${c.group === 'expense' && c === cats.find(x => x.group === 'expense') ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>`).join('')}</select></label><label><span>Date</span><input id="q-date" type="date" value="${inNow ? today() : b.from}"></label><label class="gr"><span>Note</span><input id="q-note" type="text" placeholder="What was it for?"></label><button class="go">Add</button></form>
    <div class="two"><section><h2>Where it goes</h2>${donut(G.slice(1).map(([g, n]) => ({ label: n, value: Math.round(spent[g] * 100) / 100, color: COL[g] })), money(b.out, 0), v => money(v, 0))}</section>
    <section><h2>My top ${top.length > 1 ? Math.min(10, top.length) + ' ' : ''}expenses</h2><ol class="top">${top.map(c => `<li><span>${esc(c.name)}</span><i style="width:${by[c.id] / tm * 100}%;background:${COL[c.group]}"></i><b>${money(by[c.id], 0)}</b></li>`).join('') || '<li class="empty">Your biggest spends will line up here.</li>'}</ol></section></div>
    <section><div class="row"><h2>Money in and out, day by day</h2><ul class="legend in"><li><b style="background:${LIGHT[0]}"></b><span>In</span></li><li><b style="background:${LIGHT[1]}"></b><span>Out</span></li></ul></div><div data-chart="daily"></div></section>
    <div class="two"><section><h2>Budget and actual</h2><ul class="legend in"><li><b style="background:#46514f"></b><span>Budget</span></li><li><b style="background:${LIGHT[0]}"></b><span>Actual</span></li></ul><div class="bva">${bva.map(([n, p, a]) => `<div data-tip="${n}: ${esc(money(a))} of ${esc(money(p))}"><span>${n}</span><p><i style="width:${p / bm * 100}%;background:#46514f"></i><i style="width:${a / bm * 100}%;background:${LIGHT[0]}"></i></p></div>`).join('')}</div></section>
    <section><h2>Cash flow</h2><table class="cash"><thead><tr><th></th><th>Budget</th><th>Actual</th></tr></thead><tbody><tr><th>Carried over</th><td colspan="2"><input id="roll" type="number" inputmode="decimal" step="any" value="${roll}" aria-label="Money carried over from last month" data-ch="roll"></td></tr>${bva.map(([n, p, a], i) => `<tr><th>${n}</th><td>${i ? '−' : '+'}${money(p, 0)}</td><td>${i ? '−' : '+'}${money(a, 0)}</td></tr>`).join('')}</tbody><tfoot><tr><th>Left</th><td>${money(b.pleft, 0)}</td><td>${money(b.left, 0)}</td></tr></tfoot></table>${btn('carry', 'Use what was left last month', {}, 'soft')}</section></div>
    <h2>My budget</h2><div class="groups">${G.map(table).join('')}</div>
    <section><div class="row"><h2>Everything in ${monthName(st.m).split(' ')[0]}</h2><label class="find"><span class="sr">Search entries</span><input id="tx-q" type="search" placeholder="Search entries" value="${esc(st.q)}" data-in="txQ"></label></div><ul class="txs">${shown.map(t => { const c = get(t.cat); return `<li><button type="button" class="bare" data-act="editTx" data-id="${esc(t.id)}"><time>${nice(t.date)}</time><span>${esc(t.note || c?.name || 'No category')}<small>${esc(c?.name || 'No category')}</small></span><b class="${c?.group === 'income' ? 'inc' : ''}">${c?.group === 'income' ? '+' : '−'}${money(t.amount)}</b></button></li>`; }).join('') || `<li class="empty">${q ? 'Nothing matches that search.' : 'Add your first one above.'}</li>`}</ul>${list.length > 8 && !q ? btn('txMore', st.more ? 'Show fewer' : `Show all ${list.length}`, {}, 'soft') : ''}</section>
    <div class="row set">${select('cur', ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'INR', 'NZD', 'CHF', 'JPY', 'MXN', 'BRL', 'AED', 'SGD', 'ZAR'], s.currency, 'Currency', 'currency')}${select('sd', Array.from({ length: 28 }, (_, i) => i + 1), startDay(), 'My month starts on day', 'startDay')}</div></div>`;
}
moneyTab.charts = { daily: w => {
  const b = budget(st.m), days = []; for (let d = b.from; d <= b.to; d = addDays(d, 1)) days.push(d);
  const inc = {}, out = {}; b.tx.forEach(t => { const o = get(t.cat)?.group === 'income' ? inc : out; o[t.date] = (o[t.date] || 0) + num(t.amount); });
  return lines(w, [{ name: 'in', color: LIGHT[0], vals: days.map(d => inc[d] || 0) }, { name: 'out', color: LIGHT[1], vals: days.map(d => out[d] || 0) }], days.map(nice), money);
} };
A.bm = d => { st.m = shiftMonth(st.m, +d.n); st.more = false; return true; }; A.txMore = () => { st.more = !st.more; return true; };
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
export function quickAdd(form) {
  const a = form.querySelector('#q-amt'), amount = Math.round(num(a.value) * 100) / 100, cat = form.querySelector('#q-cat').value, date = form.querySelector('#q-date').value;
  if (!cat) return toast('Add a category under My budget first');
  if (!(amount > 0)) { toast('Type an amount first'); a.focus(); return; }
  if (!date) return toast('Choose a date');
  const id = uid(), note = form.querySelector('#q-note').value.trim(); a.value = ''; form.querySelector('#q-note').value = '';
  if (put({ id, k: 'tx', cat, date, amount, note })) toast(`Added ${money(amount)} to ${get(cat)?.name}`, () => del(id));
}
FORMS.cat = ({ id, g }) => {
  const c = get(id), used = all('tx').filter(t => t.cat === id), group = c?.group || g;
  return { title: c ? `Edit ${c.name}` : `Add to ${G.find(x => x[0] === group)[1].toLowerCase()}`, values: c || { group }, fields: [{ key: 'name', label: 'Name', req: 1, wide: 1 }, { key: 'budget', label: group === 'income' ? 'Expected each month' : 'Budget each month', type: 'number' }, { key: 'group', label: 'Group', type: 'select', opts: G }, { key: 'due', label: 'Due day, for bills and debt', type: 'number', min: 1, max: 31 }], save: saver('cat', c, { order: c?.order ?? all('cat').length + 20 }), del: c && (() => remove([id, ...used.map(t => t.id)], used.length ? `${c.name} and its ${used.length} entries` : c.name)) };
};
FORMS.tx = ({ id }) => { const t = get(id), cats = all('cat'); return { title: t ? 'Edit entry' : 'Add money in or out', values: t || { date: today(), cat: (cats.find(c => c.group === 'expense') || cats[0])?.id }, fields: [{ key: 'amount', label: 'Amount', type: 'number', req: 1 }, { key: 'date', label: 'Date', type: 'date', req: 1 }, { key: 'cat', label: 'Category', type: 'select', opts: [...(!t || get(t.cat) ? [] : [[t?.cat || '', 'No category']]), ...cats.map(c => [c.id, c.name])], wide: 1 }, { key: 'note', label: 'Note', wide: 1 }], save: saver('tx', t), del: t && (() => remove(id, 'the entry')) }; };
