// Графики, истории недели и месяца, достижения.
import * as L from './logic.js';
import * as S from './store.js';
import * as T from './stats.js';
import { h, icon, calm } from './dom.js';
import { model, spinner } from './models.js';
import { app, st, openSheet, chips, primary, quiet, call, card, stepper, euro, plural, cap, dm, rel, wdFull, fmt, monthName, one, hours, nTasks, nDays, TINT, NAME, photo, flat } from './ui.js';
import { MOODS } from './health.js';
import { table } from './charts.js';
import { finder } from './search.js';
let metric = 'mood', ym = null, pickCell = null;
export const reset = () => { ym = null; pickCell = null; };

// ---------- карта года: 12 строк-месяцев ----------
const METRICS = { mood: ['Настроение', 'health', (v) => MOODS[v - 1].toLowerCase()], tasks: ['Дела', 'tasks', nTasks], money: ['Траты', 'money', euro], sport: ['Спорт', 'sport', hours], kcal: ['Калории', 'sport', (v) => `${Math.round(v).toLocaleString('ru-RU')} ккал`], study: ['Учёба', 'study', hours] };
function yearCard() {
  const [name, tint, say] = METRICS[metric], m = T.daily(st(), metric), lvl = T.levels(m, metric), now = app.day.slice(0, 7), months = [...Array(12)].map((_, i) => L.addMonths(now, i - 11));
  const W = 340, x0 = 30, cw = (W - x0) / 31, ch = 19, H = 12 * ch + 16, from = months[0] + '-01', vals = Object.entries(m).filter(([d]) => d >= from && d <= app.day), total = vals.reduce((n, x) => n + x[1], 0);
  const sum = !vals.length ? 'Отметок пока нет. Каждый день зажжёт свою клетку.' : metric === 'mood' ? `${nDays(vals.length)} с отметками, в среднем ${one(total / vals.length)} из 5` : metric === 'tasks' ? `За год сделано ${nTasks(total)}` : `За год ${say(total)}, ${nDays(vals.length)}`;
  const readout = h('p', { class: 'readout', 'aria-live': 'polite' }, sum), ring = h('rect', { class: 'ring', width: cw + 1, height: ch - 1, rx: 4, visibility: 'hidden' });
  const cells = months.flatMap((mm, r) => [...Array(L.daysInMonth(mm))].map((_, i) => { const d = `${mm}-${String(i + 1).padStart(2, '0')}`; return h('rect', { class: m[d] && d <= app.day ? 'l' + lvl(m[d]) : d > app.day ? 'next' : 'l0', x: x0 + i * cw + 1, y: r * ch + 1, width: cw - 2, height: ch - 3, rx: 3, style: { '--i': r } }); }));
  const show = (r, c) => { const mm = months[r]; c = Math.min(c, L.daysInMonth(mm) - 1); const d = `${mm}-${String(c + 1).padStart(2, '0')}`; pickCell = [r, c]; ring.setAttribute('visibility', 'visible'); ring.setAttribute('x', x0 + c * cw - .5); ring.setAttribute('y', r * ch); readout.textContent = `${dm(d)}: ${d > app.day ? 'ещё впереди' : m[d] ? say(m[d]) : 'нет записи'}`; };
  const svg = h('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart year' + (app.enter && !calm() ? ' draw' : ''), role: 'img', tabindex: 0, 'data-k': 'year', 'aria-label': `Карта года, ${name.toLowerCase()}. ${sum}. Стрелками можно пройти по дням.` }, months.map((mm, r) => h('text', { x: 0, y: r * ch + 13 }, fmt(mm + '-01', { month: 'short' }).replace('.', ''))), cells, ring, [1, 10, 20, 31].map((n) => h('text', { x: x0 + (n - .5) * cw, y: H - 1, 'text-anchor': 'middle' }, n)));
  const at = (e) => { const b = svg.getBoundingClientRect(), k = W / b.width; show(Math.max(0, Math.min(11, Math.floor((e.clientY - b.top) * k / ch))), Math.max(0, Math.min(30, Math.floor(((e.clientX - b.left) * k - x0) / cw)))); };
  svg.addEventListener('pointerdown', at); svg.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'mouse') at(e); });
  svg.addEventListener('keydown', (e) => { const k = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key]; if (!k) return; e.preventDefault(); const [r, c] = pickCell || [11, +app.day.slice(8) - 1]; show(Math.max(0, Math.min(11, r + k[0])), Math.max(0, Math.min(30, c + k[1]))); });
  return h('section', { class: 'glass card t-' + tint }, h('h2', null, 'Карта года'), h('div', { class: 'gap' }, chips('Показать', Object.entries(METRICS).map(([k, v]) => [k, v[0]]), metric, (v) => { metric = v; pickCell = null; app.enter = 'soft'; app.render(); })), readout, svg,
    h('div', { class: 'key', 'aria-hidden': 'true' }, 'меньше', [1, 2, 3, 4, 5].map((i) => h('i', { class: 'l' + i })), 'больше'),
    vals.length > 0 && table(['Месяц', metric === 'mood' ? 'Среднее' : 'Всего', 'Дней'], months.map((mm) => { const v = vals.filter(([d]) => d.startsWith(mm)).map((x) => x[1]), t = v.reduce((a, b) => a + b, 0); return [monthName(mm), !v.length ? '–' : metric === 'mood' ? one(t / v.length) : metric === 'tasks' ? String(t) : say(t), String(v.length)]; }).reverse()));
}

