// Главная: система планет, кольца дня и дела на сегодня. Здесь же «сцена» с планетой для разделов.
import { backdrop, system, still } from './cosmos.js';
import { h, icon, tween } from './dom.js';
import { model, spinner } from './models.js';
import * as L from './logic.js';
import * as S from './store.js';
import { app, st, $, commit, call, chips, one, euro, plural, nTasks, nDays, rel, hours, dm, TINT, flat } from './ui.js';
import { row as taskRow, reviewCall } from './tasks.js';
import { payRow, sortedPays, salaryRow } from './money.js';
import * as F from './fuel.js';
import { setWater, planNames, editWorkout } from './sport.js';
import { begin, banner } from './train.js';
import { evening, backup, settings } from './app.js';
import { storyCalls } from './graphs.js';
import { find, finder } from './search.js';

export const planets = [
  { id: 'tasks', name: 'Дела', seed: 1.13, sea: '#0b4f86', coast: '#2fb3b0', land: '#3f7a3c', dry: '#a58a55', atmo: '#5cc8ff' },
  { id: 'money', name: 'Деньги', seed: 4.6, sea: '#0c5a52', coast: '#58c78f', land: '#6f8f35', dry: '#c39a4a', atmo: '#7dffbe' },
  { id: 'health', name: 'Здоровье', seed: 7.9, sea: '#33318f', coast: '#8f78e6', land: '#8a4a72', dry: '#c98a86', atmo: '#b79bff' },
  { id: 'sport', name: 'Спорт', seed: 3.4, sea: '#5a1f2c', coast: '#e8825a', land: '#a2452c', dry: '#e0a05c', atmo: '#ff8a5f' },
  { id: 'diary', name: 'Дневник', seed: 9.2, sea: '#1a4a7a', coast: '#4fa3c0', land: '#56783f', dry: '#9b8a6a', atmo: '#9ad4ff' },
  { id: 'goals', name: 'Цели', seed: 2.35, ring: true, sea: '#17386e', coast: '#79a8d8', land: '#b8a583', dry: '#d9c39a', atmo: '#ffd6a1' },
  { id: 'study', name: 'Учёба', seed: 5.77, sea: '#0d3f5e', coast: '#2f8f9c', land: '#8a5a34', dry: '#cf8a4e', atmo: '#ffb27a' },
];
for (const p of planets) p.life = 0;
const index = (k) => planets.findIndex((p) => p.id === k);
const word = (l) => (l < .15 ? 'спит' : l < .4 ? 'просыпается' : l < .7 ? 'оживает' : 'цветёт');
const HOW = { tasks: 'Планета оживает от сделанных дел.', money: 'Планета оживает, когда ты записываешь траты и доходы.', health: 'Планету оживляют отметки о самочувствии и анализы.', sport: 'Планету оживляют тренировки, еда, вода и шаги.', goals: 'Планету оживляют пройденные шаги и отложенные деньги.', diary: 'Планета оживает от записей и фото дня.', study: 'Планету оживляют минуты учёбы и рабочие смены.' };

// Одна строка под названием планеты
const LINE = {
  tasks() { const a = L.tasksOn(st(), app.day), n = a.filter((t) => !t.done).length; return n ? `Сегодня ${nTasks(n)}` : a.length ? 'Всё на сегодня сделано' : 'На сегодня дел нет'; },
  money() { const m = L.month(st(), app.day.slice(0, 7), app.day); return m.left === null ? (m.spent ? `Потрачено за месяц ${euro(m.spent)}` : 'Запиши первую трату дня') : m.left < 0 ? 'Лимит месяца превышен' : `Сегодня можно ещё ${euro(Math.max(0, allowance().total - allowance().spent))}`; },
  health() { const o = st().health[app.day] || {}, p = st().pains.filter((x) => x.date === app.day); return p.length ? `Сегодня беспокоит: ${[...new Set(p.map((x) => x.what.toLowerCase()))].join(', ')}` : o.mood || o.energy || o.note ? 'Самочувствие отмечено' : 'Как самочувствие сегодня?'; },
  sport() { const w = F.week(st(), app.day, app.day), p = planNames(app.day), e = F.eaten(st(), app.day); return p.length ? `По плану: ${p.join(', ')}` : w.plan ? (w.rest >= 0 ? `Сегодня ещё ${Math.round(w.rest).toLocaleString('ru-RU')} ккал` : 'Норма калорий на сегодня выбрана') : e.kcal ? `Сегодня ${e.kcal.toLocaleString('ru-RU')} ккал` : L.minutes(st(), L.monday(app.day), app.day) ? `На этой неделе ${hours(L.minutes(st(), L.monday(app.day), app.day))}` : 'Запиши тренировку или еду'; },
  goals() { const g = st().goals.filter((x) => !x.done), d = g.filter((x) => x.due && x.due >= app.day).sort((a, b) => a.due.localeCompare(b.due))[0]; return d ? `${d.name}: ${L.daysTo(d.due, app.day) ? nDays(L.daysTo(d.due, app.day)) : 'сегодня'}` : g.length ? `Целей в пути: ${g.length}` : 'О чём мечтаешь?'; },
  diary() { return st().diary[app.day] ? 'Сегодня уже есть запись' : 'Расскажи, каким был день'; },
  study() { const m = st().study.filter((x) => x.date === app.day).reduce((a, x) => a + x.min, 0), w = st().shifts.find((x) => x.date === app.day), e = st().subjects.filter((x) => x.exam && x.exam >= app.day).sort((a, b) => a.exam.localeCompare(b.exam))[0]; return m ? `Сегодня ${hours(m)} занятий` : w ? `Сегодня смена ${w.from}–${w.to}` : e ? `${e.name}: до экзамена ${nDays(L.daysTo(e.exam, app.day))}` : 'Добавь предмет или смену'; },
};
// Сколько можно на сегодня: остаток делим на дни, считая сегодняшние траты ещё не сделанными
export function allowance() {
  const s = st(), m = L.month(s, app.day.slice(0, 7), app.day), spent = L.sum(s.expenses.filter((e) => e.date === app.day));
  return { spent, total: m.left === null ? null : Math.max(0, Math.floor((m.left + spent - m.due) / m.daysLeft / 100) * 100) };
}

