// Чистая логика без экрана и без хранилища: даты, разбор фраз, правила переноса, подсчёты.
export const CATS = [
  ['food', 'Еда'], ['home', 'Жильё и счета'], ['transport', 'Транспорт'], ['fun', 'Личное и отдых'],
];
export const MAX_HABITS = 3, MAX_CATS = 10;
const baseCats = () => CATS.map(([id, name]) => ({ id, name }));

// ---------- даты: везде строка ГГГГ-ММ-ДД по местному времени ----------
const p2 = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const toDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
export const monday = (s) => addDays(s, -((toDate(s).getDay() + 6) % 7));
export const daysInMonth = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
export const addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number); return iso(new Date(y, m - 1 + n, 1, 12)).slice(0, 7); };
// anchor — исходное число месяца: платёж 31-го не «съезжает» на 28-е навсегда
export const nextMonth = (s, anchor) => { const ym = addMonths(s.slice(0, 7), 1); return `${ym}-${p2(Math.min(anchor, daysInMonth(ym)))}`; };
export const isDay = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(toDate(s)) === s;

// ---------- деньги: целые центы ----------
export const euro = (c) => {
  const a = Math.abs(c), whole = a % 100 === 0;
  return (c < 0 ? '−' : '') + (a / 100).toLocaleString('ru-RU', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }) + ' €';
};
const toCents = (t) => {
  let s = t.replace(/[\s\u00a0\u202f]/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, '');
  s = s.replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const c = Math.round(parseFloat(s) * 100);
  return c > 0 && c <= 1e10 ? c : null;
};
export const parseAmount = (t) => toCents(String(t).replace(/€|евро/gi, '').trim());

const STEMS = {
  food: 'кофе|кафе|продукт|еда|еду|еды|обед|ужин|завтрак|пицц|доставк|супермаркет|магазин|хлеб|молок|ресторан|перекус|вода|воду|чай|суши|бургер|lidl|лидл|aldi|биедронк|бедронк|biedronka|жабк|żabka',
  home: 'аренд|квартир|счет|счёт|интернет|связь|подписк|электрич|свет|газ|коммунал|жиль|netflix|spotify',
  transport: 'такси|uber|убер|bolt|болт|метро|автобус|трамва|поезд|электричк|билет|бензин|топлив|проезд|парковк|заправк',
};
export const guessCat = (text) => {
  for (const c of ['transport', 'food', 'home']) {
    if (new RegExp(`(^|[^а-яёa-zż])(${STEMS[c]})`, 'i').test(text)) return c;
  }
  return 'fun';
};

const NUM = String.raw`(?<![\d.,])(?:\d{1,3}(?:[ \u00a0\u202f.]\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?![\d]|[.,]\d)`;
// «кофе 3,50», «15 евро 50 центов такси», «продукты 1 200 €»
export function parseExpense(line) {
  const t = line.trim();
  let m, amount = null;
  if ((m = t.match(/(\d+)\s*(?:евро|€)\s*(?:и\s*)?(\d{1,2})\s*цент\S*/i))) amount = +m[1] * 100 + +m[2];
  else if ((m = t.match(new RegExp(`(${NUM})\\s*(?:евро|€|eur)`, 'i'))) || (m = t.match(new RegExp(`€\\s*(${NUM})`)))) amount = toCents(m[1]);
  else if ((m = t.match(/(?<!\d)(\d{1,2})\s*цент\S*/i))) amount = +m[1];
  else if ((m = [...t.matchAll(new RegExp(NUM, 'g'))].pop())) amount = toCents(m[0]);
  if (!amount) return null;
  const note = cap((t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).replace(/\s+/g, ' ').replace(/^[\s,.;:—–-]+|[\s,;:—–-]+$/g, ''));
  return { amount, note, cat: guessCat(note) };
}
// То же, но с категориями пользователя: сначала как в прошлый раз, потом по названию категории, потом по словарю
const plain = (t) => t.toLowerCase().replace(/ё/g, 'е'), wordsOf = (t) => plain(t).split(/[^\p{L}]+/u).filter(Boolean);
export const catOr = (s, k) => (s.cats.some((c) => c.id === k) ? k : 'fun');
export const catName = (s, k) => s.cats.find((c) => c.id === catOr(s, k)).name;
export function guess(s, note) {
  const t = plain(note), w = wordsOf(note), same = t && s.expenses.findLast((e) => plain(e.note) === t); if (same) return catOr(s, same.cat);
  const own = s.cats.find((c) => c.id !== 'fun' && wordsOf(c.name).some((x) => x.length > 3 && w.some((y) => y.startsWith(x.slice(0, Math.max(4, x.length - 2))))));
  return own ? own.id : catOr(s, guessCat(note));
}
export const expense = (s, line) => { const p = parseExpense(line); return p && { ...p, cat: guess(s, p.note) }; };
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const lines = (t) => t.split(/\n+/).map((x) => x.trim()).filter(Boolean);
export const plural = (n, one, few, many) => {
  const a = Math.abs(n) % 100, b = a % 10;
  return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many;
};

