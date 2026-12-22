// Подсчёты для графиков, итогов и достижений. Без экрана.
import * as L from './logic.js';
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
  const out = L.CATS.map(([k, name]) => ({ k, name, v: L.sum(ex.filter((e) => e.cat === k)) })); out.push({ k: 'goals', name: 'На цели', v: kept });
  const used = L.sum(out.map((x) => ({ amount: x.v }))), rest = inn - used; if (rest > 0) out.push({ k: 'rest', name: 'Осталось', v: rest });
  return { inn, used, extra: Math.max(0, -rest), total: Math.max(inn, used), out: out.filter((x) => x.v > 0) };
}

// ---------- неделя и месяц ----------
export function summary(s, from, to) {
  const done = between(s.tasks, from, to, 'done'), ex = between(s.expenses, from, to), w = between(s.workouts, from, to), hd = Object.keys(s.health).filter((d) => d >= from && d <= to), v = (k) => hd.map((d) => s.health[d][k]).filter(Boolean);
  const per = {}; for (const t of done) per[t.done] = (per[t.done] || 0) + 1; const best = Object.entries(per).sort((a, b) => b[1] - a[1])[0];
  const cats = L.CATS.map(([k, name]) => ({ k, name, v: L.sum(ex.filter((e) => e.cat === k)) })).sort((a, b) => b.v - a.v), mood = v('mood'), top = hd.filter((d) => s.health[d].mood).sort((a, b) => s.health[b].mood - s.health[a].mood)[0];
  const notes = Object.keys(s.diary).filter((d) => d >= from && d <= to).sort();
  return {
    from, to, tasks: done.length, best: best ? { day: best[0], n: best[1] } : null, spent: L.sum(ex), cat: cats[0].v ? cats[0] : null, income: L.sum(between(s.incomes, from, to)), saved: L.sum(between(s.moves, from, to)),
    workouts: w.length, sport: w.reduce((n, x) => n + (x.min || 0), 0), km: Math.round(w.reduce((n, x) => n + (x.km || 0), 0) * 100) / 100, water: avg(v('water')), waterDays: hd.filter((d) => s.health[d].water >= s.waterNorm).length, mood: avg(mood), moodTop: top || null, energy: avg(v('energy')),
    steps: s.goals.flatMap((g) => g.steps).filter((x) => x.done && x.done >= from && x.done <= to).length, reached: between(s.goals, from, to, 'done').map((g) => g.name), notes: notes.length, photos: notes.filter((d) => s.diary[d].photo).map((d) => s.diary[d].photo), study: between(s.study, from, to).reduce((n, x) => n + x.min, 0), shifts: between(s.shifts, from, to).length,
  };
}
export const isEmpty = (x) => !(x.tasks || x.spent || x.income || x.workouts || x.mood || x.water || x.energy || x.steps || x.notes || x.study || x.shifts || x.saved);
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
    n('water', 'Океан', '14 дней подряд с нормой воды', wet, 14), n('diary', 'Летописец', '30 записей в дневнике', notes, 30), n('study', 'Новый язык звёзд', '50 часов учёбы', min, 3000), n('parade', 'Парад планет', 'Все шесть планет цветут', L.SPHERES.filter((k) => L.life(s, k, today) >= .7).length, 6),
  ];
}