// ---------- содержимое под планетами ----------
// Четвёртое кольцо, калории, появляется вместе с планом на неделю
const HUE = { tasks: TINT.tasks, money: TINT.money, water: TINT.diary, food: TINT.sport }, RINGS = [['tasks', 80], ['money', 63], ['water', 46], ['food', 29]];
function rings() {
  const s = st(), all = L.tasksOn(s, app.day), done = all.filter((t) => t.done).length, a = allowance(), w = s.health[app.day]?.water || 0, f = F.week(s, app.day, app.day), kc = (x) => Math.round(x).toLocaleString('ru-RU'), ate = f.plan && F.eaten(s, app.day).kcal, rs = RINGS.filter(([k]) => k !== 'food' || f.plan);
  const v = { tasks: all.length ? done / all.length : 0, money: a.total ? a.spent / a.total : a.spent ? 1 : 0, water: w / s.waterNorm, food: f.plan ? ate / f.today : 0 }, over = a.total !== null && a.spent > a.total;
  const li = (k, name, big, small, btn) => h('li', { style: { '--c': HUE[k] } }, h('button', { class: 'text', onclick: () => app.go(k === 'water' || k === 'food' ? 'sport' : k) }, h('small', null, name), h('b', { class: 'fig' }, big, h('i', null, ' ' + small))), btn);
  return h('section', { class: 'glass day-rings', 'aria-label': 'Кольца дня' }, h('div', { class: 'rings' }, h('svg', { viewBox: '0 0 180 180', 'aria-hidden': 'true' }, rs.map(([k, r]) => [h('circle', { class: 'rail', cx: 90, cy: 90, r, stroke: HUE[k] }),
    tween('ring-' + k, h('circle', { class: 'arc' + (v[k] ? '' : ' none'), cx: 90, cy: 90, r, pathLength: 1, stroke: HUE[k], style: { '--c': HUE[k] } }), '--v', Math.min(1, v[k]))]))),
  h('ul', { class: 'legend' }, li('tasks', 'Дела', String(done), `из ${all.length}`), li('money', over ? 'Больше, чем на день' : 'Потрачено', euro(a.spent), a.total === null ? 'сегодня' : `из ${euro(a.total)}`),
    li('water', 'Вода', one(w, 2), `из ${one(s.waterNorm, 2)} л`, h('button', { class: 'pill', 'data-k': 'water', 'aria-label': 'Добавить 0,25 литра воды', onclick: () => setWater(app.day, .25) }, '+0,25')), f.plan && li('food', f.rest < 0 ? 'Больше нормы дня' : 'Калории', kc(ate), `из ${kc(f.today)}`)));
}
export function view() {
  const s = st(), all = L.tasksOn(s, app.day), left = all.filter((t) => !t.done), done = all.filter((t) => t.done), hr = new Date().getHours(), closed = s.evenings.includes(app.day);
  const pays = sortedPays().filter((p) => p.date <= L.addDays(app.day, 3)), wage = s.salary && s.salary.next <= app.day, shift = s.shifts.find((x) => x.date === app.day), todo = L.planLeft(s, app.day), fresh = !L.hasData(s);
  return [
    S.problem && h('p', { class: 'glass card alert', role: 'alert' }, S.problem),
    fresh && h('section', { class: 'glass card hello' }, h('h2', null, 'Твоя система пока спит'), h('p', null, 'Каждая планета это часть жизни. Записывай понемногу, и на них появятся моря, облака и огни городов.'), h('p', { class: 'hint' }, 'Начни с простого: нажми плюс и выгрузи всё, что держишь в голове.')),
    banner(), reviewCall(), storyCalls(),
    hr >= 18 && !closed && !fresh && call('Вечерний итог', 'Расходы, привычки и настроение', evening),
    rings(),
    h('section', { class: 'glass list' }, h('div', { class: 'row' }, h('h2', null, 'Сегодня'), all.length > 0 && h('span', { class: 'readout' }, left.length ? `Осталось ${left.length}` : 'Всё сделано')), shift && h('p', { class: 'hint' }, `Смена ${shift.from}–${shift.to}${shift.note ? `, ${shift.note}` : ''}`),
      todo.map((p, i) => h('div', { class: 'row todo' }, h('span', null, `По плану: ${planNames(app.day)[i]}`), p.type === 'gym' && !s.live ? h('button', { class: 'chip', onclick: begin }, 'Начать') : h('button', { class: 'chip', onclick: () => editWorkout(null, app.day, { type: p.type }) }, 'Записать'))),
      all.length ? h('ul', null, left.slice(0, 7).map(taskRow), done.slice(0, 4).map(taskRow)) : h('p', { class: 'hint pad-b' }, 'Список пуст. Нажми плюс и продиктуй, что нужно сделать.'),
      (left.length > 7 || done.length > 4) && h('button', { class: 'quiet all', onclick: () => app.go('tasks') }, 'Показать все дела')),
    (pays.length > 0 || wage) && h('section', { class: 'glass card' }, h('h2', null, 'Платежи'), h('ul', null, wage && salaryRow(), pays.map(payRow))),
    L.backupDue(s, app.day) && call('Сохранить копию', s.lastBackup ? `Последняя: ${rel(s.lastBackup)}` : 'Данные есть только на этом телефоне', backup),
    (hr < 18 || closed) && !fresh && h('button', { class: 'quiet bare', onclick: evening }, closed ? 'День закрыт. Дополнить итог' : 'Подвести итог дня')];
}