// ---------- состояние ----------
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const WATER = 2.5, STEPS = 8000, MAX_METRICS = 8;
export const TYPES = [['gym', 'Зал'], ['run', 'Бег'], ['walk', 'Ходьба'], ['home', 'Дома'], ['other', 'Другое']];
export const empty = () => ({
  v: 2, tasks: [], ideas: [], expenses: [], incomes: [], salary: null, limit: null, goals: [], moves: [], debts: [], payments: [],
  cats: baseCats(), kgGoal: null, habits: [], health: {}, waterNorm: WATER, workouts: [], types: [], body: [], shots: [], diary: {}, subjects: [], study: [], shifts: [],
  meals: [], eatPlans: {}, plans: [], metrics: [], stepNorm: STEPS, me: null, pains: [], labs: [],
  foods: [], rest: 90, live: null,
  evenings: [], badges: {}, seen: {}, lastBackup: null, started: null,
});

const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const str = (x, max = 500) => (typeof x === 'string' ? x.slice(0, max) : '');
const int = (x, lo, hi) => (Number.isInteger(x) && x >= lo && x <= hi ? x : null);
const num = (x, lo, hi) => (typeof x === 'number' && x >= lo && x <= hi ? Math.round(x * 100) / 100 : null);
const list = (x, f) => (Array.isArray(x) ? x.map((o) => (o && typeof o === 'object' ? f(o) : null)).filter(Boolean) : []);
const day = (x) => (isDay(x) ? x : null);
const time = (x) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(x) ? x : null);
const id = (o) => str(o.id, 40) || uid();
const ref = (x) => str(x, 40) || null;
const CENTS = 1e10;
const slim = (o) => { for (const k in o) if (o[k] === null || o[k] === undefined) delete o[k]; return o; };
const byDay = (x, f) => { const out = {}; for (const [k, o] of Object.entries(obj(x))) { if (!isDay(k)) continue; const r = slim(f(obj(o))); if (Object.keys(r).length) out[k] = r; } return out; };

const days7 = (x) => { const a = Array.isArray(x) ? [...new Set(x)].filter((n) => Number.isInteger(n) && n >= 0 && n < 7).sort() : []; return a.length ? a : null; };