// ---------- поток денег ----------
const FLOW = { food: '#26aebb', home: '#c98a1e', transport: '#9a78f0', fun: '#e0688a', goals: '#5b8def', rest: '#7aaf35' }, hueOf = (k) => FLOW[k] || '#7f8aa3'; // свои категории серые, их различают подписи
function flowCard() {
  ym ||= app.day.slice(0, 7); const f = T.flow(st(), ym), cur = ym === app.day.slice(0, 7), turn = (n) => { ym = L.addMonths(ym, n); app.enter = 'soft'; app.render(); }, head = [h('h2', null, 'Поток денег'), h('div', { class: 'gap' }, stepper(monthName(ym), () => turn(-1), () => turn(1), 'f', cur))];
  if (!f.total) return h('section', { class: 'glass card t-money' }, head, h('p', { class: 'hint gap' }, 'В этом месяце записей нет.'));
  const W = 340, full = 190, xa = 14, xb = 188, pct = (v) => Math.round(v / f.total * 100); let ya = 0, yb = 0;
  const parts = f.out.map((x) => { const a = Math.max(2, x.v / f.total * full), o = { ...x, a, ya, yb, h: Math.max(4, a) }; ya += a; yb += Math.max(34, o.h) + 8; return o; }), H = Math.max(ya, yb - 8) + 4, off = (H - ya) / 2;
  const base = f.inn ? `Пришло ${euro(f.inn)}${f.extra ? `, ещё ${euro(f.extra)} взято из запасов` : ''}` : `Доходов нет, ушло ${euro(f.used)}`, readout = h('p', { class: 'readout', 'aria-live': 'polite' }, base), text = (p) => `${p.name}: ${euro(p.v)}, ${pct(p.v)}%`;
  const id = (k) => 'fl-' + k, gs = [];
  const grad = (k) => h('linearGradient', { id: id(k) }, h('stop', { offset: 0, 'stop-color': '#7aaf35', 'stop-opacity': .25 }), h('stop', { offset: 1, 'stop-color': hueOf(k), 'stop-opacity': .7 }));
  const show = (i) => { readout.textContent = i < 0 ? base : text(parts[i]); gs.forEach((g, j) => g.classList.toggle('dim', i >= 0 && i !== j)); };
  const inH = f.inn / f.total * ya;
  const svg = h('svg', { viewBox: `0 0 ${W} ${H.toFixed(0)}`, class: 'chart flow' + (app.enter && !calm() ? ' draw' : ''), role: 'img', tabindex: 0, 'data-k': 'flow', 'aria-label': `Поток денег, ${monthName(ym)}. ${base}. ${parts.map(text).join('; ')}` }, h('defs', null, parts.map((p) => grad(p.k))),
    f.inn > 0 && h('rect', { x: 0, y: off, width: 10, height: inH, rx: 4, fill: '#7aaf35' }), f.extra > 0 && h('rect', { x: 0, y: off + inH + (f.inn ? 2 : 0), width: 10, height: Math.max(2, ya - inH - 2), rx: 4, fill: '#66718a' }),
    parts.map((p, i) => { const a0 = off + p.ya + .75, a1 = off + p.ya + p.a - .75, b0 = p.yb + 2 + (Math.max(34, p.h) - p.h) / 2, b1 = b0 + p.h, mid = (xa + xb) / 2, my = (b0 + b1) / 2;
      return gs[i] = h('g', { style: { '--i': i } }, h('path', { d: `M${xa} ${a0}C${mid} ${a0} ${mid} ${b0} ${xb} ${b0}V${b1}C${mid} ${b1} ${mid} ${a1} ${xa} ${a1}Z`, fill: `url(#${id(p.k)})` }), h('rect', { x: xb + 2, y: b0, width: 6, height: p.h, rx: 3, fill: hueOf(p.k) }), h('text', { x: xb + 18, y: my - 2, class: 'nm' }, p.name), h('text', { x: xb + 18, y: my + 14 }, `${euro(p.v)}, ${pct(p.v)}%`)); }));
  const at = (e) => { const b = svg.getBoundingClientRect(), y = (e.clientY - b.top) * W / b.width; show(parts.reduce((k, p, i) => (y >= p.yb ? i : k), 0)); };
  svg.addEventListener('pointerdown', at); svg.addEventListener('pointermove', at); for (const ev of ['pointerleave', 'pointercancel', 'blur']) svg.addEventListener(ev, () => show(-1)); let cur2 = -1;
  svg.addEventListener('keydown', (e) => { const k = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (k) { e.preventDefault(); show(cur2 = Math.max(0, Math.min(parts.length - 1, cur2 + k))); } });
  return h('section', { class: 'glass card t-money' }, head, readout, svg);
}

