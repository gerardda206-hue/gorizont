import * as L from './logic.js';
import { h, icon } from './dom.js';
import { app, st, commit, formSheet, openSheet, form, field, text, date, primary, quiet, add, card, stepper, monthGrid, monthName, remover, delRow, drop, SWIPE, upsert, number, cap, rel, dm, dmy, hours, nDays, plural, toast } from './ui.js';
import { daysChart } from './charts.js';
let ym = null;
export const reset = () => { ym = null; };
const T = { tint: 'study' };
export const shiftMin = (x) => { const m = (t) => +t.slice(0, 2) * 60 + +t.slice(3), d = m(x.to) - m(x.from); return d > 0 ? d : d + 1440; };

export function editSubject(id) {
  const o = st().subjects.find((x) => x.id === id) || {};
  formSheet(id ? 'Предмет' : 'Новый предмет', (s) => [form([field('Что учишь', text('name', o.name, { maxlength: 80, 'data-focus': !id, placeholder: 'Немецкий' })), field('Уровень сейчас (можно пропустить)', text('level', o.level, { maxlength: 60, placeholder: 'B1' })), field('Экзамен (можно пропустить)', date('exam', o.exam))], (f) => {
    if (!f.name.trim()) return 'Напиши название.'; s.close(); commit((d) => upsert(d.subjects, { id: id || L.uid(), name: cap(f.name.trim()), level: f.level.trim(), exam: L.isDay(f.exam) ? f.exam : null }), 'Предмет сохранён');
  }), id && quiet('Удалить предмет', () => { s.close(); commit((d) => { d.subjects = d.subjects.filter((x) => x.id !== id); }, 'Предмет удалён, минуты остались в графиках'); }, 'danger')], T);
}
const log = (id, min, d = app.day) => commit((s) => { const x = s.study.find((y) => y.subject === id && y.date === d); if (x) x.min = Math.min(1440, x.min + min); else s.study.push({ id: L.uid(), subject: id, date: d, min }); }, `+${hours(min)}`);
const own = (o) => formSheet(o.name, (s) => form([field('Сколько минут', text('min', '', { inputmode: 'numeric', 'data-focus': true, placeholder: '45' })), field('Дата', date('date', app.day, { max: app.day }))], (f) => { const m = number(f.min); if (!Number.isInteger(m) || m < 1 || m > 1440) return 'Минуты пиши целым числом, например 45.'; if (!L.isDay(f.date) || f.date > app.day) return 'Выбери сегодняшнюю или прошедшую дату.'; s.close(); log(o.id, m, f.date); }), T);
const name = (id) => st().subjects.find((x) => x.id === id)?.name || 'Удалённый предмет';
const editTime = (x) => formSheet(name(x.subject), (s) => [form([field('Минуты', text('min', x.min, { inputmode: 'numeric' }))], (f) => { const m = number(f.min); if (!Number.isInteger(m) || m < 1 || m > 1440) return 'Минуты пиши целым числом.'; s.close(); commit((d) => { d.study.find((y) => y.id === x.id).min = m; }, 'Время сохранено'); }), remover(s, 'Удалить', 'study', x.id, 'Занятие удалено')], T);
const journal = () => openSheet('Все занятия', () => [h('p', { class: 'hint' }, SWIPE), h('ul', null, [...st().study].sort((a, b) => b.date.localeCompare(a.date)).map((x) => delRow(`${name(x.subject)}, ${rel(x.date)}`, drop('study', x.id, 'Занятие удалено'), [h('button', { class: 'text', onclick: () => editTime(x) }, name(x.subject), h('small', null, cap(rel(x.date)))), h('b', null, hours(x.min))])))], T);

