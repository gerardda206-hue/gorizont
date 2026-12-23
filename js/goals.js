import * as L from './logic.js';
import { h, icon, bar } from './dom.js';
import { model, spinner } from './models.js';
import { dayOptions } from './tasks.js';
import { app, st, commit, formSheet, form, field, text, money, date, primary, quiet, add, card, upsert, euro, cap, dm, rel, nDays, photo, takePhoto, viewPhoto, openSheet, chips, dmy, toast, undo } from './ui.js';
const T = { tint: 'goals' }, find = (s, id) => s.goals.find((g) => g.id === id);
export const reset = () => {};

export function editGoal(id, saving) {
  const g = find(st(), id) || { steps: [], saved: 0 };
  formSheet(id ? 'Цель' : saving ? 'На что копишь' : 'Новая цель или мечта', (s) => [form([field(saving ? 'Название' : 'О чём мечтаешь', text('name', g.name, { 'data-focus': !id })), field('К какой дате (можно пропустить)', date('due', g.due)),
    h('div', { class: 'pairs' }, field(saving ? 'Сколько нужно, €' : 'Нужны деньги, €', money('target', g.target)), field('Уже есть, €', money('saved', g.saved))),
    !id && !saving && field('Первые шаги, каждый с новой строки', h('textarea', { name: 'steps', rows: 3, maxlength: 3000, placeholder: 'Узнать цены\nВыбрать даты' }))], (f) => {
    const zero = (x) => !x.trim() || x.trim() === '0', target = zero(f.target) ? null : L.parseAmount(f.target), saved = zero(f.saved) ? 0 : L.parseAmount(f.saved);
    if (!f.name.trim()) return 'Напиши название.'; if (!zero(f.target) && !target || saving && !target) return 'Введи нужную сумму.'; if (saved === null) return 'Проверь, сколько уже есть.';
    const steps = [...g.steps, ...L.lines(f.steps || '').map((x) => ({ id: L.uid(), text: cap(x).slice(0, 500), done: null }))];
    s.close(); commit((d) => upsert(d.goals, { id: id || L.uid(), name: cap(f.name.trim()), due: L.isDay(f.due) ? f.due : null, created: g.created || app.day, done: g.done || null, target, saved, cover: g.cover || null, steps }), 'Цель сохранена');
  }), id && [h('div', { class: 'two' }, quiet(g.cover ? 'Сменить обложку' : 'Добавить обложку', () => cover(id)), quiet(g.done ? 'Вернуть в путь' : 'Цель достигнута', () => { s.close(); if (g.done) return commit((d) => { find(d, id).done = null; }, 'Цель снова в пути'); if (commit((d) => { find(d, id).done = app.day; }) && !app.sheet) openSheet('Мечта сбылась', (q) => [h('div', { class: 'prize' }, spinner('cup', 'big'), h('h3', null, g.name), h('p', { class: 'hint' }, 'Это навсегда твоё.')), primary('Здорово', { onclick: q.close })], T); toast('Поздравляю, цель достигнута!', 'Отменить', () => { app.sheet?.close(); undo(); }); })),
    quiet('Удалить цель', () => { s.close(); commit((d) => { d.goals = d.goals.filter((x) => x.id !== id); }, 'Цель удалена'); }, 'danger')]], T);
}
const cover = (id) => takePhoto((p) => commit((d) => { const g = find(d, id); if (g) g.cover = p; }, 'Обложка сохранена'));
// Отложить, снять (sign = -1) или исправить прошлую запись (m)
export function saveTo(id, sign = 1, m = null) {
  const g = find(st(), id), minus = (m ? m.amount : sign) < 0, have = g.saved - (m?.amount || 0);
  formSheet(m ? (minus ? 'Снято' : 'Отложено') : minus ? 'Снять с накоплений' : 'Отложить на цель', (s) => [h('p', { class: 'hint' }, `${g.name}: сейчас ${euro(g.saved)}`), form([field('Сумма, €', money('a', m ? Math.abs(m.amount) : 0, { 'data-focus': !m })), field('Дата', date('date', m?.date || app.day, { max: app.day }))], (f) => {
    const a = L.parseAmount(f.a); if (!a) return 'Введи сумму больше нуля.'; if (!L.isDay(f.date) || f.date > app.day) return 'Выбери сегодняшнюю или прошедшую дату.'; if (minus && a > have) return `Можно снять не больше ${euro(Math.max(0, have))}.`; const v = minus ? -a : a;
    s.close(); commit((d) => (m ? L.setMove(d, m.id, v, f.date) : L.save(d, id, v, f.date)), m ? 'Запись исправлена' : `${minus ? 'Снято' : 'Отложено'} ${euro(a)}`);
  }, m ? 'Сохранить' : minus ? 'Снять' : 'Отложить'), m && quiet('Удалить запись', () => { s.close(); commit((d) => L.dropMove(d, m.id), 'Запись удалена'); }, 'danger')], T);
}
export function paceLine(g) {
  if (g.target && g.saved >= g.target) return 'Вся сумма собрана!';
  const x = L.goalState(g, app.day); return !g.due ? '' : x.left < 0 ? `Срок был ${dm(g.due)}.` : x.perMonth ? `Чтобы успеть к ${dm(g.due)}, откладывай ${euro(x.perMonth)} в месяц.` : '';
}
const PACE = { ok: 'Идёт по плану', behind: 'Пока медленнее плана', late: 'Срок прошёл, его можно сдвинуть', fresh: 'Только начало' };

