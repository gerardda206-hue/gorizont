import * as L from './logic.js';
import { h, icon, bar } from './dom.js';
import { app, st, commit, openSheet, formSheet, form, field, text, decimal, date, pick, chips, primary, quiet, add, card, stepper, remover, upsert, number, comma, cap, rel, dmy, one, hours, plural, WD, photo, takePhoto, viewPhoto } from './ui.js';
import { daysChart, lineChart } from './charts.js';
let cur = null, bodyKey = 'kg', pair = null, cut = 50;
export const reset = () => { cur = null; pair = null; };
const T = { tint: 'health' };

// ---------- отметки дня ----------
const put = (s, d, k, v) => { const o = (s.health[d] ||= {}); if (!v) delete o[k]; else o[k] = v; if (!Object.keys(o).length) delete s.health[d]; };
const setH = (d, k, v) => commit((s) => put(s, d, k, v));
export const setWater = (d, by) => { const now = st().health[d]?.water || 0, v = Math.max(0, Math.min(15, Math.round((now + by) * 100) / 100)); if (v !== now) commit((s) => put(s, d, 'water', v), by > 0 ? `+${one(by, 2)} л воды` : `${one(by, 2).replace('-', '−')} л воды`); };
export const MOODS = ['Тяжело', 'Так себе', 'Нормально', 'Хорошо', 'Отлично'];
const ENERGY = ['На нуле', 'Мало', 'Средне', 'Много', 'Полный заряд'], FOOD = [[1, 'Так себе'], [2, 'Нормально'], [3, 'Хорошо']];
// Настроение 1–5 как фаза луны: от тонкого серпа до полной
export function moon(n) { const f = [.12, .3, .52, .78, 1][n - 1], rx = Math.abs(1 - 2 * f) * 10; return h('svg', { viewBox: '0 0 24 24', class: 'moon', 'aria-hidden': 'true' }, h('circle', { cx: 12, cy: 12, r: 10 }), h('path', { d: `M12 2A10 10 0 0 1 12 22A${rx} 10 0 0 ${f < .5 ? 0 : 1} 12 2Z` })); }
const scale = (label, d, key, names, draw) => { const v = st().health[d]?.[key]; return h('div', { class: 'scale' }, h('div', { class: 'row' }, h('h3', null, label), h('span', { class: 'readout' }, v ? names[v - 1] : 'Не отмечено')),
  h('div', { class: 'five', role: 'group', 'aria-label': label }, names.map((n, i) => h('button', { type: 'button', 'aria-label': `${label}: ${n}`, 'aria-pressed': String(v === i + 1), 'data-k': key + i, onclick: () => setH(d, key, v === i + 1 ? null : i + 1) }, draw(i + 1))))); };
export const moodScale = (d) => scale('Настроение', d, 'mood', MOODS, moon);
export const energyScale = (d) => scale('Энергия', d, 'energy', ENERGY, (n) => h('span', { class: 'bolt', style: { '--n': n } }));
function water(d) {
  const v = st().health[d]?.water || 0, n = st().waterNorm;
  return h('div', { class: 'water' }, h('div', { class: 'row' }, h('h3', null, 'Вода'), h('span', { class: 'readout' }, `${one(v, 2)} из ${one(n, 2)} л`)), bar('water', v / n, 'thick'),
    h('div', { class: 'four' }, h('button', { class: 'chip', 'aria-label': 'Убрать 0,25 литра', disabled: !v, 'data-k': 'w-', onclick: () => setWater(d, -.25) }, icon('minus')), [.25, .5, 1].map((x) => h('button', { class: 'chip', 'data-k': 'w' + x, 'aria-label': `Добавить ${one(x, 2)} литра`, onclick: () => setWater(d, x) }, '+' + one(x, 2)))));
}
export const habitRow = (x, d) => { const on = x.days.includes(d); return h('li', { class: 'habit' + (app.flash === x.id ? ' just' : '') },
  h('button', { class: 'tick', role: 'checkbox', 'aria-checked': String(on), 'aria-label': `${x.name}, ${rel(d)}`, 'data-k': 'h' + x.id, onclick: () => { app.flash = x.id; commit((s) => { const y = s.habits.find((z) => z.id === x.id); y.days = on ? y.days.filter((z) => z !== d) : [...y.days, d]; }); } }, icon('check')),
  h('button', { class: 'text', onclick: () => editHabit(x.id) }, x.name),
  h('span', { class: 'week', role: 'img', 'aria-label': `За 7 дней: ${[...Array(7)].filter((_, i) => x.days.includes(L.addDays(d, -i))).length} из 7` }, [...Array(7)].map((_, i) => h('i', { class: x.days.includes(L.addDays(d, i - 6)) ? 'on' : '' })))); };