// Первая версия: стаканы, одна цель, минуты движения. Ничего не теряем, только перекладываем.
function fromV1(raw) {
  const r = { ...raw, v: 2, goals: [], workouts: [], health: {} };
  if (raw.goal && typeof raw.goal === 'object') r.goals = [{ ...raw.goal, id: 'goal-1', created: raw.started }];
  for (const [k, o] of Object.entries(obj(raw.health))) {
    const n = { ...obj(o) }, glasses = int(n.water, 0, 30), min = int(n.sport, 1, 1440);
    delete n.water; delete n.sport;
    if (glasses) n.water = glasses * .25;
    if (min) r.workouts.push({ id: 'v1-' + k, date: k, type: 'other', min });
    r.health[k] = n;
  }
  return r;
}
// Приводит любые данные (в том числе из файла копии) к известной форме; лишнее и битое отбрасывает.
export function normalize(raw) {
  if (!raw || typeof raw !== 'object' || (raw.v !== 1 && raw.v !== 2) || !Array.isArray(raw.tasks)) return null;
  if (raw.v === 1) raw = fromV1(raw);
  const s = empty();
  s.tasks = list(raw.tasks, (o) => str(o.text) && { id: id(o), text: str(o.text), day: day(o.day), done: day(o.done), ...(ref(o.step) && { step: ref(o.step) }), ...(!day(o.done) && !ref(o.step) && days7(o.every) && { every: days7(o.every) }), ...(day(o.done) && ref(o.next) && { next: ref(o.next) }) });
  s.ideas = list(raw.ideas, (o) => str(o.text, 5000) && { id: id(o), text: str(o.text, 5000), at: day(o.at) });
  const cats = list(raw.cats, (o) => ref(o.id) && str(o.name, 40).trim() && { id: ref(o.id), name: str(o.name, 40).trim() }).filter((c, i, a) => a.findIndex((x) => x.id === c.id) === i);
  if (cats.length) { s.cats = cats.slice(0, MAX_CATS); if (!s.cats.some((c) => c.id === 'fun')) s.cats[Math.min(s.cats.length, MAX_CATS - 1)] = baseCats().at(-1); }
  s.expenses = list(raw.expenses, (o) => int(o.amount, 1, CENTS) && day(o.date) && {
    id: id(o), amount: o.amount, date: o.date, note: str(o.note), cat: catOr(s, o.cat) });
  s.incomes = list(raw.incomes, (o) => int(o.amount, 1, CENTS) && day(o.date) && { id: id(o), amount: o.amount, date: o.date, note: str(o.note), salary: !!o.salary });
  const w = obj(raw.salary);
  if (int(w.amount, 1, CENTS) && day(w.next)) s.salary = { amount: w.amount, next: w.next, anchor: int(w.anchor, 1, 31) ?? +w.next.slice(8) };
  s.limit = int(raw.limit, 1, CENTS);
  s.goals = list(raw.goals, (o) => str(o.name) && {
    id: id(o), name: str(o.name), due: day(o.due), created: day(o.created), done: day(o.done), target: int(o.target, 1, CENTS), saved: int(o.saved, 0, CENTS) ?? 0, cover: ref(o.cover),
    steps: list(o.steps, (x) => str(x.text) && { id: id(x), text: str(x.text), done: day(x.done) }) });
  s.moves = list(raw.moves, (o) => ref(o.goal) && int(o.amount, -CENTS, CENTS) && day(o.date) && { id: id(o), goal: ref(o.goal), amount: o.amount, date: o.date });
  s.debts = list(raw.debts, (o) => str(o.who) && int(o.amount, 1, CENTS) && { id: id(o), who: str(o.who), amount: o.amount, mine: !!o.mine });
  s.payments = list(raw.payments, (o) => str(o.name) && int(o.amount, 1, CENTS) && day(o.date) && {
    id: id(o), name: str(o.name), amount: o.amount, date: o.date, anchor: int(o.anchor, 1, 31) ?? +o.date.slice(8), monthly: !!o.monthly });
  s.habits = list(raw.habits, (o) => str(o.name) && { id: id(o), name: str(o.name), days: Array.isArray(o.days) ? o.days.filter(isDay) : [] }).slice(0, MAX_HABITS);
  s.health = byDay(raw.health, (o) => ({ water: num(o.water, .01, 15), food: int(o.food, 1, 3), mood: int(o.mood, 1, 5), energy: int(o.energy, 1, 5), steps: int(o.steps, 1, 200000), note: str(o.note, 5000).trim() || null }));
  s.stepNorm = int(raw.stepNorm, 500, 100000) ?? STEPS;
  s.waterNorm = num(raw.waterNorm, .5, 10) ?? WATER;
  s.types = list(raw.types, (o) => str(o.name, 40) && { id: id(o), name: str(o.name, 40) });
  s.workouts = list(raw.workouts, (o) => day(o.date) && slim({ id: id(o), date: o.date, type: ref(o.type) || 'other', min: int(o.min, 1, 1440), km: num(o.km, .01, 1000), note: str(o.note) || null,
    sets: Array.isArray(o.sets) && o.sets.length ? list(o.sets, (x) => str(x.ex, 80) && int(x.reps, 1, 1000) && { ex: str(x.ex, 80), kg: num(x.kg, 0, 1000) ?? 0, reps: x.reps, n: int(x.n, 1, 50) ?? 1 }) : null }));
  s.plans = list(raw.plans, (o) => day(o.date) && ref(o.type) && { id: id(o), date: o.date, type: ref(o.type) });
  s.metrics = list(raw.metrics, (o) => ref(o.id) && str(o.name, 40).trim() && { id: ref(o.id), name: str(o.name, 40).trim(), unit: str(o.unit, 12).trim() }).filter((c, i, a) => a.findIndex((x) => x.id === c.id) === i).slice(0, MAX_METRICS);
  const own = (x) => { const r = {}; for (const m of s.metrics) { const v = num(obj(x)[m.id], 0, 1e6); if (v !== null) r[m.id] = v; } return Object.keys(r).length ? r : null; };
  s.body = list(raw.body, (o) => { const r = slim({ date: day(o.date), kg: num(o.kg, 20, 400), waist: num(o.waist, 30, 300), chest: num(o.chest, 30, 300), own: own(o.own) }); return r.date && Object.keys(r).length > 1 && r; });
  const kg = obj(raw.kgGoal), aim = num(kg.kg, 20, 400);
  if (aim) s.kgGoal = { kg: aim, start: num(kg.start, 20, 400), date: day(kg.date) };
  s.shots = list(raw.shots, (o) => day(o.date) && ref(o.photo) && { id: id(o), date: o.date, photo: ref(o.photo) });
  s.meals = list(raw.meals, (o) => day(o.date) && int(o.kcal, 1, 20000) && slim({ id: id(o), date: o.date, kcal: o.kcal, p: num(o.p, 0, 2000), f: num(o.f, 0, 2000), c: num(o.c, 0, 2000), note: str(o.note, 200) || null }));
  s.foods = list(raw.foods, (o) => str(o.name, 80).trim() && num(o.kcal, 0, 900) !== null && slim({ id: id(o), name: str(o.name, 80).trim(), kcal: num(o.kcal, 0, 900), p: num(o.p, 0, 100), f: num(o.f, 0, 100), c: num(o.c, 0, 100), g: num(o.g, 1, 5000) })).slice(0, 300);
  s.rest = int(raw.rest, 15, 600) ?? 90;
  const lv = obj(raw.live), set1 = (x) => int(x.reps, 1, 1000) && { kg: num(x.kg, 0, 1000) ?? 0, reps: x.reps };
  if (int(lv.start, 1, 1e14)) s.live = { start: lv.start, last: int(lv.last, 1, 1e14), until: int(lv.until, 1, 1e14), at: int(lv.at, 0, 100) ?? 0, items: list(lv.items, (o) => str(o.ex, 80) && { ex: str(o.ex, 80), kg: num(o.kg, 0, 1000) ?? 0, reps: int(o.reps, 1, 1000) ?? 10, plan: list(o.plan, set1), sets: list(o.sets, set1) }) };
  for (const [k, o] of Object.entries(obj(raw.eatPlans))) if (isDay(k) && int(obj(o).kcal, 1000, 140000)) s.eatPlans[monday(k)] = slim({ kcal: o.kcal, p: int(o.p, 1, 1000), f: int(o.f, 1, 1000), c: int(o.c, 1, 2000) });
  const me = slim({ height: num(obj(raw.me).height, 100, 250), born: int(obj(raw.me).born, 1900, 2100), sex: ['m', 'f'].includes(obj(raw.me).sex) ? raw.me.sex : null, act: int(obj(raw.me).act, 0, 2) }); if (Object.keys(me).length) s.me = me;
  s.pains = list(raw.pains, (o) => day(o.date) && str(o.what, 60).trim() && slim({ id: id(o), date: o.date, what: str(o.what, 60).trim(), level: int(o.level, 1, 5) ?? 3, note: str(o.note, 1000) || null }));
  s.labs = list(raw.labs, (o) => day(o.date) && str(o.name, 100) && slim({ id: id(o), date: o.date, name: str(o.name, 100), photo: ref(o.photo), note: str(o.note, 1000) || null,
    vals: list(o.vals, (x) => str(x.name, 60) && num(x.value, 0, 1e7) !== null && slim({ name: str(x.name, 60), value: num(x.value, 0, 1e7), unit: str(x.unit, 20) || null, lo: num(x.lo, 0, 1e7), hi: num(x.hi, 0, 1e7) })) }));
  s.diary = byDay(raw.diary, (o) => ({ text: str(o.text, 20000) || null, photo: ref(o.photo) }));
  s.subjects = list(raw.subjects, (o) => str(o.name, 80) && { id: id(o), name: str(o.name, 80), level: str(o.level, 60), exam: day(o.exam) });
  s.study = list(raw.study, (o) => ref(o.subject) && int(o.min, 1, 1440) && day(o.date) && { id: id(o), subject: ref(o.subject), date: o.date, min: o.min });
  s.shifts = list(raw.shifts, (o) => day(o.date) && time(o.from) && time(o.to) && { id: id(o), date: o.date, from: o.from, to: o.to, note: str(o.note, 100) });
  s.evenings = Array.isArray(raw.evenings) ? raw.evenings.filter(isDay) : [];
  for (const [k, d] of Object.entries(obj(raw.badges))) if (isDay(d) && k.length < 30) s.badges[k] = d;
  s.seen = slim({ week: day(obj(raw.seen).week), month: day(obj(raw.seen).month) });
  s.lastBackup = day(raw.lastBackup);
  s.started = day(raw.started);
  return s;
}
export const photoIds = (s) => [...s.goals.map((g) => g.cover), ...s.shots.map((x) => x.photo), ...s.labs.map((x) => x.photo), ...Object.values(s.diary).map((x) => x.photo)].filter(Boolean);

