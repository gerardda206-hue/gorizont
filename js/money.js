import * as L from './logic.js';
import { h, count, bar } from './dom.js';
import { app, st, commit, formSheet, form, field, text, money, date, pick, chips, primary, quiet, add, card, stepper, remover, upsert, euro, cap, rel, dm, fmt, monthName, redraw } from './ui.js';
import { monthChart, daysChart } from './charts.js';
import { capture } from './app.js';
import { editGoal, saveTo, paceLine } from './goals.js';
let ym = null, all = false;
export const reset = () => { ym = null; all = false; };
export const catName = (k) => L.CATS.find((c) => c[0] === k)[1];
const T = { tint: 'money' }, SUM = 'Введи сумму больше нуля.';

export function editExpense(id) {
  const e = st().expenses.find((x) => x.id === id); if (!e) return;
  formSheet('Расход', (s) => {
    const cat = pick('Категория', L.CATS, e.cat);
    return [form([field('Сумма, €', money('amount', e.amount)), field('На что', text('note', e.note)), cat, field('Дата', date('date', e.date, { max: app.day }))], (f) => {
      const a = L.parseAmount(f.amount); if (!a) return 'Введи сумму больше нуля, например 12,50.'; if (!L.isDay(f.date) || f.date > app.day) return 'Выбери сегодняшнюю или прошедшую дату.';
      s.close(); commit((d) => Object.assign(d.expenses.find((x) => x.id === id), { amount: a, note: f.note.trim(), cat: cat.value, date: f.date }), 'Расход сохранён');
    }), remover(s, 'Удалить расход', 'expenses', id, 'Расход удалён')];
  }, T);
}
export const expRow = (e) => h('li', { class: 'line' }, h('button', { class: 'text', onclick: () => editExpense(e.id) }, e.note || catName(e.cat), h('small', null, `${catName(e.cat)}, ${rel(e.date)}`)), h('b', null, euro(e.amount)));
const editLimit = () => formSheet('Лимит на месяц', (s) => [form([field('Сколько можно потратить, €', money('a', st().limit, { 'data-focus': true }))], (f) => {
  const a = L.parseAmount(f.a); if (!a) return SUM; s.close(); commit((d) => { d.limit = a; }, 'Лимит сохранён');
}), st().limit && quiet('Убрать лимит', () => { s.close(); commit((d) => { d.limit = null; }, 'Лимит убран'); })], T);

