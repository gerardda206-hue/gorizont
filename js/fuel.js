// Еда, расход энергии и прогноз веса. Чистые подсчёты: без экрана, без интернета и без ИИ.
import { addDays, monday, daysTo, cap, uid } from './logic.js';
export const PER_KG = 7700; // столько ккал примерно в килограмме веса
export const FLOOR = 1200; // меньше в день приложение никогда не предлагает
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null), r10 = (v) => Math.round(v / 10) * 10;

// ---------- разбор фразы: «борщ 350», «гречка 520 ккал белок 30 жиры 12 углеводы 60», «кбжу 520 30 12 60», «520/30/12/60» ----------
const N = String.raw`(\d+(?:[.,]\d+)?)`, G = String.raw`(?:\s*г(?:рамм\p{L}*|р)?(?!\p{L})\.?)?`;
const MACRO = { p: String.raw`бел(?:ок|к\p{L}*)|б`, f: String.raw`жир\p{L}*|ж`, c: String.raw`угл\p{L}*|у` };
const num = (t) => Math.round(parseFloat(t.replace(',', '.')) * 10) / 10;
export function parseMeal(line) {
  let t = ` ${line.trim()} `, m; const o = {}, cut = (x) => { t = t.slice(0, x.index) + ' ' + t.slice(x.index + x[0].length); };
  if ((m = t.match(new RegExp(String.raw`(?:кбжу\s*[:–-]?\s*)${N}[\s,;/]+${N}[\s,;/]+${N}[\s,;/]+${N}`, 'iu'))) || (m = t.match(new RegExp(String.raw`${N}\s*/\s*${N}\s*/\s*${N}\s*/\s*${N}`)))) { o.kcal = num(m[1]); o.p = num(m[2]); o.f = num(m[3]); o.c = num(m[4]); cut(m); }
  else {
    if ((m = t.match(/(\d{1,2}[ \u00a0]\d{3}|\d+(?:[.,]\d+)?)\s*(?:ккал|килокалор|калор|кал(?!\p{L}))\p{L}*\.?/iu))) { o.kcal = num(m[1].replace(/[ \u00a0]/g, '')); cut(m); }
    for (const k in MACRO) if ((m = t.match(new RegExp(String.raw`(?<!\p{L})(?:${MACRO[k]})\s*[:–-]?\s*${N}${G}`, 'iu'))) || (m = t.match(new RegExp(String.raw`(?<![\d.,])${N}\s*(?:г(?:рамм\p{L}*|р)?\.?\s*)?(?:${MACRO[k]})(?!\p{L})`, 'iu')))) { o[k] = num(m[1]); cut(m); }
    if (!o.kcal && (m = [...t.matchAll(/(?<![\d.,])\d+(?:[.,]\d+)?(?![\d.,]*\d)(?!\s*(?:г|гр|кг|мл|л|шт|%|грамм\p{L}*|штук\p{L}*|литр\p{L}*)(?!\p{L}))/giu)].pop()) && num(m[0]) >= fromMacros(o) * .5) { o.kcal = num(m[0]); cut(m); }
  }
  if (!o.kcal) o.kcal = fromMacros(o); o.kcal = Math.round(o.kcal);
  if (!o.kcal || o.kcal > 20000) return null;
  const note = cap(t.replace(/\s+/g, ' ').replace(/^[\s,.;:–-]+|[\s,;:–-]+$/g, '')).slice(0, 200);
  return { ...o, ...(note && { note }) };
}
export const fromMacros = (o) => Math.round((o.p || 0) * 4 + (o.f || 0) * 9 + (o.c || 0) * 4);

