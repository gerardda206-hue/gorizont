// Чистая логика без экрана и без хранилища: даты, разбор фраз, правила переноса, подсчёты.
export const CATS = [
  ['food', 'Еда'], ['home', 'Жильё и счета'], ['transport', 'Транспорт'], ['fun', 'Личное и отдых'],
];
export const MAX_HABITS = 3;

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
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const lines = (t) => t.split(/\n+/).map((x) => x.trim()).filter(Boolean);
export const plural = (n, one, few, many) => {
  const a = Math.abs(n) % 100, b = a % 10;
  return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many;
};

// ---------- состояние ----------
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const empty = () => ({
  v: 1, tasks: [], ideas: [], expenses: [], limit: null, goal: null, debts: [], payments: [],
  habits: [], health: {}, evenings: [], lastBackup: null, started: null,
});

const str = (x, max = 500) => (typeof x === 'string' ? x.slice(0, max) : '');
const int = (x, lo, hi) => (Number.isInteger(x) && x >= lo && x <= hi ? x : null);
const list = (x, f) => (Array.isArray(x) ? x.map((o) => (o && typeof o === 'object' ? f(o) : null)).filter(Boolean) : []);
const day = (x) => (isDay(x) ? x : null);
const id = (o) => str(o.id, 40) || uid();
const CENTS = 1e10;
// Приводит любые данные (в том числе из файла копии) к известной форме; лишнее и битое отбрасывает.
export function normalize(raw) {
  if (!raw || typeof raw !== 'object' || raw.v !== 1 || !Array.isArray(raw.tasks)) return null;
  const s = empty();
  s.tasks = list(raw.tasks, (o) => str(o.text) && { id: id(o), text: str(o.text), day: day(o.day), done: day(o.done) });
  s.ideas = list(raw.ideas, (o) => str(o.text, 5000) && { id: id(o), text: str(o.text, 5000), at: day(o.at) });
  s.expenses = list(raw.expenses, (o) => int(o.amount, 1, CENTS) && day(o.date) && {
    id: id(o), amount: o.amount, date: o.date, note: str(o.note), cat: CATS.some(([k]) => k === o.cat) ? o.cat : 'fun' });
  s.limit = int(raw.limit, 1, CENTS);
  const g = raw.goal;
  if (g && str(g.name) && int(g.target, 1, CENTS)) s.goal = { name: str(g.name), target: g.target, saved: int(g.saved, 0, CENTS) ?? 0, due: day(g.due) };
  s.debts = list(raw.debts, (o) => str(o.who) && int(o.amount, 1, CENTS) && { id: id(o), who: str(o.who), amount: o.amount, mine: !!o.mine });
  s.payments = list(raw.payments, (o) => str(o.name) && int(o.amount, 1, CENTS) && day(o.date) && {
    id: id(o), name: str(o.name), amount: o.amount, date: o.date, anchor: int(o.anchor, 1, 31) ?? +o.date.slice(8), monthly: !!o.monthly });
  s.habits = list(raw.habits, (o) => str(o.name) && { id: id(o), name: str(o.name), days: Array.isArray(o.days) ? o.days.filter(isDay) : [] }).slice(0, MAX_HABITS);
  for (const [k, o] of Object.entries(raw.health && typeof raw.health === 'object' ? raw.health : {})) {
    if (!isDay(k) || !o || typeof o !== 'object') continue;
    const r = { sport: int(o.sport, 0, 1440), water: int(o.water, 0, 30), food: int(o.food, 1, 3), mood: int(o.mood, 1, 5), energy: int(o.energy, 1, 5) };
    for (const f in r) if (r[f] === null) delete r[f];
    if (Object.keys(r).length) s.health[k] = r;
  }
  s.evenings = Array.isArray(raw.evenings) ? raw.evenings.filter(isDay) : [];
  s.lastBackup = day(raw.lastBackup);
  s.started = day(raw.started);
  return s;
}

// ---------- дела ----------
// Внутри недели невыполненное само переходит на сегодня. То, что осталось с прошлых недель, ждёт решения (stale).
export function roll(s, today) {
  let n = 0;
  for (const t of s.tasks) if (!t.done && t.day && t.day < today && monday(t.day) === monday(today)) { t.day = today; n++; }
  return n;
}
export const stale = (s, today) => s.tasks.filter((t) => !t.done && t.day && t.day < monday(today));
// Выполненное показываем в тот день, когда сделано
export const tasksOn = (s, d) => s.tasks.filter((t) => (t.done ? t.done === d : t.day === d)).sort((a, b) => !!a.done - !!b.done);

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
    cats: CATS.map(([k, name]) => ({ k, name, amount: sum(ex.filter((e) => e.cat === k)) })).sort((a, b) => b.amount - a.amount),
  };
}
export function pay(s, pid, today) {
  const p = s.payments.find((x) => x.id === pid);
  if (!p) return;
  s.expenses.push({ id: uid(), amount: p.amount, cat: 'home', note: p.name, date: today });
  if (p.monthly) p.date = nextMonth(p.date, p.anchor);
  else s.payments = s.payments.filter((x) => x !== p);
}

// ---------- копия ----------
export const hasData = (s) => !!(s.tasks.length || s.ideas.length || s.expenses.length || s.debts.length || s.payments.length || s.habits.length || s.goal || Object.keys(s.health).length);
export const backupDue = (s, today) => hasData(s) && addDays(s.lastBackup || s.started || today, 7) <= today;