// ---------- жизнь планет ----------
// Активность сферы по дням, от 0 до 1. Доля нужна, чтобы одна мелочь не равнялась полному дню.
export const SPHERES = ['tasks', 'money', 'health', 'sport', 'diary', 'goals', 'study'];
export function activity(s, k) {
  const m = {}, add = (d, v) => { if (d) m[d] = Math.min(1, (m[d] || 0) + v); };
  if (k === 'tasks') for (const t of s.tasks) add(t.done, m[t.done] ? .2 : .6);
  if (k === 'money') { for (const x of [...s.expenses, ...s.incomes, ...s.moves]) add(x.date, 1); for (const d of s.evenings) add(d, 1); }
  if (k === 'health') {
    for (const d in s.health) { const o = s.health[d]; add(d, (o.mood ? .5 : 0) + (o.energy ? .3 : 0) + (o.note ? .3 : 0)); }
    for (const x of s.pains) add(x.date, .3);
    for (const x of s.labs) add(x.date, 1);
  }
  if (k === 'sport') {
    for (const d in s.health) { const o = s.health[d]; add(d, (o.water ? (o.water >= s.waterNorm ? .3 : .15) : 0) + (o.steps ? (o.steps >= s.stepNorm ? .3 : .15) : 0) + (o.food ? .15 : 0)); }
    for (const d of new Set(s.meals.map((x) => x.date))) add(d, .4);
    for (const x of s.workouts) add(x.date, .6);
    for (const x of s.body) add(x.date, .3);
    for (const x of s.shots) add(x.date, .3);
    for (const x of s.habits) for (const d of x.days) add(d, .2);
  }
  if (k === 'goals') { for (const g of s.goals) { add(g.created, .8); for (const x of g.steps) add(x.done, 1); } for (const x of s.moves) add(x.date, .8); }
  if (k === 'diary') for (const d in s.diary) add(d, (s.diary[d].text ? .7 : 0) + (s.diary[d].photo ? .5 : 0));
  if (k === 'study') { for (const x of s.study) add(x.date, x.min / 30); for (const x of s.shifts) add(x.date, .6); }
  return m;
}
// Сколько активных дней из всех достаточно для полного расцвета: дела каждый будний день, цели раз в четыре дня
const FREQ = { tasks: .7, money: .7, health: .6, sport: .7, goals: .25, diary: .5, study: .45 };
// Последние 30 дней, вес дня падает с 1 до 0,2. Сегодня без записей не считается пропуском. Степень 0,7 даёт первым дням заметный отклик.
export function life(s, k, today, act = activity(s, k)) {
  const from = act[today] ? 0 : 1; let got = 0, all = 0;
  for (let i = 0; i < 30; i++) { const w = 1 - i * .8 / 29; all += w; got += w * (act[addDays(today, -i - from)] || 0); }
  return Math.round(Math.min(1, got / (all * FREQ[k])) ** .7 * 1000) / 1000;
}