// ---------- еда по граммам ----------
// Примерные значения на 100 г готового продукта: ккал, белки, жиры, углеводы
export const FOODS = [['Гречка, варёная', 110, 4.2, 1.1, 21], ['Рис, варёный', 130, 2.7, .3, 28], ['Овсянка, на воде', 88, 3, 1.7, 15], ['Макароны, варёные', 140, 5, 1.1, 27], ['Картофель, варёный', 82, 2, .4, 17], ['Хлеб белый', 262, 8, 3, 50], ['Хлеб ржаной', 200, 6.5, 1.2, 41],
  ['Куриная грудка', 165, 31, 3.6, 0], ['Индейка, филе', 147, 30, 2.1, 0], ['Говядина, тушёная', 221, 26, 13, 0], ['Свинина, запечённая', 257, 26, 17, 0], ['Лосось', 206, 22, 12, 0], ['Треска', 105, 23, .9, 0], ['Тунец, в своём соку', 116, 26, 1, 0], ['Сосиски', 260, 11, 24, 2], ['Пельмени', 272, 12, 12, 29],
  ['Яйцо', 155, 13, 11, 1], ['Творог 5%', 121, 17, 5, 1.8], ['Творог обезжиренный', 71, 16.5, 0, 1.3], ['Сыр твёрдый', 355, 25, 28, 0], ['Молоко 2,5%', 52, 2.8, 2.5, 4.7], ['Кефир 2,5%', 53, 2.9, 2.5, 4], ['Йогурт натуральный', 60, 4, 2.5, 5], ['Масло сливочное', 748, .5, 82.5, .8], ['Масло растительное', 884, 0, 100, 0],
  ['Банан', 89, 1.1, .3, 23], ['Яблоко', 52, .3, .2, 14], ['Апельсин', 47, .9, .1, 12], ['Виноград', 69, .7, .2, 18], ['Огурец', 15, .7, .1, 3.6], ['Помидор', 18, .9, .2, 3.9], ['Капуста', 25, 1.3, .1, 5.8], ['Морковь', 41, .9, .2, 9.6], ['Авокадо', 160, 2, 15, 9],
  ['Миндаль', 579, 21, 50, 22], ['Арахис', 567, 26, 49, 16], ['Шоколад молочный', 535, 7.6, 30, 59], ['Мёд', 304, .3, 0, 82], ['Сахар', 399, 0, 0, 99.8], ['Протеин, порошок', 386, 75, 6, 8]].map(([name, kcal, p, f, c]) => ({ name, kcal, p, f, c }));
const low = (t) => t.toLowerCase().replace(/ё/g, 'е'), words = (t) => low(t).split(/[^\p{L}]+/u).filter((x) => x.length > 2);
// Свои продукты первыми, недавние выше. Готовый список дополняет, повторов нет.
export function foodList(s, q = '') { const own = new Set(s.foods.map((x) => low(x.name))), t = low(q.trim()); return [...s.foods, ...FOODS.filter((x) => !own.has(low(x.name)))].filter((x) => !t || low(x.name).includes(t)); }
export function portion(x, g) { const o = { kcal: Math.max(1, Math.round(x.kcal * g / 100)) }; for (const k of ['p', 'f', 'c']) if (x[k] !== undefined) o[k] = Math.round(x[k] * g / 10) / 10; return o; }
export const foodNote = (x, g) => `${x.name.split(',')[0]}, ${String(g).replace('.', ',')} г`;
// «гречка 150 г», «200 грамм куриной грудки»: узнаём, только если все слова подошли к одному продукту
const stem = (w) => w.slice(0, Math.max(3, w.length - (w.length > 6 ? 3 : w.length > 4 ? 2 : 1))), SKIP = /^(завтрак|обед|ужин|перекус|свар|вар[её]н|отвар|жарен|запеч|туш[её]н|филе|порош|вод|сво|сок)/;
export function byGrams(s, line) {
  const m = line.match(/(?<![\d.,])(\d+(?:[.,]\d+)?)\s*(?:г|гр|грамм\p{L}*)(?!\p{L})\.?/iu); if (!m) return null; const g = num(m[1]), rest = line.slice(0, m.index) + ' ' + line.slice(m.index + m[0].length); if (/\d/.test(rest.replace(/\d+(?:[.,]\d+)?\s*%/g, '')) || !g || g > 5000) return null;
  const said = words(rest).filter((w) => !SKIP.test(w)); if (!said.length) return null; const pct = rest.match(/\d+(?:[.,]\d+)?\s*%/)?.[0].replace(/\s/g, ''), ok = foodList(s).filter((x) => { const need = words(x.name.split(',')[0]).filter((w) => !SKIP.test(w)); return need.length && said.every((w) => need.some((n) => w.startsWith(stem(n)) || (n === 'яйцо' && w === 'яиц'))) && (need.length === 1 || need.some((n) => said.some((w) => w.startsWith(stem(n))))); });
  const x = ok.find((y) => pct && y.name.includes(pct)) || ok.find((y) => words(y.name.split(',')[0]).length === said.length) || ok[0]; return x ? { ...portion(x, g), note: foodNote(x, g) } : null;
}
export const meal = (s, line) => byGrams(s, line) || parseMeal(line);
export function keepFood(s, x, g) { const i = s.foods.findIndex((y) => low(y.name) === low(x.name)), o = { ...x, id: x.id || (i >= 0 ? s.foods[i].id : uid()), ...(g && { g }) }; if (i >= 0) s.foods.splice(i, 1); s.foods.unshift(o); return o; }

