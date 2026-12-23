// Общее для всех экранов: изменения с отменой, листы, формы, подписи дат. Экраны регистрирует app.js.
import * as L from './logic.js';
import * as S from './store.js';
import { h, icon, calm } from './dom.js';
import { flip, EASE } from './motion.js';
export const $ = (id) => document.getElementById(id);
export const st = () => S.state;
export const app = { view: 'home', day: S.today(), enter: true, side: 0, locked: true, sheet: null, flash: null, render() {}, go() {}, after() {} };
export const { euro, plural, cap } = L;
export const TINT = { tasks: '#26aebb', money: '#7aaf35', health: '#9a78f0', sport: '#e8503f', goals: '#c98a1e', diary: '#5b8def', study: '#e0688a' };
export const NAME = { tasks: 'Дела', money: 'Деньги', health: 'Здоровье', sport: 'Спорт', goals: 'Цели', diary: 'Дневник', study: 'Учёба' };

// ---------- слова ----------
export const WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
export const fmt = (d, o) => L.toDate(d).toLocaleDateString('ru-RU', o);
export const dm = (d) => fmt(d, { day: 'numeric', month: 'long' }) + (d.slice(0, 4) === app.day.slice(0, 4) ? '' : ' ' + d.slice(0, 4));
export const dmy = (d) => fmt(d, { day: 'numeric', month: 'short' }).replace('.', '');
export const wdFull = (d) => cap(fmt(d, { weekday: 'long' }));
export const monthName = (m) => cap(fmt(m + '-01', { month: 'long' })) + (m.slice(0, 4) === app.day.slice(0, 4) ? '' : ' ' + m.slice(0, 4));
export const rel = (d) => (d === app.day ? 'сегодня' : d === L.addDays(app.day, 1) ? 'завтра' : d === L.addDays(app.day, -1) ? 'вчера' : dm(d));
export const nTasks = (n) => `${n} ${plural(n, 'дело', 'дела', 'дел')}`;
export const nDays = (n) => `${n} ${plural(n, 'день', 'дня', 'дней')}`;
export const one = (x, d = 1) => x.toLocaleString('ru-RU', { maximumFractionDigits: d });
export const hours = (m) => (m < 60 ? `${m} мин` : `${Math.floor(m / 60)} ч${m % 60 ? ` ${m % 60} мин` : ''}`);
export const number = (t) => { const s = String(t ?? '').trim().replace(/\s/g, '').replace(',', '.'); return /^\d+(\.\d+)?$/.test(s) ? +s : null; };
export const comma = (x) => (x === null || x === undefined ? '' : String(x).replace('.', ','));

// ---------- изменения и отмена ----------
let toastT;
export function toast(text, btn, fn) {
  clearTimeout(toastT);
  (app.sheet?.dlg || document.body).append($('toast')); // внутри открытого листа, иначе кнопка недоступна
  $('toast').replaceChildren(h('div', null, h('span', null, text), btn && h('button', { onclick: () => { $('toast').replaceChildren(); fn(); } }, btn)));
  toastT = setTimeout(() => { $('toast').firstChild?.classList.add('bye'); toastT = setTimeout(() => $('toast').replaceChildren(), calm() ? 0 : 260); }, 6000);
}
export const undo = () => { S.undo(); redraw(); };
export function commit(fn, msg, btn, act) {
  const ok = S.change(fn);
  redraw();
  if (!ok) toast(S.problem); else { if (msg) toast(msg, btn || 'Отменить', act || undo); app.after(); }
  return ok;
}
export function redraw() { app.render(); app.sheet?.draw(); app.flash = null; }

