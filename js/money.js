import * as L from './logic.js';
import { h, count, bar } from './dom.js';
import { app, st, commit, openSheet, formSheet, form, field, text, money, date, pick, chips, segs, primary, quiet, add, card, stepper, remover, upsert, delRow, drop, SWIPE, euro, cap, rel, fmt, monthName, plural } from './ui.js';
import * as T2 from './stats.js';
import { monthChart, daysChart, duoChart, lineChart, table } from './charts.js';
import { capture } from './app.js';
import { editGoal, saveTo, paceLine } from './goals.js';
let ym = null, all = false, seg = 'month', only = null, open = null;
export const reset = () => { ym = null; all = false; seg = 'month'; only = null; open = null; };
export const catName = (k) => L.catName(st(), k);
export const catPairs = () => st().cats.map((c) => [c.id, c.name]);
const T = { tint: 'money' }, SUM = 'Введи сумму больше нуля.';

// Имя новой категории: готовый объект или текст ошибки
const newCat = (t, id) => { const n = cap(t.trim()).slice(0, 40); return !n ? 'Напиши название категории.' : st().cats.some((c) => c.id !== id && c.name.toLowerCase() === n.toLowerCase()) ? 'Такая категория уже есть.' : { id: id || L.uid(), name: n }; };
export function editExpense(id) {
  const e = st().expenses.find((x) => x.id === id); if (!e) return;
  formSheet('Расход', (s) => {
    const own = h('div', { class: 'body' }), cat = pick('Категория', [...catPairs(), ...(st().cats.length < L.MAX_CATS ? [['+', 'Новая']] : [])], e.cat, (v) => own.replaceChildren(...(v === '+' ? [field('Название категории', text('own', '', { maxlength: 40, placeholder: 'Подарки, аптека' }))] : [])));
    return [form([field('Сумма, €', money('amount', e.amount)), field('На что', text('note', e.note)), cat, own, field('Дата', date('date', e.date, { max: app.day }))], (f) => {
      const a = L.parseAmount(f.amount); if (!a) return 'Введи сумму больше нуля, например 12,50.'; if (!L.isDay(f.date) || f.date > app.day) return 'Выбери сегодняшнюю или прошедшую дату.';
      const c = cat.value === '+' ? newCat(f.own) : null; if (typeof c === 'string') return c;
      s.close(); commit((d) => { if (c) d.cats.push(c); Object.assign(d.expenses.find((x) => x.id === id), { amount: a, note: f.note.trim(), cat: c ? c.id : cat.value, date: f.date }); }, 'Расход сохранён');
    }), remover(s, 'Удалить расход', 'expenses', id, 'Расход удалён')];
  }, T);
}
export const expRow = (e, dated = true) => { const n = e.note || catName(e.cat); return delRow(`${n}, ${euro(e.amount)}`, drop('expenses', e.id, `${n}: расход удалён`), [h('button', { class: 'text', onclick: () => editExpense(e.id) }, n, h('small', null, catName(e.cat) + (dated ? `, ${rel(e.date)}` : ''))), h('b', null, euro(e.amount))]); };

