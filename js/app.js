import * as L from './logic.js';
import * as S from './store.js';
import { h, icon, count, bar, calm } from './dom.js';
import { sky, moodSun } from './sky.js';
import { monthChart, daysChart } from './charts.js';

const $ = (id) => document.getElementById(id);
const st = () => S.state;
const { euro, plural } = L;
let view = 'home', seg = 'week', weekShift = 0, ym = null, healthDay = null, day = S.today(), enter = true, sheet = null, locked = true;

const WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const fmt = (d, o) => L.toDate(d).toLocaleDateString('ru-RU', o);
const dm = (d) => fmt(d, { day: 'numeric', month: 'long' });
const wdFull = (d) => L.cap(fmt(d, { weekday: 'long' }));
const monthName = (m) => L.cap(fmt(m + '-01', { month: 'long' })) + (m.slice(0, 4) === day.slice(0, 4) ? '' : ' ' + m.slice(0, 4));
const rel = (d) => (d === day ? 'сегодня' : d === L.addDays(day, 1) ? 'завтра' : d === L.addDays(day, -1) ? 'вчера' : dm(d));
const catName = (k) => L.CATS.find((c) => c[0] === k)[1];
const nTasks = (n) => `${n} ${plural(n, 'дело', 'дела', 'дел')}`;

// ---------- изменения и отмена ----------
let toastT;
function toast(text, btn, fn) {
  clearTimeout(toastT);
  (sheet?.dlg || document.body).append($('toast')); // внутри открытого листа, иначе кнопка недоступна
  $('toast').replaceChildren(h('div', null, h('span', null, text), btn && h('button', { onclick: () => { $('toast').replaceChildren(); fn(); } }, btn)));
  toastT = setTimeout(() => $('toast').replaceChildren(), 6000);
}
function commit(fn, msg, btn, act) {
  const ok = S.change(fn);
  redraw();
  if (!ok) toast(S.problem); else if (msg) toast(msg, btn || 'Отменить', act || (() => { S.undo(); redraw(); }));
  return ok;
}
function redraw() { render(); sheet?.draw(); }

