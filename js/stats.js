// Подсчёты для графиков, итогов и достижений. Без экрана.
import * as L from './logic.js';
import * as F from './fuel.js';
const between = (a, from, to, k = 'date') => a.filter((x) => x[k] && x[k] >= from && x[k] <= to);
const avg = (a) => (a.length ? a.reduce((p, c) => p + c, 0) / a.length : null);
export const range = (from, to) => { const out = []; for (let d = from; d <= to; d = L.addDays(d, 1)) out.push(d); return out; };

// ---------- карта года ----------
export function daily(s, k) {
  const m = {}, add = (d, v) => { if (d && v) m[d] = (m[d] || 0) + v; };
  if (k === 'mood') for (const d in s.health) add(d, s.health[d].mood);
  if (k === 'tasks') for (const t of s.tasks) add(t.done, 1);
  if (k === 'money') for (const e of s.expenses) add(e.date, e.amount);
  if (k === 'sport') for (const w of s.workouts) add(w.date, w.min || 1);
  if (k === 'study') for (const x of s.study) add(x.date, x.min);
  if (k === 'kcal') for (const x of s.meals) add(x.date, x.kcal);
  return m;
}
// Яркость 1–5: настроение как есть, остальное по пятым долям твоих же дней, чтобы один большой день не гасил все прочие
export function levels(m, k) {
  if (k === 'mood') return (v) => v;
  const a = Object.values(m).sort((x, y) => x - y), cut = [.2, .4, .6, .8].map((q) => a[Math.min(a.length - 1, Math.floor(q * a.length))]);
  return a.length && a[0] === a.at(-1) ? () => 3 : (v) => 1 + cut.filter((c) => v >= c && c > a[0]).length;
}

// ---------- поток денег ----------
export function flow(s, ym) {
  const inn = L.sum(s.incomes.filter((x) => x.date.startsWith(ym))), ex = L.ofMonth(s, ym), kept = L.sum(s.moves.filter((x) => x.date.startsWith(ym)));
  const out = s.cats.map(({ id: k, name }) => ({ k, name, v: L.sum(ex.filter((e) => e.cat === k)) })); out.push({ k: 'goals', name: 'На цели', v: Math.max(0, kept) });
  const used = L.sum(out.map((x) => ({ amount: x.v }))), rest = inn - used; if (rest > 0) out.push({ k: 'rest', name: 'Осталось', v: rest });
  return { inn, used, extra: Math.max(0, -rest), total: Math.max(inn, used), out: out.filter((x) => x.v > 0) };
}

// ---------- месяцы подряд ----------
// От первого месяца с записями, но не меньше 6 и не больше 12
export function months(s, last) {
  const first = [...s.expenses, ...s.incomes].reduce((m, x) => (x.date < m ? x.date : m), last + '-01').slice(0, 7); let n = 6; while (n < 12 && L.addMonths(last, 1 - n) > first) n++;
  return [...Array(n)].map((_, i) => L.addMonths(last, i - n + 1));
}
const byMonth = (a) => { const m = {}; for (const x of a) m[x.date.slice(0, 7)] = (m[x.date.slice(0, 7)] || 0) + x.amount; return m; };
export function balance(s, ms) { const a = byMonth(s.incomes), b = byMonth(s.expenses); return ms.map((ym) => ({ ym, inn: a[ym] || 0, out: b[ym] || 0 })); }
export function catMonths(s, k, ms) { const m = byMonth(s.expenses.filter((e) => e.cat === k)); return ms.map((ym) => m[ym] || 0); }
// «Обычно» это среднее за три прошлых месяца, в которых вообще были траты
export function usual(s, k, ym) { const any = byMonth(s.expenses), ms = [1, 2, 3].map((n) => L.addMonths(ym, -n)).filter((x) => any[x]); return ms.length ? L.sum(catMonths(s, k, ms).map((amount) => ({ amount }))) / ms.length : null; }