function editIncome(id) {
  const o = st().incomes.find((x) => x.id === id) || { date: app.day };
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

function editDebt(id) {
  const o = st().debts.find((x) => x.id === id) || {};
  formSheet(id ? 'Долг' : 'Новый долг', (s) => {
    const mine = pick('Кто должен', [[false, 'Должны мне'], [true, 'Мой долг']], o.mine ?? false);
    return [form([mine, field('С кем', text('who', o.who, { 'data-focus': !id })), field('Сумма, €', money('a', o.amount))], (f) => {
      const a = L.parseAmount(f.a); if (!f.who.trim()) return 'Напиши имя.'; if (!a) return SUM;
      s.close(); commit((d) => upsert(d.debts, { id: id || L.uid(), who: cap(f.who.trim()), amount: a, mine: mine.value }), 'Долг сохранён');
    }), id && remover(s, 'Долг закрыт', 'debts', id, 'Долг закрыт')];
  }, T);
}
function editPayment(id) {
  const p = st().payments.find((x) => x.id === id) || { monthly: true };
  formSheet(id ? 'Платёж' : 'Новый платёж', (s) => {
    const monthly = pick('Повтор', [[true, 'Каждый месяц'], [false, 'Один раз']], p.monthly);
    return [form([field('За что', text('name', p.name, { 'data-focus': !id })), field('Сумма, €', money('a', p.amount)), field('Когда платить', date('date', p.date || app.day)), monthly], (f) => {
      const a = L.parseAmount(f.a); if (!f.name.trim()) return 'Напиши, за что платёж.'; if (!a) return SUM; if (!L.isDay(f.date)) return 'Выбери дату.';
      s.close(); commit((d) => upsert(d.payments, { id: id || L.uid(), name: cap(f.name.trim()), amount: a, date: f.date, anchor: f.date === p.date ? p.anchor : +f.date.slice(8), monthly: monthly.value }), 'Платёж сохранён');
    }), id && remover(s, 'Удалить платёж', 'payments', id, 'Платёж удалён')];
  }, T);
}
export const payRow = (p) => h('li', { class: 'line' }, h('button', { class: 'text', onclick: () => editPayment(p.id) }, p.name, h('small', { class: p.date < app.day ? 'late' : '' }, p.date < app.day ? `Срок был ${fmt(p.date, { day: 'numeric', month: 'short' })}` : cap(rel(p.date)))),
  h('b', null, euro(p.amount)), h('button', { class: 'chip', 'aria-label': `Оплачено: ${p.name}`, onclick: () => commit((d) => L.pay(d, p.id, app.day), `${p.name}: оплачено, расход записан`) }, 'Оплачено'));
export const sortedPays = () => [...st().payments].sort((a, b) => a.date.localeCompare(b.date));

export function view() {
  const day = app.day; ym ||= day.slice(0, 7);
  const s = st(), m = L.month(s, ym, day), cur = ym === day.slice(0, 7), ex = L.ofMonth(s, ym).reverse().sort((a, b) => b.date.localeCompare(a.date)), top = Math.max(...m.cats.map((c) => c.amount), 1), enter = app.enter;
  const inc = s.incomes.filter((x) => x.date.startsWith(ym)).sort((a, b) => b.date.localeCompare(a.date)), got = L.sum(inc), kept = L.sum(s.moves.filter((x) => x.date.startsWith(ym))), goals = s.goals.filter((g) => g.target && !g.done);
  const months = [...Array(6)].map((_, i) => L.addMonths(ym, i - 5)), totals = months.map((x) => L.sum(L.ofMonth(s, x))), turn = (n) => { ym = L.addMonths(ym, n); app.enter = 'soft'; app.render(); };
  return [
    card(null, stepper(monthName(ym), () => turn(-1), () => turn(1), 'm', cur),
      m.left === null || !cur ? [h('p', { class: 'huge' }, count('spent', m.spent, euro)), h('p', { class: 'hint' }, 'Потрачено за месяц')]
        : [h('p', { class: 'huge' }, count('left', m.left, euro)), h('p', { class: 'hint' }, m.left < 0 ? `Лимит превышен. Потрачено ${euro(m.spent)}.` : `Осталось. Можно тратить ${euro(m.perDay)} в день${m.due ? `, платежи на ${euro(m.due)} уже учтены` : ''}.`)],
      monthChart({ cum: m.cum, dim: m.dim, limit: s.limit, name: fmt(ym + '-15', { day: 'numeric', month: 'long' }).replace(/^\d+\s/, ''), enter }),
      h('div', { class: 'two' }, primary('Записать', { onclick: () => capture('expense') }), quiet(s.limit ? 'Изменить лимит' : 'Задать лимит', editLimit))),
    card('Доходы', (got > 0 || kept > 0) && h('div', { class: 'stats' }, [[got, 'пришло'], [m.spent, 'потрачено'], [kept, 'отложено']].map(([v, t]) => h('div', null, h('b', { class: 'fig' }, euro(Math.round(v / 100) * 100)), h('small', null, t)))),
      (s.salary || inc.length > 0) && h('ul', null, s.salary && cur && salaryRow(), inc.map((x) => h('li', { class: 'line' }, h('button', { class: 'text', onclick: () => editIncome(x.id) }, x.note || 'Доход', h('small', null, cap(rel(x.date)))), h('b', null, '+' + euro(x.amount))))),
      !s.salary && !inc.length && h('p', { class: 'hint' }, 'Запиши зарплату и другие доходы, чтобы видеть, куда уходят деньги.'),
      h('div', { class: 'two' }, quiet('Добавить доход', () => editIncome()), !s.salary && quiet('Указать зарплату', editSalary))),
    m.spent > 0 && card('Куда уходят деньги', m.cats.filter((c) => c.amount).map((c) => h('div', { class: 'cat' }, h('div', { class: 'row' }, h('span', null, c.name), h('b', null, euro(c.amount))), bar('cat-' + c.k, c.amount / top)))),
    totals.filter(Boolean).length > 1 && h('section', { class: 'glass card' }, daysChart({ title: 'Траты по месяцам', days: months, values: totals.map((x) => x || null), max: 1, enter, ticks: months.map((x) => fmt(x + '-01', { month: 'short' }).replace('.', '')), summary: 'Полгода', text: (i) => `${monthName(months[i])}: ${euro(totals[i])}` })),
    card('Накопления', goals.length ? goals.map((g) => h('div', { class: 'saving' }, h('button', { class: 'goal', onclick: () => editGoal(g.id) }, h('span', null, g.name), h('b', null, `${Math.floor(Math.min(1, g.saved / g.target) * 100)}%`)), bar('goal-' + g.id, g.saved / g.target), h('p', { class: 'hint' }, `${euro(g.saved)} из ${euro(g.target)}. ${paceLine(g)}`), quiet('Отложить', () => saveTo(g.id)))) : h('p', { class: 'hint' }, 'Выбери, на что копишь, и следи, как растёт сумма.'),
      add(goals.length ? 'Ещё одна цель' : 'Поставить цель', () => editGoal(null, true))),
    card('Платежи', s.payments.length > 0 && h('ul', null, sortedPays().map(payRow)), add('Добавить платёж', () => editPayment())),
    card('Долги', [[false, 'Должны мне'], [true, 'Мои долги']].map(([mine, t]) => { const x = s.debts.filter((d) => d.mine === mine); return x.length > 0 && [h('div', { class: 'row sub' }, h('h3', null, t), h('b', null, euro(L.sum(x)))), h('ul', null, x.map((d) => h('li', { class: 'line' }, h('button', { class: 'text', onclick: () => editDebt(d.id) }, d.who), h('b', null, euro(d.amount)))))]; }), add('Записать долг', () => editDebt())),
    ex.length > 0 && card('Все расходы', h('ul', null, (all ? ex : ex.slice(0, 12)).map(expRow)), !all && ex.length > 12 && quiet(`Показать все ${ex.length}`, () => { all = true; app.render(); }))];
}
