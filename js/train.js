// Тренировка сейчас: подходы по одному, таймер отдыха, прошлые веса рядом. Каждый подход сохраняется сразу, приложение можно закрыть.
import * as L from './logic.js';
import * as S from './store.js';
import { h, icon } from './dom.js';
import { spinner } from './models.js';
import { app, st, commit, undo, toast, openSheet, formSheet, form, field, text, primary, quiet, add, chips, call, number, comma, cap, rel, one, hours, plural } from './ui.js';
import { fresh, editWorkout } from './sport.js';
const T = { tint: 'sport' }, RESTS = [[60, '1 мин'], [90, '1,5 мин'], [120, '2 мин'], [180, '3 мин']];
const sets = (n) => `${n} ${plural(n, 'подход', 'подхода', 'подходов')}`, kgx = (x) => `${x.kg ? one(x.kg, 2) : 'без веса'} × ${x.reps}`, mins = () => Math.max(0, Math.floor((Date.now() - st().live.start) / 6e4)), count = (v) => v.items.reduce((n, o) => n + o.sets.length, 0);
const clock = (ms) => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
let timer = 0, awake = null, ac = null, self = null, ready = false, ui = {};

// Звук можно включить только после касания, поэтому готовим его на кнопке «Подход готов». Музыку не прерываем.
function tune() { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch { /* без звука тоже можно */ } }
function beep() { if (!ac || ac.state !== 'running') return; [[880, 0], [1175, .16], [1568, .32]].forEach(([f, at]) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.22, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .32); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .34); }); }
const wake = async () => { try { awake = await navigator.wakeLock?.request('screen'); if (app.sheet !== self) sleep(); } catch { /* экран погаснет как обычно */ } }, sleep = () => { awake?.release().catch(() => {}); awake = null; };
document.addEventListener('visibilitychange', () => { if (!document.hidden && self && app.sheet === self) { wake(); tick(); } });