// ---------- категории ----------
function editCat(id) {
  const c = st().cats.find((x) => x.id === id), n = c ? st().expenses.filter((e) => e.cat === id).length : 0;
  formSheet(c ? 'Категория' : 'Новая категория', (s) => [form([field('Название', text('name', c?.name, { maxlength: 40, 'data-focus': true, placeholder: 'Подарки, аптека' }))], (f) => { const x = newCat(f.name, id); if (typeof x === 'string') return x; s.close(); cats(); commit((d) => upsert(d.cats, x), 'Категория сохранена'); }),
    c && id !== 'fun' && [n > 0 && h('p', { class: 'hint' }, `Если удалить, ${n} ${plural(n, 'расход перейдёт', 'расхода перейдут', 'расходов перейдут')} в «${catName('fun')}».`), quiet('Удалить категорию', () => { s.close(); cats(); commit((d) => L.dropCat(d, id), 'Категория удалена'); }, 'danger')],
    id === 'fun' && h('p', { class: 'hint' }, 'Эту категорию можно только переименовать: сюда попадает всё, что приложение не узнало.')], T);
}
export const cats = () => openSheet('Категории', () => [h('p', { class: 'hint' }, `Нажми, чтобы переименовать или удалить. Можно завести до ${L.MAX_CATS}.`), h('ul', null, st().cats.map((c) => { const n = st().expenses.filter((e) => e.cat === c.id).length; return h('li', { class: 'line' }, h('button', { class: 'text', onclick: () => editCat(c.id) }, c.name, h('small', null, n ? `${n} ${plural(n, 'расход', 'расхода', 'расходов')}` : 'Пока пусто'))); })), st().cats.length < L.MAX_CATS && add('Новая категория', () => editCat())], T);
// Одна категория: год по месяцам и траты выбранного месяца
const catSheet = (k) => openSheet(catName(k), () => {
  const now = app.day.slice(0, 7), ms = T2.months(st(), now), v = T2.catMonths(st(), k, ms), avg = T2.usual(st(), k, ym || now), here = L.ofMonth(st(), ym || now).filter((e) => e.cat === k).sort((a, b) => b.date.localeCompare(a.date));
  return [daysChart({ title: 'По месяцам', days: ms, values: v.map((x) => x || null), max: 1, enter: true, ticks: ms.map((m, i) => (i === 0 || i === ms.length - 1 ? fmt(m + '-01', { month: 'short' }).replace('.', '') : '')), summary: avg === null ? '' : `Обычно ${euro(Math.round(avg / 100) * 100)} в месяц`, text: (i) => `${monthName(ms[i])}: ${euro(v[i])}` }),
    h('div', { class: 'row' }, h('h3', null, monthName(ym || now)), h('b', null, euro(L.sum(here)))), here.length ? h('ul', null, here.map((e) => expRow(e))) : h('p', { class: 'hint' }, 'В этом месяце трат нет.'), quiet('Изменить категорию', () => editCat(k))];
}, T);
const editLimit = () => formSheet('Лимит на месяц', (s) => [form([field('Сколько можно потратить, €', money('a', st().limit, { 'data-focus': true }))], (f) => {
  const a = L.parseAmount(f.a); if (!a) return SUM; s.close(); commit((d) => { d.limit = a; }, 'Лимит сохранён');
}), st().limit && quiet('Убрать лимит', () => { s.close(); commit((d) => { d.limit = null; }, 'Лимит убран'); })], T);

export function editIncome(id, d = app.day) {
  const o = st().incomes.find((x) => x.id === id) || { date: d };
  formSheet(id ? 'Доход' : 'Новый доход', (s) => [form([field('Сумма, €', money('a', o.amount, { 'data-focus': !id })), field('Откуда', text('note', o.note, { placeholder: 'Подработка, подарок' })), field('Дата', date('date', o.date, { max: app.day }))], (f) => {
    const a = L.parseAmount(f.a); if (!a) return SUM; if (!L.isDay(f.date) || f.date > app.day) return 'Выбери сегодняшнюю или прошедшую дату.';
    s.close(); commit((d) => upsert(d.incomes, { id: id || L.uid(), amount: a, note: cap(f.note.trim()), date: f.date, salary: !!o.salary }), 'Доход сохранён');
  }), id && remover(s, 'Удалить доход', 'incomes', id, 'Доход удалён')], T);
}
function editSalary() {
  const w = st().salary;
  formSheet('Зарплата', (s) => [h('p', { class: 'hint' }, 'В день зарплаты приложение спросит, пришла ли она. Записать доход можно будет одним касанием.'), form([field('Сумма в месяц, €', money('a', w?.amount, { 'data-focus': !w })), field('Следующая дата', date('date', w?.next || app.day))], (f) => {
    const a = L.parseAmount(f.a); if (!a) return SUM; if (!L.isDay(f.date)) return 'Выбери дату.';
    s.close(); commit((d) => { d.salary = { amount: a, next: f.date, anchor: f.date === w?.next ? w.anchor : +f.date.slice(8) }; }, 'Зарплата сохранена');
  }), w && quiet('Убрать зарплату', () => { s.close(); commit((d) => { d.salary = null; }, 'Зарплата убрана'); }, 'danger')], T);
}
export const salaryRow = () => h('li', { class: 'line' }, h('button', { class: 'text', onclick: editSalary }, 'Зарплата', h('small', null, cap(rel(st().salary.next)))), h('b', null, euro(st().salary.amount)),
  st().salary.next <= app.day && h('button', { class: 'chip', onclick: () => commit((d) => L.getSalary(d, app.day), 'Зарплата записана в доходы') }, 'Пришла'));

