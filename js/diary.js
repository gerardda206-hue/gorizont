import * as L from './logic.js';
import * as S from './store.js';
import { h, icon } from './dom.js';
import { app, st, commit, redraw, toast, formSheet, primary, quiet, card, stepper, monthGrid, monthName, cap, rel, dm, wdFull, photo, takePhoto, viewPhoto, plural } from './ui.js';
let ym = null;
export const reset = () => { ym = null; };
const T = { tint: 'diary' };
const put = (s, d, k, v) => { const o = (s.diary[d] ||= {}); if (v) o[k] = v; else delete o[k]; if (!Object.keys(o).length) delete s.diary[d]; };

// Запись сохраняется сама во время диктовки: ничего не пропадёт, если приложение закроется
export function write(d = app.day) {
  let timer, area; const flush = () => { clearTimeout(timer); const v = area.value.trim(); if (v !== (st().diary[d]?.text || '')) S.change((s) => put(s, d, 'text', v.slice(0, 20000))) || toast(S.problem); };
  const hide = () => document.hidden && flush(); document.addEventListener('visibilitychange', hide);
  formSheet(d === app.day ? 'Запись дня' : cap(rel(d)), (s) => {
    area = h('textarea', { rows: 9, maxlength: 20000, 'aria-label': 'Текст записи', 'data-focus': true, value: st().diary[d]?.text || '', placeholder: 'Каким был день? Просто говори, как другу.', oninput: () => { clearTimeout(timer); timer = setTimeout(flush, 500); } });
    return [h('p', { class: 'hint' }, `${wdFull(d)}, ${dm(d)}. Сохраняется само.`), area, primary('Готово', { type: 'button', onclick: s.close })];
  }, { ...T, onclose: () => { flush(); document.removeEventListener('visibilitychange', hide); redraw(); } });
}
const shoot = (d) => takePhoto((id) => commit((s) => put(s, d, 'photo', id), 'Фото дня сохранено'));
const look = (d) => { const o = st().diary[d]; viewPhoto(o.photo, cap(rel(d)), (s) => [o.text && h('p', { class: 'prose' }, o.text), h('div', { class: 'two' }, quiet('Сменить фото', () => shoot(d)), quiet('Убрать фото', () => { s.close(); commit((x) => put(x, d, 'photo', null), 'Фото убрано'); }, 'danger'))]); };
function entry(d) {
  const o = st().diary[d] || {};
  return h('article', { class: 'glass card entry' + (o.photo ? ' has' : '') }, o.photo && h('button', { class: 'cover', 'aria-label': `Фото дня: ${rel(d)}`, onclick: () => look(d) }, photo(o.photo, '', { full: true })),
    h('div', { class: 'row' }, h('h2', null, cap(rel(d))), !o.photo && h('button', { class: 'round', 'aria-label': `Добавить фото: ${rel(d)}`, onclick: () => shoot(d) }, icon('photo'))),
    h('button', { class: 'prose', 'aria-label': `Открыть запись: ${rel(d)}`, onclick: () => write(d) }, o.text || h('span', { class: 'hint' }, 'Дописать словами')));
}
export function view() {
  ym ||= app.day.slice(0, 7); const x = st().diary, cur = ym === app.day.slice(0, 7), here = Object.keys(x).filter((d) => d.startsWith(ym)).sort().reverse(), turn = (n) => { ym = L.addMonths(ym, n); app.enter = 'soft'; app.render(); };
  const now = x[app.day], old = Object.keys(x).filter((d) => d < app.day && d.slice(5) === app.day.slice(5)).sort().at(-1);
  return [
    now ? entry(app.day) : card('Каким был день?', h('p', { class: 'hint' }, 'Продиктуй пару фраз или добавь одно фото.'), h('div', { class: 'two' }, primary('Записать', { onclick: () => write() }), quiet('Фото дня', () => shoot(app.day)))),
    old && h('section', { class: 'glass card' }, h('p', { class: 'hint' }, `В этот день в ${old.slice(0, 4)} году`), h('button', { class: 'prose', onclick: () => write(old) }, x[old].text || 'Фото без подписи')),
    card(null, stepper(monthName(ym), () => turn(-1), () => turn(1), 'y', cur), monthGrid(ym, (d) => { const o = x[d], off = d > app.day; return h('button', { class: (d === app.day ? 'now ' : '') + (o ? 'on' : ''), disabled: off, 'aria-label': `${dm(d)}: ${o ? [o.text && 'запись', o.photo && 'фото'].filter(Boolean).join(' и ') : 'пусто'}`, onclick: () => (o?.photo ? look(d) : write(d)) }, o?.photo && photo(o.photo, ''), h('em', null, +d.slice(8)), o?.text && h('i')); }),
      h('p', { class: 'hint gap' }, here.length ? `За месяц ${here.length} ${plural(here.length, 'день', 'дня', 'дней')} с записями` : 'В этом месяце записей пока нет')),
    here.filter((d) => d !== app.day).map(entry)];
}
