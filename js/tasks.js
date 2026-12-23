import * as L from './logic.js';
import { h, icon, calm } from './dom.js';
import { app, st, commit, toast, undo, redraw, openSheet, formSheet, form, field, chips, primary, quiet, add, date, card, call, keepFocus, rel, dm, wdFull, nTasks, WD, $, vanish, swiper } from './ui.js';
let seg = 'week', shift = 0;
export const reset = () => { shift = 0; };

const find = (d, id) => d.tasks.find((x) => x.id === id);
function toggle(t, say) { app.flash = t.id; const on = !t.done; commit((d) => L.setDone(d, t.id, on ? app.day : null, app.day), say && on ? 'Сделано' : null); }
// Строка дела: вправо сделано, влево на завтра. То же самое кнопками.
export function row(t) {
  const late = !t.day || t.day <= app.day, to = late ? L.addDays(app.day, 1) : L.addDays(t.day, 1), word = late ? 'Завтра' : 'На день позже';
  const yes = h('span', { class: 'y' }, icon('check'), t.done ? 'Вернуть' : 'Сделано'), no = h('span', { class: 't' }, word, icon('later'));
  const face = h('div', { class: 'face' }, h('button', { class: 'tick', role: 'checkbox', 'aria-label': t.text, 'aria-checked': String(!!t.done), 'data-k': 't' + t.id, onclick: () => toggle(t) }, icon('check')),
    h('button', { class: 'text', onclick: () => edit(t.id) }, t.text, t.every && h('small', { class: 'rep' }, icon('repeat'), L.cap(L.everyText(t.every)))), !t.done && h('button', { class: 'later', 'aria-label': `${late ? 'Перенести на завтра' : 'Перенести на день позже'}: ${t.text}`, onclick: () => move() }, icon('later')));
  const li = h('li', { 'data-f': 't' + t.id, class: 'swipe' + (t.done ? ' done' : '') + (app.flash === t.id ? ' just' : '') }, h('div', { class: 'under', 'aria-hidden': 'true' }, yes, no), face);
  function move() { vanish(li, () => commit((d) => { const x = find(d, t.id); if (x) x.day = to; }, late ? 'Перенесено на завтра' : `Перенесено: ${rel(to)}`)); }
  return swiper(li, face, { yes, no, right: () => toggle(t, true), left: t.done ? null : move });
}