function tick() {
  const v = st().live; if (!v || !self || app.sheet !== self) { clearInterval(timer); timer = 0; return; }
  if (ui.time) ui.time.textContent = `Идёт ${hours(mins())}`; if (!v.until) return; const left = v.until - Date.now();
  if (left > 0) { ui.left.textContent = clock(left); ui.arc.style.setProperty('--v', Math.min(1, left / ui.all)); return; }
  if (left > -4000) beep(); ready = true; S.note((d) => { d.live.until = null; }); flush(); self.draw();
}
// Набранное число не должно потеряться, если лист перерисуется или палец сразу нажмёт кнопку
const flush = () => { const a = document.activeElement; if (a?.matches?.('.dial input')) a.dispatchEvent(new Event('change')); };
function dial(name, k, value, min, max, step, put) {
  const b = (by, ic, word) => h('button', { type: 'button', class: 'round', 'data-k': k + by, 'aria-label': `${name}: ${word}`, onclick: () => { flush(); put(Math.max(min, Math.min(max, Math.round((value + by * step(by)) * 100) / 100)), true); } }, icon(ic));
  const inp = text(k, comma(value), { inputmode: 'decimal', 'aria-label': name, 'data-k': k, onchange: () => { const x = number(inp.value || '0'); if (x === null || x < min || x > max || (k === 'reps' && !Number.isInteger(x))) { inp.value = comma(value); return; } value = Math.round(x * 100) / 100; put(value, false); } });
  return h('div', { class: 'dial' }, h('span', null, name), h('div', null, b(-1, 'minus', 'меньше'), inp, b(1, 'plus', 'больше')));
}
function build(s) {
  const v = st().live; if (!v) return [h('p', { class: 'big-empty' }, 'Тренировка уже записана.')];
  const save = (fn, draw = true) => { S.note((d) => fn(d.live, d)); if (draw) s.draw(); }, n = count(v), was = ready; ready = false; ui = {};
  const rest = () => {
    if (!v.until || v.until <= Date.now()) return h('div', { class: 'field' }, h('span', null, 'Отдых между подходами'), chips('Отдых', RESTS, st().rest, (x) => save((_, d) => { d.rest = x; })));
    ui.all = Math.max(st().rest * 1000, v.until - (v.last || v.until)); ui.left = h('b', null, clock(v.until - Date.now())); ui.arc = h('circle', { class: 'arc', cx: 50, cy: 50, r: 43, pathLength: 1, style: { '--v': Math.min(1, (v.until - Date.now()) / ui.all) } });
    return h('div', { class: 'rest', role: 'timer', 'aria-label': 'Отдых' }, h('div', { class: 'dialface' }, h('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, h('circle', { class: 'rail', cx: 50, cy: 50, r: 43 }), ui.arc), ui.left), h('div', { class: 'two' }, quiet('+30 с', () => save((x) => { x.until += 30000; })), quiet('Дальше', () => save((x) => { x.until = null; }))));
  };
  const item = (o, i) => {
    const all = o.plan.length, ok = all ? o.sets.length >= all : o.sets.length > 0; if (i !== v.at) return h('li', { class: 'line lift', 'data-f': 'l' + o.ex }, h('button', { class: 'text go', 'data-k': 'li' + i, onclick: () => save((x) => { x.at = i; }) }, h('span', null, o.ex, h('small', null, all ? `${o.sets.length} из ${sets(all).replace(/подхода?$/, 'подходов').replace('1 подходов', '1 подхода')}` : sets(o.sets.length))), ok ? icon('check', 'okay') : icon('right')));
    const p = L.lastLift(st(), o.ex), k = o.sets.length + 1;
    return h('li', { class: 'lift on', 'data-f': 'l' + o.ex }, h('div', { class: 'row' }, h('h3', null, o.ex), h('button', { class: 'round', 'aria-label': `Убрать упражнение: ${o.ex}`, onclick: () => commit((d) => { d.live.items.splice(i, 1); d.live.at = Math.max(0, Math.min(d.live.at, d.live.items.length - 1)); }, 'Упражнение убрано') }, icon('bin'))),
      h('p', { class: 'hint' }, p ? `${cap(rel(p.date))}: ${p.sets.map((x) => `${x.kg ? `${one(x.kg, 2)} кг` : 'без веса'}, ${x.n}×${x.reps}`).join('; ')}` : 'Это упражнение впервые'),
      o.sets.length > 0 && h('div', { class: 'chips had', role: 'group', 'aria-label': 'Сделанные подходы, нажми, чтобы убрать' }, o.sets.map((x, j) => h('button', { type: 'button', class: 'chip', 'aria-label': `Убрать подход ${j + 1}: ${kgx(x)}`, onclick: () => commit((d) => { d.live.items[i].sets.splice(j, 1); }, 'Подход убран') }, kgx(x)))),
      h('div', { class: 'dials' }, dial('Вес, кг', 'kg', o.kg, 0, 1000, (by) => (o.kg < 10 || (by < 0 && o.kg <= 10) ? 1 : 2.5), (x, d) => save((y) => { y.items[i].kg = x; }, d)), dial('Повторы', 'reps', o.reps, 1, 1000, () => 1, (x, d) => save((y) => { y.items[i].reps = x; }, d))),
      primary(`Подход ${k}${all >= k ? ` из ${all}` : ''} готов`, { type: 'button', class: 'primary' + (was ? ' pulse' : ''), 'data-k': 'set', onclick: () => { flush(); tune(); save((_, d) => L.doSet(d, Date.now())); } }));
  };
  return [h('div', { class: 'row' }, ui.time = h('span', { class: 'hint' }, `Идёт ${hours(mins())}`), h('span', { class: 'readout' }, n ? sets(n) : 'Подходов пока нет')), v.items.length > 0 && rest(),
    v.items.length ? h('ul', { class: 'lifts' }, v.items.map(item)) : h('p', { class: 'hint' }, 'Добавь упражнение, и можно начинать.'), add('Добавить упражнение', more),
    n > 0 && primary('Закончить тренировку', { type: 'button', class: v.items.some((o) => o.sets.length < o.plan.length) ? 'quiet wide' : 'primary', onclick: () => finish(s) }), quiet('Отменить тренировку', () => { s.close(); commit((d) => { d.live = null; }, 'Тренировка отменена'); }, 'bare')];
}
export function open() { if (!st().live) return begin(); self = openSheet('Тренировка', build, { ...T, onclose: () => { sleep(); self = null; } }); clearInterval(timer); timer = setInterval(tick, 250); wake(); }
function more() {
  const was = L.records(st()).lifts.map((r) => r.name), now = st().live.items.map((o) => o.ex.toLowerCase()), put = (s, x) => { S.note((d) => L.addLift(d, cap(x))); s.close(); };
  formSheet('Упражнение', (s) => [form([field('Название', text('ex', '', { 'data-focus': true, maxlength: 80, placeholder: 'Жим лёжа' }))], (f) => { const x = f.ex.trim(); if (!x) return 'Напиши упражнение.'; put(s, x); }, 'Добавить'),
    was.length > 0 && h('div', { class: 'field' }, h('span', null, 'Уже делали'), h('div', { class: 'chips' }, was.filter((x) => !now.includes(x.toLowerCase())).slice(0, 14).map((x) => h('button', { type: 'button', class: 'chip', onclick: () => put(s, x) }, x))))], { ...T, onclose: () => setTimeout(() => { if (st().live && !app.sheet && !app.locked) open(); }) });
}
function finish(s) {
  const before = L.records(st()); let w = null; s.close(); if (!commit((d) => { w = L.endLive(d, Date.now()); }) || !w) return; const rec = fresh(before, w), n = w.sets.reduce((a, x) => a + x.n, 0), kg = w.sets.reduce((a, x) => a + x.n * x.kg * x.reps, 0);
  if (!app.sheet) openSheet('Тренировка записана', (q) => [h('div', { class: 'prize' }, spinner('sport', 'big'), h('h3', null, rec || `${hours(w.min)}, ${sets(n)}`), h('p', { class: 'hint' }, [rec && `${hours(w.min)}, ${sets(n)}`, kg > 0 && `Всего поднято ${Math.round(kg).toLocaleString('ru-RU')} кг`].filter(Boolean).join('. '))), primary('Готово', { onclick: q.close }), quiet('Поправить запись', () => { q.close(); editWorkout(w.id); })], T);
  toast('Тренировка записана', 'Отменить', () => { app.sheet?.close(); undo(); });
}
// Начать: по одной из прошлых тренировок или с чистого листа
export function begin() {
  if (st().live) return open(); const go = (w) => { S.note((d) => L.startLive(d, w, Date.now())); app.render(); if (w) open(); else more(); }, a = L.repeats(st(), 30).filter((w) => w.sets).slice(0, 6); if (!a.length) return go(null);
  openSheet('Начать тренировку', (s) => [h('p', { class: 'hint' }, 'Возьми прошлую как план, веса подставятся сами.'), h('ul', null, a.map((w) => h('li', { class: 'line' }, h('button', { class: 'text go', onclick: () => { s.close(); go(w); } }, h('span', null, [...new Set(w.sets.map((x) => x.ex))].join(', '), h('small', null, `${cap(rel(w.date))}, ${sets(w.sets.reduce((n, x) => n + x.n, 0))}`)), icon('right'))))), primary('Новая тренировка', { onclick: () => { s.close(); go(null); } })], T);
}
export const banner = () => { const v = st().live; return v && call('Тренировка идёт', [v.items[v.at]?.ex, hours(mins()), count(v) > 0 && sets(count(v))].filter(Boolean).join(', '), open, 'aur'); };