const addSteps = (g) => formSheet('Новые шаги', (s) => form([field('Каждый шаг с новой строки', h('textarea', { name: 'x', rows: 4, maxlength: 3000, 'data-focus': true }))], (f) => { const x = L.lines(f.x); if (!x.length) return 'Напиши или продиктуй хотя бы один шаг.'; s.close(); commit((d) => find(d, g.id).steps.push(...x.map((t) => ({ id: L.uid(), text: cap(t).slice(0, 500), done: null }))), 'Шаги добавлены'); }), T);
export function editStep(gid, sid) { const g = find(st(), gid), x = g?.steps.find((y) => y.id === sid); if (x) stepForm(g, x); }
// Шаг можно поставить на любой день недели: одно касание, и он в делах
const taskOf = (sid) => st().tasks.find((y) => y.step === sid && !y.done);
function putStep(x, day) { const t = taskOf(x.id); commit((d) => { const y = t && d.tasks.find((z) => z.id === t.id); if (y) y.day = day; else d.tasks.push({ id: L.uid(), text: x.text, day, done: null, step: x.id }); }, day ? `Шаг в делах: ${rel(day)}` : 'Шаг в делах, «Потом»'); }
const days = (x, done) => chips('Когда сделать', dayOptions(), taskOf(x.id) ? taskOf(x.id).day || '' : null, (v) => { done(); putStep(x, v || null); });
const whenStep = (x) => openSheet('Когда сделать', (s) => [h('p', { class: 'hint' }, x.text), days(x, () => s.close())], T);
// Порядок шагов: стрелки вверх и вниз, строки плавно меняются местами
const orderSteps = (gid) => openSheet('Порядок шагов', () => { const go = find(st(), gid)?.steps.filter((x) => !x.done) || [];
  const b = (x, by, off, name) => h('button', { type: 'button', class: 'round', disabled: off, 'aria-label': `${name}: ${x.text}`, 'data-k': `o${by}${x.id}`, onclick: () => commit((d) => L.moveStep(find(d, gid), x.id, by)) }, icon(by < 0 ? 'up' : 'down'));
  return h('ul', null, go.map((x, i) => h('li', { class: 'line order', 'data-f': 'o' + x.id }, h('span', { class: 'text' }, x.text), b(x, -1, !i, 'Выше'), b(x, 1, i === go.length - 1, 'Ниже')))); }, T);
const stepForm = (g, x) => formSheet('Шаг', (s) => [!x.done && h('div', { class: 'field' }, h('span', null, taskOf(x.id) ? 'В делах, можно перенести' : 'Поставить в дела'), days(x, () => s.close())), form([field('Что сделать', h('textarea', { name: 'x', rows: 2, maxlength: 500, value: x.text }))], (f) => { const t = f.x.trim(); if (!t) return 'Шаг не может быть пустым.'; s.close(); commit((d) => { find(d, g.id).steps.find((y) => y.id === x.id).text = t; const k = d.tasks.find((y) => y.step === x.id); if (k) k.text = t; }, 'Шаг сохранён'); }),
  quiet('Удалить шаг', () => { s.close(); commit((d) => { const y = find(d, g.id); y.steps = y.steps.filter((z) => z.id !== x.id); }, 'Шаг удалён'); }, 'danger')], T);