export function dayOptions() {
  const d0 = app.day, out = [[d0, 'Сегодня'], [L.addDays(d0, 1), 'Завтра']];
  for (let d = L.addDays(d0, 2); out.length < 7; d = L.addDays(d, 1)) out.push([d, `${WD[(L.toDate(d).getDay() + 6) % 7]}, ${+d.slice(8)}`]);
  return [...out, ['', 'Потом']];
}
function taskForm(title, t, save, extra) {
  let d = t.day, e = t.every || null, own = false; const mode = () => (own ? 'own' : !e ? '' : e.length === 7 ? 'day' : e.join() === L.WORKDAYS.join() ? 'work' : e.length === 1 ? 'week' : 'own');
  formSheet(title, (s) => {
    const slot = h('div'), rep = h('div', { class: 'body' }), again = !t.step && !t.done, move = (v) => { if (mode() === 'week' && v) e = [L.weekday(v)]; if (!v) { e = null; own = false; } d = v; draw(); }, inp = date('date', d, { min: app.day, onchange: (x) => move(x.target.value || null) });
    const draw = () => { inp.value = d || ''; slot.replaceChildren(chips('День', dayOptions(), d || '', (v) => move(v || null))); if (again) keepFocus(rep, () => rep.replaceChildren(...repeat())); };
    const set = (x) => { e = x; if (e && (!d || !e.includes(L.weekday(d)))) d = L.firstEvery(e, d || app.day); draw(); };
    const repeat = () => [h('div', { class: 'field' }, h('span', null, 'Повторять'), chips('Повтор', [['', 'Нет'], ['day', 'Каждый день'], ['work', 'По будням'], ['week', 'Раз в неделю'], ['own', 'Свои дни']], mode(), (v) => { own = v === 'own'; set(v === 'day' ? [...L.DAILY] : v === 'work' ? [...L.WORKDAYS] : v === 'week' ? [L.weekday(d || app.day)] : v === 'own' ? e || [L.weekday(d || app.day)] : null); })),
      ...(mode() === 'own' ? [h('div', { class: 'seven', role: 'group', 'aria-label': 'Дни повтора' }, WD.map((n, i) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(e.includes(i)), 'data-k': 'rd' + i, onclick: () => { const x = e.includes(i) ? e.filter((y) => y !== i) : [...e, i].sort(); if (x.length) set(x); } }, n)))] : [])];
    draw();
    return [form([field('Что сделать', h('textarea', { name: 'text', rows: 2, maxlength: 500, value: t.text, 'data-focus': !t.text })), slot, field('Другая дата', inp), again && rep],
      (f) => { const x = f.text.trim(); if (!x) return 'Напиши, что нужно сделать.'; const r = again && !e && !t.text && L.parseEvery(x, d || app.day); s.close(); if (r) save(r.text, L.firstEvery(r.every, d || app.day), r.every); else save(L.cap(x), d, e); }), extra?.(s)];
  }, { tint: 'tasks' });
}
export function edit(id) {
  const t = find(st(), id); if (!t) return;
  taskForm('Дело', t, (x, d, e) => commit((s) => { const y = find(s, id); y.text = x; if (y.done) return; y.day = d; if (e) y.every = e; else delete y.every; }, d ? `Сохранено: ${rel(d)}${e ? `, ${L.everyText(e)}` : ''}` : 'Сохранено в «Потом»'),
    (s) => quiet(t.every ? 'Удалить и не повторять' : 'Удалить дело', () => { s.close(); commit((x) => { x.tasks = x.tasks.filter((y) => y.id !== id); }, 'Дело удалено'); }, 'danger'));
}
const create = (d) => taskForm('Новое дело', { text: '', day: d }, (x, dd, e) => commit((s) => s.tasks.push({ id: L.uid(), text: x, day: dd, done: null, ...(e && { every: e }) }), dd ? `Добавлено: ${rel(dd)}${e ? `, ${L.everyText(e)}` : ''}` : 'Добавлено в «Потом»'));
export function editIdea(id) {
  const i = st().ideas.find((x) => x.id === id); if (!i) return;
  formSheet('Идея', (s) => [form([field('Мысль', h('textarea', { name: 'text', rows: 5, maxlength: 5000, value: i.text }))],
    (f) => { const x = f.text.trim(); if (!x) return 'Идея не может быть пустой.'; s.close(); commit((d) => { d.ideas.find((y) => y.id === id).text = x; }, 'Идея сохранена'); }),
    h('div', { class: 'two' }, quiet('Сделать делом', () => taskForm('Идея станет делом', { text: i.text.slice(0, 500), day: app.day }, (x, dd, e) => commit((d) => { d.ideas = d.ideas.filter((y) => y.id !== id); d.tasks.push({ id: L.uid(), text: x, day: dd, done: null, ...(e && { every: e }) }); }, 'Идея стала делом'))),
      quiet('Удалить', () => { s.close(); commit((d) => { d.ideas = d.ideas.filter((y) => y.id !== id); }, 'Идея удалена'); }, 'danger'))], { tint: 'tasks' });
}
export function review() {
  openSheet('Прошлая неделя', (s) => {
    const x = L.stale(st(), app.day);
    if (!x.length) return [h('p', { class: 'big-empty' }, 'Всё разобрано. Новая неделя начинается с чистого списка.'), primary('Готово', { onclick: s.close })];
    const put = (id, d, m) => commit((q) => { find(q, id).day = d; }, m);
    return h('ul', { class: 'review' }, x.map((t) => h('li', null, h('p', null, t.text, h('small', null, 'Было на ' + dm(t.day))),
      h('div', { class: 'chips' }, h('button', { class: 'chip', onclick: () => put(t.id, app.day, 'Перенесено на сегодня') }, 'На эту неделю'), h('button', { class: 'chip', onclick: () => put(t.id, null, 'Отложено в «Потом»') }, 'Потом'),
        h('button', { class: 'chip danger', onclick: () => commit((q) => { q.tasks = q.tasks.filter((y) => y.id !== t.id); }, 'Дело удалено') }, 'Удалить')))));
  }, { tint: 'tasks' });
}
export const reviewCall = () => { const n = L.stale(st(), app.day).length; return n > 0 && call('Разобрать прошлую неделю', `Осталось ${nTasks(n)}`, review); };