// ---------- день и неделя ----------
export const mealsOn = (s, d) => s.meals.filter((x) => x.date === d);
export function eaten(s, d) { const a = mealsOn(s, d), t = (k) => Math.round(a.reduce((n, x) => n + (x[k] || 0), 0)); return { n: a.length, kcal: t('kcal'), p: t('p'), f: t('f'), c: t('c') }; }
// План действует с понедельника своей недели и дальше, пока не поставлен новый
export function planFor(s, d) { const mon = monday(d), k = Object.keys(s.eatPlans).filter((x) => x <= mon).sort().at(-1); return k ? { from: k, ...s.eatPlans[k] } : null; }
// Остаток недели делится на оставшиеся дни. Прошедший день без записей считаем съеденным по норме, иначе он «подарил» бы лишнее.
export function week(s, d, today) {
  const mon = monday(d), plan = planFor(s, d), days = [...Array(7)].map((_, i) => { const x = addDays(mon, i); return { d: x, ...eaten(s, x) }; }), total = days.reduce((n, x) => n + x.kcal, 0), out = { mon, plan, days, total, logged: days.filter((x) => x.n).length };
  if (!plan) return out;
  const per = plan.kcal / 7, guess = days.filter((x) => x.d < today && !x.n).length; out.per = Math.round(per); out.guess = guess; out.left = Math.round(plan.kcal - total - guess * per);
  if (today >= mon && today <= addDays(mon, 6)) {
    const before = days.filter((x) => x.d < today).reduce((n, x) => n + (x.n ? x.kcal : per), 0), n = 7 - daysTo(today, mon), raw = r10((plan.kcal - before) / n), min = Math.min(FLOOR, r10(per));
    out.today = Math.max(min, raw); out.low = raw < min; out.rest = out.today - eaten(s, today).kcal;
  }
  return out;
}
// Частые блюда: повторить одним касанием. Берём последнюю запись с таким же названием.
export function often(s, n = 6) {
  const m = {}; for (const x of [...s.meals].sort((a, b) => a.date.localeCompare(b.date))) if (x.note) { const k = x.note.toLowerCase(), o = (m[k] ||= { n: 0 }); o.n++; o.x = x; }
  return Object.values(m).sort((a, b) => b.n - a.n || b.x.date.localeCompare(a.x.date)).slice(0, n).map((o) => o.x);
}

// ---------- сколько тратится ----------
export const age = (me, today) => (me?.born ? +today.slice(0, 4) - me.born : null);
export const kgNow = (s) => s.body.findLast((x) => x.kg)?.kg ?? null;
export const bmi = (kg, me) => (me?.height ? kg / (me.height / 100) ** 2 : null);
const MET = { gym: 4, run: 8.5, walk: 2.5, home: 3.5, other: 4 }; // прибавка к покою, ккал на кг в час
export const burned = (w, kg) => (w.km && w.type === 'run' ? .95 * kg * w.km : w.km && w.type === 'walk' ? .5 * kg * w.km : (MET[w.type] || 4) * kg * (w.min || 45) / 60);
export const ACT = [1.25, 1.4, 1.55]; // обычный день без тренировок: сижу, хожу, весь день на ногах
// Расчёт по формуле Миффлина: покой, обычный день и тренировки за две недели. Шаги учитываем, если они записаны.
export function formula(s, today) {
  const me = s.me, kg = kgNow(s), a = age(me, today); if (!kg || !me?.height || !a || !me.sex || a < 18) return null;
  const rest = 10 * kg + 6.25 * me.height - 5 * a + (me.sex === 'm' ? 5 : -161), from = addDays(today, -14), n = Math.max(7, Math.min(14, s.started ? daysTo(today, s.started) : 14)), last = s.workouts.filter((w) => w.date >= from && w.date < today);
  const steps = []; for (let i = 1; i <= 14; i++) { const v = s.health[addDays(today, -i)]?.steps; if (v) steps.push(v); }
  const sport = (skip) => last.filter((w) => !skip || (w.type !== 'run' && w.type !== 'walk')).reduce((x, w) => x + burned(w, kg), 0) / n, plain = rest * ACT[me.act ?? 0] + sport(false);
  return Math.round(steps.length >= 5 ? Math.max(plain, rest * 1.2 + avg(steps) * .0004 * kg + sport(true)) : plain);
}