// ---------- колесо жизни ----------
export function wheel(now, was, live) {
  const C = 170, R = 106, r0 = 16, step = Math.PI * 2 / L.SPHERES.length, pt = (a, r) => [C + Math.sin(a) * r, 150 - Math.cos(a) * r].map((v) => v.toFixed(1)).join(' ');
  const wedge = (i, r) => { const a = i * step + .025 - step / 2, b = (i + 1) * step - .025 - step / 2; return `M${pt(a, r0)}L${pt(a, r)}A${r} ${r} 0 0 1 ${pt(b, r)}L${pt(b, r0)}A${r0} ${r0} 0 0 0 ${pt(a, r0)}Z`; }, rad = (v) => r0 + 4 + v * (R - r0 - 4);
  const gs = L.SPHERES.map((k, i) => { const a = i * step, lx = C + Math.sin(a) * (R + 14), ly = 150 - Math.cos(a) * (R + 14), an = Math.abs(Math.sin(a)) < .1 ? 'middle' : Math.sin(a) > 0 ? 'start' : 'end', dy = Math.cos(a) > .9 ? -14 : Math.cos(a) < -.9 ? 8 : -4, w = rad(was[i]), x = i * step - step / 2 + .03, y = (i + 1) * step - step / 2 - .03;
    return h('g', { style: { '--i': i } }, h('path', { d: wedge(i, R), class: 'rail' }), h('path', { d: wedge(i, rad(now[i])), fill: TINT[k], class: 'petal', style: { '--c': TINT[k] } }), was[i] > 0 && h('path', { class: 'ago', d: `M${pt(x, w)}A${w} ${w} 0 0 1 ${pt(y, w)}` }), h('text', { x: lx, y: ly + dy, 'text-anchor': an, class: 'nm' }, NAME[k]), h('text', { x: lx, y: ly + dy + 16, 'text-anchor': an }, `${Math.round(now[i] * 100)}%`)); });
  return [h('svg', { viewBox: '0 0 340 316', class: 'chart wheel' + (live && !calm() ? ' draw' : ''), role: 'img', tabindex: 0, 'data-k': 'wheel', 'aria-label': `Колесо жизни. ${L.SPHERES.map((k, i) => `${NAME[k]} ${Math.round(now[i] * 100)}%, месяц назад ${Math.round(was[i] * 100)}%`).join('; ')}` }, gs), gs];
}
const lives = (d) => L.SPHERES.map((k) => L.life(st(), k, d));
function wheelCard() {
  const N = L.SPHERES.length;
  const now = lives(app.day), was = lives(L.addDays(app.day, -30)), up = now.map((v, i) => [v - was[i], i]).sort((a, b) => b[0] - a[0])[0], base = !now.some(Boolean) ? 'Планеты пока спят. Колесо раскроется от твоих записей.' : up[0] > .03 ? `Сильнее всего за месяц выросла сфера «${NAME[L.SPHERES[up[1]]]}»` : 'За месяц всё держится на прежнем уровне';
  const [svg, gs] = wheel(now, was, app.enter), readout = h('p', { class: 'readout', 'aria-live': 'polite' }, base), show = (i) => { readout.textContent = i < 0 ? base : `${NAME[L.SPHERES[i]]}: ${Math.round(now[i] * 100)}%, месяц назад ${Math.round(was[i] * 100)}%`; gs.forEach((g, j) => g.classList.toggle('dim', i >= 0 && i !== j)); }; let c = -1;
  svg.addEventListener('pointerdown', (e) => { const b = svg.getBoundingClientRect(), a = Math.atan2((e.clientX - b.left) / b.width * 340 - 170, 150 - (e.clientY - b.top) / b.height * 316); show(c = ((Math.round(a / (Math.PI * 2 / N)) % N) + N) % N); });
  svg.addEventListener('keydown', (e) => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); show(c = (c + k + N) % N); } }); svg.addEventListener('blur', () => show(c = -1));
  return card('Колесо жизни', readout, svg, h('p', { class: 'hint' }, 'Считается из записей за 30 дней, свежие важнее. Светлая дуга показывает, как было месяц назад.'));
}