// ---------- поиск ----------
const norm = (t) => ' ' + t.toLowerCase().replace(/ё/g, 'е').replace(/(\d)\.(?=\d)/g, '$1,');
const cash = (a) => (Math.abs(a) / 100).toFixed(2).replace('.', ',');
export function search(s, q, typeName = (k) => k) {
  const w = norm(q).split(/\s+/).filter(Boolean); if (!w.length) return [];
  const hit = (t) => { const x = norm(t); return w.every((y) => x.includes(/^\d/.test(y) ? ' ' + y : y)); };
  const out = [], add = (k, name, a) => { const items = a.filter((x) => hit(x.hay)).sort((x, y) => (y.date || '').localeCompare(x.date || '')); if (items.length) out.push({ k, name, items }); };
  add('tasks', 'Дела', s.tasks.map((t) => ({ id: t.id, title: t.text, date: t.done || t.day, done: !!t.done, hay: t.text })));
  add('ideas', 'Идеи', s.ideas.map((x) => ({ id: x.id, title: x.text, date: x.at, hay: x.text })));
  add('expenses', 'Расходы', s.expenses.map((e) => ({ id: e.id, title: e.note || L.catName(s, e.cat), date: e.date, sum: e.amount, extra: L.catName(s, e.cat), hay: `${e.note} ${L.catName(s, e.cat)} ${cash(e.amount)}` })));
  add('incomes', 'Доходы', s.incomes.map((e) => ({ id: e.id, title: e.note || 'Доход', date: e.date, sum: e.amount, hay: `${e.note} доход ${cash(e.amount)}` })));
  add('payments', 'Платежи', s.payments.map((e) => ({ id: e.id, title: e.name, date: e.date, sum: e.amount, hay: `${e.name} платеж ${cash(e.amount)}` })));
  add('debts', 'Долги', s.debts.map((e) => ({ id: e.id, title: e.who, sum: e.amount, extra: e.mine ? 'Мой долг' : 'Должны мне', hay: `${e.who} долг ${cash(e.amount)}` })));
  add('goals', 'Цели и шаги', s.goals.flatMap((g) => [{ id: g.id, title: g.name, date: g.due, hay: g.name }, ...g.steps.map((x) => ({ id: g.id, step: x.id, title: x.text, extra: `Цель «${g.name}»`, date: x.done, done: !!x.done, hay: x.text }))]));
  add('diary', 'Дневник', Object.entries(s.diary).filter(([, o]) => o.text).map(([d, o]) => ({ id: d, title: snip(o.text, w[0]), date: d, hay: o.text })));
  add('workouts', 'Тренировки', s.workouts.map((x) => { const ex = [...new Set((x.sets || []).map((y) => y.ex))].join(', '); return { id: x.id, title: typeName(x.type), date: x.date, extra: [ex, x.note].filter(Boolean).join('. '), hay: `${typeName(x.type)} ${ex} ${x.note || ''}` }; }));
  add('meals', 'Еда', s.meals.filter((x) => x.note).map((x) => ({ id: x.id, title: x.note, date: x.date, extra: `${x.kcal} ккал`, hay: x.note })));
  add('pains', 'Самочувствие', [...s.pains.map((x) => ({ id: x.id, title: x.what, date: x.date, extra: x.note, hay: `${x.what} ${x.note || ''} боль` })), ...Object.entries(s.health).filter(([, o]) => o.note).map(([d, o]) => ({ id: d, feel: true, title: snip(o.note, w[0]), date: d, hay: o.note }))]);
  add('labs', 'Анализы', s.labs.map((x) => ({ id: x.id, title: x.name, date: x.date, extra: x.vals.map((y) => y.name).join(', '), hay: `${x.name} ${x.note || ''} ${x.vals.map((y) => y.name).join(' ')} анализ` })));
  add('subjects', 'Учёба', s.subjects.map((x) => ({ id: x.id, title: x.name, date: x.exam, hay: `${x.name} ${x.level}` })));
  add('shifts', 'Смены', s.shifts.filter((x) => x.note).map((x) => ({ id: x.id, title: x.note, date: x.date, extra: `${x.from}–${x.to}`, hay: x.note })));
  return out;
}
// Кусочек длинной записи вокруг найденного слова
function snip(t, w) { const flat = t.replace(/\s+/g, ' '), i = Math.max(0, norm(flat).indexOf(w) - 1), a = i < 50 ? 0 : flat.indexOf(' ', i - 40) + 1; return (a ? '…' : '') + flat.slice(a, a + 140) + (a + 140 < flat.length ? '…' : ''); }