// ---------- прогноз ----------
// Темп по весам: прямая через взвешивания за 28 дней. Нужны 3 замера с разницей хотя бы 10 дней, иначе видна только вода.
export function trend(s, today) {
  const p = s.body.filter((x) => x.kg && x.date <= today && x.date > addDays(today, -29)).map((x) => [daysTo(x.date, today), x.kg]); if (p.length < 3 || p.at(-1)[0] - p[0][0] < 10) return null;
  const mx = avg(p.map((x) => x[0])), my = avg(p.map((x) => x[1])), up = p.reduce((n, [x, y]) => n + (x - mx) * (y - my), 0), dn = p.reduce((n, [x]) => n + (x - mx) ** 2, 0);
  return { week: up / dn * 7, span: p.at(-1)[0] - p[0][0], from: p[0][0], n: p.length };
}
function intake(s, today, back) { const a = []; for (let i = 1; i <= back; i++) { const e = eaten(s, addDays(today, -i)); if (e.n) a.push(e.kcal); } return { n: a.length, kcal: avg(a) }; }
// Настоящий расход виден из еды и весов вместе. Пока таких данных мало, работает формула.
export function spend(s, today) {
  const t = trend(s, today); if (t) { const e = intake(s, today, -t.from); if (e.n >= Math.max(7, -t.from * .6)) { const v = e.kcal - t.week / 7 * PER_KG; if (v > 1000 && v < 6000) return { kcal: Math.round(v), own: true }; } }
  const f = formula(s, today); return f && { kcal: f, own: false };
}
const LESS = 22; // на столько ккал в день меняется расход с каждым килограммом
// Сколько дней до цели при такой еде. Вес замедляется, поэтому считаем день за днём; stop: где он остановится, если до цели не дойдёт.
export function walk(kg, goal, food, out) {
  let w = kg; const dir = Math.sign(goal - kg); for (let i = 1; i <= 1100; i++) { w += (food - out - LESS * (w - kg)) / PER_KG; if (dir * (w - goal) >= 0) return { days: i }; }
  return { stop: Math.round((kg + (food - out) / LESS) * 10) / 10 };
}
export function forecast(s, today) {
  const g = s.kgGoal?.kg, kg = kgNow(s); if (!g || !kg) return null;
  const need = g - kg, dir = Math.sign(need), t = trend(s, today), e = intake(s, today, 14), out = spend(s, today), res = { kg, goal: g, left: Math.round(Math.abs(need) * 10) / 10, weighs: s.body.filter((x) => x.kg && x.date > addDays(today, -29)).length, meals: e.n };
  const pack = (week, extra) => { const o = { week, ...extra }; o.way = Math.abs(week) < .08 ? 'flat' : Math.sign(week) === dir ? 'ok' : 'back'; if (o.way === 'ok' && o.days === undefined && !o.stop) o.days = Math.ceil(Math.abs(need / week) * 7); if (o.way !== 'ok') delete o.days; if (o.days > 1100) delete o.days; o.fast = Math.abs(week) > kg * .01; return o; };
  if (t) res.scale = pack(t.week, { n: t.n });
  if (out && e.n >= 5) res.food = pack((e.kcal - out.kcal) / PER_KG * 7, { in: Math.round(e.kcal), out: out.kcal, own: out.own, ...walk(kg, g, e.kcal, out.kcal) });
  res.main = res.scale || res.food || null; if (res.main?.days) res.date = addDays(today, res.main.days);
  return res;
}
// Варианты калорий на неделю под темп. Слишком низкие не предлагаем вовсе.
export function advice(s, today) {
  const out = spend(s, today), kg = kgNow(s), g = s.kgGoal?.kg, a = age(s.me, today); if (!out || !kg || (a && a < 18)) return [];
  const thin = g && s.me && bmi(g, s.me) < 18.5, list = [[0, 'Держать вес']]; if (g && g < kg && !thin) list.push([-.25, '−0,25 кг'], [-.5, '−0,5 кг'], ...(kg * .01 >= .75 ? [[-.75, '−0,75 кг']] : [])); if (g && g > kg) list.push([.25, '+0,25 кг'], [.5, '+0,5 кг']);
  const floor = s.me?.sex === 'm' ? 1500 : FLOOR; return list.map(([w, name]) => ({ w, name, kcal: r10(out.kcal + w * PER_KG / 7) * 7 })).filter((x) => x.kcal / 7 >= floor);
}