// ---------- дела ----------
// Внутри недели невыполненное само переходит на сегодня. То, что осталось с прошлых недель, ждёт решения (stale).
export function roll(s, today) {
  let n = 0;
  for (const t of s.tasks) if (!t.done && t.day && t.day < today && (t.every || monday(t.day) === monday(today))) { t.day = today; n++; }
  return n;
}
export const stale = (s, today) => s.tasks.filter((t) => !t.done && !t.every && t.day && t.day < monday(today));
// Шаг цели и дело из него отмечаются вместе
const stepOf = (s, sid) => { for (const g of s.goals) for (const x of g.steps) if (x.id === sid) return x; return null; };
export function setDone(s, tid, done, today) {
  const t = s.tasks.find((x) => x.id === tid); if (!t) return;
  if (done && !t.done && t.every) { const n = { id: uid(), text: t.text, day: nextEvery(t.every, t.day && t.day > today ? t.day : today), done: null, every: t.every }; t.next = n.id; delete t.every; s.tasks.push(n); }
  if (!done && t.next) { const n = s.tasks.find((x) => x.id === t.next); if (n && !n.done && n.every) { t.every = n.every; s.tasks = s.tasks.filter((x) => x !== n); } delete t.next; }
  t.done = done; if (!done && t.day && t.day < today) t.day = today;
  const x = t.step && stepOf(s, t.step); if (x) x.done = done;
}
export function setStep(s, sid, done, today) {
  const x = stepOf(s, sid); if (!x) return;
  x.done = done; const t = s.tasks.find((y) => y.step === sid); if (t) setDone(s, t.id, done, today);
}
// Выполненное показываем в тот день, когда сделано
export const tasksOn = (s, d) => s.tasks.filter((t) => (t.done ? t.done === d : t.day === d)).sort((a, b) => !!a.done - !!b.done);

// ---------- повтор дел ----------
// every это дни недели, 0 понедельник. Открытое дело всегда одно: следующее появляется, когда отмечено прошлое.
export const DAILY = [0, 1, 2, 3, 4, 5, 6], WORKDAYS = [0, 1, 2, 3, 4];
export const weekday = (d) => (toDate(d).getDay() + 6) % 7;
export function nextEvery(every, after) { for (let i = 1; i < 8; i++) { const d = addDays(after, i); if (every.includes(weekday(d))) return d; } return null; }
export const firstEvery = (every, from) => nextEvery(every, addDays(from, -1));
const EACH = ['каждый понедельник', 'каждый вторник', 'каждую среду', 'каждый четверг', 'каждую пятницу', 'каждую субботу', 'каждое воскресенье'], SHORT = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
export const everyText = (e) => (!e?.length ? '' : e.length === 7 ? 'каждый день' : e.join() === '0,1,2,3,4' ? 'по будням' : e.join() === '5,6' ? 'по выходным' : e.length === 1 ? EACH[e[0]] : 'по ' + e.map((x) => SHORT[x]).join(', '));
// «каждый день пить витамины», «мусор по вторникам и пятницам», «отчёт каждую неделю»
const DAYW = ['понедельник(?:ам)?', 'вторник(?:ам)?', 'сред(?:у|ам)', 'четверг(?:ам)?', 'пятниц(?:у|ам)', 'суббот(?:у|ам)', 'воскресень(?:е|ям)'], ANY = `(?:${DAYW.join('|')})`;
export function parseEvery(line, d) {
  const cut = (re) => { const m = line.match(new RegExp(`(?<!\\p{L})(?:${re})(?!\\p{L})`, 'iu')); return m && [m[0], cap((line.slice(0, m.index) + ' ' + line.slice(m.index + m[0].length)).replace(/\s+/g, ' ').replace(/^[\s,.;:–-]+|[\s,;:–-]+$/g, ''))]; };
  for (const [re, e] of [['каждый день|ежедневно', () => [...DAILY]], ['по будням|каждый будний день|по будним дням', () => [...WORKDAYS]], ['по выходным|каждые выходные', () => [5, 6]], ['каждую неделю|раз в неделю|еженедельно', () => [weekday(d)]],
    [`(?:кажд(?:ый|ую|ое)|по) ${ANY}(?:(?:\\s*,\\s*|\\s+)(?:и\\s+)?(?:кажд(?:ый|ую|ое) |по )?${ANY})*`, (t) => DAILY.filter((i) => new RegExp(DAYW[i], 'i').test(t))]]) { const m = cut(re); if (m) return m[1] ? { text: m[1], every: e(m[0]) } : null; }
  return null;
}

