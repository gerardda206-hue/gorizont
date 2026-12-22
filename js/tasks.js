import * as L from './logic.js';
import { h, icon, calm } from './dom.js';
import { app, st, commit, toast, undo, redraw, openSheet, formSheet, form, field, chips, primary, quiet, add, date, card, call, rel, dm, wdFull, nTasks, WD, $ } from './ui.js';
let seg = 'week', shift = 0;
export const reset = () => { shift = 0; };

const find = (d, id) => d.tasks.find((x) => x.id === id);
function toggle(t, say) { app.flash = t.id; const on = !t.done; commit((d) => L.setDone(d, t.id, on ? app.day : null, app.day), say && on ? 'Сделано' : null); }
// Строка дела: вправо сделано, влево на завтра. То же самое кнопками.
export function row(t) {
  const late = !t.day || t.day <= app.day, to = late ? L.addDays(app.day, 1) : L.addDays(t.day, 1), word = late ? 'Завтра' : 'На день позже';
  const yes = h('span', { class: 'y' }, icon('check'), t.done ? 'Вернуть' : 'Сделано'), no = h('span', { class: 't' }, word, icon('later'));
  const face = h('div', { class: 'face' }, h('button', { class: 'tick', role: 'checkbox', 'aria-label': t.text, 'aria-checked': String(!!t.done), 'data-k': 't' + t.id, onclick: () => toggle(t) }, icon('check')),
    h('button', { class: 'text', onclick: () => edit(t.id) }, t.text), !t.done && h('button', { class: 'later', 'aria-label': `${late ? 'Перенести на завтра' : 'Перенести на день позже'}: ${t.text}`, onclick: () => move() }, icon('later')));
  const li = h('li', { class: 'swipe' + (t.done ? ' done' : '') + (app.flash === t.id ? ' just' : '') }, h('div', { class: 'under', 'aria-hidden': 'true' }, yes, no), face);
  function move() {
    li.inert = true; li.style.height = li.offsetHeight + 'px'; void li.offsetHeight; li.style.height = 0; li.style.opacity = 0;
    setTimeout(() => commit((d) => { const x = find(d, t.id); if (x) x.day = to; }, late ? 'Перенесено на завтра' : `Перенесено: ${rel(to)}`), calm() ? 0 : 260);
  }
  let x0 = null, y0, dx = 0, on = false;
  li.addEventListener('pointerdown', (e) => { if (e.button) return; x0 = e.clientX; y0 = e.clientY; dx = 0; on = false; li.classList.remove('back'); });
  li.addEventListener('pointermove', (e) => {
    if (x0 === null) return; dx = e.clientX - x0;
    if (!on) { if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(e.clientY - y0)) return; on = true; li.setPointerCapture(e.pointerId); }
    if (t.done && dx < 0) dx = 0;
    const lim = li.offsetWidth * .3; face.style.transform = `translateX(${Math.abs(dx) > lim ? Math.sign(dx) * (lim + (Math.abs(dx) - lim) * .45) : dx}px)`;
    yes.classList.toggle('on', dx > lim * .55); no.classList.toggle('on', dx < -lim * .55);
  });
  const end = (ok) => { if (x0 === null) return; x0 = null; if (!on) return; setTimeout(() => { on = false; }, 0); const lim = li.offsetWidth * .3 * .85; li.classList.add('back'); if (ok && dx < -lim) { face.style.transform = 'translateX(-105%)'; move(); } else { face.style.transform = ''; if (ok && dx > lim) toggle(t, true); } yes.classList.remove('on'); no.classList.remove('on'); };
  li.addEventListener('pointerup', () => end(true)); li.addEventListener('pointercancel', () => end(false));
  li.addEventListener('click', (e) => { if (on) { e.stopPropagation(); e.preventDefault(); on = false; } }, true);
  return li;
}

function dayOptions() {
  const d0 = app.day, out = [[d0, 'Сегодня'], [L.addDays(d0, 1), 'Завтра']];
  for (let d = L.addDays(d0, 2); out.length < 7; d = L.addDays(d, 1)) out.push([d, `${WD[(L.toDate(d).getDay() + 6) % 7]}, ${+d.slice(8)}`]);
  return [...out, ['', 'Потом']];
}
function taskForm(title, t, save, extra) {
  let d = t.day;
  formSheet(title, (s) => {
    const slot = h('div'), inp = date('date', d, { min: app.day, onchange: (e) => { d = e.target.value || null; draw(); } });
    const draw = () => { inp.value = d || ''; slot.replaceChildren(chips('День', dayOptions(), d || '', (v) => { d = v || null; draw(); })); };
    draw();
    return [form([field('Что сделать', h('textarea', { name: 'text', rows: 2, maxlength: 500, value: t.text, 'data-focus': !t.text })), slot, field('Другая дата', inp)],
      (f) => { const x = f.text.trim(); if (!x) return 'Напиши, что нужно сделать.'; s.close(); save(L.cap(x), d); }), extra?.(s)];
  }, { tint: 'tasks' });
}
export function edit(id) {
  const t = find(st(), id); if (!t) return;
  taskForm('Дело', t, (x, d) => commit((s) => { const y = find(s, id); y.text = x; if (!y.done) y.day = d; }, d ? `Сохранено: ${rel(d)}` : 'Сохранено в «Потом»'),
    (s) => quiet('Удалить дело', () => { s.close(); commit((x) => { x.tasks = x.tasks.filter((y) => y.id !== id); }, 'Дело удалено'); }, 'danger'));
}
const create = (d) => taskForm('Новое дело', { text: '', day: d }, (x, dd) => commit((s) => s.tasks.push({ id: L.uid(), text: x, day: dd, done: null }), dd ? `Добавлено: ${rel(dd)}` : 'Добавлено в «Потом»'));
function editIdea(id) {
  const i = st().ideas.find((x) => x.id === id); if (!i) return;
  formSheet('Идея', (s) => [form([field('Мысль', h('textarea', { name: 'text', rows: 5, maxlength: 5000, value: i.text }))],
    (f) => { const x = f.text.trim(); if (!x) return 'Идея не может быть пустой.'; s.close(); commit((d) => { d.ideas.find((y) => y.id === id).text = x; }, 'Идея сохранена'); }),
    h('div', { class: 'two' }, quiet('Сделать делом', () => taskForm('Идея станет делом', { text: i.text.slice(0, 500), day: app.day }, (x, dd) => commit((d) => { d.ideas = d.ideas.filter((y) => y.id !== id); d.tasks.push({ id: L.uid(), text: x, day: dd, done: null }); }, 'Идея стала делом'))),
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
  const later = st().tasks.filter((t) => !t.day && !t.done), ideas = st().ideas, turn = (n) => { shift += n; app.render(); };
  return [chips('Раздел', [['week', 'Неделя'], ['later', `Потом${later.length ? ' ' + later.length : ''}`], ['ideas', `Идеи${ideas.length ? ' ' + ideas.length : ''}`]], seg, (v) => { seg = v; app.enter = 'soft'; app.render(); }),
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