export function editDebt(id) {
  const o = st().debts.find((x) => x.id === id) || {};
  formSheet(id ? 'Долг' : 'Новый долг', (s) => {
    const mine = pick('Кто должен', [[false, 'Должны мне'], [true, 'Мой долг']], o.mine ?? false);
    return [form([mine, field('С кем', text('who', o.who, { 'data-focus': !id })), field('Сумма, €', money('a', o.amount))], (f) => {
      const a = L.parseAmount(f.a); if (!f.who.trim()) return 'Напиши имя.'; if (!a) return SUM;
      s.close(); commit((d) => upsert(d.debts, { id: id || L.uid(), who: cap(f.who.trim()), amount: a, mine: mine.value }), 'Долг сохранён');
    }), id && remover(s, 'Долг закрыт', 'debts', id, 'Долг закрыт')];
  }, T);
}
export function editPayment(id) {
  const p = st().payments.find((x) => x.id === id) || { monthly: true };
  formSheet(id ? 'Платёж' : 'Новый платёж', (s) => {
    const monthly = pick('Повтор', [[true, 'Каждый месяц'], [false, 'Один раз']], p.monthly);
    return [form([field('За что', text('name', p.name, { 'data-focus': !id })), field('Сумма, €', money('a', p.amount)), field('Когда платить', date('date', p.date || app.day)), monthly], (f) => {
      const a = L.parseAmount(f.a); if (!f.name.trim()) return 'Напиши, за что платёж.'; if (!a) return SUM; if (!L.isDay(f.date)) return 'Выбери дату.';
      s.close(); commit((d) => upsert(d.payments, { id: id || L.uid(), name: cap(f.name.trim()), amount: a, date: f.date, anchor: f.date === p.date ? p.anchor : +f.date.slice(8), monthly: monthly.value }), 'Платёж сохранён');
    }), id && remover(s, 'Удалить платёж', 'payments', id, 'Платёж удалён')];
  }, T);
}
export const payRow = (p) => delRow(p.name, drop('payments', p.id, `${p.name}: платёж удалён`), [h('button', { class: 'text', onclick: () => editPayment(p.id) }, p.name, h('small', { class: p.date < app.day ? 'late' : '' }, p.date < app.day ? `Срок был ${fmt(p.date, { day: 'numeric', month: 'short' })}` : cap(rel(p.date)))),
  h('b', null, euro(p.amount)), h('button', { class: 'chip', 'aria-label': `Оплачено: ${p.name}`, onclick: () => commit((d) => L.pay(d, p.id, app.day), `${p.name}: оплачено, расход записан`) }, 'Оплачено')], false);
export const sortedPays = () => [...st().payments].sort((a, b) => a.date.localeCompare(b.date));