// ---------- нижний лист ----------
function openSheet(title, build, { onclose } = {}) {
  sheet?.close();
  const body = h('div', { class: 'body' });
  const dlg = h('dialog', { class: 'sheet', tabindex: -1, 'aria-label': title },
    h('header', null, h('h2', null, title), h('button', { class: 'round', 'aria-label': 'Закрыть', onclick: () => close() }, icon('close'))), body);
  const self = { draw: () => keepFocus(dlg, () => { const n = build(self); if (n) body.replaceChildren(...[n].flat(9).filter(Boolean)); }), close: () => close(), dlg };
  function close() {
    if (sheet !== self) return;
    sheet = null; document.body.append($('toast')); onclose?.();
    dlg.classList.add('bye');
    setTimeout(() => { dlg.close(); dlg.remove(); }, calm() ? 0 : 220);
  }
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('close', () => { if (sheet === self) { sheet = null; document.body.append($('toast')); onclose?.(); } dlg.remove(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  sheet = self; self.draw(); document.body.append(dlg); dlg.showModal();
  (dlg.querySelector('[data-focus]') || dlg).focus();
  return self;
}
function keepFocus(root, fn) {
  const k = root.contains(document.activeElement) ? document.activeElement.dataset?.k : null;
  fn();
  if (k) root.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
}
const field = (label, input) => h('label', { class: 'field' }, h('span', null, label), input);
const text = (name, value, o = {}) => h('input', { name, value: value ?? '', autocomplete: 'off', maxlength: 200, ...o });
const money = (name, cents, o = {}) => text(name, cents ? String(cents / 100).replace('.', ',') : '', { inputmode: 'decimal', placeholder: '0', ...o });
const chips = (label, opts, value, pick) => h('div', { class: 'chips', role: 'group', 'aria-label': label },
  opts.map(([v, t]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(v === value), 'data-k': `${label}-${v}`, onclick: () => pick(v) }, t)));
const primary = (t, o = {}) => h('button', { class: 'primary', ...o }, t);
const quiet = (t, onclick, cls = '') => h('button', { type: 'button', class: 'quiet ' + cls, onclick }, t);
// Форма: submit возвращает текст ошибки или ничего
function form(kids, submit, label = 'Сохранить') {
  const err = h('p', { class: 'err', role: 'alert' });
  return h('form', { novalidate: true, onsubmit: (e) => { e.preventDefault(); const m = submit(Object.fromEntries(new FormData(e.target))); err.textContent = m || ''; } }, kids, err, primary(label));
}
// Лист с формой рисуется один раз: перерисовка не должна стирать набранное
const formSheet = (title, make) => { let done = false; return openSheet(title, (s) => { if (done) return null; done = true; return make(s); }); };

// ---------- быстрая запись ----------
function capture(kind = null) {
  formSheet(kind === 'expense' ? 'Новые расходы' : 'Быстрая запись', (s) => {
    const err = h('p', { class: 'err', role: 'alert' });
    const area = h('textarea', { rows: 4, 'data-focus': true, 'aria-label': 'Текст записи', maxlength: 5000, placeholder: kind === 'expense' ? 'Кофе 3,50\nПродукты 42' : 'Скажи или напиши, что в голове' });
    const need = () => { const x = L.lines(area.value); if (!x.length) { err.textContent = 'Сначала напиши или продиктуй что-нибудь.'; area.focus(); } return x; };
    const task = () => {
      const x = need(); if (!x.length) return;
      const items = x.map((t) => ({ id: L.uid(), text: L.cap(t).slice(0, 500), day, done: null }));
      s.close();
      commit((d) => d.tasks.push(...items), items.length > 1 ? `${nTasks(items.length)} на сегодня` : 'Дело на сегодня', items.length > 1 ? null : 'Другой день', items.length > 1 ? null : () => editTask(items[0].id));
    };
    const idea = () => {
      const x = need(); if (!x.length) return;
      s.close();
      commit((d) => d.ideas.unshift({ id: L.uid(), text: L.cap(area.value.trim()), at: day }), 'Идея сохранена');
    };
    const expense = () => {
      const x = need(); if (!x.length) return;
      const good = [], bad = [];
      for (const t of x) { const p = L.parseExpense(t); p ? good.push({ id: L.uid(), date: day, ...p }) : bad.push(t); }
      if (good.length) {
        const one = good.length === 1 && !bad.length;
        commit((d) => d.expenses.push(...good), one ? `${euro(good[0].amount)}, ${catName(good[0].cat).toLowerCase()}` : `Расходы: ${good.length} на ${euro(L.sum(good))}`, one ? 'Изменить' : null, one ? () => editExpense(good[0].id) : null);
      }
      if (bad.length) { area.value = bad.join('\n'); err.textContent = 'Не вижу суммы. Допиши её цифрами, например «Кофе 3,50».'; area.focus(); } else s.close();
    };
    return [area, h('p', { class: 'hint' }, 'Чтобы продиктовать, нажми микрофон на клавиатуре iPhone. Каждая новая строка – отдельная запись.'), err,
      kind === 'expense' ? primary('Записать расходы', { onclick: expense })
        : h('div', { class: 'three' }, [['tasks', 'Дело', task], ['health', 'Идея', idea], ['money', 'Расход', expense]].map(([c, t, f]) => h('button', { class: 'kind ' + c, onclick: f }, h('i'), t)))];
  });
}

// ---------- дела ----------
function toggle(t) { commit((d) => { const x = d.tasks.find((y) => y.id === t.id); x.done = x.done ? null : day; if (!x.done && x.day && x.day < day) x.day = day; }); }
const taskRow = (t, o = {}) => h('li', { class: 'task' + (t.done ? ' done' : '') },
  h('button', { class: 'tick', role: 'checkbox', 'aria-checked': String(!!t.done), 'aria-label': t.text, 'data-k': 't' + t.id, onclick: () => toggle(t) }, icon('check')),
  h('button', { class: 'text', onclick: () => editTask(t.id) }, t.text, o.note && h('small', null, o.note)));
function dayOptions() {
  const out = [[day, 'Сегодня'], [L.addDays(day, 1), 'Завтра']];
  for (let d = L.addDays(day, 2); out.length < 7; d = L.addDays(d, 1)) out.push([d, `${WD[(L.toDate(d).getDay() + 6) % 7]}, ${+d.slice(8)}`]);
  return [...out, ['', 'Потом']];
}
function taskForm(title, t, save, extra) {
  let d = t.day;
  formSheet(title, (s) => {
    const slot = h('div'), date = h('input', { type: 'date', name: 'date', min: day, value: d || '', onchange: (e) => { d = e.target.value || null; draw(); } });
    const draw = () => { date.value = d || ''; slot.replaceChildren(chips('День', dayOptions(), d || '', (v) => { d = v || null; draw(); })); };
    draw();
    return [form([field('Что сделать', h('textarea', { name: 'text', rows: 2, maxlength: 500, value: t.text, 'data-focus': !t.text })), slot, field('Другая дата', date)],
      (f) => { const x = f.text.trim(); if (!x) return 'Напиши, что нужно сделать.'; s.close(); save(L.cap(x), d); }), extra?.(s)];
  });
}
function editTask(id) {
  const t = st().tasks.find((x) => x.id === id); if (!t) return;
  taskForm('Дело', t, (x, d) => commit((s) => { const y = s.tasks.find((z) => z.id === id); y.text = x; if (!y.done) y.day = d; }, d ? `Сохранено: ${rel(d)}` : 'Сохранено в «Потом»'),
    (s) => quiet('Удалить дело', () => { s.close(); commit((x) => { x.tasks = x.tasks.filter((y) => y.id !== id); }, 'Дело удалено'); }, 'danger'));
}
const addTask = (d) => taskForm('Новое дело', { text: '', day: d }, (x, dd) => commit((s) => s.tasks.push({ id: L.uid(), text: x, day: dd, done: null }), dd ? `Добавлено: ${rel(dd)}` : 'Добавлено в «Потом»'));
function editIdea(id) {
  const i = st().ideas.find((x) => x.id === id); if (!i) return;
  formSheet('Идея', (s) => [form([field('Мысль', h('textarea', { name: 'text', rows: 5, maxlength: 5000, value: i.text }))],
    (f) => { const x = f.text.trim(); if (!x) return 'Идея не может быть пустой.'; s.close(); commit((d) => { d.ideas.find((y) => y.id === id).text = x; }, 'Идея сохранена'); }),
    h('div', { class: 'two' }, quiet('Сделать делом', () => taskForm('Идея станет делом', { text: i.text.slice(0, 500), day }, (x, dd) => commit((d) => { d.ideas = d.ideas.filter((y) => y.id !== id); d.tasks.push({ id: L.uid(), text: x, day: dd, done: null }); }, 'Идея стала делом'))),
      quiet('Удалить', () => { s.close(); commit((d) => { d.ideas = d.ideas.filter((y) => y.id !== id); }, 'Идея удалена'); }, 'danger'))]);
}
function review() {
  openSheet('Прошлая неделя', (s) => {
    const x = L.stale(st(), day);
    if (!x.length) return [h('p', { class: 'big-empty' }, 'Всё разобрано. Новая неделя начинается с чистого списка.'), primary('Готово', { onclick: s.close })];
    const put = (id, d, m) => commit((q) => { q.tasks.find((t) => t.id === id).day = d; }, m);
    return h('ul', { class: 'review' }, x.map((t) => h('li', null, h('p', null, t.text, h('small', null, 'Было на ' + dm(t.day))),
      h('div', { class: 'chips' }, h('button', { class: 'chip', onclick: () => put(t.id, day, 'Перенесено на сегодня') }, 'На эту неделю'), h('button', { class: 'chip', onclick: () => put(t.id, null, 'Отложено в «Потом»') }, 'Потом'),
        h('button', { class: 'chip danger', onclick: () => commit((q) => { q.tasks = q.tasks.filter((y) => y.id !== t.id); }, 'Дело удалено') }, 'Удалить')))));
  });
}

// ---------- деньги ----------
function editExpense(id) {
  const e = st().expenses.find((x) => x.id === id); if (!e) return;
  let cat = e.cat;
  formSheet('Расход', (s) => {
    const slot = h('div'), draw = () => slot.replaceChildren(chips('Категория', L.CATS, cat, (v) => { cat = v; draw(); })); draw();
    return [form([field('Сумма, €', money('amount', e.amount)), field('На что', text('note', e.note)), slot, field('Дата', h('input', { type: 'date', name: 'date', value: e.date, max: day }))], (f) => {
      const a = L.parseAmount(f.amount); if (!a) return 'Введи сумму больше нуля, например 12,50.'; if (!L.isDay(f.date) || f.date > day) return 'Выбери сегодняшнюю или прошедшую дату.';
      s.close(); commit((d) => Object.assign(d.expenses.find((x) => x.id === id), { amount: a, note: f.note.trim(), cat, date: f.date }), 'Расход сохранён');
    }), quiet('Удалить расход', () => { s.close(); commit((d) => { d.expenses = d.expenses.filter((x) => x.id !== id); }, 'Расход удалён'); }, 'danger')];
  });
}
const editLimit = () => formSheet('Лимит на месяц', (s) => [form([field('Сколько можно потратить, €', money('a', st().limit, { 'data-focus': true }))], (f) => {
  const a = L.parseAmount(f.a); if (!a) return 'Введи сумму больше нуля.'; s.close(); commit((d) => { d.limit = a; }, 'Лимит сохранён');
}), st().limit && quiet('Убрать лимит', () => { s.close(); commit((d) => { d.limit = null; }, 'Лимит убран'); })]);
const editGoal = () => { const g = st().goal || {}; formSheet('Цель накопления', (s) => [form([field('На что копишь', text('name', g.name, { 'data-focus': !g.name })), field('Сколько нужно, €', money('target', g.target)), field('Уже накоплено, €', money('saved', g.saved)), field('К какой дате (можно пропустить)', h('input', { type: 'date', name: 'due', value: g.due || '' }))], (f) => {
  const target = L.parseAmount(f.target), saved = f.saved.trim() && f.saved.trim() !== '0' ? L.parseAmount(f.saved) : 0;
  if (!f.name.trim()) return 'Напиши, на что копишь.'; if (!target) return 'Введи нужную сумму.'; if (saved === null) return 'Проверь, сколько уже накоплено.';
  s.close(); commit((d) => { d.goal = { name: L.cap(f.name.trim()), target, saved, due: f.due || null }; }, 'Цель сохранена');
}), st().goal && quiet('Удалить цель', () => { s.close(); commit((d) => { d.goal = null; }, 'Цель удалена'); }, 'danger')]); };
const addSaving = () => formSheet('Отложить на цель', (s) => form([field('Сумма, €', money('a', 0, { 'data-focus': true }))], (f) => { const a = L.parseAmount(f.a); if (!a) return 'Введи сумму больше нуля.'; s.close(); commit((d) => { d.goal.saved += a; }, `Отложено ${euro(a)}`); }, 'Отложить'));
function editDebt(id) {
  const o = st().debts.find((x) => x.id === id) || {}; let mine = o.mine ?? false;
  formSheet(id ? 'Долг' : 'Новый долг', (s) => {
    const slot = h('div'), draw = () => slot.replaceChildren(chips('Кто должен', [[false, 'Должны мне'], [true, 'Мой долг']], mine, (v) => { mine = v; draw(); })); draw();
    return [form([slot, field('С кем', text('who', o.who, { 'data-focus': !id })), field('Сумма, €', money('a', o.amount))], (f) => {
      const a = L.parseAmount(f.a); if (!f.who.trim()) return 'Напиши имя.'; if (!a) return 'Введи сумму больше нуля.';
      s.close(); commit((d) => { const n = { id: id || L.uid(), who: L.cap(f.who.trim()), amount: a, mine }; const k = d.debts.findIndex((x) => x.id === id); k < 0 ? d.debts.push(n) : (d.debts[k] = n); }, 'Долг сохранён');
    }), id && quiet('Долг закрыт', () => { s.close(); commit((d) => { d.debts = d.debts.filter((x) => x.id !== id); }, 'Долг закрыт'); })];
  });
}
function editPayment(id) {
  const p = st().payments.find((x) => x.id === id) || { monthly: true }; let monthly = p.monthly;
  formSheet(id ? 'Платёж' : 'Новый платёж', (s) => {
    const slot = h('div'), draw = () => slot.replaceChildren(chips('Повтор', [[true, 'Каждый месяц'], [false, 'Один раз']], monthly, (v) => { monthly = v; draw(); })); draw();
    return [form([field('За что', text('name', p.name, { 'data-focus': !id })), field('Сумма, €', money('a', p.amount)), field('Когда платить', h('input', { type: 'date', name: 'date', value: p.date || day })), slot], (f) => {
      const a = L.parseAmount(f.a); if (!f.name.trim()) return 'Напиши, за что платёж.'; if (!a) return 'Введи сумму больше нуля.'; if (!L.isDay(f.date)) return 'Выбери дату.';
      s.close(); commit((d) => { const n = { id: id || L.uid(), name: L.cap(f.name.trim()), amount: a, date: f.date, anchor: f.date === p.date ? p.anchor : +f.date.slice(8), monthly }; const k = d.payments.findIndex((x) => x.id === id); k < 0 ? d.payments.push(n) : (d.payments[k] = n); }, 'Платёж сохранён');
    }), id && quiet('Удалить платёж', () => { s.close(); commit((d) => { d.payments = d.payments.filter((x) => x.id !== id); }, 'Платёж удалён'); }, 'danger')];
  });
}
const payRow = (p) => h('li', { class: 'line' }, h('button', { class: 'text', onclick: () => editPayment(p.id) }, p.name, h('small', { class: p.date < day ? 'late' : '' }, p.date < day ? `Срок был ${fmt(p.date, { day: 'numeric', month: 'short' })}` : L.cap(rel(p.date)))),
  h('b', null, euro(p.amount)), h('button', { class: 'chip', 'aria-label': `Оплачено: ${p.name}`, onclick: () => commit((d) => L.pay(d, p.id, day), `${p.name}: оплачено, расход записан`) }, 'Оплачено'));
const sortedPays = () => [...st().payments].sort((a, b) => a.date.localeCompare(b.date));

// ---------- здоровье ----------
const setH = (d, k, v) => commit((s) => { const o = (s.health[d] ||= {}); if (v === null || v === undefined || (k !== 'mood' && k !== 'energy' && k !== 'food' && v <= 0)) delete o[k]; else o[k] = v; if (!Object.keys(o).length) delete s.health[d]; });
const MOODS = ['Тяжело', 'Так себе', 'Нормально', 'Хорошо', 'Отлично'], ENERGY = ['На нуле', 'Мало', 'Средне', 'Много', 'Полный заряд'], FOOD = [[1, 'Так себе'], [2, 'Нормально'], [3, 'Хорошо']];
const scale = (label, d, key, names, draw) => { const v = st().health[d]?.[key]; return h('div', { class: 'scale' }, h('div', { class: 'row' }, h('h3', null, label), h('span', { class: 'readout' }, v ? names[v - 1] : 'Не отмечено')),
  h('div', { class: 'five', role: 'group', 'aria-label': label }, names.map((n, i) => h('button', { 'aria-label': `${label}: ${n}`, 'aria-pressed': String(v === i + 1), 'data-k': key + i, onclick: () => setH(d, key, v === i + 1 ? null : i + 1) }, draw(i + 1))))); };
const moodScale = (d) => scale('Настроение', d, 'mood', MOODS, (n) => moodSun(n));
const energyScale = (d) => scale('Энергия', d, 'energy', ENERGY, (n) => h('span', { class: 'bolt', style: { '--n': n } }));
const habitRow = (x, d) => { const on = x.days.includes(d); return h('li', { class: 'habit' },
  h('button', { class: 'tick', role: 'checkbox', 'aria-checked': String(on), 'aria-label': `${x.name}, ${rel(d)}`, 'data-k': 'h' + x.id, onclick: () => commit((s) => { const y = s.habits.find((z) => z.id === x.id); y.days = on ? y.days.filter((z) => z !== d) : [...y.days, d]; }) }, icon('check')),
  h('button', { class: 'text', onclick: () => editHabit(x.id) }, x.name),
  h('span', { class: 'week', role: 'img', 'aria-label': `За 7 дней: ${[...Array(7)].filter((_, i) => x.days.includes(L.addDays(d, -i))).length} из 7` }, [...Array(7)].map((_, i) => h('i', { class: x.days.includes(L.addDays(d, i - 6)) ? 'on' : '' })))); };
function editHabit(id) {
  const x = st().habits.find((y) => y.id === id) || {};
  formSheet(id ? 'Привычка' : 'Новая привычка', (s) => [form([field('Что делать каждый день', text('name', x.name, { 'data-focus': true, placeholder: 'Например, 10 минут растяжки' }))], (f) => { const n = f.name.trim(); if (!n) return 'Напиши привычку.'; s.close(); commit((d) => { const y = d.habits.find((z) => z.id === id); y ? (y.name = L.cap(n)) : d.habits.push({ id: L.uid(), name: L.cap(n), days: [] }); }, 'Привычка сохранена'); }),
    id && quiet('Удалить привычку', () => { s.close(); commit((d) => { d.habits = d.habits.filter((y) => y.id !== id); }, 'Привычка удалена'); }, 'danger')]);
}
const addHabit = () => st().habits.length < L.MAX_HABITS && h('button', { class: 'add', onclick: () => editHabit() }, icon('plus'), st().habits.length ? 'Ещё привычка' : 'Добавить привычку');

// ---------- вечерний итог ----------
function evening() {
  let draft = '', err = '';
  openSheet('Вечерний итог', (s) => {
    const ex = st().expenses.filter((e) => e.date === day), left = L.tasksOn(st(), day).filter((t) => !t.done);
    const add = () => { const bad = [], good = []; for (const t of L.lines(draft)) { const p = L.parseExpense(t); p ? good.push({ id: L.uid(), date: day, ...p }) : bad.push(t); }
      draft = bad.join('\n'); err = bad.length ? 'Не вижу суммы. Допиши её цифрами.' : good.length ? '' : 'Напиши хотя бы один расход с суммой.'; good.length ? commit((d) => d.expenses.push(...good)) : s.draw(); };
    return [h('section', null, h('div', { class: 'row' }, h('h3', null, 'Расходы за день'), h('b', null, euro(L.sum(ex)))),
      ex.length > 0 && h('ul', null, ex.map(expRow)),
      h('div', { class: 'inline' }, h('textarea', { rows: 2, value: draft, 'data-k': 'ev', 'aria-label': 'Расходы за день', placeholder: 'Продукты 24\nТакси 9,50', oninput: (e) => { draft = e.target.value; } }), h('button', { class: 'round solid', 'aria-label': 'Добавить расходы', onclick: add }, icon('plus'))), h('p', { class: 'err', role: 'alert' }, err)),
    st().habits.length > 0 && h('section', null, h('h3', null, 'Привычки'), h('ul', null, st().habits.map((x) => habitRow(x, day)))),
    h('section', null, moodScale(day)), h('section', null, energyScale(day)),
    left.length > 0 && h('p', { class: 'hint' }, L.monday(L.addDays(day, 1)) === L.monday(day) ? `На сегодня осталось ${nTasks(left.length)}. Завтра всё само окажется в новом дне.` : `На этой неделе осталось ${nTasks(left.length)}. Завтра решим, что с этим делать.`),
    primary('Закрыть день', { onclick: () => { s.close(); commit((d) => { if (!d.evenings.includes(day)) d.evenings.push(day); }); toast('День закрыт. Можно отдыхать.'); } })];
  });
}
const expRow = (e) => h('li', { class: 'line' }, h('button', { class: 'text', onclick: () => editExpense(e.id) }, e.note || catName(e.cat), h('small', null, `${catName(e.cat)}, ${rel(e.date)}`)), h('b', null, euro(e.amount)));

// ---------- настройки и копия ----------
async function backup() {
  const name = `gorizont-${day}.json`, file = new File([JSON.stringify(st(), null, 1)], name, { type: 'application/json' });
  const done = () => { S.change((d) => { d.lastBackup = day; }); redraw(); toast('Копия сохранена'); };
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return done(); } catch (e) { if (e.name === 'AbortError') return toast('Копия не сохранена'); }
  }
  const url = URL.createObjectURL(file), a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); done();
}
function restore() {
  const inp = h('input', { type: 'file' });
  inp.addEventListener('change', async () => {
    const f = inp.files[0]; if (!f) return; let data = null;
    try { if (f.size < 2e7) data = L.normalize(JSON.parse(await f.text())); } catch { /* не JSON */ }
    if (!data) return toast('Это не похоже на копию «Горизонта». Выбери файл gorizont-….json.');
    const ask = () => formSheet('Восстановить копию?', (s) => [h('p', null, `В файле: ${nTasks(data.tasks.length)}, ${data.ideas.length} ${plural(data.ideas.length, 'идея', 'идеи', 'идей')}, ${data.expenses.length} ${plural(data.expenses.length, 'расход', 'расхода', 'расходов')}.`),
      h('p', { class: 'hint' }, 'Данные из файла заменят всё, что сейчас в приложении.'), primary('Заменить данные', { onclick: () => { s.close(); S.replace(data); ym = healthDay = null; redraw(); toast('Копия восстановлена', 'Отменить', () => { S.undo(); redraw(); }); } }), quiet('Оставить как есть', s.close)]);
    locked ? (afterUnlock = ask) : ask();
  });
  inp.click();
}
function settings() {
  openSheet('Настройки', (s) => [
    h('section', null, h('h3', null, 'Копия данных'), h('p', { class: 'hint' }, `Данные есть только на этом устройстве. ${st().lastBackup ? `Последняя копия: ${rel(st().lastBackup)}.` : 'Копии пока нет.'} Файл не зашифрован, храни его в надёжном месте.`),
      h('div', { class: 'two' }, primary('Сохранить копию', { onclick: backup }), quiet('Восстановить', restore))),
    h('section', null, h('h3', null, 'Вечернее напоминание'), h('ol', { class: 'hint' }, ['Открой «Напоминания» на iPhone.', 'Создай напоминание «Вечерний итог».', 'Поставь время, например 21:00, и повтор «Ежедневно».'].map((t) => h('li', null, t)))),
    h('section', null, h('h3', null, 'Код'), h('p', { class: 'hint' }, 'Закрывает экран от случайных глаз. Если забудешь код, данные вернутся только из копии.'), quiet('Сменить код', () => { s.close(); newPin('change'); }))]);
}