// ---------- неделя против прошлой ----------
function versusCard() {
  const { now, was } = T.versus(st(), app.day), n = Math.round(L.daysTo(app.day, now.from)) + 1, d1 = (v) => (v === null ? '–' : one(v, 1));
  const rows = [['tasks', 'Сделано дел', now.tasks, was.tasks, String], ['money', 'Потрачено', now.spent, was.spent, euro], ['sport', 'Движение', now.sport, was.sport, hours], ['sport', 'Калории в среднем', now.kcal, was.kcal, (v) => (v === null ? '–' : Math.round(v).toLocaleString('ru-RU'))], ['sport', 'Вода в среднем', now.water, was.water, (v) => (v === null ? '–' : one(v) + ' л')], ['health', 'Настроение', now.mood, was.mood, d1], ['study', 'Учёба', now.study, was.study, hours], ['diary', 'Записи в дневнике', now.notes, was.notes, String]].filter((r) => r[2] || r[3]);
  return card('Эта неделя и прошлая', h('p', { class: 'hint' }, n === 7 ? 'Все семь дней' : `Сравниваем ${n === 1 ? 'только понедельник' : `первые ${nDays(n)}`} каждой недели`), rows.length ? [h('div', { class: 'duo-key', 'aria-hidden': 'true' }, h('i'), 'эта', h('i', { class: 'old' }), 'прошлая'), rows.map(([k, name, a, b, f]) => { const top = Math.max(a || 0, b || 0) || 1, bar = (v, c) => h('i', { class: c, style: { width: Math.max(v ? 1.5 : 0, (v || 0) / top * 100) + '%' } });
    return h('div', { class: 'duo t-' + k }, h('div', { class: 'row' }, h('span', null, name), h('span', null, h('b', null, f(a)), h('small', null, `было ${f(b)}`))), h('div', { class: 'bars2', 'aria-hidden': 'true' }, bar(a, ''), bar(b, 'old'))); })] : h('p', { class: 'hint gap' }, 'Записей за эти недели пока нет.'));
}

