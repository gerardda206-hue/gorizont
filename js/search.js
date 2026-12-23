// Поиск по всему приложению. Подсчёты в stats.js, здесь только лист и переход к записи.
import * as T from './stats.js';
import { h, icon } from './dom.js';
import { app, st, formSheet, quiet, euro, cap, rel } from './ui.js';
import * as tasks from './tasks.js';
import * as money from './money.js';
import * as health from './health.js';
import * as sport from './sport.js';
import * as goals from './goals.js';
import * as diary from './diary.js';
import * as study from './study.js';
const OPEN = { tasks: (x) => tasks.edit(x.id), ideas: (x) => tasks.editIdea(x.id), expenses: (x) => money.editExpense(x.id), incomes: (x) => money.editIncome(x.id), payments: (x) => money.editPayment(x.id), debts: (x) => money.editDebt(x.id),
  goals: (x) => (x.step ? goals.editStep(x.id, x.step) : goals.editGoal(x.id)), diary: (x) => diary.write(x.id), workouts: (x) => sport.editWorkout(x.id), meals: (x) => sport.editMeal(x.id), pains: (x) => (x.feel ? health.editFeel(x.id) : health.editPain(x.id)), labs: (x) => health.openLab(x.id), subjects: (x) => study.editSubject(x.id), shifts: (x) => study.editShift(x.date, x.id) };
let last = '';
export function find() {
  const full = new Set();
  formSheet('Поиск', () => {
    const out = h('div', { class: 'body found', 'aria-live': 'polite' }), inp = h('input', { type: 'search', value: last, 'data-focus': true, 'aria-label': 'Что найти', placeholder: 'Кофе, врач, 12,50', enterkeyhint: 'search', autocomplete: 'off', maxlength: 100, oninput: () => { last = inp.value; full.clear(); draw(); } });
    const row = (k, x) => h('li', { class: 'line' + (x.done ? ' done' : '') }, h('button', { class: 'text', onclick: () => OPEN[k](x) }, x.title, h('small', null, [x.date && cap(rel(x.date)), x.extra].filter(Boolean).join('. '))), x.sum && h('b', null, euro(x.sum)));
    const draw = () => {
      const r = T.search(st(), last, sport.typeName);
      out.replaceChildren(...(!last.trim() ? [h('p', { class: 'hint' }, 'Ищет в делах, идеях, расходах, доходах, платежах, долгах, целях, дневнике, тренировках, еде, анализах и учёбе. Можно искать и по сумме.')] : !r.length ? [h('p', { class: 'big-empty' }, 'Ничего не нашлось. Попробуй часть слова.')]
        : r.map((g) => { const all = full.has(g.k), a = all ? g.items : g.items.slice(0, 5); return h('section', { class: 't-' + (({ ideas: 'tasks', expenses: 'money', incomes: 'money', payments: 'money', debts: 'money', workouts: 'sport', meals: 'sport', pains: 'health', labs: 'health', subjects: 'study', shifts: 'study' })[g.k] || g.k) }, h('div', { class: 'row' }, h('h3', { class: 'mark' }, g.name), h('span', { class: 'readout' }, g.items.length)), h('ul', null, a.map((x) => row(g.k, x))), !all && g.items.length > 5 && quiet(`Показать все ${g.items.length}`, () => { full.add(g.k); draw(); })); })));
    };
    draw(); setTimeout(() => inp.select()); return [inp, out];
  });
}
export const finder = () => h('button', { class: 'round look', 'aria-label': 'Поиск', 'data-k': 'find', onclick: find }, icon('find'));