// ---------- экраны ----------
const V = {
  home() {
    const now = new Date(), hr = now.getHours(), all = L.tasksOn(st(), day), left = all.filter((t) => !t.done), done = all.length - left.length;
    const m = L.month(st(), day.slice(0, 7), day), hd = st().health[day] || {}, old = L.stale(st(), day), soon = sortedPays().filter((p) => p.date <= L.addDays(day, 3)), closed = st().evenings.includes(day);
    const say = left.length ? `Сегодня ${nTasks(left.length)}` : all.length ? 'Всё на сегодня сделано' : hr < 5 || hr > 21 ? 'Можно отдыхать' : 'День свободен';
    const facts = [hd.sport && `${hd.sport} мин движения`, hd.water && `${hd.water} ${plural(hd.water, 'стакан', 'стакана', 'стаканов')} воды`].filter(Boolean);
    const habitsDone = st().habits.filter((x) => x.days.includes(day)).length;
    return [
      h('header', { class: 'hero' }, sky({ enter }), h('div', { class: 'top' }, h('p', null, `${wdFull(day)}, ${dm(day)}`), h('button', { class: 'round glass', 'aria-label': 'Настройки', onclick: settings }, icon('gear'))), h('h1', null, say)),
      h('div', { class: 'stack' },
        S.problem && h('p', { class: 'card alert', role: 'alert' }, S.problem),
        old.length > 0 && h('button', { class: 'card call', onclick: review }, h('span', null, h('b', null, 'Разобрать прошлую неделю'), h('small', null, `Осталось ${nTasks(old.length)}`)), icon('right')),
        hr >= 18 && !closed && h('button', { class: 'card call dusk', onclick: evening }, h('span', null, h('b', null, 'Вечерний итог'), h('small', null, 'Расходы, привычки и настроение')), icon('right')),
        h('section', { class: 'card tasks' }, h('button', { class: 'head', onclick: () => go('tasks') }, h('h2', null, 'Дела'), h('span', null, all.length ? `${done} из ${all.length}` : ''), icon('right')),
          all.length > 0 && bar('home-tasks', done / all.length), left.length ? h('ul', null, left.slice(0, 4).map((t) => taskRow(t))) : h('p', { class: 'hint' }, all.length ? 'Список закрыт. Остаток дня твой.' : 'Нажми плюс и выгрузи всё, что держишь в голове.'),
          left.length > 4 && quiet(`Ещё ${left.length - 4}`, () => go('tasks'))),
        h('section', { class: 'card money' }, h('button', { class: 'head', onclick: () => go('money') }, h('h2', null, 'Деньги'), h('span', null, monthName(day.slice(0, 7))), icon('right')),
          m.left === null ? [h('p', { class: 'num' }, count('home-spent', m.spent, euro)), h('p', { class: 'hint' }, 'Потрачено в этом месяце'), quiet('Задать лимит', editLimit)]
            : [h('p', { class: 'num' }, count('home-left', m.left, euro)), h('p', { class: 'hint' }, m.left < 0 ? 'Лимит превышен' : `Осталось до конца месяца, это ${euro(m.perDay)} в день`), bar('home-money', m.spent / st().limit, m.left < 0 ? 'over' : '')],
          soon.length > 0 && h('ul', { class: 'sep' }, soon.map(payRow))),
        h('section', { class: 'card health' }, h('button', { class: 'head', onclick: () => go('health') }, h('h2', null, 'Здоровье'), h('span', null, st().habits.length ? `Привычки: ${habitsDone} из ${st().habits.length}` : ''), icon('right')), moodScale(day), facts.length > 0 && h('p', { class: 'hint' }, facts.join(', '))),
        L.backupDue(st(), day) && h('button', { class: 'card call', onclick: backup }, h('span', null, h('b', null, 'Сохранить копию'), h('small', null, st().lastBackup ? `Последняя: ${rel(st().lastBackup)}` : 'Данные есть только на этом телефоне')), icon('right')),
        hr < 18 && quiet(closed ? 'День закрыт' : 'Подвести итог дня', evening))];
  },
  tasks() {
    const mon = L.addDays(L.monday(day), weekShift * 7), days = [...Array(7)].map((_, i) => L.addDays(mon, i)), per = days.map((d) => L.tasksOn(st(), d)), max = Math.max(4, ...per.map((x) => x.length)), old = L.stale(st(), day);
    const later = st().tasks.filter((t) => !t.day && !t.done);
    return [h('header', { class: 'title' }, h('h1', null, 'Дела')),
      chips('Раздел', [['week', 'Неделя'], ['later', `Потом${later.length ? ' ' + later.length : ''}`], ['ideas', `Идеи${st().ideas.length ? ' ' + st().ideas.length : ''}`]], seg, (v) => { seg = v; enter = true; render(); }),
      h('div', { class: 'stack tasks' },
        old.length > 0 && h('button', { class: 'card call', onclick: review }, h('span', null, h('b', null, 'Разобрать прошлую неделю'), h('small', null, `Осталось ${nTasks(old.length)}`)), icon('right')),
        seg === 'week' ? [
          h('section', { class: 'card' }, h('div', { class: 'row' }, h('button', { class: 'round', 'aria-label': 'Предыдущая неделя', 'data-k': 'wp', onclick: () => { weekShift--; render(); } }, icon('left')), h('h2', null, weekShift === 0 ? 'Эта неделя' : weekShift === 1 ? 'Следующая неделя' : `${dm(days[0])} – ${dm(days[6])}`), h('button', { class: 'round', 'aria-label': 'Следующая неделя', 'data-k': 'wn', onclick: () => { weekShift++; render(); } }, icon('right'))),
            h('div', { class: 'strip' }, days.map((d, i) => { const dn = per[i].filter((t) => t.done).length; return h('button', { class: d === day ? 'now' : '', 'data-k': 'd' + i, 'aria-label': `${wdFull(d)}, ${dm(d)}: ${nTasks(per[i].length)}, сделано ${dn}`, onclick: () => $('d-' + d).scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' }) },
              h('span', { class: 'load' }, h('i', { style: { height: per[i].length / max * 100 + '%' } }, h('b', { style: { height: per[i].length ? dn / per[i].length * 100 + '%' : 0 } }))), h('small', null, WD[i]), h('em', null, +d.slice(8))); }))),
          days.map((d, i) => h('section', { class: 'day' + (d === day ? ' now' : d < day ? ' past' : ''), id: 'd-' + d }, h('div', { class: 'row' }, h('h2', null, d === day ? 'Сегодня' : wdFull(d), h('small', null, dm(d))), d >= day && h('button', { class: 'round', 'aria-label': `Добавить дело: ${rel(d)}`, onclick: () => addTask(d) }, icon('plus'))),
            per[i].length > 0 && h('ul', { class: 'card' }, per[i].map((t) => taskRow(t)))))]
          : seg === 'later' ? [later.length ? h('ul', { class: 'card' }, later.map((t) => taskRow(t))) : h('p', { class: 'big-empty' }, 'Сюда попадают дела без даты, чтобы не мешали неделе.'), h('button', { class: 'add', onclick: () => addTask(null) }, icon('plus'), 'Дело без даты')]
            : st().ideas.length ? h('div', { class: 'ideas' }, st().ideas.map((x) => h('button', { class: 'card', onclick: () => editIdea(x.id) }, h('span', null, x.text), x.at && h('small', null, rel(x.at))))) : [h('p', { class: 'big-empty' }, 'Мысль пришла внезапно? Нажми плюс, продиктуй и выбери «Идея».')])];
  },
  money() {
    ym ||= day.slice(0, 7);
    const s = st(), m = L.month(s, ym, day), cur = ym === day.slice(0, 7), ex = L.ofMonth(s, ym).reverse().sort((a, b) => b.date.localeCompare(a.date)), top = Math.max(...m.cats.map((c) => c.amount), 1), g = s.goal;
    const months = [...Array(6)].map((_, i) => L.addMonths(ym, i - 5)), totals = months.map((x) => L.sum(L.ofMonth(s, x)));
    return [h('header', { class: 'title' }, h('h1', null, 'Деньги')),
      h('div', { class: 'stack money' },
        h('section', { class: 'card lead' }, h('div', { class: 'row' }, h('button', { class: 'round', 'aria-label': 'Предыдущий месяц', 'data-k': 'mp', onclick: () => { ym = L.addMonths(ym, -1); enter = true; render(); } }, icon('left')), h('h2', null, monthName(ym)), h('button', { class: 'round', disabled: cur, 'aria-label': 'Следующий месяц', 'data-k': 'mn', onclick: () => { ym = L.addMonths(ym, 1); enter = true; render(); } }, icon('right'))),
          m.left === null || !cur ? [h('p', { class: 'huge' }, count('spent', m.spent, euro)), h('p', { class: 'hint' }, 'Потрачено за месяц')]
            : [h('p', { class: 'huge' }, count('left', m.left, euro)), h('p', { class: 'hint' }, m.left < 0 ? `Лимит превышен. Потрачено ${euro(m.spent)}.` : `Осталось. Можно тратить ${euro(m.perDay)} в день${m.due ? `, платежи на ${euro(m.due)} уже учтены` : ''}.`)],
          monthChart({ cum: m.cum, dim: m.dim, limit: s.limit, name: fmt(ym + '-15', { day: 'numeric', month: 'long' }).replace(/^\d+\s/, ''), enter }),
          h('div', { class: 'two' }, primary('Записать', { onclick: () => capture('expense') }), quiet(s.limit ? 'Лимит' : 'Задать лимит', editLimit))),
        m.spent > 0 && h('section', { class: 'card' }, h('h2', null, 'Куда уходят деньги'), m.cats.filter((c) => c.amount).map((c) => h('div', { class: 'cat' }, h('div', { class: 'row' }, h('span', null, c.name), h('b', null, euro(c.amount))), bar('cat-' + c.k, c.amount / top)))),
        totals.filter(Boolean).length > 1 && h('section', { class: 'card' }, daysChart({ title: 'По месяцам', days: months, values: totals.map((x) => x || null), max: 1, enter, ticks: months.map((x) => fmt(x + '-01', { month: 'short' }).replace('.', '')), summary: 'Полгода', text: (i) => `${monthName(months[i])}: ${euro(totals[i])}` })),
        h('section', { class: 'card' }, h('h2', null, 'Цель'), g ? [h('button', { class: 'goal', onclick: editGoal }, h('span', null, g.name), h('b', null, `${Math.floor(Math.min(1, g.saved / g.target) * 100)}%`)), bar('goal', g.saved / g.target), h('p', { class: 'hint' }, g.saved >= g.target ? 'Цель достигнута!' : `${euro(g.saved)} из ${euro(g.target)}${goalPace(g)}`), quiet('Отложить', addSaving)] : [h('p', { class: 'hint' }, 'Выбери, на что копишь, и следи, как растёт сумма.'), h('button', { class: 'add', onclick: editGoal }, icon('plus'), 'Поставить цель')]),
        h('section', { class: 'card' }, h('h2', null, 'Платежи'), s.payments.length > 0 && h('ul', null, sortedPays().map(payRow)), h('button', { class: 'add', onclick: () => editPayment() }, icon('plus'), 'Добавить платёж')),
        h('section', { class: 'card' }, h('h2', null, 'Долги'), [[false, 'Должны мне'], [true, 'Мои долги']].map(([mine, t]) => { const x = s.debts.filter((d) => d.mine === mine); return x.length > 0 && [h('div', { class: 'row sub' }, h('h3', null, t), h('b', null, euro(L.sum(x)))), h('ul', null, x.map((d) => h('li', { class: 'line' }, h('button', { class: 'text', onclick: () => editDebt(d.id) }, d.who), h('b', null, euro(d.amount)))))]; }), h('button', { class: 'add', onclick: () => editDebt() }, icon('plus'), 'Записать долг')),
        ex.length > 0 && h('section', { class: 'card' }, h('h2', null, 'Все расходы'), h('ul', null, ex.map(expRow))))];
  },
  health() {
    healthDay ||= day;
    const d = healthDay, o = st().health[d] || {}, days = [...Array(14)].map((_, i) => L.addDays(day, i - 13)), vals = (k) => days.map((x) => st().health[x]?.[k] ?? null), avg = (k, f) => { const v = vals(k).filter((x) => x !== null); return v.length ? f(v.reduce((a, b) => a + b, 0) / v.length) : 'Пока нет данных'; };
    const one = (x) => x.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
    const ch = (title, k, kind, max, f, summary) => daysChart({ title, days, values: vals(k), kind, max, enter, summary, ticks: days.map((x, i) => (i === 0 || i === 13 ? fmt(x, { day: 'numeric', month: 'short' }).replace('.', '') : '')), text: (i) => `${L.cap(rel(days[i]))}: ${vals(k)[i] === null ? 'нет записи' : f(vals(k)[i])}` });
    return [h('header', { class: 'title' }, h('h1', null, 'Здоровье')),
      h('div', { class: 'stack health' },
        h('section', { class: 'card lead' }, h('div', { class: 'row' }, h('button', { class: 'round', 'aria-label': 'Предыдущий день', 'data-k': 'hp', onclick: () => { healthDay = L.addDays(d, -1); render(); } }, icon('left')), h('h2', null, L.cap(rel(d))), h('button', { class: 'round', disabled: d >= day, 'aria-label': 'Следующий день', 'data-k': 'hn', onclick: () => { healthDay = L.addDays(d, 1); render(); } }, icon('right'))), moodScale(d), energyScale(d)),
        h('section', { class: 'card' }, h('div', { class: 'row' }, h('h3', null, 'Движение'), h('span', { class: 'readout' }, o.sport ? `${o.sport} мин` : 'Не отмечено')), h('div', { class: 'chips' }, [10, 30, 60].map((n) => h('button', { class: 'chip', 'data-k': 's' + n, onclick: () => setH(d, 'sport', Math.min(1440, (o.sport || 0) + n)) }, `+${n} мин`)), o.sport > 0 && h('button', { class: 'chip', onclick: () => setH(d, 'sport', null) }, 'Сбросить')),
          h('div', { class: 'row gap' }, h('h3', null, 'Вода'), h('span', { class: 'readout' }, o.water ? `${o.water} ${plural(o.water, 'стакан', 'стакана', 'стаканов')}` : 'Не отмечено')), h('div', { class: 'drops', role: 'group', 'aria-label': 'Вода' }, [...Array(8)].map((_, i) => h('button', { class: i < (o.water || 0) ? 'on' : '', 'aria-label': `${i + 1} ${plural(i + 1, 'стакан', 'стакана', 'стаканов')}`, 'aria-pressed': String(i < (o.water || 0)), 'data-k': 'w' + i, onclick: () => setH(d, 'water', o.water === i + 1 ? i : i + 1) }, icon('drop')))),
          h('div', { class: 'row gap' }, h('h3', null, 'Питание')), chips('Питание', FOOD, o.food, (v) => setH(d, 'food', v === o.food ? null : v))),
        h('section', { class: 'card' }, h('h2', null, 'Привычки'), st().habits.length ? h('ul', null, st().habits.map((x) => habitRow(x, d))) : h('p', { class: 'hint' }, 'Начни с одной, максимум три. Пропуск ничего не обнуляет.'), addHabit()),
        h('section', { class: 'card' }, h('h2', null, 'Две недели'), ch('Настроение', 'mood', 'dots', 5, (v) => MOODS[v - 1].toLowerCase(), avg('mood', (v) => `В среднем ${one(v)} из 5`)), ch('Энергия', 'energy', 'dots', 5, (v) => ENERGY[v - 1].toLowerCase(), avg('energy', (v) => `В среднем ${one(v)} из 5`)),
          ch('Движение', 'sport', 'bars', 30, (v) => `${v} мин`, (() => { const t = vals('sport').reduce((a, b) => a + (b || 0), 0); return t ? `Всего ${t} мин` : 'Пока нет данных'; })()), ch('Вода', 'water', 'bars water', 8, (v) => `${v} ст.`, avg('water', (v) => `В среднем ${one(v)} ст.`)), ch('Питание', 'food', 'dots', 3, (v) => FOOD[v - 1][1].toLowerCase(), avg('food', (v) => `В среднем ${one(v)} из 3`))))];
  },
};
function goalPace(g) {
  if (!g.due || g.due <= day) return g.due ? `, срок был ${dm(g.due)}` : '';
  const n = Math.max(1, Math.round((L.toDate(g.due) - L.toDate(day)) / 864e5 / 30.4));
  return `. Чтобы успеть, откладывай ${euro(Math.ceil((g.target - g.saved) / n / 100) * 100)} в месяц`;
}

const TABS = [['home', 'Главная'], ['tasks', 'Дела'], null, ['money', 'Деньги'], ['health', 'Здоровье']];
function go(v) { view = v; enter = true; weekShift = 0; ym = healthDay = null; render(); scrollTo(0, 0); }
function render() {
  if (locked) return;
  keepFocus($('app'), () => {
    const y = scrollY;
    $('view').className = view + (enter ? ' enter' : '');
    $('view').replaceChildren(...V[view]().flat(9).filter(Boolean));
    $('tabs').replaceChildren(...TABS.map((t) => (t ? h('button', { class: t[0], 'aria-current': t[0] === view ? 'page' : null, 'data-k': 'tab-' + t[0], onclick: () => go(t[0]) }, icon(t[0]), t[1]) : h('button', { class: 'plus', 'aria-label': 'Быстрая запись', 'data-k': 'plus', onclick: () => capture() }, icon('plus')))));
    if (!enter) scrollTo(0, y);
    enter = false;
  });
}

// ---------- замок ----------
let afterUnlock = null, lockDlg = null;
function lockScreen(mode) { // unlock | create | change
  lockDlg?.remove();
  let code = '', first = null, busy = false, timer;
  const title = h('h1', { 'aria-live': 'polite' }), sub = h('p', { 'aria-live': 'polite' }), dots = h('div', { class: 'dots', 'aria-hidden': 'true' }, [0, 1, 2, 3].map(() => h('i')));
  const say = (a, b = '') => { title.textContent = a; sub.textContent = b; };
  const paint = () => [...dots.children].forEach((x, i) => x.classList.toggle('on', i < code.length));
  const wait = () => { const n = S.pinWait(); if (n) { say('Слишком много попыток', `Попробуй через ${n} с`); timer = setTimeout(wait, 500); } else say('Введи код'); };
  const finish = () => { clearTimeout(timer); locked = false; lockDlg = null; dlg.classList.add('open'); enter = true; $('app').hidden = false; S.newDay(); day = S.today(); render(); setTimeout(() => { dlg.close(); dlg.remove(); }, calm() ? 0 : 420); const f = afterUnlock; afterUnlock = null; f?.(); };
  const press = async (k) => {
    if (busy || (mode === 'unlock' && S.pinWait())) return;
    if (k === '<') { code = code.slice(0, -1); return paint(); }
    code += k; paint();
    if (code.length < 4) return;
    busy = true; const c = code;
    if (mode === 'unlock') {
      if (await S.checkPin(c)) return finish();
      shake(); S.pinWait() ? wait() : say('Код не подошёл', 'Попробуй ещё раз');
    } else if (!first) { first = c; await new Promise((r) => setTimeout(r, 180)); say('Повтори код'); }
    else if (first === c) { try { await S.setPin(c); navigator.storage?.persist?.(); return finish(); } catch { first = null; say('Не получилось сохранить код', 'Проверь, что открыт обычный, не приватный режим.'); } }
    else { first = null; shake(); say('Коды не совпали', 'Придумай код ещё раз'); }
    code = ''; paint(); busy = false;
  };
  const shake = () => { dots.classList.remove('shake'); void dots.getBoundingClientRect(); dots.classList.add('shake'); };
  const forgot = () => { dlg.querySelector('.pad').replaceWith(h('div', { class: 'forgot' }, h('p', null, 'Код нельзя узнать. Можно стереть всё на этом устройстве и начать заново, а потом восстановить данные из файла копии. Без копии они пропадут.'), h('button', { class: 'wipe', onclick: () => { S.wipe(); location.reload(); } }, 'Стереть данные и начать заново'), h('button', { onclick: () => lockScreen('unlock') }, 'Назад'))); say('Код не вспомнить?'); dots.hidden = true; };
  const dlg = h('dialog', { class: 'lock', tabindex: -1, 'aria-label': 'Вход' }, sky({ enter: true }), h('div', { class: 'inner' }, mode === 'create' && h('p', { class: 'brand' }, 'Горизонт'), title, sub, dots,
    h('div', { class: 'pad' }, [...'123456789'].map((n) => h('button', { onclick: () => press(n) }, n)), mode === 'unlock' ? h('button', { class: 'word', onclick: forgot }, 'Не помню') : mode === 'change' ? h('button', { class: 'word', onclick: () => finish() }, 'Отмена') : h('span'), h('button', { onclick: () => press('0') }, '0'), h('button', { class: 'word', 'aria-label': 'Стереть цифру', onclick: () => press('<') }, icon('back')))));
  dlg.addEventListener('cancel', (e) => e.preventDefault());
  dlg.addEventListener('close', () => { if (locked && lockDlg === dlg) dlg.showModal(); });
  dlg.addEventListener('keydown', (e) => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('<'); });
  mode === 'unlock' ? wait() : say(mode === 'create' ? 'Придумай код из 4 цифр' : 'Новый код из 4 цифр', mode === 'create' ? 'Он закроет твои записи от чужих глаз' : '');
  locked = true; lockDlg = dlg; $('app').hidden = true; $('toast').replaceChildren(); document.body.append(dlg); dlg.showModal(); dlg.focus();
}
const newPin = lockScreen;

// ---------- запуск ----------
S.load(); day = S.today();
S.onOtherTab(redraw);
lockScreen(S.hasPin() ? 'unlock' : 'create');
document.addEventListener('visibilitychange', () => { if (document.hidden && !locked && S.hasPin()) lockScreen('unlock'); });
setInterval(() => { if (day !== S.today()) { S.newDay(); day = S.today(); redraw(); } }, 30000);
addEventListener('scroll', () => { if (view === 'home' && !calm()) $('view').style.setProperty('--y', Math.min(scrollY, 400) + 'px'); }, { passive: true });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) navigator.serviceWorker.register('sw.js');