// ---------- деньги ----------
export const ofMonth = (s, ym) => s.expenses.filter((e) => e.date.startsWith(ym));
export const sum = (a) => a.reduce((n, e) => n + e.amount, 0);
export function month(s, ym, today) {
  const ex = ofMonth(s, ym), spent = sum(ex), dim = daysInMonth(ym), cur = today.startsWith(ym);
  const last = cur ? +today.slice(8) : ym < today.slice(0, 7) ? dim : 0;
  const cum = []; let acc = 0;
  for (let i = 1; i <= last; i++) { acc += sum(ex.filter((e) => +e.date.slice(8) === i)); cum.push(acc); }
  const due = cur ? sum(s.payments.filter((p) => p.date <= `${ym}-${p2(dim)}`)) : 0;
  const left = s.limit === null ? null : s.limit - spent;
  const daysLeft = dim - last + 1;
  return {
    spent, dim, cum, due, left, daysLeft,
    perDay: cur && left !== null ? Math.max(0, Math.floor((left - due) / daysLeft / 100) * 100) : null,
    cats: s.cats.map(({ id: k, name }) => ({ k, name, amount: sum(ex.filter((e) => e.cat === k)) })).sort((a, b) => b.amount - a.amount),
  };
}
export function pay(s, pid, today) {
  const p = s.payments.find((x) => x.id === pid);
  if (!p) return;
  s.expenses.push({ id: uid(), amount: p.amount, cat: catOr(s, 'home'), note: p.name, date: today });
  if (p.monthly) p.date = nextMonth(p.date, p.anchor);
  else s.payments = s.payments.filter((x) => x !== p);
}

export function getSalary(s, today) {
  s.incomes.push({ id: uid(), amount: s.salary.amount, date: today, note: 'Зарплата', salary: true });
  s.salary.next = nextMonth(s.salary.next, s.salary.anchor);
}
// Накопления: сумма цели меняется вместе с движениями, минус значит «снято»
const shiftSaved = (s, gid, by) => { const g = s.goals.find((x) => x.id === gid); if (g) g.saved = Math.max(0, g.saved + by); };
export function save(s, gid, amount, date) { shiftSaved(s, gid, amount); s.moves.push({ id: uid(), goal: gid, amount, date }); }
export function setMove(s, mid, amount, date) { const m = s.moves.find((x) => x.id === mid); shiftSaved(s, m.goal, amount - m.amount); m.amount = amount; m.date = date; }
export function dropMove(s, mid) { const m = s.moves.find((x) => x.id === mid); if (!m) return; shiftSaved(s, m.goal, -m.amount); s.moves = s.moves.filter((x) => x !== m); }
export function dropCat(s, k) { if (k === 'fun') return; for (const e of s.expenses) if (e.cat === k) e.cat = 'fun'; s.cats = s.cats.filter((c) => c.id !== k); }

// ---------- цели ----------
// Порядок меняется только среди непройденных шагов
export function moveStep(g, sid, by) { const go = g.steps.filter((x) => !x.done), a = go.findIndex((x) => x.id === sid), b = go[a + by]; if (a < 0 || !b) return; const i = g.steps.indexOf(go[a]), j = g.steps.indexOf(b); [g.steps[i], g.steps[j]] = [g.steps[j], g.steps[i]]; }
export const daysTo = (d, today) => Math.round((toDate(d) - toDate(today)) / 864e5);
export function goalState(g, today) {
  const parts = []; if (g.steps.length) parts.push(g.steps.filter((x) => x.done).length / g.steps.length); if (g.target) parts.push(Math.min(1, g.saved / g.target));
  const share = g.done ? 1 : parts.length ? parts.reduce((a, b) => a + b) / parts.length : 0, left = g.due ? daysTo(g.due, today) : null;
  let pace = null;
  if (g.due && g.created && share < 1 && parts.length) {
    const all = daysTo(g.due, g.created), gone = daysTo(today, g.created);
    pace = left < 0 ? 'late' : all < 1 || gone < 7 ? 'fresh' : share + .08 >= gone / all ? 'ok' : 'behind';
  }
  const months = left > 0 ? Math.max(1, Math.round(left / 30.4)) : 0;
  return { share, left, pace, perMonth: g.target && months && g.saved < g.target ? Math.ceil((g.target - g.saved) / months / 100) * 100 : null };
}

