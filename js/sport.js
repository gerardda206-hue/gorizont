// Спорт: еда и калории, план недели, тренировки, тело и прогноз, вода, шаги, привычки.
import * as L from './logic.js';
import * as F from './fuel.js';
import { h, icon, bar, count } from './dom.js';
import { app, st, commit, openSheet, formSheet, form, field, text, decimal, date, pick, chips, segs, primary, quiet, add, card, stepper, remover, delRow, drop, SWIPE, upsert, number, comma, cap, rel, dm, dmy, one, hours, nDays, plural, WD, wdFull, photo, takePhoto, viewPhoto } from './ui.js';
import { daysChart, lineChart } from './charts.js';
import { begin, banner } from './train.js';
import { grams } from './grams.js';
let cur = null, bodyKey = 'kg', pair = null, cut = 50, seg = 'day', mon = null;
export const reset = () => { cur = null; pair = null; mon = null; seg = 'day'; };
const T = { tint: 'sport' };
const FOOD = [[1, 'Так себе'], [2, 'Нормально'], [3, 'Хорошо']];
const kc = (v) => Math.round(v).toLocaleString('ru-RU'), aWeek = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${one(Math.abs(v), 2)} кг в неделю`;

// ---------- отметки дня ----------
const put = (s, d, k, v) => { const o = (s.health[d] ||= {}); if (!v) delete o[k]; else o[k] = v; if (!Object.keys(o).length) delete s.health[d]; };
export const setWater = (d, by) => { const now = st().health[d]?.water || 0, v = Math.max(0, Math.min(15, Math.round((now + by) * 100) / 100)); if (v !== now) commit((s) => put(s, d, 'water', v), by > 0 ? `+${one(by, 2)} л воды` : `${one(by, 2).replace('-', '−')} л воды`); };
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

// ---------- еда ----------
const MAC = [['p', 'Белки'], ['f', 'Жиры'], ['c', 'Углеводы']];
export const mealText = (x) => [x.p !== undefined && `Б ${one(x.p)}`, x.f !== undefined && `Ж ${one(x.f)}`, x.c !== undefined && `У ${one(x.c)}`].filter(Boolean).join(', ');
export function editMeal(id, d = cur || app.day) {
  const o = st().meals.find((x) => x.id === id) || {}, fav = id ? [] : F.often(st());
  formSheet(id ? 'Еда' : 'Записать еду', (s) => {
    const kcal = text('kcal', o.kcal, { inputmode: 'numeric', 'data-focus': !id, placeholder: '650', class: 'grand' }), mac = MAC.map(([k, n]) => [k, n, decimal(k, o[k], { placeholder: '–' })]), note = text('note', o.note, { placeholder: 'Например, обед' });
    const fill = (x) => { kcal.value = x.kcal; for (const [k, , i] of mac) i.value = comma(x[k]); note.value = x.note || ''; };
    return [form([field('Калории', kcal), !id && quiet('Посчитать по граммам', () => grams(d)), h('div', { class: 'trio' }, mac.map(([, n, i]) => field(`${n}, г`, i))), field('Что это было (можно пропустить)', note), fav.length > 0 && h('div', { class: 'field' }, h('span', null, 'Как раньше'), h('div', { class: 'chips' }, fav.map((x) => h('button', { type: 'button', class: 'chip', onclick: () => fill(x) }, `${x.note.slice(0, 24)} ${kc(x.kcal)}`)))), field('Дата', date('date', o.date || d, { max: app.day }))], (f) => {
      const r = { id: id || L.uid(), date: f.date }; for (const [k, n] of MAC) if (f[k].trim()) { const v = number(f[k]); if (v === null || v > 2000) return `Проверь: ${n.toLowerCase()}.`; r[k] = Math.round(v * 100) / 100; }
      const v = f.kcal.trim() ? number(f.kcal) : F.fromMacros(r); if (!v || v > 20000) return 'Напиши калории числом, например 650. Или белки, жиры и углеводы, тогда посчитаю.'; if (!L.isDay(f.date) || f.date > app.day) return 'Выбери сегодняшнюю или прошедшую дату.';
      r.kcal = Math.max(1, Math.round(v)); if (f.note.trim()) r.note = cap(f.note.trim()); s.close(); commit((x) => upsert(x.meals, r), `${kc(r.kcal)} ккал${f.date === app.day ? '' : `, ${rel(f.date)}`}`);
    }), id && remover(s, 'Удалить', 'meals', id, 'Запись удалена')];
  }, T);
}
// План на неделю: число за неделю, рядом сразу видно, сколько это в день
export function editEat(m0) {
  const now = L.monday(app.day), start = m0 && m0 >= now ? m0 : now, p = F.planFor(st(), start) || {}, tips = F.advice(st(), app.day);
  formSheet('Калории на неделю', (s) => {
    const day = h('p', { class: 'hint' }), inp = text('kcal', p.kcal, { inputmode: 'numeric', 'data-focus': !tips.length, placeholder: '14000', class: 'grand', oninput: () => show() });
    const show = () => { const v = number(inp.value); day.textContent = v ? `Это ${kc(v / 7)} ккал в день${v / 7 < F.FLOOR && v >= 1000 ? '. Это очень мало: ниже 1200 в день лучше только с врачом.' : ''}` : 'Например, 14 000 на неделю это 2 000 в день.'; }; show();
    const when = pick('С какой недели', [[now, 'Эта'], [L.addDays(now, 7), 'Следующая'], ...(start > L.addDays(now, 7) ? [[start, `С ${dm(start)}`]] : [])], start);
    return [form([h('div', { class: 'field' }, h('span', null, 'Неделя'), when), field('Калорий на всю неделю', inp), day, tips.length > 0 && h('div', { class: 'field' }, h('span', null, 'По твоим данным: темп за неделю и калории на всю неделю'), h('div', { class: 'chips' }, tips.map((x) => h('button', { type: 'button', class: 'chip', onclick: () => { inp.value = x.kcal; show(); } }, `${x.name}: ${kc(x.kcal)}`)))),
      h('div', { class: 'trio' }, MAC.map(([k, n]) => field(`${n}, г`, text(k, p[k], { inputmode: 'numeric', placeholder: '–' })))), h('p', { class: 'hint' }, 'Белки, жиры и углеводы в день, если следишь. План действует и дальше, пока не поставишь новый.')], (f) => {
      const v = number(f.kcal); if (!Number.isInteger(v) || v < 1000 || v > 140000) return 'Напиши калории на всю неделю, например 14000.'; const r = { kcal: v };
      for (const [k, n] of MAC) if (f[k].trim()) { const x = number(f[k]); if (!Number.isInteger(x) || !x || x > 1000) return `Проверь: ${n.toLowerCase()}.`; r[k] = x; }
      s.close(); commit((d) => { d.eatPlans[when.value] = r; }, `План: ${kc(v)} ккал на неделю`);
    }), st().eatPlans[start] && quiet('Убрать этот план', () => { s.close(); commit((d) => { delete d.eatPlans[start]; }, 'План убран'); }, 'danger')];
  }, T);
}
const mealRow = (x, day) => delRow(x.note || 'еда', drop('meals', x.id, 'Запись удалена'), [h('button', { class: 'text', onclick: () => editMeal(x.id) }, x.note || 'Без названия', (day || mealText(x)) && h('small', null, [day && cap(rel(x.date)), mealText(x)].filter(Boolean).join('. '))), h('b', null, kc(x.kcal))], true, x.id);
export const openMeal = (x) => editMeal(x.id);
function foodCard(d) {
  const e = F.eaten(st(), d), w = F.week(st(), d, app.day), now = d === app.day, norm = now ? w.today : w.per, over = norm && e.kcal > norm, list = F.mealsOn(st(), d), had = new Set(list.map((x) => (x.note || '').toLowerCase())), fav = F.often(st(), 8).filter((x) => !had.has(x.note.toLowerCase())).slice(0, 3);
  return card('Еда', h('p', { class: 'num' }, count('kcal' + d, e.kcal, kc, null, 1), h('i', null, norm ? ` из ${kc(norm)} ккал` : ' ккал')), norm ? bar('kcal', e.kcal / norm, 'thick') : null,
    h('p', { class: 'hint' }, !w.plan ? 'Поставь калории на неделю, и здесь появится, сколько ещё можно сегодня.' : now ? [over ? `Сегодня на ${kc(-w.rest)} больше нормы, остаток недели пересчитан.` : `Сегодня ещё ${kc(w.rest)} ккал.`, w.left >= 0 ? `На неделю осталось ${kc(w.left)} из ${kc(w.plan.kcal)}.` : 'План недели уже выбран.', w.low && 'Меньше 1200 в день не предлагаю: спокойно начни новую неделю.'].filter(Boolean).join(' ') : `В среднем по плану ${kc(w.per)} в день.`),
    (e.p + e.f + e.c > 0 || w.plan?.p || w.plan?.f || w.plan?.c) && h('div', { class: 'macros' }, MAC.map(([k, n]) => h('div', null, h('small', null, n), h('b', null, kc(e[k]), h('i', null, w.plan?.[k] ? ` из ${w.plan[k]} г` : ' г')), w.plan?.[k] ? bar('m-' + k, e[k] / w.plan[k]) : null))),
    fav.length > 0 && h('div', { class: 'chips gap', role: 'group', 'aria-label': 'Повторить еду' }, fav.map((x) => h('button', { class: 'chip', 'aria-label': `Записать ещё раз: ${x.note}, ${x.kcal} ккал`, onclick: () => commit((s) => s.meals.push({ ...x, id: L.uid(), date: d }), `${x.note}: ${kc(x.kcal)} ккал`) }, `${x.note.slice(0, 22)} ${kc(x.kcal)}`))),
    list.length > 0 && h('ul', { class: 'gap' }, list.map((x) => mealRow(x))), primary('Записать еду', { onclick: () => editMeal(null, d) }), h('div', { class: 'two' }, quiet('По граммам', () => grams(d)), quiet(w.plan ? 'План недели' : 'Поставить план', () => editEat(L.monday(d)))));
}

// ---------- шаги ----------
const editSteps = (d) => formSheet(`Шаги, ${rel(d)}`, (s) => form([field('Сколько шагов', text('v', st().health[d]?.steps, { inputmode: 'numeric', 'data-focus': true, placeholder: '7500' })), field('Цель в день', text('n', st().stepNorm, { inputmode: 'numeric' })), h('p', { class: 'hint' }, 'Число видно в приложении «Здоровье» на iPhone.')], (f) => {
  const v = f.v.trim() && f.v.trim() !== '0' ? number(f.v) : 0, n = number(f.n); if (v === null || !Number.isInteger(v) || v > 200000) return 'Напиши шаги целым числом.'; if (!Number.isInteger(n) || n < 500 || n > 100000) return 'Цель от 500 до 100 000 шагов.';
  s.close(); commit((x) => { put(x, d, 'steps', v); x.stepNorm = n; }, 'Шаги сохранены');
}), T);
function steps(d) { const v = st().health[d]?.steps || 0, n = st().stepNorm; return h('button', { class: 'water aim', 'data-k': 'steps', 'aria-label': `Шаги: ${v} из ${n}, записать`, onclick: () => editSteps(d) }, h('div', { class: 'row' }, h('h3', null, 'Шаги'), h('span', { class: 'readout' }, v ? `${kc(v)} из ${kc(n)}` : 'Записать')), bar('steps', v / n, 'thick')); }

// ---------- план недели ----------
export const planNames = (d) => L.planLeft(st(), d).map((p) => typeName(p.type).toLowerCase());
// Лист одного дня: что по плану и что сделано
function daySheet(d) {
  openSheet(`${wdFull(d)}, ${dm(d)}`, (s) => {
    const plan = st().plans.filter((p) => p.date === d), done = st().workouts.filter((w) => w.date === d);
    return [h('section', null, h('h3', null, 'По плану'), h('div', { class: 'chips gap', role: 'group', 'aria-label': 'План на день' }, types().map(([k, n]) => { const on = plan.find((p) => p.type === k); return h('button', { type: 'button', class: 'chip', 'aria-pressed': String(!!on), 'data-k': 'pl-' + k, onclick: () => commit((x) => { x.plans = on ? x.plans.filter((p) => p.id !== on.id) : [...x.plans, { id: L.uid(), date: d, type: k }]; }) }, n); }))),
      done.length > 0 && h('section', null, h('h3', null, 'Сделано'), h('ul', null, done.map(wRow))), d <= app.day ? primary(done.length ? 'Записать ещё' : 'Записать тренировку', { onclick: () => { s.close(); const p = L.planLeft(st(), d)[0]; editWorkout(null, d, p && { type: p.type }); } }) : primary('Готово', { onclick: s.close })];
  }, T);
}
function weekTab() {
  const s = st(), now = L.monday(app.day), m = (mon ||= now), w = L.weekSport(s, m), turn = (n) => { mon = L.addDays(m, n * 7); app.side = n; app.enter = 'soft'; app.render(); }, title = m === now ? 'Эта неделя' : m === L.addDays(now, 7) ? 'Следующая неделя' : m === L.addDays(now, -7) ? 'Прошлая неделя' : `${dmy(m)} – ${dmy(L.addDays(m, 6))}`;
  const done = w.flatMap((x) => x.done), left = w.flatMap((x) => x.left.map((p) => ({ ...p, d: x.d }))), min = done.reduce((n, x) => n + (x.min || 0), 0), before = L.addDays(m, -7), had = s.plans.some((p) => p.date >= before && p.date < m), all = [...done.map((x) => [x.date, wRow(x)]), ...left.map((p) => { const go = () => editWorkout(null, p.d, { type: p.type }); return [p.d, h('li', { class: 'line', 'data-f': p.id }, h('button', { class: 'text', onclick: () => daySheet(p.d) }, typeName(p.type), h('small', null, `${p.d < app.day ? 'Не отмечено' : 'По плану'}: ${rel(p.d)}`)), p.d <= app.day && quiet('Записать', go))]; })].sort((a, b) => a[0].localeCompare(b[0])).map((x) => x[1]);
  const e = F.week(s, m, app.day), max = Math.max(e.per || 0, ...e.days.map((x) => x.kcal), 1), avg = e.logged ? e.total / e.logged : 0, past = L.addDays(m, 6) < app.day;
  return [card(null, stepper(title, () => turn(-1), () => turn(1), 'sw', m >= L.addDays(now, 28)),
    h('div', { class: 'strip plan' }, w.map((x, i) => h('button', { class: x.d === app.day ? 'now' : '', 'data-k': 'pd' + i, 'aria-label': `${wdFull(x.d)}, ${dm(x.d)}: ${[x.done.length && `сделано ${x.done.map((y) => typeName(y.type).toLowerCase()).join(', ')}`, x.left.length && `по плану ${x.left.map((y) => typeName(y.type).toLowerCase()).join(', ')}`].filter(Boolean).join('; ') || 'пусто'}`, onclick: () => daySheet(x.d) },
      h('small', null, WD[i]), h('em', null, +x.d.slice(8)), h('span', { class: 'spot' + (x.done.length ? ' on' : x.left.length ? (x.d < app.day ? ' miss' : ' plan') : '') }, x.done.length > 0 && icon('check'))))),
    h('p', { class: 'hint gap' }, done.length ? `Сделано ${done.length}${done.length + left.length > done.length ? ` из ${done.length + left.length}` : ''} ${plural(done.length + left.length, 'тренировки', 'тренировок', 'тренировок')}${min ? `, ${hours(min)}` : ''}` : left.length ? `По плану ${left.length} ${plural(left.length, 'тренировка', 'тренировки', 'тренировок')}` : 'Нажми на день, чтобы отметить план или записать тренировку.'),
    all.length > 0 && h('ul', { class: 'gap' }, all),
    m === now && !s.live && primary('Начать тренировку', { onclick: begin }), m <= now && h('div', { class: 'two' }, (m === now ? (t, o) => quiet(t, o.onclick) : primary)('Записать', { onclick: () => editWorkout(null, m === now ? app.day : L.addDays(m, 6)) }), s.workouts.length > 0 && quiet('Повторить', repeat)),
    !w.some((x) => x.plan) && had && m >= now && quiet('План как на прошлой неделе', () => commit((x) => L.copyPlan(x, before, m), 'План скопирован')), s.workouts.length > 0 && add2('Все тренировки', allWorkouts)),
  card('Калории за неделю', e.plan ? [h('p', { class: 'num' }, count('kw' + m, e.total, kc, null, 1), h('i', null, ` из ${kc(e.plan.kcal)} ккал`)), bar('kweek', e.total / e.plan.kcal, 'thick'), h('p', { class: 'hint' }, past ? (e.logged ? `В среднем ${kc(avg)} ккал в день, записано дней: ${e.logged}.` : 'За эту неделю еда не записана.') : m > now ? `Это ${kc(e.per)} ккал в день.` : `${e.left >= 0 ? `Осталось ${kc(e.left)}` : `Больше плана на ${kc(-e.left)}`}. Норма на сегодня ${kc(e.today)} ккал.${e.guess ? ` ${nDays(e.guess)} без записей считаю по норме.` : ''}`)] : h('p', { class: 'hint' }, 'Поставь, сколько калорий хочешь съесть за всю неделю, и приложение само разделит остаток на оставшиеся дни.'),
    e.logged > 0 && daysChart({ title: 'По дням', days: e.days.map((x) => x.d), values: e.days.map((x) => x.kcal || null), max, enter: app.enter, norm: e.per || null, normText: e.per ? `Норма ${kc(e.per)}` : '', summary: `В среднем ${kc(avg)}`, ticks: WD, text: (i) => `${cap(rel(e.days[i].d))}: ${e.days[i].kcal ? `${kc(e.days[i].kcal)} ккал` : 'нет записи'}` }),
    m >= now && quiet(e.plan ? 'Изменить план' : 'Поставить калории', () => editEat(m)))];
}
const add2 = (t, go) => h('button', { class: 'quiet bare', onclick: go }, t);

// ---------- тренировки ----------
const types = () => [...L.TYPES, ...st().types.map((t) => [t.id, t.name])];
export const typeName = (k) => types().find((t) => t[0] === k)?.[1] || 'Другое';
const isKm = (k) => k === 'run' || k === 'walk';
const setText = (x) => `${x.ex} ${x.kg ? `${one(x.kg, 2)} кг` : 'без веса'}, ${x.n}×${x.reps}`;
const about = (w) => [w.min && hours(w.min), w.km && `${one(w.km, 2)} км`, L.pace(w) && isKm(w.type) && L.paceText(L.pace(w)), w.sets && w.sets.map(setText).join('; '), w.note].filter(Boolean).join(', ') || 'Отмечено';
export function editWorkout(id, d = cur || app.day, from = null) {
  const w = st().workouts.find((x) => x.id === id) || { type: from?.type || st().workouts.at(-1)?.type || 'gym', min: from?.min, km: from?.km, sets: from?.sets, date: d };
  formSheet(id ? 'Тренировка' : from?.id ? `Как ${rel(from.date)}` : 'Новая тренировка', (s) => {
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
    }, from?.id ? 'Записать' : 'Сохранить'), id && h('div', { class: 'two' }, quiet('Повторить сегодня', () => { s.close(); editWorkout(null, app.day, w); }), remover(s, 'Удалить', 'workouts', id, 'Тренировка удалена'))];
  }, T);
}
export function fresh(b, o) { // новый рекорд говорим сразу
  for (const x of o.sets || []) { const r = b.lifts.find((y) => y.name.toLowerCase() === x.ex.toLowerCase()); if (r && x.kg > r.kg) return `Новый рекорд: ${x.ex}, ${one(x.kg, 2)} кг`; }
  const d = b.dist[o.type]; if (d && o.km > d.far.km) return `Новый рекорд: ${one(o.km, 2)} км`; if (d?.fast && o.km >= 1 && L.pace(o) && L.pace(o) < d.fast.pace) return `Новый рекорд: ${L.paceText(L.pace(o))}`;
  return null;
}
// Повторить: те же упражнения и веса, остаётся поправить
function repeat() { const a = L.repeats(st()); if (a.length < 2) return a[0] && editWorkout(null, app.day, a[0]); openSheet('Что повторить', (s) => h('ul', null, a.map((w) => h('li', { class: 'line' }, h('button', { class: 'text go', onclick: () => { s.close(); editWorkout(null, app.day, w); } }, h('span', null, typeName(w.type), h('small', null, `${cap(rel(w.date))}. ${about(w)}`)), icon('right'))))), T); }
const wRow = (w) => delRow(`${typeName(w.type)}, ${rel(w.date)}`, drop('workouts', w.id, 'Тренировка удалена'), h('button', { class: 'text', onclick: () => editWorkout(w.id) }, typeName(w.type), h('small', null, `${cap(rel(w.date))}. ${about(w)}`)), true, w.id);
const allWorkouts = () => openSheet('Все тренировки', () => [h('p', { class: 'hint' }, SWIPE), h('ul', null, [...st().workouts].sort((a, b) => b.date.localeCompare(a.date)).map(wRow))], T);

// ---------- рост ----------
const kgText = (v) => (v ? `${one(v, 2)} кг` : 'без веса'), signed = (v, f) => (v > 0 ? '+' : '−') + f(Math.abs(v));
const times = (n) => `${n} ${plural(n, 'тренировка', 'тренировки', 'тренировок')}`;
// Лист роста: переключатель показателя, число сейчас, разница с первым разом, график и все подходы
function growth(name, make) {
  let k = null;
  openSheet(name, (s) => {
    const g = make(); if (!g.rows.length) return [h('p', { class: 'big-empty' }, 'Записей больше нет.')];
    const ms = g.metrics.filter((m) => m.pts.length), m = ms.find((x) => x.k === k) || ms[0], a = m.pts[0].v, z = m.pts.at(-1).v, best = (m.less ? Math.min : Math.max)(...m.pts.map((p) => p.v)), diff = Math.round((z - a) * 100) / 100;
    return [ms.length > 1 && chips('Показатель', ms.map((x) => [x.k, x.name]), m.k, (v) => { k = v; s.draw(); }),
      h('div', null, h('p', { class: 'num' }, m.say(z)), h('p', { class: 'hint' }, [m.pts.length > 1 && (diff ? `${signed(diff, m.diff || m.say)} с ${dmy(m.pts[0].d)}` : `Как и ${dmy(m.pts[0].d)}`), `лучшее ${m.say(best)}`].filter(Boolean).map((x, i) => (i ? x : cap(x))).join(', '))),
      m.pts.length > 1 ? lineChart({ title: `${name}, ${m.name}`, pts: m.pts, say: m.say, enter: true }) : h('p', { class: 'hint' }, 'График появится после второй тренировки.'), m.note && h('p', { class: 'hint' }, m.note),
      h('ul', null, g.rows.map(([w, big, d]) => h('li', { class: 'line' }, h('button', { class: 'text', onclick: () => editWorkout(w) }, big, h('small', null, cap(rel(d)))))))];
  }, T);
}
const liftSheet = (key, name) => growth(name, () => {
  const x = L.lifts(st()).find((y) => y.key === key)?.list || [], heavy = x.some((p) => p.kg > 0), pts = (f) => x.map((p) => ({ d: p.date, v: f(p) }));
  return { metrics: heavy ? [{ k: 'kg', name: 'Вес', pts: pts((p) => p.kg), say: (v) => `${one(v, 2)} кг` }, { k: 'vol', name: 'Всего поднято', pts: pts((p) => p.vol), say: (v) => `${one(v, 0)} кг`, note: 'Вес × повторы × подходы за тренировку.' }] : [{ k: 'reps', name: 'Повторы', pts: pts((p) => p.reps), say: (v) => `${v} ${plural(v, 'повтор', 'повтора', 'повторов')}` }],
    rows: [...x].reverse().map((p) => [p.id, `${kgText(p.kg)} на ${p.reps}`, p.date]) };
});
const distSheet = (type) => growth(typeName(type), () => {
  const x = st().workouts.filter((w) => w.type === type && w.km).sort((a, b) => a.date.localeCompare(b.date));
  return { metrics: [{ k: 'km', name: 'Расстояние', pts: x.map((w) => ({ d: w.date, v: w.km })), say: (v) => `${one(v, 2)} км` }, { k: 'pace', name: 'Темп', less: true, pts: x.filter((w) => L.pace(w)).map((w) => ({ d: w.date, v: L.pace(w) })), say: L.paceText, note: 'Чем ниже линия, тем быстрее.' }], rows: [...x].reverse().map((w) => [w.id, `${one(w.km, 2)} км${L.pace(w) ? `, ${L.paceText(L.pace(w))}` : ''}`, w.date]) };
});
function growthCard() {
  const s = st(), recs = L.records(s), li = L.lifts(s), row = (name, small, big, go) => h('li', { class: 'line' }, h('button', { class: 'text go', onclick: go }, h('span', null, name, h('small', null, small)), h('b', null, big), icon('right')));
  const rows = [...li.map((x) => { const r = recs.lifts.find((y) => y.name.toLowerCase() === x.key), a = x.list[0], z = x.list.at(-1), d = z.kg - a.kg; return row(x.name, times(x.list.length) + (d ? `, ${signed(d, kgText)}` : ''), `${kgText(r.kg)} на ${r.reps}`, () => liftSheet(x.key, x.name)); }),
    ...['run', 'walk'].filter((k) => recs.dist[k]).map((k) => row(typeName(k), [times(s.workouts.filter((w) => w.type === k && w.km).length), recs.dist[k].fast && `лучший темп ${L.paceText(recs.dist[k].fast.pace)}`].filter(Boolean).join(', '), `${one(recs.dist[k].far.km, 2)} км`, () => distSheet(k)))];
  return card('Рост и рекорды', h('p', { class: 'hint' }, rows.length ? 'Справа лучший результат. Нажми, чтобы увидеть график.' : 'Запиши тренировку в зале с упражнениями или пробежку, и здесь появится рост по каждому.'), rows.length > 0 && h('ul', null, rows));
}

// ---------- тело и фото формы ----------
const BODY = [['kg', 'Вес', 'кг'], ['waist', 'Талия', 'см'], ['chest', 'Грудь', 'см']], ALL = () => [...BODY, ...st().metrics.map((m) => [m.id, m.name, m.unit])], val = (x, k) => x[k] ?? x.own?.[k];
function editMetric(id) {
  const o = st().metrics.find((x) => x.id === id) || {};
  formSheet(id ? 'Свой показатель' : 'Новый показатель', (s) => [form([field('Что измеряешь', text('name', o.name, { maxlength: 40, 'data-focus': !id, placeholder: 'Бицепс, пульс, процент жира' })), field('Единица (можно пропустить)', text('unit', o.unit, { maxlength: 12, placeholder: 'см, уд/мин, %' }))], (f) => { const n = f.name.trim(); if (!n) return 'Напиши название.'; const r = { id: id || L.uid(), name: cap(n), unit: f.unit.trim() }; s.close(); bodyKey = r.id; commit((d) => upsert(d.metrics, r), 'Показатель сохранён'); }),
    id && quiet('Удалить показатель', () => { s.close(); bodyKey = 'kg'; commit((d) => { d.metrics = d.metrics.filter((x) => x.id !== id); for (const x of d.body) if (x.own) { delete x.own[id]; if (!Object.keys(x.own).length) delete x.own; } d.body = d.body.filter((x) => Object.keys(x).length > 1); }, 'Показатель и его замеры удалены'); }, 'danger')], T);
}
export function editBody(d0, d = app.day) {
  const o = st().body.find((x) => x.date === d0) || {}, was = (k) => { const x = st().body.findLast((y) => val(y, k) !== undefined); return x && val(x, k); }, mine = st().metrics;
  formSheet('Замеры', (s) => [form([h('div', { class: 'trio' }, BODY.map(([k, n, u]) => field(`${n}, ${u}`, decimal(k, o[k], { placeholder: comma(was(k)) || '–', 'data-focus': k === 'kg' })))), mine.length > 0 && h('div', { class: 'trio' }, mine.map((m) => field(m.unit ? `${m.name}, ${m.unit}` : m.name, decimal('own-' + m.id, o.own?.[m.id], { placeholder: comma(was(m.id)) || '–' })))), field('Дата', date('date', d0 || d, { max: app.day }))], (f) => {
    const r = { date: f.date }; if (!L.isDay(f.date) || f.date > app.day) return 'Выбери сегодняшнюю или прошедшую дату.';
    for (const [k, n] of BODY) if (f[k].trim()) { const v = number(f[k]); if (!v || v < (k === 'kg' ? 20 : 30) || v > (k === 'kg' ? 400 : 300)) return `Проверь: ${n.toLowerCase()}.`; r[k] = Math.round(v * 100) / 100; }
    const own = {}; for (const m of mine) { const t = f['own-' + m.id]; if (t.trim()) { const v = number(t); if (v === null || v > 1e6) return `Проверь: ${m.name}.`; own[m.id] = Math.round(v * 100) / 100; } } if (Object.keys(own).length) r.own = own;
    if (Object.keys(r).length < 2) return 'Запиши хотя бы одно число.';
    s.close(); commit((d) => { const same = d.body.find((x) => x.date === r.date && x.date !== d0); d.body = [...d.body.filter((x) => x.date !== r.date && x.date !== d0), { ...same, ...r, ...((same?.own || r.own) && { own: { ...same?.own, ...r.own } }) }].sort((a, b) => a.date.localeCompare(b.date)); }, 'Замеры сохранены');
  }), d0 && quiet('Удалить замеры', () => { s.close(); commit((d) => { d.body = d.body.filter((x) => x.date !== d0); }, 'Замеры удалены'); }, 'danger')], T);
}
const dropBody = (d0) => () => commit((d) => { d.body = d.body.filter((x) => x.date !== d0); }, 'Замеры удалены');
const bodyLog = () => openSheet('Все замеры', () => [h('p', { class: 'hint' }, SWIPE), h('ul', null, [...st().body].reverse().map((x) => delRow(`замеры, ${rel(x.date)}`, dropBody(x.date), h('button', { class: 'text', onclick: () => editBody(x.date) }, cap(rel(x.date)), h('small', null, ALL().filter(([k]) => val(x, k) !== undefined).map(([k, n, u]) => `${n.toLowerCase()} ${one(val(x, k), 1)} ${u}`.trim()).join(', '))), true, 'b' + x.date)))], T);
const editAim = () => formSheet('Цель по весу', (s) => [form([h('div', { class: 'pairs' }, field('Сейчас, кг', decimal('now', F.kgNow(st()), { 'data-focus': !F.kgNow(st()), placeholder: '75' })), field('Хочу, кг', decimal('kg', st().kgGoal?.kg, { 'data-focus': !!F.kgNow(st()), placeholder: '70' })))], (f) => {
  const ok = (v) => v && v >= 20 && v <= 400, v = number(f.kg), n = number(f.now), r2 = (x) => Math.round(x * 100) / 100; if (!ok(n)) return 'Введи вес сейчас, например 75.'; if (!ok(v)) return 'Введи желаемый вес, например 70.'; const kg = r2(v), now = r2(n), old = st().kgGoal;
  s.close(); commit((d) => { if (now !== F.kgNow(d)) { const x = d.body.find((y) => y.date === app.day); if (x) x.kg = now; else { d.body.push({ date: app.day, kg: now }); d.body.sort((a, b) => a.date.localeCompare(b.date)); } } d.kgGoal = old?.kg === kg ? old : { kg, start: now, date: app.day }; }, 'Цель сохранена');
}), st().kgGoal && quiet('Убрать цель', () => { s.close(); commit((d) => { d.kgGoal = null; }, 'Цель убрана'); }, 'danger')], T);
function bodyCard() {
  const s = st(), b = s.body, all = ALL(); if (!all.some((x) => x[0] === bodyKey)) bodyKey = 'kg'; const [, name, unit] = all.find((x) => x[0] === bodyKey), mine = s.metrics.some((m) => m.id === bodyKey), kg = bodyKey === 'kg', pts = b.filter((x) => val(x, bodyKey) !== undefined).slice(-60).map((x) => ({ d: x.date, v: val(x, bodyKey) })), a = pts[0], z = pts.at(-1), diff = pts.length > 1 && Math.round((z.v - a.v) * 10) / 10;
  const f = kg && F.forecast(s, app.day), ahead = f?.date && z && f.main.days <= 400 ? { d: f.date, v: f.goal } : null;
  return card('Показатели', h('div', { class: 'gap' }, chips('Показатель', [...all.map(([k, n]) => [k, n]), ...(s.metrics.length < L.MAX_METRICS ? [['+', '+ Свой']] : [])], bodyKey, (v) => { if (v === '+') return editMetric(); bodyKey = v; app.enter = 'soft'; app.render(); })),
    z ? [h('p', { class: 'num' }, one(z.v), h('i', null, ' ' + unit)), h('p', { class: 'hint' }, diff === false ? cap(rel(z.d)) : diff ? `${diff > 0 ? '+' : '−'}${one(Math.abs(diff))} ${unit} с ${dmy(a.d)}` : `Без изменений с ${dmy(a.d)}`), pts.length > 1 && lineChart({ title: name, pts, unit, enter: app.enter, goal: kg ? s.kgGoal?.kg ?? null : null, ahead })] : h('p', { class: 'hint gap' }, b.length ? `${name}: пока нет замеров` : 'Вес, талия, грудь и свои показатели. Достаточно записывать раз в неделю.'),
    h('div', { class: 'two' }, quiet('Новый замер', () => editBody()), b.length > 0 && quiet('Все замеры', bodyLog)), mine && quiet('Изменить показатель', () => editMetric(bodyKey)));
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

// ---------- прогноз ----------
const editMe = () => { const o = st().me || {}; formSheet('Данные для прогноза', (s) => {
  const sex = pick('Пол', [['m', 'Мужской'], ['f', 'Женский']], o.sex), act = pick('Обычный день', [[0, 'В основном сижу'], [1, 'Немало хожу'], [2, 'Весь день на ногах']], o.act ?? 0);
  return form([h('div', { class: 'pairs' }, field('Рост, см', decimal('height', o.height, { 'data-focus': !o.height, placeholder: '175' })), field('Год рождения', text('born', o.born, { inputmode: 'numeric', placeholder: '1998', maxlength: 4 }))), h('div', { class: 'field' }, h('span', null, 'Пол, он нужен для формулы'), sex), h('div', { class: 'field' }, h('span', null, 'Обычный день без тренировок'), act), h('p', { class: 'hint' }, 'Всё остаётся на телефоне. Тренировки и шаги приложение прибавит само.')], (f) => {
    const hh = number(f.height), b = number(f.born), y = +app.day.slice(0, 4); if (!hh || hh < 100 || hh > 250) return 'Рост в сантиметрах, например 175.'; if (!Number.isInteger(b) || b < y - 100 || b > y - 5) return 'Год рождения четырьмя цифрами.'; if (!sex.value) return 'Выбери пол, без него формула не считает.';
    s.close(); commit((d) => { d.me = { height: hh, born: b, sex: sex.value, act: act.value }; }, 'Данные сохранены');
  });
}, T); };
function forecastCard() {
  const s = st(), g = s.kgGoal, f = F.forecast(s, app.day), way = L.kgState(s); if (!g) return card('Цель и прогноз', h('p', { class: 'hint' }, 'Поставь цель, например с 75 до 70 кг. По весам, еде и активности приложение само посчитает, сколько ещё осталось таким темпом.'), quiet('Поставить цель', editAim));
  const a = F.age(s.me, app.day), m = f?.main, wk = m?.days && Math.max(1, Math.round(m.days / 7)), minor = a && a < 18, slim = s.me && F.bmi(g.kg, s.me) < 18.5;
  const say = !f ? ['Нужен замер веса', 'Запиши вес, и начнём считать.'] : way?.ok ? ['Цель достигнута', 'Теперь можно держать вес или поставить новую цель.'] : !m ? ['Собираю данные', 'Ниже видно, чего не хватает для прогноза.'] : m.way === 'flat' ? ['Вес почти стоит', 'Таким темпом до цели не дойти. Поменяй калории или движение.'] : m.way === 'back' ? ['Вес идёт в другую сторону', 'Поменяй калории или движение, и прогноз развернётся.'] : m.stop ? [`Вес остановится около ${one(m.stop)} кг`, 'При такой еде дальше он почти не сдвинется.'] : !m.days ? ['Больше трёх лет', 'Таким темпом до цели очень далеко.'] : [`Ещё ${wk} ${plural(wk, 'неделя', 'недели', 'недель')}`, `Таким темпом цель будет примерно ${dm(f.date)}.`];
  const need = f && !way?.ok ? [!f.scale && `Для прогноза по весам нужны 3 взвешивания за 10 дней или больше, сейчас их ${f.weighs}.`, !f.food && !minor && (s.me ? (f.meals < 5 ? `Для прогноза по еде запиши её хотя бы за 5 дней, сейчас ${f.meals}.` : null) : 'Для прогноза по еде заполни рост и возраст.')].filter(Boolean) : [];
  return card('Цель и прогноз', h('button', { class: 'aim', 'aria-label': 'Изменить цель по весу', onclick: editAim }, h('div', { class: 'row' }, h('span', null, `${one(g.start ?? f?.kg ?? g.kg)} → ${one(g.kg)} кг`), h('b', null, way && !way.ok ? `Осталось ${one(way.left)} кг` : '')), bar('aim', way?.share || 0, 'thick')),
    h('div', { class: 'cast' }, h('h3', null, say[0]), h('p', null, say[1])),
    (f?.scale || f?.food) && h('dl', { class: 'facts' }, f.scale && [h('dt', null, 'По весам'), h('dd', null, aWeek(f.scale.week))], f.food && [h('dt', null, 'По еде и активности'), h('dd', null, aWeek(f.food.week), h('small', null, `Съедаешь ${kc(f.food.in)}, тратишь около ${kc(f.food.out)} ккал в день${f.food.own ? ', расход посчитан по твоим весам' : ''}`))]),
    m?.fast && m.way === 'ok' && h('p', { class: 'hint warn' }, `Это быстро. Обычно безопасно до ${one(f.kg * .01)} кг в неделю.`), slim && h('p', { class: 'hint warn' }, 'Для твоего роста эта цель ниже здорового веса. Обсуди её с врачом.'), need.map((t) => h('p', { class: 'hint' }, t)),
    m && h('p', { class: 'hint' }, 'Это расчёт, а не обещание: вода и соль легко сдвигают вес на килограмм.'), !minor && h('div', { class: 'two' }, quiet(s.me ? 'Рост и возраст' : 'Заполнить данные', editMe), quiet('Калории', () => editEat())));
}

// ---------- экран ----------
function dayTab() {
  const s = st(), d = cur, o = s.health[d] || {}, turn = (n) => { cur = L.addDays(d, n); app.side = n; app.enter = 'soft'; app.render(); };
  return [h('div', { class: 'glass card slim' }, stepper(cap(rel(d)), () => turn(-1), () => turn(1), 'h', d >= app.day)), foodCard(d),
    card(null, water(d), steps(d), h('div', { class: 'scale' }, h('h3', null, 'Качество еды'), h('div', { class: 'thirds' }, chips('Качество еды', FOOD, o.food, (v) => commit((x) => put(x, d, 'food', v === o.food ? null : v)))))),
    card('Привычки', s.habits.length ? h('ul', null, s.habits.map((x) => habitRow(x, d))) : h('p', { class: 'hint' }, 'Начни с одной, максимум три. Пропуск ничего не обнуляет.'), s.habits.length < L.MAX_HABITS && add(s.habits.length ? 'Ещё привычка' : 'Добавить привычку', () => editHabit()))];
}
function growTab() {
  const s = st(), day = app.day, days = [...Array(14)].map((_, i) => L.addDays(day, i - 13)), enter = app.enter, V = { sport: (x) => L.minutes(s, x, x) || null, kcal: (x) => F.eaten(s, x).kcal || null, water: (x) => s.health[x]?.water ?? null, steps: (x) => s.health[x]?.steps ?? null, food: (x) => s.health[x]?.food ?? null }, per = F.planFor(s, day), norm = per && Math.round(per.kcal / 7);
  const ch = (title, k, kind, max, f, sum, extra) => { const v = days.map(V[k]), have = v.filter((x) => x !== null); return have.length ? daysChart({ title, days, values: v, kind, max, enter, summary: sum(have.reduce((a, b) => a + b, 0), have.length), ticks: days.map((x, i) => (i === 0 || i === 13 ? dmy(x) : '')), text: (i) => `${cap(rel(days[i]))}: ${v[i] === null ? 'нет записи' : f(v[i])}`, ...extra }) : null; };
  const all = [ch('Движение', 'sport', 'bars', 30, (v) => `${v} мин`, (t) => `Всего ${hours(t)}`), ch('Калории', 'kcal', 'bars', norm || 1, (v) => `${kc(v)} ккал`, (t, n) => `В среднем ${kc(t / n)}`, { norm, normText: norm ? `Норма ${kc(norm)}` : '' }), ch('Вода', 'water', 'bars', s.waterNorm, (v) => `${one(v, 2)} л`, (t, n) => `В среднем ${one(t / n)} л`), ch('Шаги', 'steps', 'bars', s.stepNorm, (v) => kc(v), (t, n) => `В среднем ${kc(t / n)}`), ch('Качество еды', 'food', 'dots', 3, (v) => FOOD[v - 1][1].toLowerCase(), (t, n) => `В среднем ${one(t / n)} из 3`)].filter(Boolean);
  return [growthCard(), card('Две недели', all.length ? all : h('p', { class: 'hint' }, 'Здесь появятся движение, калории, вода и шаги за две недели.'))];
}
export function view() {
  cur ||= app.day; const opts = [['day', 'День'], ['week', 'Неделя'], ['body', 'Тело'], ['grow', 'Рост']];
  return [banner(), segs('Спорт', opts, seg, (v) => { seg = v; app.enter = 'soft'; app.render(); }), { day: dayTab, week: weekTab, body: () => [forecastCard(), bodyCard(), shotsCard()], grow: growTab }[seg]()];
}
