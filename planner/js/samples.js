// Example entries, laid out around today's date. They are never written to storage by themselves:
// the store shows them until "Clear the examples" is pressed, and keeps only the ones a person edits.
import { iso, pad, daysIn, shiftMonth, addDays } from './lib.js';

export function samples(t) {
  const out = [], Y = t.slice(0, 4), ym = t.slice(0, 7), D = +t.slice(8), M = +t.slice(5, 7);
  const add = (id, k, o) => out.push({ id: 's-' + id, k, ...o });
  const back = n => addDays(t, -n);

  // Books
  [
    ['The Midnight Library', 'Matt Haig', 'Fiction', 'Paperback', 304, 'reading', 0, 182],
    ['Fourth Wing', 'Rebecca Yarros', 'Fantasy', 'Hardcover', 528, 'reading', 0, 96],
    ['Atomic Habits', 'James Clear', 'Self-help', 'Audiobook', 320, 'reading', 0, 250],
    ['Verity', 'Colleen Hoover', 'Thriller', 'Paperback', 336, 'finished', 5, 12, 1],
    ['It Ends with Us', 'Colleen Hoover', 'Romance', 'Paperback', 384, 'finished', 4, 33],
    ['It Starts with Us', 'Colleen Hoover', 'Romance', 'Paperback', 336, 'finished', 4, 47],
    ['The Housemaid', 'Freida McFadden', 'Thriller', 'E-book', 336, 'finished', 5, 68, 1],
    ['The Seven Husbands of Evelyn Hugo', 'Taylor Jenkins Reid', 'Fiction', 'Hardcover', 400, 'finished', 5, 90, 1],
    ['Beach Read', 'Emily Henry', 'Romance', 'Paperback', 384, 'finished', 4, 118],
    ['The Thursday Murder Club', 'Richard Osman', 'Mystery', 'Audiobook', 384, 'finished', 4, 140],
    ['Circe', 'Madeline Miller', 'Fantasy', 'Paperback', 400, 'finished', 5, 171, 1],
    ['The Psychology of Money', 'Morgan Housel', 'Self-help', 'E-book', 256, 'finished', 4, 205],
    ['Pride and Prejudice', 'Jane Austen', 'Romance', 'Hardcover', 432, 'finished', 5, 236, 1],
    ['And Then There Were None', 'Agatha Christie', 'Mystery', 'Paperback', 272, 'finished', 4, 270],
    ['Project Hail Mary', 'Andy Weir', 'Sci-fi', 'Audiobook', 496, 'finished', 5, 301],
    ['The Hobbit', 'J.R.R. Tolkien', 'Fantasy', 'Paperback', 310, 'finished', 3, 330],
    ['Tomorrow, and Tomorrow, and Tomorrow', 'Gabrielle Zevin', 'Fiction', 'Hardcover', 416, 'next', 0, 0],
    ['Gone Girl', 'Gillian Flynn', 'Thriller', 'E-book', 432, 'next', 0, 0],
    ['The Song of Achilles', 'Madeline Miller', 'Fantasy', 'Paperback', 384, 'next', 0, 0],
    ['Happy Place', 'Emily Henry', 'Romance', 'Hardcover', 400, 'wishlist', 0, 0, 0, 18],
    ['Dune', 'Frank Herbert', 'Sci-fi', 'Paperback', 688, 'wishlist', 0, 0, 0, 12],
  ].forEach(([title, author, genre, format, pages, status, rating, n, fav, price], i) => add('book' + i, 'book', {
    title, author, genre, format, pages, status, rating, fav: !!fav, price: price || 0,
    page: status === 'reading' ? n : status === 'finished' ? pages : 0,
    start: status === 'reading' ? back(9 + i * 4) : status === 'finished' ? back(n + 9) : '',
    end: status === 'finished' ? back(n) : '',
    review: { Verity: 'Read it in two sittings. I still go back and forth on the letter.', Circe: 'Slow at first, then I couldn’t put it down. The ending is perfect.', 'The Hobbit': 'Cosy, but the middle dragged for me.', 'Pride and Prejudice': 'Funnier than I remembered. Reread every winter.' }[title] || '',
    quote: title === 'Pride and Prejudice' ? 'I declare after all there is no enjoyment like reading!' : '',
  }));

  // Year
  [['New Year’s Day', '01-01', 'holiday'], ['Valentine’s Day', '02-14', 'holiday'], ['Mom’s birthday', '03-09', 'birthday'], ['Maya’s birthday', '05-21', 'birthday'], ['Independence Day', '07-04', 'holiday'], ['Dad’s birthday', '08-17', 'birthday'], ['Halloween', '10-31', 'holiday'], ['Sam’s birthday', '11-12', 'birthday'], ['Christmas Day', '12-25', 'holiday'], ['New Year’s Eve', '12-31', 'holiday']]
    .forEach(([title, d, type], i) => add('date' + i, 'date', { title, type, date: `${Y}-${d}`, yearly: true }));
  ['Read 20 books', 'Save three months of rent', 'Learn to make sourdough', 'Run a 10K', 'Take one solo trip'].forEach((text, i) => add('yg' + i, 'ygoal', { year: Y, text, done: i % 2 === 0 && M > 6 }));
  const focus = ['Reset the house', 'Move every day', 'Spring clean', 'Say yes more', 'Close one open loop', 'Plan the summer', 'Slow mornings', 'Finish what I started', 'Back to routine', 'Cook at home', 'Save a little extra', 'Rest and look back'];
  const todo = ['Pay utility bills', 'Meal prep for the week', 'Dinner with Sarah', 'Book the dentist', 'Farmers market', 'Evening gym session', 'Call parents', 'Organize photos', 'Coffee with Alex', 'Review the budget', 'Book club', 'Change the sheets'];
  for (let m = 1; m <= 12; m++) {
    const k = `${Y}-${pad(m)}`;
    out.push({ id: 's-focus-' + k, k: 'focus', month: k, text: focus[m - 1] });
    [3, 8, 13, 17, 22, 27].forEach((d, i) => { const date = `${k}-${pad(d)}`; if (date !== t) add(`task${m}-${i}`, 'task', { date, text: todo[(m * 5 + i) % 12], done: date < t && (m + i) % 5 !== 0 }); });
    ['Two no-spend weekends', 'Try one new recipe'].forEach((text, i) => add(`mg${m}-${i}`, 'mgoal', { month: k, text, done: m < M && (m + i) % 3 !== 0 }));
  }
  ['Pick up dry cleaning', 'Reply to Maya', 'Plan next week’s dinners'].forEach((text, i) => add('today' + i, 'task', { date: t, text, done: i === 0 }));

  // Recipes: ingredients are [amount, unit, name, category]
  [
    ['Omelet waffles', 'Breakfast', 'waffle', 15, 15, 4, 138, [15, 15, 5, 10], [[8, '', 'eggs', 'Dairy'], [2, 'cups', 'chopped veggies', 'Vegetables'], [1, 'cup', 'ham, diced', 'Meat'], [.5, 'cup', 'shredded cheese', 'Dairy'], [1, '', 'avocado', 'Fruit'], [1, 'tbsp', 'oil', 'Pantry']], ['Beat the eggs in a big bowl.', 'Stir in the veggies, ham and cheese. Salt and pepper.', 'Grease the waffle iron with oil.', 'Pour in the mixture and cook 2 minutes, or until golden.', 'Top with sliced avocado and serve hot.']],
    ['Bell pepper egg cups', 'Breakfast', 'peppers', 10, 30, 4, 205, [15, 8, 12, 2], [[4, '', 'bell peppers', 'Vegetables'], [8, '', 'eggs', 'Dairy'], [.25, 'cup', 'shredded cheese', 'Dairy'], [.25, 'tsp', 'salt', 'Pantry'], [.25, 'tsp', 'pepper', 'Pantry']], ['Heat the oven to 400°F.', 'Halve the peppers through the stem and take out the seeds.', 'Bake cut side up for 15 minutes.', 'Crack an egg into each half. Season and add cheese.', 'Bake until the whites are set, 15 more minutes.']],
    ['Cottage cheese eggs', 'Breakfast', 'eggs', 5, 7, 1, 240, [24, 5, 14, 0], [[2, '', 'eggs', 'Dairy'], [.25, 'cup', 'cottage cheese', 'Dairy'], [1, 'tsp', 'butter', 'Dairy'], [1, 'tbsp', 'chives, chopped', 'Vegetables']], ['Whisk the eggs with a pinch of salt.', 'Melt the butter over low heat.', 'Add the eggs and stir slowly until almost set.', 'Fold in the cottage cheese and chives.']],
    ['Burrata bruschetta', 'Starter', 'toast', 10, 10, 4, 225, [9, 22, 11, 2], [[1, '', 'loaf ciabatta', 'Bakery'], [200, 'g', 'burrata', 'Dairy'], [250, 'g', 'cherry tomatoes', 'Vegetables'], [2, 'tbsp', 'olive oil', 'Pantry'], [1, 'handful', 'basil', 'Vegetables']], ['Halve the tomatoes and toss with half the oil and some salt.', 'Slice the bread, brush with the rest of the oil.', 'Grill 2 minutes a side until lightly charred.', 'Tear over the burrata, add tomatoes and basil.']],
    ['Roasted tomato soup', 'Main', 'soup', 10, 40, 4, 180, [5, 24, 8, 6], [[1, 'kg', 'ripe tomatoes', 'Vegetables'], [1, '', 'onion', 'Vegetables'], [4, 'cloves', 'garlic', 'Vegetables'], [2, 'cups', 'vegetable stock', 'Pantry'], [2, 'tbsp', 'olive oil', 'Pantry'], [.25, 'cup', 'cream', 'Dairy']], ['Heat the oven to 400°F. Quarter the tomatoes and onion.', 'Roast with garlic and oil for 30 minutes.', 'Simmer with the stock for 10 minutes.', 'Blend until smooth, then swirl in the cream.']],
    ['Iced matcha latte', 'Drink', 'drink', 5, 0, 1, 130, [8, 15, 4, 1], [[2, 'tsp', 'matcha', 'Pantry'], [.25, 'cup', 'hot water', ''], [1, 'cup', 'milk', 'Dairy'], [1, 'tsp', 'honey', 'Pantry']], ['Sift the matcha into a bowl.', 'Whisk with hot water until foamy.', 'Fill a glass with ice, add milk and honey.', 'Pour the matcha over the top.']],
  ].forEach(([title, course, art, prep, cook, servings, cal, m, ing, steps], i) => add('rec' + i, 'recipe', { title, course, art, prep, cook, servings, cal, protein: m[0], carbs: m[1], fat: m[2], fiber: m[3], ingredients: ing.map(([q, u, n, c]) => ({ q, u, n, c })), steps, link: '', fav: i === 0 || i === 4 }));

  // Habits
  const tick = (h, k, on) => out.push({ id: `tick-s-${h}-${k}`, k: 'tick', habit: 's-' + h, ym: k, on });
  ['Pilates', 'Walk 10k steps', 'Drink water', 'Read 10–20 pages', 'Meditate'].forEach((name, i) => {
    add('hab' + i, 'habit', { freq: 'day', name, order: i });
    for (let b = 0; b < 3; b++) { const k = shiftMonth(ym, -b), last = b ? daysIn(k) : D - 1; tick('hab' + i, k, Array.from({ length: last }, (_, d) => d + 1).filter(d => (d * (i + 3) + i * 7 + b) % (i + 6) > (i === 2 ? 0 : 1) || (!b && d > D - 4 - i))); }
  });
  ['Change the sheets', 'Call home', 'Water the plants'].forEach((name, i) => { add('wk' + i, 'habit', { freq: 'week', name, order: i }); tick('wk' + i, ym, Array.from({ length: Math.ceil(D / 7) - 1 }, (_, w) => w + 1).filter(w => (w + i) % 4)); });
  [['Pay the bills', 1], ['Track my budget', 5], ['Back up my photos', 20]].forEach(([name, day], i) => { add('mo' + i, 'habit', { freq: 'month', name, day, order: i }); tick('mo' + i, ym, D > day ? [1] : []); });

  // Budget
  const cats = [['income', 'Salary', 3600], ['income', 'Freelance', 500], ['income', 'Side hustle', 200], ['expense', 'Groceries', 420], ['expense', 'Dining out', 160], ['expense', 'Shopping', 150], ['expense', 'Transportation', 90], ['expense', 'Entertainment', 60], ['expense', 'Personal care', 50],
    ['bill', 'Rent', 1350, 1], ['bill', 'Electricity', 85, 5], ['bill', 'Internet', 55, 8], ['bill', 'Mobile phone', 40, 12], ['bill', 'Car insurance', 110, 18], ['debt', 'Student loan', 220, 15], ['debt', 'Credit card', 150, 20], ['saving', 'Emergency fund', 300], ['saving', 'Holiday fund', 120]];
  cats.forEach(([group, name, budget, due], i) => add('cat' + i, 'cat', { group, name, budget, due: due || '', order: i }));
  for (let b = 0; b < 3; b++) {
    const k = shiftMonth(ym, -b), last = b ? daysIn(k) : D; let n = 0;
    const tx = (d, c, amount, note = '') => { if (d <= last) add(`tx${b}-${n++}`, 'tx', { date: `${k}-${pad(d)}`, cat: 's-cat' + c, amount, note }); };
    tx(1, 0, 1800, 'First paycheck'); tx(15, 0, 1800, 'Second paycheck'); tx(9, 1, 380 + b * 60, 'Logo project'); tx(22, 2, 145);
    [[2, 86.4], [9, 72.15], [16, 94.8], [23, 81.3], [28, 38.2]].forEach(([d, a]) => tx(d, 3, a, 'Weekly shop'));
    [[4, 32.5, 'Tacos'], [11, 54, 'Birthday dinner'], [19, 28.75, 'Brunch'], [26, 61.2, 'Date night']].forEach(([d, a, s]) => tx(d, 4, a, s));
    tx(7, 5, 68, 'Jeans'); tx(21, 5, 42.5, 'Candles'); tx(3, 6, 40, 'Gas'); tx(17, 6, 38.6, 'Gas'); tx(13, 7, 24, 'Movie tickets'); tx(20, 8, 45, 'Haircut');
    [9, 10, 11, 12, 13, 14, 15].forEach(c => tx(cats[c][3], c, c === 10 ? 78.4 : cats[c][2]));
    tx(2, 16, 300); tx(16, 17, 120);
  }
  out.push({ id: 's-roll-' + ym, k: 'roll', ym, amount: 240 });
  return out;
}
export const isSample = id => id.startsWith('s-') || id.startsWith('tick-s-');