// ---------- тренировки ----------
// Неделя: что сделано и что из плана ещё впереди. План закрывает тренировка того же вида в тот же день.
export const planLeft = (s, d) => { const had = s.workouts.filter((w) => w.date === d).map((w) => w.type); return s.plans.filter((p) => { if (p.date !== d) return false; const i = had.indexOf(p.type); if (i < 0) return true; had.splice(i, 1); return false; }); };
export const weekSport = (s, mon) => [...Array(7)].map((_, i) => { const d = addDays(mon, i); return { d, done: s.workouts.filter((w) => w.date === d), left: planLeft(s, d), plan: s.plans.filter((p) => p.date === d).length }; });
export function copyPlan(s, from, to) { for (const p of s.plans.filter((x) => x.date >= from && x.date <= addDays(from, 6))) s.plans.push({ id: uid(), date: addDays(to, daysTo(p.date, from)), type: p.type }); }
// Разные тренировки, свежие сверху: их можно повторить. Тот же набор упражнений считаем одной.
export function repeats(s, n = 6) { const m = new Map(); for (const w of [...s.workouts].sort((a, b) => b.date.localeCompare(a.date))) { const k = w.type + '|' + (w.sets || []).map((x) => x.ex.toLowerCase()).sort().join(); if (!m.has(k)) m.set(k, w); } return [...m.values()].slice(0, n); }
// Тренировка сейчас: подходы по одному, прошлые веса подставлены. from: прошлая тренировка или ничего.
export function startLive(s, from, now) {
  const items = []; for (const x of from?.sets || []) { let o = items.find((y) => y.ex.toLowerCase() === x.ex.toLowerCase()); if (!o) items.push(o = { ex: x.ex, kg: x.kg, reps: x.reps, plan: [], sets: [] }); for (let i = 0; i < x.n; i++) o.plan.push({ kg: x.kg, reps: x.reps }); }
  s.live = { start: now, last: null, until: null, at: 0, items };
}
export function addLift(s, name) {
  const v = s.live, i = v.items.findIndex((x) => x.ex.toLowerCase() === name.toLowerCase()); if (i >= 0) { v.at = i; return; }
  const p = lastLift(s, name), plan = p ? p.sets.flatMap((x) => Array(x.n).fill(0).map(() => ({ kg: x.kg, reps: x.reps }))) : []; v.items.push({ ex: p?.name || name, kg: plan[0]?.kg ?? 0, reps: plan[0]?.reps ?? 10, plan, sets: [] }); v.at = v.items.length - 1;
}
export function lastLift(s, name) { const k = name.toLowerCase(), w = [...s.workouts].sort((a, b) => b.date.localeCompare(a.date)).find((x) => x.sets?.some((y) => y.ex.toLowerCase() === k)), sets = w?.sets.filter((y) => y.ex.toLowerCase() === k); return w ? { date: w.date, name: sets[0].ex, sets } : null; }
// Подход сделан: пишем его, ставим отдых и подсказываем следующий вес, если в прошлый раз он менялся
export function doSet(s, now) {
  const v = s.live, o = v.items[v.at]; if (!o) return; o.sets.push({ kg: o.kg, reps: o.reps }); v.last = now; v.until = now + s.rest * 1000;
  const a = o.plan[o.sets.length - 1], b = o.plan[o.sets.length]; if (a && b && (a.kg !== b.kg || a.reps !== b.reps)) { o.kg = b.kg; o.reps = b.reps; }
  if (o.plan.length && o.sets.length >= o.plan.length) { const n = v.items.length; for (let i = 1; i < n; i++) { const j = (v.at + i) % n, x = v.items[j]; if (x.sets.length < Math.max(1, x.plan.length)) { v.at = j; break; } } }
}
// Одинаковые подходы подряд складываются в одну строку «40 кг, 3×8». Забытая тренировка не растёт дольше 10 минут после последнего подхода.
export function endLive(s, now) {
  const v = s.live, sets = []; for (const o of v.items) { let p = null; for (const x of o.sets) { if (p && p.kg === x.kg && p.reps === x.reps) p.n++; else sets.push(p = { ex: o.ex, kg: x.kg, reps: x.reps, n: 1 }); } }
  s.live = null; if (!sets.length) return null; const end = Math.min(now, (v.last || now) + 6e5), w = { id: uid(), date: iso(new Date(v.start)), type: 'gym', min: Math.max(1, Math.min(1440, Math.round((end - v.start) / 6e4))), sets }; s.workouts.push(w); return w;
}
export const minutes = (s, from, to) => s.workouts.reduce((n, w) => n + (w.date >= from && w.date <= to ? w.min || 0 : 0), 0);
export const pace = (w) => (w.km && w.min ? w.min / w.km : null);
export const paceText = (p) => { const t = Math.round(p * 60); return `${Math.floor(t / 60)}:${p2(t % 60)} мин/км`; };
export function records(s) {
  const ex = {}, out = {};
  for (const w of [...s.workouts].sort((a, b) => a.date.localeCompare(b.date))) {
    for (const x of w.sets || []) { const k = x.ex.toLowerCase(), b = ex[k]; if (!b || x.kg > b.kg || (x.kg === b.kg && x.reps > b.reps)) ex[k] = { name: x.ex, kg: x.kg, reps: x.reps, date: w.date }; }
    if (w.km) {
      const r = (out[w.type] ||= {});
      if (!r.far || w.km > r.far.km) r.far = { km: w.km, date: w.date };
      const p = pace(w); if (p && w.km >= 1 && (!r.fast || p < r.fast.pace)) r.fast = { pace: p, km: w.km, date: w.date };
    }
  }
  return { lifts: Object.values(ex).sort((a, b) => b.date.localeCompare(a.date)), dist: out };
}
// История каждого упражнения: одна точка на тренировку, вес лучшего подхода и общий объём
export function lifts(s) {
  const m = {};
  for (const w of [...s.workouts].sort((a, b) => a.date.localeCompare(b.date))) for (const x of w.sets || []) {
    const o = (m[x.ex.toLowerCase()] ||= { key: x.ex.toLowerCase(), list: [] }); o.name = x.ex; let p = o.list.at(-1);
    if (p?.id !== w.id) o.list.push(p = { id: w.id, date: w.date, kg: -1, reps: 0, vol: 0 });
    if (x.kg > p.kg || (x.kg === p.kg && x.reps > p.reps)) { p.kg = x.kg; p.reps = x.reps; } p.vol += x.kg * x.reps * x.n;
  }
  return Object.values(m).sort((a, b) => b.list.at(-1).date.localeCompare(a.list.at(-1).date));
}
// Цель по весу работает в обе стороны: и сбросить, и набрать
export function kgState(s) {
  const g = s.kgGoal, all = s.body.filter((x) => x.kg), last = all.at(-1)?.kg; if (!g || !last) return null;
  const start = g.start ?? (all.find((x) => !g.date || x.date >= g.date) || all.at(-1)).kg, way = start - g.kg, ok = way > 0 ? last <= g.kg : way < 0 ? last >= g.kg : last === g.kg;
  return { left: Math.round(Math.abs(last - g.kg) * 10) / 10, ok, share: ok ? 1 : way ? Math.max(0, Math.min(1, (start - last) / way)) : 0 };
}
// Связи: сравниваем дни «с» и «без». Нужны хотя бы 5 дней с каждой стороны и заметная разница.
export function links(s, today, days = 90) {
  const from = addDays(today, -days), sport = new Set(s.workouts.map((w) => w.date)), out = [];
  const ds = Object.keys(s.health).filter((d) => d >= from && d <= today);
  for (const [by, has, known] of [['sport', (d) => sport.has(d), () => true], ['water', (d) => s.health[d].water >= s.waterNorm, (d) => s.health[d].water]]) for (const key of ['mood', 'energy']) {
    const a = [], b = []; for (const d of ds) { const v = s.health[d][key]; if (v && known(d)) (has(d) ? a : b).push(v); }
    if (a.length < 5 || b.length < 5) continue;
    const avg = (x) => x.reduce((p, c) => p + c, 0) / x.length, w = avg(a), o = avg(b);
    if (Math.abs(w - o) >= .3) out.push({ by, key, with: w, without: o, n: a.length + b.length });
  }
  return out;
}