function editHabit(id) {
  const x = st().habits.find((y) => y.id === id) || {};
  formSheet(id ? 'Привычка' : 'Новая привычка', (s) => [form([field('Что делать каждый день', text('name', x.name, { 'data-focus': true, placeholder: 'Например, 10 минут растяжки' }))], (f) => { const n = f.name.trim(); if (!n) return 'Напиши привычку.'; s.close(); commit((d) => { const y = d.habits.find((z) => z.id === id); y ? (y.name = cap(n)) : d.habits.push({ id: L.uid(), name: cap(n), days: [] }); }, 'Привычка сохранена'); }),
    id && remover(s, 'Удалить привычку', 'habits', id, 'Привычка удалена')], T);
}

// ---------- тренировки ----------
const types = () => [...L.TYPES, ...st().types.map((t) => [t.id, t.name])];
export const typeName = (k) => types().find((t) => t[0] === k)?.[1] || 'Другое';
const isKm = (k) => k === 'run' || k === 'walk';
const setText = (x) => `${x.ex} ${x.kg ? `${one(x.kg, 2)} кг` : 'без веса'}, ${x.n}×${x.reps}`;
const about = (w) => [w.min && hours(w.min), w.km && `${one(w.km, 2)} км`, L.pace(w) && isKm(w.type) && L.paceText(L.pace(w)), w.sets && w.sets.map(setText).join('; '), w.note].filter(Boolean).join(', ') || 'Отмечено';
function editWorkout(id) {
  const w = st().workouts.find((x) => x.id === id) || { type: st().workouts.at(-1)?.type || 'gym', date: cur || app.day };
  formSheet(id ? 'Тренировка' : 'Новая тренировка', (s) => {
    const rec = L.records(st()).lifts, slot = h('div', { class: 'body' }), rows = h('div', { class: 'sets' }), own = h('div', { class: 'body' });
    const setRow = (x = {}) => {
      const last = h('small'), ex = text('ex', x.ex, { placeholder: 'Упражнение', 'aria-label': 'Упражнение', list: 'lifts', maxlength: 80, oninput: () => hint() });
      const hint = () => { const r = rec.find((y) => y.name.toLowerCase() === ex.value.trim().toLowerCase()); last.textContent = r ? `Лучшее: ${one(r.kg, 2)} кг на ${r.reps}` : ''; };
      const li = h('div', { class: 'set' }, h('div', { class: 'row' }, ex, h('button', { type: 'button', class: 'round', 'aria-label': 'Убрать упражнение', onclick: () => li.remove() }, icon('close'))),
        h('div', { class: 'trio' }, field('Вес, кг', decimal('kg', x.kg)), field('Подходы', text('n', x.n || 3, { inputmode: 'numeric' })), field('Повторы', text('reps', x.reps, { inputmode: 'numeric', placeholder: '10' }))), last);
      hint(); return li;
    };
    const draw = (k) => { slot.replaceChildren(...(k === 'gym' ? [rows, add('Ещё упражнение', () => { rows.append(setRow()); rows.lastChild.querySelector('input').focus(); })] : isKm(k) ? [field('Расстояние, км', decimal('km', w.km))] : [])); own.replaceChildren(...(k === '+' ? [field('Название вида', text('own', '', { maxlength: 40, placeholder: 'Йога, плавание' }))] : [])); };
    (w.sets || [{}]).forEach((x) => rows.append(setRow(x)));
    const type = pick('Вид', [...types(), ['+', 'Свой вид']], w.type, draw); draw(w.type);
    return [form([type, own, field('Сколько минут', text('min', w.min, { inputmode: 'numeric', placeholder: '45' })), slot, field('Заметка', text('note', w.note)), field('Дата', date('date', w.date, { max: app.day })), h('datalist', { id: 'lifts' }, rec.map((r) => h('option', { value: r.name })))], (f) => {
      const min = f.min.trim() ? number(f.min) : null, k = type.value; if (f.min.trim() && (!Number.isInteger(min) || min < 1 || min > 1440)) return 'Минуты пиши целым числом, например 45.'; if (!L.isDay(f.date) || f.date > app.day) return 'Выбери сегодняшнюю или прошедшую дату.';
      const o = { id: id || L.uid(), date: f.date, type: k }; if (min) o.min = min; if (f.note.trim()) o.note = f.note.trim();
      if (k === '+' && !f.own.trim()) return 'Напиши название вида.';
      if (isKm(k) && f.km.trim()) { const km = number(f.km); if (!km || km > 1000) return 'Проверь расстояние, например 5,2.'; o.km = Math.round(km * 100) / 100; }
      if (k === 'gym') { const sets = []; for (const r of rows.children) { const g = (n) => r.querySelector(`[name=${n}]`).value.trim(); if (!g('ex')) continue; const kg = g('kg') ? number(g('kg')) : 0, reps = number(g('reps')), n = number(g('n')); if (kg === null || kg > 1000 || !Number.isInteger(reps) || !reps || !Number.isInteger(n) || !n || n > 50) return `Проверь числа: ${g('ex')}.`; sets.push({ ex: cap(g('ex')), kg, reps, n }); } if (sets.length) o.sets = sets; }
      if (!o.min && !o.km && !o.sets) return 'Напиши минуты, расстояние или упражнения.';
      s.close(); const before = L.records(st());
      commit((d) => { if (k === '+') { const t = { id: L.uid(), name: cap(f.own.trim()) }; d.types.push(t); o.type = t.id; } upsert(d.workouts, o); }, fresh(before, o) || 'Тренировка сохранена');
    }), id && remover(s, 'Удалить тренировку', 'workouts', id, 'Тренировка удалена')];
  }, T);
}
function fresh(b, o) { // новый рекорд говорим сразу
  for (const x of o.sets || []) { const r = b.lifts.find((y) => y.name.toLowerCase() === x.ex.toLowerCase()); if (r && x.kg > r.kg) return `Новый рекорд: ${x.ex}, ${one(x.kg, 2)} кг`; }
  const d = b.dist[o.type]; if (d && o.km > d.far.km) return `Новый рекорд: ${one(o.km, 2)} км`; if (d?.fast && o.km >= 1 && L.pace(o) && L.pace(o) < d.fast.pace) return `Новый рекорд: ${L.paceText(L.pace(o))}`;
  return null;
}
const wRow = (w) => h('li', { class: 'line' }, h('button', { class: 'text', onclick: () => editWorkout(w.id) }, typeName(w.type), h('small', null, `${cap(rel(w.date))}. ${about(w)}`)));
const allWorkouts = () => openSheet('Все тренировки', () => h('ul', null, [...st().workouts].sort((a, b) => b.date.localeCompare(a.date)).map(wRow)), T);