// ---------- вкладки ----------
const TABS = [['month', 'Месяц'], ['list', 'Траты'], ['save', 'Накопления'], ['pays', 'Платежи']], round = (v) => euro(Math.round(v / 100) * 100);
const turn = (n) => { app.side = n; ym = L.addMonths(ym, n); all = false; only = null; app.enter = 'soft'; app.render(); };
const monthBar = (k) => stepper(monthName(ym), () => turn(-1), () => turn(1), k, ym === app.day.slice(0, 7));
function monthTab() {
  const day = app.day, s = st(), m = L.month(s, ym, day), now = day.slice(0, 7), cur = ym === now, top = Math.max(...m.cats.map((c) => c.amount), 1), enter = app.enter;
  const inc = s.incomes.filter((x) => x.date.startsWith(ym)).sort((a, b) => b.date.localeCompare(a.date)), got = L.sum(inc), kept = L.sum(s.moves.filter((x) => x.date.startsWith(ym)));
  const b = T2.balance(s, T2.months(s, now)), inn = b.reduce((n, x) => n + x.inn, 0), out = b.reduce((n, x) => n + x.out, 0), say = (x) => `${monthName(x.ym)}: пришло ${round(x.inn)}, потрачено ${round(x.out)}`;
  return [
    card(null, monthBar('m'),
      m.left === null || !cur ? [h('p', { class: 'huge' }, count('spent', m.spent, euro)), h('p', { class: 'hint' }, 'Потрачено за месяц')]
        : [h('p', { class: 'huge' }, count('left', m.left, euro)), h('p', { class: 'hint' }, m.left < 0 ? `Лимит превышен. Потрачено ${euro(m.spent)}.` : `Осталось. Можно тратить ${euro(m.perDay)} в день${m.due ? `, платежи на ${euro(m.due)} уже учтены` : ''}.`)],
      monthChart({ cum: m.cum, dim: m.dim, limit: s.limit, name: fmt(ym + '-15', { day: 'numeric', month: 'long' }).replace(/^\d+\s/, ''), enter }),
      h('div', { class: 'two' }, primary('Записать', { onclick: () => capture('expense') }), quiet(s.limit ? 'Изменить лимит' : 'Задать лимит', editLimit))),
    h('section', { class: 'glass card' }, h('div', { class: 'row' }, h('h2', null, 'Куда уходят деньги'), h('button', { class: 'chip', onclick: cats }, 'Категории')),
      m.spent > 0 ? m.cats.filter((c) => c.amount).map((c) => { const u = T2.usual(s, c.k, ym); return h('button', { class: 'cat', 'aria-label': `${c.name}: ${euro(c.amount)}, открыть график`, onclick: () => catSheet(c.k) }, h('div', { class: 'row' }, h('span', null, c.name), h('b', null, euro(c.amount))), bar('cat-' + c.k, c.amount / top), u > 0 && h('small', null, `Обычно ${round(u)} в месяц`)); }) : h('p', { class: 'hint gap' }, 'В этом месяце трат пока нет.')),
    card('Доходы', (got > 0 || kept !== 0) && h('div', { class: 'stats' }, [[got, 'пришло'], [m.spent, 'потрачено'], [Math.abs(kept), kept < 0 ? 'снято' : 'отложено']].map(([v, t]) => h('div', null, h('b', { class: 'fig' }, round(v)), h('small', null, t)))),
      (s.salary || inc.length > 0) && h('ul', null, s.salary && cur && salaryRow(), inc.map((x) => delRow(`${x.note || 'Доход'}, ${euro(x.amount)}`, drop('incomes', x.id, 'Доход удалён'), [h('button', { class: 'text', onclick: () => editIncome(x.id) }, x.note || 'Доход', h('small', null, cap(rel(x.date)))), h('b', null, '+' + euro(x.amount))]))),
      !s.salary && !inc.length && h('p', { class: 'hint' }, 'Запиши зарплату и другие доходы, чтобы видеть, куда уходят деньги.'),
      h('div', { class: 'two' }, quiet('Добавить доход', () => editIncome()), !s.salary && quiet('Указать зарплату', editSalary))),
    inn + out > 0 && card('Доходы и траты', duoChart({ title: 'Доходы и траты по месяцам', months: b.map((x) => x.ym), a: b.map((x) => x.inn), b: b.map((x) => x.out), names: ['доходы', 'траты'], text: (i) => say(b[i]), summary: `За ${b.length} месяцев пришло ${round(inn)}, потрачено ${round(out)}`, enter }),
      table(['Месяц', 'Доходы', 'Траты', 'Разница'], [...b].reverse().map((x) => [monthName(x.ym), round(x.inn), round(x.out), round(x.inn - x.out)])))];
}
function listTab() {
  const ex = L.ofMonth(st(), ym).reverse().sort((a, b) => b.date.localeCompare(a.date)); if (only && !ex.some((e) => e.cat === only)) only = null;
  const used = st().cats.filter((c) => ex.some((e) => e.cat === c.id)), hit = ex.filter((e) => !only || e.cat === only), show = all ? hit : hit.slice(0, 40), days = [...new Set(show.map((e) => e.date))];
  return [card(null, monthBar('l'), h('div', { class: 'row gap' }, h('p', { class: 'num' }, euro(L.sum(hit))), h('span', { class: 'readout' }, `${hit.length} ${plural(hit.length, 'запись', 'записи', 'записей')}`)), used.length > 1 && h('div', { class: 'slide-chips' }, chips('Категория', [[null, 'Все'], ...used.map((c) => [c.id, c.name])], only, (v) => { only = v; app.render(); })),
    h('div', { class: 'two' }, primary('Записать', { onclick: () => capture('expense') }), quiet('Категории', cats))),
  hit.length ? h('section', { class: 'glass card' }, h('p', { class: 'hint' }, SWIPE), days.map((d) => { const a = show.filter((e) => e.date === d); return [h('div', { class: 'row sub' }, h('h3', null, cap(rel(d))), h('span', { class: 'readout' }, euro(L.sum(hit.filter((e) => e.date === d))))), h('ul', null, a.map((e) => expRow(e, false)))]; }), hit.length > show.length && quiet(`Показать все ${hit.length}`, () => { all = true; app.render(); }))
    : h('p', { class: 'big-empty' }, 'В этом месяце трат пока нет.')];
}
function saving(g) {
  const mv = st().moves.filter((m) => m.goal === g.id).sort((a, b) => a.date.localeCompare(b.date)), base = g.saved - L.sum(mv), full = open === g.id, pts = []; let acc = base;
  for (const m of mv) { acc += m.amount; pts.at(-1)?.d === m.date ? (pts.at(-1).v = acc / 100) : pts.push({ d: m.date, v: acc / 100 }); }
  const rows = [...mv].reverse(), say = (v) => euro(Math.round(v * 100));
  return h('section', { class: 'glass card' }, h('button', { class: 'goal', onclick: () => editGoal(g.id) }, h('span', null, h('b', null, g.name)), h('b', null, `${Math.floor(Math.min(1, g.saved / g.target) * 100)}%`)), bar('goal-' + g.id, g.saved / g.target), h('p', { class: 'hint' }, `${euro(g.saved)} из ${euro(g.target)}. ${paceLine(g)}`),
    h('div', { class: 'two' }, primary('Отложить', { onclick: () => saveTo(g.id) }), g.saved > 0 && quiet('Снять', () => saveTo(g.id, -1))),
    pts.length > 1 && lineChart({ title: `Накопления, ${g.name}`, pts, say, enter: app.enter }),
    rows.length > 0 && [h('h3', { class: 'gap' }, 'История'), h('ul', null, (full ? rows : rows.slice(0, 4)).map((m) => delRow(`${m.amount < 0 ? 'снято' : 'отложено'} ${euro(Math.abs(m.amount))}, ${rel(m.date)}`, () => commit((d) => L.dropMove(d, m.id), 'Запись удалена'), [h('button', { class: 'text', onclick: () => saveTo(g.id, 1, m) }, m.amount < 0 ? 'Снято' : 'Отложено', h('small', null, cap(rel(m.date)))), h('b', null, (m.amount < 0 ? '−' : '+') + euro(Math.abs(m.amount)))])),
      (full || rows.length <= 4) && base !== 0 && h('li', { class: 'line' }, h('span', { class: 'text' }, base > 0 ? 'Было раньше' : 'Поправка суммы'), h('b', null, euro(base)))), rows.length > 4 && !full && quiet(`Показать все ${rows.length}`, () => { open = g.id; app.render(); })]);
}
function saveTab() {
  const goals = st().goals.filter((g) => g.target && !g.done), kept = goals.reduce((n, g) => n + g.saved, 0);
  return [goals.length > 1 && card(null, h('p', { class: 'num' }, count('kept', kept, euro)), h('p', { class: 'hint' }, `Накоплено на ${goals.length} ${plural(goals.length, 'цель', 'цели', 'целей')}`)), goals.length ? goals.map(saving) : h('p', { class: 'big-empty' }, 'Выбери, на что копишь, и следи, как растёт сумма.'), quiet(goals.length ? 'Ещё одна цель' : 'Поставить цель', () => editGoal(null, true))];
}
function paysTab() {
  const s = st();
  return [card('Платежи', s.payments.length ? [h('p', { class: 'hint' }, 'Кнопка «Оплачено» сама запишет расход.'), h('ul', null, sortedPays().map(payRow))] : h('p', { class: 'hint' }, 'Аренда, интернет, подписки. Приложение напомнит за три дня.'), add('Добавить платёж', () => editPayment())),
    card('Долги', [[false, 'Должны мне'], [true, 'Мои долги']].map(([mine, t]) => { const x = s.debts.filter((d) => d.mine === mine); return x.length > 0 && [h('div', { class: 'row sub' }, h('h3', null, t), h('b', null, euro(L.sum(x)))), h('ul', null, x.map((d) => delRow(`${d.who}, ${euro(d.amount)}`, drop('debts', d.id, `${d.who}: долг удалён`), [h('button', { class: 'text', onclick: () => editDebt(d.id) }, d.who), h('b', null, euro(d.amount))])))]; }), add('Записать долг', () => editDebt()))];
}
export function view() {
  ym ||= app.day.slice(0, 7);
  return [segs('Деньги', TABS, seg, (v) => { seg = v; all = false; only = null; app.enter = 'soft'; app.render(); }), { month: monthTab, list: listTab, save: saveTab, pays: paysTab }[seg]()];
}