export function editShift(d, id) {
  const last = st().shifts.at(-1), o = st().shifts.find((x) => x.id === id) || { from: last?.from || '08:00', to: last?.to || '16:00', note: '' };
  formSheet(`Смена, ${dm(d)}`, (s) => [form([h('div', { class: 'pairs' }, field('Начало', h('input', { type: 'time', name: 'from', value: o.from })), field('Конец', h('input', { type: 'time', name: 'to', value: o.to }))), field('Заметка (можно пропустить)', text('note', o.note, { maxlength: 100 }))], (f) => {
    if (!f.from || !f.to) return 'Укажи начало и конец.'; s.close(); commit((x) => upsert(x.shifts, { id: id || L.uid(), date: d, from: f.from.slice(0, 5), to: f.to.slice(0, 5), note: f.note.trim() }), 'Смена сохранена');
  }), id && remover(s, 'Удалить смену', 'shifts', id, 'Смена удалена')], T);
}
export function view() {
  const s = st(), day = app.day, mon = L.monday(day), days = [...Array(14)].map((_, i) => L.addDays(day, i - 13)), mins = days.map((d) => s.study.reduce((n, x) => n + (x.date === d ? x.min : 0), 0) || null), total = mins.reduce((a, b) => a + (b || 0), 0);
  ym ||= day.slice(0, 7); const sh = s.shifts.filter((x) => x.date.startsWith(ym)), by = Object.fromEntries(sh.map((x) => [x.date, x])), work = sh.reduce((n, x) => n + shiftMin(x), 0), turn = (n) => { ym = L.addMonths(ym, n); app.enter = 'soft'; app.render(); };
  const next = s.shifts.filter((x) => x.date >= day).sort((a, b) => a.date.localeCompare(b.date))[0];
  return [
    s.subjects.map((o) => { const wk = s.study.reduce((n, x) => n + (x.subject === o.id && x.date >= mon && x.date <= day ? x.min : 0), 0), left = o.exam ? L.daysTo(o.exam, day) : null;
      return h('section', { class: 'glass card' }, h('button', { class: 'goal', onclick: () => editSubject(o.id) }, h('span', null, h('b', null, o.name), h('small', null, [left !== null && (left > 0 ? `До экзамена ${nDays(left)}` : left === 0 ? 'Экзамен сегодня' : `Экзамен был ${dm(o.exam)}`), `на этой неделе ${hours(wk)}`].filter(Boolean).map((x, i) => (i ? x : cap(x))).join(', '))), o.level && h('b', { class: 'fig' }, o.level)),
        h('div', { class: 'four' }, [15, 30, 60].map((n) => h('button', { class: 'chip', 'data-k': o.id + n, 'aria-label': `${o.name}: добавить ${hours(n)}`, onclick: () => log(o.id, n) }, '+' + (n === 60 ? '1 ч' : n))), h('button', { class: 'chip', 'aria-label': `${o.name}: своё время`, onclick: () => own(o) }, 'Своё'))); }),
    !s.subjects.length && card('Что учишь?', h('p', { class: 'hint' }, 'Добавь предмет, и отмечай минуты занятий одним касанием.')), add(s.subjects.length ? 'Ещё предмет' : 'Добавить предмет', () => editSubject()),
    total > 0 && h('section', { class: 'glass card' }, daysChart({ title: 'Две недели', days, values: mins, max: 30, enter: app.enter, summary: `Всего ${hours(total)}`, ticks: days.map((x, i) => (i === 0 || i === 13 ? dmy(x) : '')), text: (i) => `${cap(rel(days[i]))}: ${mins[i] ? hours(mins[i]) : 'без занятий'}` }), quiet('Все занятия', journal)),
    card('Смены', stepper(monthName(ym), () => turn(-1), () => turn(1), 'c', false), monthGrid(ym, (d) => { const o = by[d]; return h('button', { class: (d === day ? 'now ' : '') + (o ? 'work' : ''), 'aria-label': `${dm(d)}: ${o ? `смена ${o.from}–${o.to}` : 'нет смены'}`, onclick: () => editShift(d, o?.id) }, h('em', null, +d.slice(8)), o && h('small', null, o.from)); }),
      h('p', { class: 'hint gap' }, sh.length ? `${sh.length} ${plural(sh.length, 'смена', 'смены', 'смен')}, ${hours(work)}${next ? `. Ближайшая: ${rel(next.date)}, ${next.from}–${next.to}` : ''}` : 'Нажми на день, чтобы записать смену.'))];
}