// ---------- тело и фото формы ----------
const BODY = [['kg', 'Вес', 'кг'], ['waist', 'Талия', 'см'], ['chest', 'Грудь', 'см']];
function editBody(d0) {
  const o = st().body.find((x) => x.date === d0) || {}, last = st().body.at(-1) || {};
  formSheet('Замеры', (s) => [form([h('div', { class: 'trio' }, BODY.map(([k, n, u]) => field(`${n}, ${u}`, decimal(k, o[k], { placeholder: comma(last[k]) || '–', 'data-focus': k === 'kg' })))), field('Дата', date('date', d0 || app.day, { max: app.day }))], (f) => {
    const r = { date: f.date }; if (!L.isDay(f.date) || f.date > app.day) return 'Выбери сегодняшнюю или прошедшую дату.';
    for (const [k, n] of BODY) if (f[k].trim()) { const v = number(f[k]); if (!v || v < (k === 'kg' ? 20 : 30) || v > (k === 'kg' ? 400 : 300)) return `Проверь: ${n.toLowerCase()}.`; r[k] = Math.round(v * 100) / 100; }
    if (Object.keys(r).length < 2) return 'Запиши хотя бы одно число.';
    s.close(); commit((d) => { const same = d.body.find((x) => x.date === r.date && x.date !== d0); d.body = [...d.body.filter((x) => x.date !== r.date && x.date !== d0), { ...same, ...r }].sort((a, b) => a.date.localeCompare(b.date)); }, 'Замеры сохранены');
  }), d0 && quiet('Удалить замеры', () => { s.close(); commit((d) => { d.body = d.body.filter((x) => x.date !== d0); }, 'Замеры удалены'); }, 'danger')], T);
}
const bodyLog = () => openSheet('Все замеры', () => h('ul', null, [...st().body].reverse().map((x) => h('li', { class: 'line' }, h('button', { class: 'text', onclick: () => editBody(x.date) }, cap(rel(x.date)), h('small', null, BODY.filter(([k]) => x[k]).map(([k, n, u]) => `${n.toLowerCase()} ${one(x[k], 1)} ${u}`).join(', ')))))), T);
function bodyCard() {
  const b = st().body, [, name, unit] = BODY.find((x) => x[0] === bodyKey), pts = b.filter((x) => x[bodyKey]).slice(-60).map((x) => ({ d: x.date, v: x[bodyKey] })), a = pts[0], z = pts.at(-1), diff = pts.length > 1 && Math.round((z.v - a.v) * 10) / 10;
  return card('Тело', b.length ? [h('div', { class: 'gap' }, chips('Замер', BODY.map(([k, n]) => [k, n]), bodyKey, (v) => { bodyKey = v; app.render(); })), z ? [h('p', { class: 'num' }, one(z.v), h('i', null, ' ' + unit)), h('p', { class: 'hint' }, diff === false ? cap(rel(z.d)) : diff ? `${diff > 0 ? '+' : '−'}${one(Math.abs(diff))} ${unit} с ${rel(a.d) === 'сегодня' ? 'сегодняшнего дня' : dmy(a.d)}` : `Без изменений с ${dmy(a.d)}`), pts.length > 1 && lineChart({ title: name, pts, unit, enter: app.enter })] : h('p', { class: 'hint gap' }, `${name}: пока нет замеров`)] : h('p', { class: 'hint' }, 'Вес, талия и грудь. Достаточно записывать раз в неделю.'),
    h('div', { class: 'two' }, quiet('Новый замер', () => editBody()), b.length > 0 && quiet('Все замеры', bodyLog)));
}
const addShot = () => takePhoto((id) => commit((d) => { d.shots.push({ id: L.uid(), date: app.day, photo: id }); d.shots.sort((a, b) => a.date.localeCompare(b.date)); }, 'Фото сохранено'));
function shotsCard() {
  const x = st().shots; if (pair && pair.some((i) => !x[i])) pair = null; const [i, j] = pair || [0, x.length - 1];
  const open = (o) => viewPhoto(o.photo, cap(rel(o.date)), (s) => [h('div', { class: 'two' }, x.length > 1 && quiet('Сделать «до»', () => { s.close(); pair = [x.indexOf(o), pair?.[1] ?? x.length - 1]; app.render(); }), x.length > 1 && quiet('Сделать «после»', () => { s.close(); pair = [pair?.[0] ?? 0, x.indexOf(o)]; app.render(); })), remover(s, 'Удалить фото', 'shots', o.id, 'Фото удалено')]);
  const cmp = x.length > 1 && h('div', { class: 'compare', style: { '--cut': cut + '%' } }, photo(x[j].photo, `После: ${rel(x[j].date)}`, { full: true }), photo(x[i].photo, `До: ${rel(x[i].date)}`, { full: true, cls: 'over' }), h('span', { class: 'l' }, dmy(x[i].date)), h('span', { class: 'r' }, dmy(x[j].date)),
    h('input', { type: 'range', min: 0, max: 100, value: cut, 'aria-label': 'Граница между «до» и «после»', oninput: (e) => { cut = +e.target.value; e.target.parentElement.style.setProperty('--cut', cut + '%'); } }));
  return card('Фото формы', cmp || h('p', { class: 'hint' }, x.length ? 'Добавь второе фото позже, и появится сравнение «до» и «после».' : 'Снимай раз в месяц в одном и том же месте. Фото остаются на телефоне.'),
    x.length > 0 && h('div', { class: 'film' }, x.map((o) => h('button', { 'aria-label': `Фото: ${rel(o.date)}`, onclick: () => open(o) }, photo(o.photo, ''), h('small', null, dmy(o.date))))), add('Добавить фото', addShot));
}