// ---------- самочувствие и анализы ----------
// Что беспокоит чаще: дни и средняя сила за период
export function painStats(s, from, to) {
  const m = {}; for (const x of s.pains) if (x.date >= from && x.date <= to) { const o = (m[x.what.toLowerCase()] ||= { what: x.what, days: new Set(), sum: 0, n: 0, last: '' }); o.days.add(x.date); o.sum += x.level; o.n++; if (x.date > o.last) { o.last = x.date; o.what = x.what; } }
  return Object.values(m).map((o) => ({ what: o.what, days: o.days.size, level: o.sum / o.n, last: o.last })).sort((a, b) => b.days - a.days || b.last.localeCompare(a.last));
}
export const labState = (x) => (x.lo !== undefined && x.value < x.lo ? 'low' : x.hi !== undefined && x.value > x.hi ? 'high' : x.lo !== undefined || x.hi !== undefined ? 'ok' : null);
// Каждый показатель анализов со всей историей, даже если названия анализов разные
export function markers(s) {
  const m = {}; for (const l of [...s.labs].sort((a, b) => a.date.localeCompare(b.date))) for (const v of l.vals) (m[v.name.toLowerCase()] ||= { key: v.name.toLowerCase(), list: [] }).list.push({ ...v, date: l.date, lab: l.id });
  return Object.values(m).map((o) => ({ ...o, name: o.list.at(-1).name, last: o.list.at(-1), state: labState(o.list.at(-1)) })).sort((a, b) => b.last.date.localeCompare(a.last.date) || a.name.localeCompare(b.name));
}

// ---------- копия ----------
export const hasData = (s) => ['tasks', 'ideas', 'expenses', 'incomes', 'debts', 'payments', 'habits', 'goals', 'workouts', 'body', 'shots', 'subjects', 'shifts', 'meals', 'plans', 'pains', 'labs'].some((k) => s[k].length) || !!(Object.keys(s.health).length || Object.keys(s.diary).length);
export const backupDue = (s, today) => hasData(s) && addDays(s.lastBackup || s.started || today, 7) <= today;
