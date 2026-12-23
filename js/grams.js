// Еда по граммам: продукт один раз на 100 г, дальше только вес порции.
import * as L from './logic.js';
import * as F from './fuel.js';
import { h, icon } from './dom.js';
import { app, st, commit, formSheet, form, field, text, decimal, date, primary, quiet, add, number, comma, cap, rel, one } from './ui.js';
const T = { tint: 'sport' }, MAC = [['p', 'Белки', 'Б'], ['f', 'Жиры', 'Ж'], ['c', 'Углеводы', 'У']], kc = (v) => Math.round(v).toLocaleString('ru-RU');
const mac = (x) => MAC.filter(([k]) => x[k] !== undefined).map(([k, , n]) => `${n} ${one(x[k])}`).join(', ');
export function grams(d = app.day, q = '') {
  formSheet('Еда по граммам', () => {
    const out = h('ul'), none = h('p', { class: 'hint' }), inp = h('input', { type: 'search', value: q, 'data-focus': st().foods.length < 6, 'aria-label': 'Найти продукт', placeholder: 'Гречка, творог, яблоко', autocomplete: 'off', maxlength: 80, oninput: () => { q = inp.value; draw(); } });
    const draw = () => { const a = F.foodList(st(), q); none.textContent = a.length ? '' : 'Такого продукта ещё нет. Добавь его один раз, цифры есть на упаковке.'; none.hidden = !!a.length;
      out.replaceChildren(...a.slice(0, 60).map((x) => h('li', { class: 'line' }, h('button', { class: 'text go', onclick: () => weigh(x, d) }, h('span', null, x.name, h('small', null, `${x.id ? '' : 'Примерно '}${one(x.kcal, 0)} ккал на 100 г${mac(x) ? `. ${mac(x)}` : ''}`)), icon('right'))))); };
    draw(); return [inp, add('Новый продукт', () => editFood(null, d, q)), none, out];
  }, T);
}
// Сколько граммов: калории видны сразу, пока набираешь
function weigh(x, d) {
  formSheet(x.name, (s) => {
    const inp = text('g', comma(x.g), { inputmode: 'decimal', 'data-focus': true, placeholder: '150', class: 'grand', oninput: () => show() }), out = h('p', { class: 'num', 'aria-live': 'polite' }), sub = h('p', { class: 'hint' });
    const show = () => { const g = number(inp.value), o = g > 0 && g <= 5000 && F.portion(x, g); out.replaceChildren(o ? kc(o.kcal) : '0', h('i', null, ' ккал')); sub.textContent = o && mac(o) ? mac(o) : `На 100 г ${one(x.kcal, 0)} ккал`; }; show();
    return [form([field('Сколько граммов', inp), h('div', { class: 'chips', role: 'group', 'aria-label': 'Частые порции' }, [50, 100, 150, 200, 250, 300].map((g) => h('button', { type: 'button', class: 'chip', onclick: () => { inp.value = g; show(); } }, String(g)))), h('div', null, out, sub), field('Дата', date('date', d, { max: app.day }))], (f) => {
      const g = number(f.g); if (!g || g > 5000) return 'Напиши вес порции в граммах, например 150.'; if (!L.isDay(f.date) || f.date > app.day) return 'Выбери сегодняшнюю или прошедшую дату.'; const o = F.portion(x, g);
      s.close(); commit((y) => { y.meals.push({ id: L.uid(), date: f.date, ...o, note: F.foodNote(x, g) }); F.keepFood(y, x, g); }, `${F.foodNote(x, g)}: ${kc(o.kcal)} ккал${f.date === app.day ? '' : `, ${rel(f.date)}`}`);
    }, 'Записать'), h('div', { class: 'two' }, quiet('Другой продукт', () => grams(d)), quiet('Исправить продукт', () => editFood(x, d)))];
  }, T);
}
function editFood(x, d, name = '') {
  formSheet(x ? 'Продукт' : 'Новый продукт', (s) => [form([field('Название', text('name', x?.name || cap(name.trim()), { 'data-focus': !x, maxlength: 80, placeholder: 'Плов, мамин' })), field('Калорий на 100 г', decimal('kcal', x?.kcal, { placeholder: '180' })), h('div', { class: 'trio' }, MAC.map(([k, n]) => field(`${n}, г`, decimal(k, x?.[k], { placeholder: '–' })))), h('p', { class: 'hint' }, 'Белки, жиры и углеводы на 100 г можно пропустить.')], (f) => {
    const o = { name: cap(f.name.trim()) }; if (!o.name) return 'Напиши название.'; for (const [k, n] of MAC) if (f[k].trim()) { const v = number(f[k]); if (v === null || v > 100) return `${n}: от 0 до 100 г на 100 г.`; o[k] = v; }
    const v = f.kcal.trim() ? number(f.kcal) : F.fromMacros(o); if (v === null || v > 900 || (!v && !f.kcal.trim())) return 'Калорий на 100 г бывает от 0 до 900.'; o.kcal = v; let kept;
    commit((y) => { if (x?.id) { y.foods = y.foods.filter((z) => z.id !== x.id); o.id = x.id; } kept = F.keepFood(y, o, x?.g); }); weigh(kept, d);
  }, 'Дальше'), x?.id && quiet('Удалить продукт', () => { s.close(); commit((y) => { y.foods = y.foods.filter((z) => z.id !== x.id); }, 'Продукт удалён'); }, 'danger')], T);
}