// ---------- экран ----------
export function view() {
  cur ||= app.day;
  const s = st(), d = cur, day = app.day, o = s.health[d] || {}, days = [...Array(14)].map((_, i) => L.addDays(day, i - 13)), enter = app.enter, sport = Object.fromEntries(days.map((x) => [x, L.minutes(s, x, x) || null]));
  const vals = (k) => days.map((x) => (k === 'sport' ? sport[x] : s.health[x]?.[k] ?? null)), avg = (k, f) => { const v = vals(k).filter((x) => x !== null); return v.length ? f(v.reduce((a, b) => a + b, 0) / v.length) : 'Пока нет данных'; };
  const ch = (title, k, kind, max, f, summary) => daysChart({ title, days, values: vals(k), kind, max, enter, summary, ticks: days.map((x, i) => (i === 0 || i === 13 ? dmy(x) : '')), text: (i) => `${cap(rel(days[i]))}: ${vals(k)[i] === null ? 'нет записи' : f(vals(k)[i])}` });
  const recs = L.records(s), wk = L.minutes(s, L.monday(day), day), total = vals('sport').reduce((a, b) => a + (b || 0), 0), link = L.links(s, day), last = [...s.workouts].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  const best = [...recs.lifts.slice(0, 5).map((r) => [r.name, `${r.kg ? one(r.kg, 2) + ' кг' : 'без веса'} на ${r.reps}`]), ...['run', 'walk'].flatMap((k) => (recs.dist[k] ? [[`${typeName(k)}, дальше всего`, `${one(recs.dist[k].far.km, 2)} км`], recs.dist[k].fast && [`${typeName(k)}, лучший темп`, L.paceText(recs.dist[k].fast.pace)]] : [])).filter(Boolean)];
  return [
    card(null, stepper(cap(rel(d)), () => { cur = L.addDays(d, -1); app.render(); }, () => { cur = L.addDays(d, 1); app.render(); }, 'h', d >= day), moodScale(d), energyScale(d), water(d), h('div', { class: 'scale' }, h('h3', null, 'Питание'), h('div', { class: 'thirds' }, chips('Питание', FOOD, o.food, (v) => setH(d, 'food', v === o.food ? null : v))))),
    card('Тренировки', h('p', { class: 'hint' }, wk ? `На этой неделе ${hours(wk)}` : 'Зал, бег, ходьба, дома или свой вид'), last.length > 0 && h('ul', null, last.map(wRow)), h('div', { class: 'two' }, primary('Записать', { onclick: () => editWorkout() }), s.workouts.length > 4 && quiet('Все', allWorkouts))),
    best.length > 0 && card('Рекорды', h('ul', null, best.map(([a, b]) => h('li', { class: 'line' }, h('span', { class: 'text' }, a), h('b', null, b))))),
    card('Привычки', s.habits.length ? h('ul', null, s.habits.map((x) => habitRow(x, d))) : h('p', { class: 'hint' }, 'Начни с одной, максимум три. Пропуск ничего не обнуляет.'), s.habits.length < L.MAX_HABITS && add(s.habits.length ? 'Ещё привычка' : 'Добавить привычку', () => editHabit())),
    bodyCard(), shotsCard(),
    card('Две недели', ch('Настроение', 'mood', 'dots', 5, (v) => MOODS[v - 1].toLowerCase(), avg('mood', (v) => `В среднем ${one(v)} из 5`)), ch('Энергия', 'energy', 'dots', 5, (v) => ENERGY[v - 1].toLowerCase(), avg('energy', (v) => `В среднем ${one(v)} из 5`)),
      ch('Движение', 'sport', 'bars', 30, (v) => `${v} мин`, total ? `Всего ${hours(total)}` : 'Пока нет данных'), ch('Вода', 'water', 'bars', s.waterNorm, (v) => `${one(v, 2)} л`, avg('water', (v) => `В среднем ${one(v)} л`)), ch('Питание', 'food', 'dots', 3, (v) => FOOD[v - 1][1].toLowerCase(), avg('food', (v) => `В среднем ${one(v)} из 3`))),
    card('Совпадения', link.length ? [h('ul', { class: 'links' }, link.map((x) => h('li', null, h('p', null, `${x.by === 'sport' ? 'В дни с тренировкой' : 'В дни, когда воды хватает,'} ${x.key === 'mood' ? 'настроение' : 'энергия'} ${x.with > x.without ? 'выше' : 'ниже'}: ${one(x.with)} против ${one(x.without)}`), h('small', null, `По ${x.n} ${plural(x.n, 'дню', 'дням', 'дням')}`)))), h('p', { class: 'hint' }, 'Это совпадение, а не доказанная причина: на самочувствие влияет многое другое.')] : h('p', { class: 'hint' }, 'Когда наберётся достаточно дней с отметками, здесь появится, как движение и вода совпадают с настроением и энергией.'))];
}