// ---------- сцена ----------
let sys = null, sky = null, shown = null, spots = [], moved = false, touched = 0, flatMode = false;
const isSphere = (k) => index(k) >= 0;
function caption(i, force) {
  if (app.view !== 'home' || (shown === i && !force)) return; const p = planets[i], same = shown === i; shown = i;
  const box = h('div', null, h('h1', null, p.name), h('p', null, LINE[p.id]())); if (same) box.style.animation = 'none'; $('now').replaceChildren(box);
}
function tap(i) { if (moved || app.view !== 'home') return; if (sys && sys.front !== i) return sys.to(i); app.go(planets[i].id); }
function place(list, f) {
  for (const q of list) {
    const b = spots[q.i], d = Math.max(46, q.sr * 2); b.style.width = b.style.height = d + 'px'; b.style.transform = `translate(${q.sx - d / 2}px,${q.sy - d / 2}px)`; b.style.zIndex = 2 + Math.round((q.z + 1) * 5);
    const s = b.firstChild; s.style.opacity = Math.max(0, Math.min(1, (.93 - q.z) * 7)) * (.72 + .28 * (q.z + 1) / 2) * q.fade; s.style.top = d / 2 + q.sr + 3 + 'px';
    const m = b.lastChild, k = Math.max(26, Math.min(76, q.sr * 1.42)) / 76, a = still() ? .8 : .8 + Math.sin(performance.now() / 1900 + q.i * 1.7) * .16; m.style.transform = `translate(${d / 2 + Math.cos(a) * q.sr * .98 - 38}px,${d / 2 - Math.sin(a) * q.sr * .98 - 38}px) scale(${k})`; m.style.opacity = q.fade * Math.min(1, .75 + .25 * (q.z + 1)); // модель кружит у планеты, как спутник
    b.style.visibility = f > .5 ? 'hidden' : '';
  }
}
function plain(e) { // нет видеоускорения: простые шары вместо планет
  if (e) console.warn(e.message); sys = null; flatMode = true; document.body.classList.add('flat'); const w = $('stage').clientWidth, hh = $('planets').clientHeight || 500;
  place(planets.map((_, i) => ({ i, sx: w / 2 + Math.cos(i / planets.length * 6.283 + 1.57) * Math.min(125, w * .36), sy: hh * .42 + Math.sin(i / planets.length * 6.283 + 1.57) * 125, sr: 32, z: -1, fade: 1 })), 0); caption(0, true);
}
// Вызывается после каждой перерисовки: оживляет планеты и переключает сцену между системой и одной планетой
export function sync(prev) {
  const k = app.view, i = index(k);
  planets.forEach((p, n) => { p.life = L.life(st(), p.id, app.day); spots[n].setAttribute('aria-label', `${p.name}: планета ${word(p.life)}`); });
  document.body.dataset.stage = k === 'home' ? 'home' : isSphere(k) ? 'one' : 'none';
  if (prev !== k) { shown = null; touched = performance.now(); if (isSphere(k)) sys?.open(i); else sys?.close(); }
  if (prev !== k) $('model').replaceChildren(...(isSphere(k) ? [spinner(k)] : []));
  if (k === 'home') { $('hero').replaceChildren(); caption(sys ? Math.max(0, sys.front) : 0, true); if (flatMode) plain(); return; }
  $('now').replaceChildren(); if (!isSphere(k)) return $('hero').replaceChildren(); const p = planets[i], tab = k === 'tasks' || k === 'money';
  $('hero').style.setProperty('--hue', TINT[k]);
  $('hero').replaceChildren(...flat([!tab && h('button', { class: 'round', 'data-k': 'home', 'aria-label': 'Назад на главную', onclick: () => app.go('home') }, icon('left')), finder(), h('div', { class: prev !== k ? 'in' : '' }, h('h1', null, p.name), h('p', null, `Планета ${word(p.life)}, жизнь ${Math.round(p.life * 100)}%`), p.life < .15 && h('p', { class: 'how' }, HOW[k]))]));
}
export function mount() {
  const stage = $('stage');
  spots = planets.map((p, i) => h('button', { onclick: () => tap(i) }, h('span', { 'aria-hidden': 'true' }, p.name), model(p.id, 'sat'))); $('spots').append(...spots);
  $('find').append(icon('find')); $('find').addEventListener('click', find); $('gear').append(icon('gear')); $('gear').addEventListener('click', settings);
  const inset = () => parseFloat(getComputedStyle(stage).paddingTop) || 0;
  try { sky = backdrop($('sky')); } catch (e) { console.warn(e.message); }
  let px = null, sum = 0;
  stage.addEventListener('pointerdown', (e) => { px = e.clientX; sum = 0; moved = false; touched = performance.now(); });
  addEventListener('pointermove', (e) => { if (px === null || !sys || sys.busy || app.view !== 'home') return; const dx = e.clientX - px; sum += dx; if (!moved && Math.abs(sum) < 8) { px = e.clientX; return; } moved = true; sys.drag(dx); px = e.clientX; touched = performance.now(); });
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => { if (px !== null) { px = null; sys?.drop(); setTimeout(() => { moved = false; }, 0); } });
  stage.addEventListener('keydown', (e) => { if (app.view === 'home' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); touched = performance.now(); sys?.step(e.key === 'ArrowRight' ? -1 : 1); } });
  const depth = () => { const y = Math.max(0, scrollY); sky?.scroll(y); if (!still()) { stage.style.transform = `translate3d(0,${y * .38}px,0)`; stage.style.opacity = Math.max(0, 1 - y / (app.view === 'home' ? 520 : 260)); } };
  addEventListener('scroll', depth, { passive: true });
  // Бережём батарею: после касания полная плавность, через 6 секунд 30 кадров, через 30 секунд 24, под листом и за краем экрана ничего не рисуем
  let last = 0, started = false;
  const paint = (t) => {
    if (document.hidden || app.sheet) return; const on = !app.locked && document.body.dataset.stage !== 'none' && scrollY < stage.offsetHeight + 60;
    const quick = sys?.moving && on && !still(), gap = still() ? 240 : quick ? 0 : t - touched > 30000 ? 40 : t - touched > 6000 ? 31 : 14; if (t - last < gap) return; last = t;
    if (on || app.locked || scrollY < 200) sky?.draw(t);
    if (!on) return;
    if (!started) { started = true; try { sys = system({ canvas: $('planets'), orbits: $('orbits'), planets, inset, onmove: place, onfront: (i) => caption(i) }); if (!sys) plain(); else if (isSphere(app.view)) sys.open(index(app.view)); } catch (e) { plain(e); } }
    try { sys?.draw(t, quick); } catch (e) { plain(e); }
  };
  const frame = (t) => { paint(t); requestAnimationFrame(frame); }; requestAnimationFrame(frame);
  addEventListener('pointerdown', () => { touched = performance.now(); }, { passive: true });
  addEventListener('resize', () => { if (flatMode) plain(); });
}