function stepRow(g, x) {
  const t = st().tasks.find((y) => y.step === x.id);
  return h('li', { 'data-f': x.id, class: 'task' + (x.done ? ' done' : '') + (app.flash === x.id ? ' just' : '') }, h('button', { class: 'tick', role: 'checkbox', 'aria-checked': String(!!x.done), 'aria-label': x.text, 'data-k': 's' + x.id, onclick: () => { app.flash = x.id; commit((d) => L.setStep(d, x.id, x.done ? null : app.day, app.day)); } }, icon('check')),
    h('button', { class: 'text', onclick: () => stepForm(g, x) }, x.text, t && !x.done && h('small', null, t.day ? `В делах: ${rel(t.day)}` : 'В делах, «Потом»')),
    !x.done && !t && h('button', { class: 'chip', 'aria-label': `Выбрать день: ${x.text}`, onclick: () => whenStep(x) }, 'В дела'));
}
function goalCard(g) {
  const x = L.goalState(g, app.day), pct = Math.floor(x.share * 100), next = g.steps.filter((y) => !y.done), done = g.steps.filter((y) => y.done);
  return h('section', { class: 'glass card goalcard' + (g.cover ? ' has' : '') }, g.cover && h('button', { class: 'cover', 'aria-label': `Обложка: ${g.name}`, onclick: () => viewPhoto(g.cover, g.name, (s) => h('div', { class: 'two' }, quiet('Сменить', () => cover(g.id)), quiet('Убрать', () => { s.close(); commit((d) => { find(d, g.id).cover = null; }, 'Обложка убрана'); }, 'danger'))) }, photo(g.cover, '', { full: true })),
    h('button', { class: 'goal', onclick: () => editGoal(g.id) }, h('span', null, h('b', null, g.name), g.due && h('small', null, x.left > 0 ? `Осталось ${nDays(x.left)}, до ${dm(g.due)}` : x.left === 0 ? 'Срок сегодня' : `Срок был ${dm(g.due)}`)), (g.steps.length > 0 || g.target) && h('b', { class: 'fig' }, pct + '%')),
    (g.steps.length > 0 || g.target) && bar('g-' + g.id, x.share), x.pace && h('p', { class: 'hint pace ' + x.pace }, PACE[x.pace]),
    h('ul', null, next.map((y) => stepRow(g, y)), done.slice(-3).map((y) => stepRow(g, y))), done.length > 3 && h('p', { class: 'hint' }, `И ещё пройдено шагов: ${done.length - 3}`), h('div', { class: 'row' }, add('Добавить шаги', () => addSteps(g)), next.length > 1 && h('button', { class: 'add plain', 'aria-label': `Порядок шагов: ${g.name}`, onclick: () => orderSteps(g.id) }, 'Порядок')),
    g.target && h('div', { class: 'row money-line' }, h('span', null, `${euro(g.saved)} из ${euro(g.target)}`, h('small', null, paceLine(g))), g.saved < g.target && quiet('Отложить', () => saveTo(g.id))));
}
// Линия времени: от начала до срока, заливка показывает пройденное, вертикаль это сегодня
function timeline(all) {
  const a = all.filter((g) => g.due && (g.created || app.day) <= g.due); if (a.length < 2) return null; const from = a.reduce((m, g) => ((g.created || app.day) < m ? g.created : m), app.day), to = a.reduce((m, g) => (g.due > m ? g.due : m), app.day), len = Math.max(1, L.daysTo(to, from)), x = (d) => L.daysTo(d, from) / len * 100;
  return card('Линия времени', h('div', { class: 'gantt', style: { '--now': x(app.day) } }, h('ul', null, a.map((g) => { const s = L.goalState(g, app.day), l = x(g.created || app.day), w = Math.max(3, x(g.due) - l); return h('li', null, h('button', { onclick: () => editGoal(g.id), 'aria-label': `${g.name}: пройдено ${Math.floor(s.share * 100)}%, срок ${dm(g.due)}` }, h('span', { class: 'row' }, h('span', null, g.name), h('small', null, s.left < 0 ? 'срок прошёл' : `до ${dmy(g.due)}`)), h('span', { class: 'lane' }, h('i', { style: { left: l + '%', width: w + '%' } }, h('b', { style: { width: Math.max(s.share ? 4 : 0, s.share * 100) + '%' } }))))); })), h('div', { class: 'ends', 'aria-hidden': 'true' }, h('small', null, dmy(from)), x(app.day) > 30 && x(app.day) < 70 && h('small', { class: 'today' }, 'сегодня'), h('small', null, dmy(to)))));
}
export function view() {
  const all = st().goals, go = all.filter((g) => !g.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')), ok = all.filter((g) => g.done);
  return [timeline(go), go.length ? go.map(goalCard) : h('p', { class: 'big-empty' }, 'Запиши мечту, даже если она пока далеко. Разбей её на маленькие шаги и отправляй их в дела по одному.'), primary('Новая цель', { onclick: () => editGoal() }),
    ok.length > 0 && card('Сбылось', h('ul', null, ok.map((g) => h('li', { class: 'line won' }, model('cup'), h('button', { class: 'text', onclick: () => editGoal(g.id) }, g.name, h('small', null, cap(rel(g.done))))))))];
}