export function view() {
  const day = app.day, mon = L.addDays(L.monday(day), shift * 7), days = [...Array(7)].map((_, i) => L.addDays(mon, i)), per = days.map((d) => L.tasksOn(st(), d)), max = Math.max(4, ...per.map((x) => x.length));
  const later = st().tasks.filter((t) => !t.day && !t.done), ideas = st().ideas, turn = (n) => { shift += n; app.side = n; app.enter = 'soft'; app.render(); };
  return [chips('Раздел', [['week', 'Неделя'], ['later', `Потом${later.length ? ' ' + later.length : ''}`], ['ideas', `Идеи${ideas.length ? ' ' + ideas.length : ''}`]], seg, (v) => { const o = ['week', 'later', 'ideas']; app.side = o.indexOf(v) - o.indexOf(seg); seg = v; app.enter = 'soft'; app.render(); }),
    reviewCall(),
    seg === 'week' ? [
      h('section', { class: 'glass card' }, h('div', { class: 'row' }, h('button', { class: 'round', 'aria-label': 'Предыдущая неделя', 'data-k': 'wp', onclick: () => turn(-1) }, icon('left')), h('h2', null, shift === 0 ? 'Эта неделя' : shift === 1 ? 'Следующая неделя' : `${dm(days[0])} – ${dm(days[6])}`), h('button', { class: 'round', 'aria-label': 'Следующая неделя', 'data-k': 'wn', onclick: () => turn(1) }, icon('right'))),
        h('div', { class: 'strip' }, days.map((d, i) => { const dn = per[i].filter((t) => t.done).length; return h('button', { class: d === day ? 'now' : '', 'data-k': 'd' + i, 'aria-label': `${wdFull(d)}, ${dm(d)}: ${nTasks(per[i].length)}, сделано ${dn}`, onclick: () => $('d-' + d).scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' }) },
          h('span', { class: 'load' }, h('i', { style: { height: per[i].length / max * 100 + '%' } }, h('b', { style: { height: per[i].length ? dn / per[i].length * 100 + '%' : 0 } }))), h('small', null, WD[i]), h('em', null, +d.slice(8))); }))),
      days.map((d, i) => h('section', { class: 'day' + (d === day ? ' now' : d < day ? ' past' : ''), id: 'd-' + d }, h('div', { class: 'row' }, h('h2', null, d === day ? 'Сегодня' : wdFull(d), h('small', null, dm(d))), d >= day && h('button', { class: 'round', 'aria-label': `Добавить дело: ${rel(d)}`, onclick: () => create(d) }, icon('plus'))),
        per[i].length > 0 && h('ul', { class: 'glass rows' }, per[i].map(row))))]
      : seg === 'later' ? [later.length ? h('ul', { class: 'glass rows' }, later.map(row)) : h('p', { class: 'big-empty' }, 'Сюда попадают дела без даты, чтобы не мешали неделе.'), add('Дело без даты', () => create(null))]
        : ideas.length ? h('div', { class: 'ideas' }, ideas.map((x) => h('button', { class: 'glass card', onclick: () => editIdea(x.id) }, h('span', null, x.text), x.at && h('small', null, rel(x.at))))) : h('p', { class: 'big-empty' }, 'Мысль пришла внезапно? Нажми плюс, продиктуй и выбери «Идея».')];
}