// ---------- неделя и месяц ----------
export function summary(s, from, to) {
  const done = between(s.tasks, from, to, 'done'), ex = between(s.expenses, from, to), w = between(s.workouts, from, to), hd = Object.keys(s.health).filter((d) => d >= from && d <= to), v = (k) => hd.map((d) => s.health[d][k]).filter(Boolean);
  const per = {}; for (const t of done) per[t.done] = (per[t.done] || 0) + 1; const best = Object.entries(per).sort((a, b) => b[1] - a[1])[0];
  const cats = s.cats.map(({ id: k, name }) => ({ k, name, v: L.sum(ex.filter((e) => e.cat === k)) })).sort((a, b) => b.v - a.v), mood = v('mood'), top = hd.filter((d) => s.health[d].mood).sort((a, b) => s.health[b].mood - s.health[a].mood)[0];
  const fed = {}; for (const x of between(s.meals, from, to)) fed[x.date] = (fed[x.date] || 0) + x.kcal; const ache = L.painStats(s, from, to);
  const notes = Object.keys(s.diary).filter((d) => d >= from && d <= to).sort();
  return {
    kcal: avg(Object.values(fed)), kcalDays: Object.keys(fed).length, ache: ache[0] || null,
    from, to, tasks: done.length, best: best ? { day: best[0], n: best[1] } : null, spent: L.sum(ex), cat: cats[0].v ? cats[0] : null, income: L.sum(between(s.incomes, from, to)), saved: L.sum(between(s.moves, from, to)),
    workouts: w.length, sport: w.reduce((n, x) => n + (x.min || 0), 0), km: Math.round(w.reduce((n, x) => n + (x.km || 0), 0) * 100) / 100, water: avg(v('water')), waterDays: hd.filter((d) => s.health[d].water >= s.waterNorm).length, mood: avg(mood), moodTop: top || null, energy: avg(v('energy')),
    steps: s.goals.flatMap((g) => g.steps).filter((x) => x.done && x.done >= from && x.done <= to).length, reached: between(s.goals, from, to, 'done').map((g) => g.name), notes: notes.length, photos: notes.filter((d) => s.diary[d].photo).map((d) => s.diary[d].photo), study: between(s.study, from, to).reduce((n, x) => n + x.min, 0), shifts: between(s.shifts, from, to).length,
  };
}
export const isEmpty = (x) => !(x.tasks || x.spent || x.income || x.workouts || x.mood || x.water || x.energy || x.steps || x.notes || x.study || x.shifts || x.saved || x.kcal || x.ache);
// Честное сравнение: столько же дней прошлой недели, сколько прошло на этой
export function versus(s, today) { const mon = L.monday(today); return { now: summary(s, mon, today), was: summary(s, L.addDays(mon, -7), L.addDays(today, -7)) }; }
// Для итогов берём последний законченный период. Воскресенье и последний день месяца уже считаются законченными.
export function lastWeek(today) { const mon = L.monday(today), from = L.addDays(mon, 6) === today ? mon : L.addDays(mon, -7); return [from, L.addDays(from, 6)]; }
export function lastMonth(today) { const ym = L.addDays(today, 1).slice(0, 7) !== today.slice(0, 7) ? today.slice(0, 7) : L.addMonths(today.slice(0, 7), -1); return [ym + '-01', `${ym}-${L.daysInMonth(ym)}`]; }

// ---------- редкие достижения ----------
export const run = (set, today) => { let n = 0, best = 0, prev = null; for (const d of [...set].filter((x) => x <= today).sort()) { n = prev && L.addDays(prev, 1) === d ? n + 1 : 1; best = Math.max(best, n); prev = d; } return best; };
function cleanWeek(s, today) { // неделя, где было хотя бы 7 дел и ни одного не осталось
  const w = {}; for (const t of s.tasks) { const d = t.done || t.day; if (d) { const m = L.monday(d); (w[m] ||= [0, 0])[t.done ? 0 : 1]++; } }
  return Object.entries(w).some(([m, [a, b]]) => L.addDays(m, 6) < today && a >= 7 && !b);
}
function inLimit(s, today) { // целый прошедший месяц в пределах лимита, и записи были хотя бы в 15 дней
  if (!s.limit) return false; const ym = {}; for (const e of s.expenses) if (e.date.slice(0, 7) < today.slice(0, 7)) (ym[e.date.slice(0, 7)] ||= []).push(e);
  return Object.values(ym).some((a) => new Set(a.map((e) => e.date)).size >= 15 && L.sum(a) <= s.limit);
}
export function awards(s, today) {
  const done = s.tasks.filter((t) => t.done).length, km = s.workouts.reduce((n, w) => n + (w.km || 0), 0), kept = L.sum(s.moves), notes = Object.values(s.diary).filter((x) => x.text).length, min = s.study.reduce((n, x) => n + x.min, 0), wet = run(Object.keys(s.health).filter((d) => s.health[d].water >= s.waterNorm), today);
  const n = (id, name, text, have, need) => ({ id, name, text, share: Math.min(1, have / need), ok: have >= need });
  return [
    n('goal', 'Мечта сбылась', 'Первая достигнутая цель', s.goals.filter((g) => g.done).length, 1), n('week', 'Чистый горизонт', 'Неделя, в которой сделано всё задуманное', +cleanWeek(s, today), 1), n('tasks', 'Сотня дел', '100 сделанных дел', done, 100), n('tasks1000', 'Тысяча дел', '1000 сделанных дел', done, 1000),
    n('limit', 'Точный курс', 'Целый месяц в пределах лимита', +inLimit(s, today), 1), n('saved', 'Звёздный запас', 'Отложено 1000 €', kept, 100000), n('sport', 'Сила притяжения', '30 тренировок', s.workouts.length, 30), n('km', 'Дальний путь', '100 километров бегом и пешком', km, 100),
    n('water', 'Океан', '14 дней подряд с нормой воды', wet, 14), n('diary', 'Летописец', '30 записей в дневнике', notes, 30), n('study', 'Новый язык звёзд', '50 часов учёбы', min, 3000), n('parade', 'Парад планет', 'Все семь планет цветут', L.SPHERES.filter((k) => L.life(s, k, today) >= .7).length, L.SPHERES.length),
  ];
}