// ---------- истории ----------
const span = (a, b) => (a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)}–${dm(b)}` : `${dm(a)} – ${dm(b)}`);
const diff = (a, b, f, more, less) => (!b ? '' : a === b ? 'Столько же, сколько в прошлый раз' : `На ${f(Math.abs(a - b))} ${a > b ? more : less}, чем в прошлый раз`);
function slides(kind, x, p) {
  const big = (t) => h('p', { class: 'giant' }, t), out = [], month = kind === 'month', name = month ? monthName(x.from.slice(0, 7)) : span(x.from, x.to), add = (k, title, ...kids) => out.push([k, title, kids]);
  add('home', month ? 'Твой месяц' : 'Твоя неделя', big(name), h('p', null, 'Листай, чтобы вспомнить, как это было.'));
  if (x.tasks) add('tasks', 'Сделано дел', big(x.tasks), x.best && h('p', null, `Самый продуктивный день: ${wdFull(x.best.day).toLowerCase()}, ${dm(x.best.day)}. Тогда ${plural(x.best.n, 'сделано', 'сделаны', 'сделано')} ${nTasks(x.best.n)}.`), h('p', null, diff(x.tasks, p.tasks, nTasks, 'больше', 'меньше')));
  if (x.spent || x.income) add('money', x.spent ? 'Потрачено' : 'Пришло', big(euro(Math.round((x.spent || x.income) / 100) * 100)), x.cat && h('p', null, `Больше всего ушло на «${x.cat.name}»: ${euro(x.cat.v)}.`), x.saved > 0 && h('p', null, `Отложено на цели ${euro(x.saved)}.`), h('p', null, x.spent ? diff(x.spent, p.spent, (v) => euro(Math.round(v / 100) * 100), 'больше', 'меньше') : ''));
  if (x.workouts || x.water) add('sport', x.workouts ? 'Движение' : 'Вода', big(x.workouts ? (x.sport ? hours(x.sport) : x.workouts) : `${one(x.water)} л`), x.workouts > 0 && h('p', null, `${x.workouts} ${plural(x.workouts, 'тренировка', 'тренировки', 'тренировок')}${x.km ? ` и ${one(x.km)} км` : ''}.`), x.water && h('p', null, `Воды в среднем ${one(x.water)} л в день, норма выполнена ${x.waterDays} ${plural(x.waterDays, 'раз', 'раза', 'раз')}.`));
  if (x.kcal) add('sport', 'Питание', big(Math.round(x.kcal).toLocaleString('ru-RU')), h('p', null, `Столько калорий в среднем за день. Еда записана ${x.kcalDays} ${plural(x.kcalDays, 'день', 'дня', 'дней')}.`));
  if (x.mood) add('health', 'Настроение', big(one(x.mood)), h('p', null, `Из пяти. ${x.moodTop ? `Самый светлый день: ${wdFull(x.moodTop).toLowerCase()}, ${dm(x.moodTop)}.` : ''}`), x.ache && h('p', null, `Чаще всего беспокоило: ${x.ache.what.toLowerCase()}, ${nDays(x.ache.days)}.`));
  if (x.study || x.shifts) add('study', x.study ? 'Учёба' : 'Работа', big(x.study ? hours(x.study) : `${x.shifts} ${plural(x.shifts, 'смена', 'смены', 'смен')}`), x.study && x.shifts > 0 && h('p', null, `И ещё ${x.shifts} ${plural(x.shifts, 'смена', 'смены', 'смен')} на работе.`), h('p', null, x.study ? diff(x.study, p.study, hours, 'больше', 'меньше') : ''));
  if (x.steps || x.reached.length) add('goals', x.reached.length ? 'Мечта сбылась' : 'Шаги к мечтам', big(x.reached.length ? x.reached[0] : x.steps), h('p', null, x.reached.length ? 'Это навсегда твоё.' : `${plural(x.steps, 'шаг пройден', 'шага пройдено', 'шагов пройдено')}. Планета целей это помнит.`));
  if (x.photos.length || x.notes) add('diary', 'Дневник', x.photos.length ? h('div', { class: 'mosaic n' + Math.min(4, x.photos.length) }, (x.photos.length > 9 ? x.photos.slice(-9) : x.photos).map((f) => photo(f, 'Фото дня', { full: x.photos.length < 5 }))) : big(x.notes), h('p', null, `${x.notes} ${plural(x.notes, 'день сохранён', 'дня сохранено', 'дней сохранено')} в дневнике.`));
  const medals = Object.entries(st().badges).filter(([, d]) => d >= x.from && d <= x.to).map(([k]) => T.awards(st(), app.day).find((a) => a.id === k)?.name).filter(Boolean); if (medals.length) add('goals', medals.length > 1 ? 'Редкие достижения' : 'Редкое достижение', big(medals[0]), medals.length > 1 && h('p', null, 'И ещё: ' + medals.slice(1).join(', ') + '.'));
  const end = x.to < app.day ? x.to : app.day; add('home', month ? 'Таким был месяц' : 'Такой была неделя', wheel(lives(end), lives(L.addDays(x.from, -1)), true)[0], h('p', null, `Светлая дуга показывает, что было до ${month ? 'этого месяца' : 'этой недели'}.`));
  return out;
}
export function story(kind) {
  let [from, to] = kind === 'week' ? T.lastWeek(app.day) : T.lastMonth(app.day), x = T.summary(st(), from, to);
  if (T.isEmpty(x)) { from = kind === 'week' ? L.monday(app.day) : app.day.slice(0, 7) + '-01'; to = kind === 'week' ? L.addDays(from, 6) : `${app.day.slice(0, 7)}-${L.daysInMonth(app.day.slice(0, 7))}`; x = T.summary(st(), from, to); }
  const p = kind === 'week' ? T.summary(st(), L.addDays(from, -7), L.addDays(to, -7)) : T.summary(st(), L.addMonths(from.slice(0, 7), -1) + '-01', L.addDays(from, -1)), all = slides(kind, x, p); let i = 0, was = -1, sx = null, swiped = false;
  const box = h('div', { class: 'slide', 'aria-live': 'polite' }), segs = h('div', { class: 'segs', 'aria-hidden': 'true' }, all.map(() => h('i')));
  const show = (n) => { if (n < 0) return; if (n >= all.length) return close(); i = n; const [k, title, kids] = all[i]; dlg.style.setProperty('--hue', TINT[k] || TINT.tasks); dlg.style.setProperty('--dx', (n < was ? -46 : 46) + 'px'); was = n; const pic = k === 'home' || (k === 'diary' && x.photos.length) ? null : /^Мечта/.test(title) ? 'cup' : /^Редк/.test(title) ? 'medal' : k; box.replaceChildren(h('div', null, pic && spinner(pic, 'show3', true), h('h2', null, title), flat(kids))); [...segs.children].forEach((s, j) => s.classList.toggle('on', j <= i)); prev.disabled = !i; next.setAttribute('aria-label', i === all.length - 1 ? 'Закрыть итоги' : 'Дальше'); };
  const close = () => { dlg.classList.add('open'); app.sheet = null; setTimeout(() => { dlg.close(); dlg.remove(); }, calm() ? 0 : 300); S.note((d) => { d.seen[kind] = x.from; }); app.render(); };
  const prev = h('button', { class: 'side l', 'aria-label': 'Назад', onclick: () => swiped || show(i - 1) }), next = h('button', { class: 'side r', onclick: () => swiped || show(i + 1) });
  const dlg = h('dialog', { class: 'story', tabindex: -1, 'aria-label': kind === 'week' ? 'Итоги недели' : 'Итоги месяца' }, box, prev, next, segs, h('button', { class: 'round x', 'aria-label': 'Закрыть', onclick: close }, icon('close')));
  dlg.addEventListener('pointerdown', (e) => { sx = e.clientX; swiped = false; }); dlg.addEventListener('pointerup', (e) => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 45) { swiped = true; setTimeout(() => { swiped = false; }, 60); show(i + (dx < 0 ? 1 : -1)); } });
  dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') show(i + 1); if (e.key === 'ArrowLeft') show(i - 1); }); dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  app.sheet?.close(); document.body.append(dlg); show(0); dlg.showModal(); dlg.focus(); app.sheet = { dlg, draw() {}, close };
}
// На главной приглашение появляется один раз, когда закончились неделя или месяц
export function storyCalls() {
  return [['month', T.lastMonth(app.day), 'Итоги месяца готовы'], ['week', T.lastWeek(app.day), 'Итоги недели готовы']].map(([k, [a, b], t]) => (st().seen[k] || '') < a && L.daysTo(app.day, b) <= 3 && !T.isEmpty(T.summary(st(), a, b)) && call(t, k === 'week' ? span(a, b) : monthName(a.slice(0, 7)), () => story(k), 'aur')).find(Boolean);
}

// ---------- достижения ----------
const medal = (on, id) => h('span', { class: 'medal' + (on ? ' on' : ''), 'aria-hidden': 'true' }, model(id === 'goal' ? 'cup' : 'medal'));
function awardsCard() {
  const a = T.awards(st(), app.day), got = a.filter((x) => st().badges[x.id]), rest = a.filter((x) => !st().badges[x.id]).sort((x, y) => y.share - x.share);
  const row = (x) => h('li', { class: 'award' }, medal(st().badges[x.id], x.id), h('span', { class: 'text' }, x.name, h('small', null, st().badges[x.id] ? `${x.text}. ${cap(rel(st().badges[x.id]))}` : x.text)), !st().badges[x.id] && x.share > 0 && h('b', null, `${Math.floor(x.share * 100)}%`));
  return card('Редкие достижения', h('p', { class: 'hint' }, got.length ? `Открыто ${got.length} из ${a.length}` : 'Их немного, и каждое нужно заслужить.'), h('ul', null, got.map(row), rest.slice(0, 3).map(row)), rest.length > 3 && quiet('Все достижения', () => openSheet('Редкие достижения', () => h('ul', null, [...got, ...rest].map(row)))));
}
// silent: при входе отмечаем без праздника, например после переноса данных
export function celebrate(silent) {
  if (app.locked || app.sheet) return; const fresh = T.awards(st(), app.day).filter((x) => x.ok && !st().badges[x.id]); if (!fresh.length) return;
  S.note((d) => { for (const x of fresh) d.badges[x.id] = app.day; }); if (silent) return;
  openSheet('Редкое достижение', (s) => [h('div', { class: 'prize' }, spinner(fresh[0].id === 'goal' ? 'cup' : 'medal', 'big'), h('h3', null, fresh[0].name), h('p', { class: 'hint' }, fresh.map((x) => x.text).join('. '))), primary('Здорово', { onclick: s.close })], { tint: 'goals' });
}

export const view = () => [h('header', { class: 'title' }, h('h1', null, 'Графики'), finder()),
  h('div', { class: 'two tales' }, [['week', 'Итоги недели'], ['month', 'Итоги месяца']].map(([k, t]) => h('button', { class: 'glass tale ' + k, onclick: () => story(k) }, h('b', null, t), h('small', null, 'Смотреть')))),
  wheelCard(), yearCard(), flowCard(), versusCard(), awardsCard()];