// ---------- нижний лист ----------
export function openSheet(title, build, { onclose, tint } = {}) {
  app.sheet?.close();
  const body = h('div', { class: 'body' });
  const dlg = h('dialog', { class: 'sheet fresh', tabindex: -1, 'aria-label': title, style: tint ? { '--hue': TINT[tint] } : null },
    h('header', null, h('h2', null, title), h('button', { class: 'round', 'aria-label': 'Закрыть', onclick: () => close() }, icon('close'))), body);
  const self = { draw: () => { const n = build(self), put = () => keepFocus(dlg, () => body.replaceChildren(...flat(n))); if (n) dlg.isConnected ? flip(body, put) : put(); }, close: () => close(), dlg };
  function close() {
    if (app.sheet !== self) return;
    app.sheet = null; document.body.append($('toast')); onclose?.();
    dlg.classList.add('bye'); dlg.style.transform = '';
    setTimeout(() => { dlg.close(); dlg.remove(); }, calm() ? 0 : 300);
  }
  pull(dlg, close); setTimeout(() => dlg.classList.remove('fresh'), 800);
  dlg.addEventListener('cancel', (e) => { if (e.target !== dlg) return; e.preventDefault(); close(); });
  dlg.addEventListener('close', () => { if (app.sheet === self) { app.sheet = null; document.body.append($('toast')); onclose?.(); } dlg.remove(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  app.sheet = self; self.draw(); document.body.append(dlg); dlg.showModal();
  (dlg.querySelector('[data-focus]') || dlg).focus();
  return self;
}
// Лист тянется за шапку вниз: отпустил далеко или быстро, и он закрылся
function pull(dlg, close) {
  const top = dlg.querySelector('header'); let y0 = null, dy = 0, on = false, t = 0, v = 0;
  top.addEventListener('pointerdown', (e) => { if (e.button) return; y0 = e.clientY; dy = 0; on = false; v = 0; t = e.timeStamp; });
  top.addEventListener('pointermove', (e) => { if (y0 === null) return; const d = e.clientY - y0; if (!on) { if (Math.abs(d) < 7) return; on = true; top.setPointerCapture(e.pointerId); dlg.style.animation = 'none'; } v = v * .6 + (d - dy) / Math.max(1, e.timeStamp - t) * .4; t = e.timeStamp; dy = d; dlg.style.transform = `translateY(${d > 0 ? d : d * .12}px)`; });
  const end = (ok) => { if (y0 === null) return; y0 = null; if (!on) return; if (ok && (dy > 130 || (dy > 24 && v > .55))) return close(); const from = dlg.style.transform; dlg.style.transform = ''; if (!calm()) dlg.animate([{ transform: from }, { transform: 'none' }], { duration: 380, easing: EASE }); };
  top.addEventListener('pointerup', () => end(true)); top.addEventListener('pointercancel', () => end(false)); top.addEventListener('click', (e) => { if (on) { e.stopPropagation(); e.preventDefault(); on = false; } }, true);
}
export const flat = (n) => [n].flat(9).filter((x) => x !== null && x !== undefined && x !== false && x !== '' && x !== 0);
export function keepFocus(root, fn) {
  const k = root.contains(document.activeElement) ? document.activeElement.dataset?.k : null;
  fn();
  if (k) root.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
}
// Лист с формой рисуется один раз: перерисовка не должна стирать набранное
export const formSheet = (title, make, o) => { let done = false; return openSheet(title, (s) => { if (done) return null; done = true; return make(s); }, o); };
export const confirmSheet = (title, text, yes, fn, no = 'Оставить') => formSheet(title, (s) => [h('p', null, text), quiet(yes, () => { s.close(); fn(); }, 'danger'), primary(no, { type: 'button', onclick: s.close })]);

// ---------- части форм ----------
export const field = (label, input) => h('label', { class: 'field' }, h('span', null, label), input);
export const text = (name, value, o = {}) => h('input', { name, value: value ?? '', autocomplete: 'off', maxlength: 200, ...o });
export const money = (name, cents, o = {}) => text(name, cents ? comma(cents / 100) : '', { inputmode: 'decimal', placeholder: '0', ...o });
export const decimal = (name, v, o = {}) => text(name, comma(v), { inputmode: 'decimal', placeholder: '0', ...o });
export const date = (name, value, o = {}) => h('input', { type: 'date', name, value: value || '', ...o });
export const chips = (label, opts, value, pick) => h('div', { class: 'chips', role: 'group', 'aria-label': label },
  opts.map(([v, t]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(v === value), 'data-k': `${label}-${v}`, onclick: () => pick(v) }, t)));
// Выбор внутри формы, которая сама не перерисовывается
export function pick(label, opts, value, change) {
  const slot = h('div'), draw = () => slot.replaceChildren(chips(label, opts, slot.value, (v) => { slot.value = v; keepFocus(slot, draw); change?.(v); }));
  slot.value = value; draw(); return slot;
}
export const primary = (t, o = {}) => h('button', { class: 'primary', ...o }, t);
export const quiet = (t, onclick, cls = '') => h('button', { type: 'button', class: 'quiet ' + cls, onclick }, t);
export const add = (t, onclick) => h('button', { type: 'button', class: 'add', onclick }, icon('plus'), t);
// Форма: submit возвращает текст ошибки или ничего
export function form(kids, submit, label = 'Сохранить') {
  const err = h('p', { class: 'err', role: 'alert' });
  return h('form', { novalidate: true, onsubmit: (e) => { e.preventDefault(); const m = submit(Object.fromEntries(new FormData(e.target))); err.textContent = m || ''; } }, kids, err, primary(label));
}
export const remover = (s, label, key, id, msg) => quiet(label, () => { s.close(); commit((d) => { d[key] = d[key].filter((x) => x.id !== id); }, msg); }, 'danger');
export const upsert = (arr, o) => { const k = arr.findIndex((x) => x.id === o.id); k < 0 ? arr.push(o) : (arr[k] = o); };
// Строка уезжает и схлопывается, потом выполняется действие
export function vanish(li, fn) { li.inert = true; li.style.height = li.offsetHeight + 'px'; void li.offsetHeight; li.style.height = 0; li.style.opacity = 0; setTimeout(fn, calm() ? 0 : 260); }
// Свайп строки: right и left это действия, yes и no подсвечиваются под строкой
export function swiper(li, face, { yes, no, right, left }) {
  let x0 = null, y0, dx = 0, on = false;
  li.addEventListener('pointerdown', (e) => { if (e.button) return; x0 = e.clientX; y0 = e.clientY; dx = 0; on = false; li.classList.remove('back'); });
  li.addEventListener('pointermove', (e) => {
    if (x0 === null) return; dx = e.clientX - x0;
    if (!on) { if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(e.clientY - y0)) return; on = true; li.setPointerCapture(e.pointerId); }
    if ((!left && dx < 0) || (!right && dx > 0)) dx = 0;
    const lim = li.offsetWidth * .3; face.style.transform = `translateX(${Math.abs(dx) > lim ? Math.sign(dx) * (lim + (Math.abs(dx) - lim) * .45) : dx}px)`;
    yes?.classList.toggle('on', dx > lim * .55); no?.classList.toggle('on', dx < -lim * .55);
  });
  const end = (ok) => { if (x0 === null) return; x0 = null; if (!on) return; setTimeout(() => { on = false; }, 0); const lim = li.offsetWidth * .3 * .85; li.classList.add('back'); if (ok && dx < -lim) { face.style.transform = 'translateX(-105%)'; left(); } else { face.style.transform = ''; if (ok && dx > lim) right(); } yes?.classList.remove('on'); no?.classList.remove('on'); };
  li.addEventListener('pointerup', () => end(true)); li.addEventListener('pointercancel', () => end(false));
  li.addEventListener('click', (e) => { if (on) { e.stopPropagation(); e.preventDefault(); on = false; } }, true);
  return li;
}
// Строка, которую можно удалить свайпом влево или корзиной. bin: false, когда в строке уже есть своя кнопка
export function delRow(name, act, kids, bin = true, key = null) {
  const no = h('span', { class: 'del' }, 'Удалить', icon('bin')), go = () => vanish(li, act), face = h('div', { class: 'face line' }, kids, bin && h('button', { type: 'button', class: 'later', 'aria-label': `Удалить: ${name}`, onclick: go }, icon('bin')));
  const li = h('li', { class: 'swipe wipe', 'data-f': key }, h('div', { class: 'under', 'aria-hidden': 'true' }, h('span'), no), face);
  return swiper(li, face, { no, left: go });
}
export const drop = (key, id, msg) => () => commit((d) => { d[key] = d[key].filter((x) => x.id !== id); }, msg);
export const SWIPE = 'Нажми на запись, чтобы исправить. Смахни влево или нажми корзину, чтобы удалить.';
// Вкладки внутри раздела
export const segs = (label, opts, value, pick) => h('div', { class: 'glass segbar', role: 'group', 'aria-label': label, 'data-thumb': label }, opts.map(([v, t], i) => h('button', { type: 'button', 'aria-pressed': String(v === value), 'data-k': 'seg-' + v, onclick: () => { if (v === value) return; app.side = i - opts.findIndex((x) => x[0] === value); pick(v); } }, t)));
export const card = (title, ...kids) => h('section', { class: 'glass card' }, title && h('h2', null, title), kids);
export const call = (title, small, onclick, cls = '') => h('button', { class: 'glass card call ' + cls, onclick }, h('span', null, h('b', null, title), h('small', null, small)), icon('right'));
export const stepper = (title, prev, next, k, off) => h('div', { class: 'row' }, h('button', { class: 'round', 'aria-label': 'Назад', 'data-k': k + 'p', onclick: prev }, icon('left')), h('h2', null, title), h('button', { class: 'round', disabled: off, 'aria-label': 'Вперёд', 'data-k': k + 'n', onclick: next }, icon('right')));

// ---------- фото ----------
const thumbs = new Map();
export function photo(id, alt, { full = false, cls = '' } = {}) {
  const im = h('img', { alt, class: 'ph ' + cls, decoding: 'async' });
  if (!full && thumbs.has(id)) im.src = thumbs.get(id);
  else S.getPhoto(id).then((p) => { if (p) { if (!full) thumbs.set(id, p.thumb); im.src = full ? p.full : p.thumb; } else im.classList.add('lost'); }, () => im.classList.add('lost'));
  return im;
}
const scaled = (im, side, q) => { const k = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight)), c = h('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const u = c.toDataURL('image/jpeg', q); c.width = c.height = 0; return u; };
// Выбор снимка: сжимаем на устройстве и кладём в хранилище, наружу отдаём только номер
let picker; // держим ссылку, иначе Safari может потерять поле до выбора файла
export function takePhoto(done) {
  const inp = picker = h('input', { type: 'file', accept: 'image/*' });
  inp.addEventListener('change', async () => {
    const f = inp.files[0]; if (!f) return; const url = URL.createObjectURL(f), im = new Image();
    try { im.src = url; await im.decode(); const id = L.uid(); await S.putPhoto({ id, full: scaled(im, 1280, .78), thumb: scaled(im, 360, .72) }); navigator.storage?.persist?.(); done(id); }
    catch { toast('Не получилось сохранить это фото. Попробуй другое.'); } finally { URL.revokeObjectURL(url); }
  });
  inp.click();
}
export function viewPhoto(id, title, extra) { openSheet(title, (s) => [photo(id, title, { full: true, cls: 'big' }), extra?.(s)]); }
// Сетка месяца: cell(дата) возвращает кнопку или ячейку
export function monthGrid(ym, cell) {
  const first = ym + '-01', skip = (L.toDate(first).getDay() + 6) % 7;
  return h('div', { class: 'cal' }, WD.map((d) => h('small', { 'aria-hidden': 'true' }, d)), [...Array(skip)].map(() => h('span')), [...Array(L.daysInMonth(ym))].map((_, i) => cell(L.addDays(first, i))));
}
