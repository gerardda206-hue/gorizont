// Здоровье: самочувствие, что болит, анализы и связи. Спорт, еда и тело живут в sport.js.
import * as L from './logic.js';
import { h, icon } from './dom.js';
import { app, st, commit, openSheet, formSheet, form, field, text, decimal, date, pick, chips, segs, primary, quiet, add, card, stepper, remover, delRow, drop, SWIPE, upsert, number, comma, cap, rel, dmy, one, nDays, plural, photo, takePhoto, viewPhoto } from './ui.js';
import { daysChart, lineChart } from './charts.js';
let cur = null, seg = 'day';
export const reset = () => { cur = null; seg = 'day'; };
const T = { tint: 'health' };

// ---------- отметки дня ----------
const put = (s, d, k, v) => { const o = (s.health[d] ||= {}); if (!v) delete o[k]; else o[k] = v; if (!Object.keys(o).length) delete s.health[d]; };
const setH = (d, k, v) => commit((s) => put(s, d, k, v));
export const MOODS = ['Тяжело', 'Так себе', 'Нормально', 'Хорошо', 'Отлично'];
const ENERGY = ['На нуле', 'Мало', 'Средне', 'Много', 'Полный заряд'];
// Настроение 1–5 как фаза луны: от тонкого серпа до полной
export function moon(n) { const f = [.12, .3, .52, .78, 1][n - 1], rx = Math.abs(1 - 2 * f) * 10; return h('svg', { viewBox: '0 0 24 24', class: 'moon', 'aria-hidden': 'true' }, h('circle', { cx: 12, cy: 12, r: 10 }), h('path', { d: `M12 2A10 10 0 0 1 12 22A${rx} 10 0 0 ${f < .5 ? 0 : 1} 12 2Z` })); }
const scale = (label, d, key, names, draw) => { const v = st().health[d]?.[key]; return h('div', { class: 'scale' }, h('div', { class: 'row' }, h('h3', null, label), h('span', { class: 'readout' }, v ? names[v - 1] : 'Не отмечено')),
  h('div', { class: 'five', role: 'group', 'aria-label': label }, names.map((n, i) => h('button', { type: 'button', 'aria-label': `${label}: ${n}`, 'aria-pressed': String(v === i + 1), 'data-k': key + i, onclick: () => setH(d, key, v === i + 1 ? null : i + 1) }, draw(i + 1))))); };
export const moodScale = (d) => scale('Настроение', d, 'mood', MOODS, moon);
export const energyScale = (d) => scale('Энергия', d, 'energy', ENERGY, (n) => h('span', { class: 'bolt', style: { '--n': n } }));

// ---------- ощущения и боли ----------
export const editFeel = (d = app.day) => formSheet(`Ощущения, ${rel(d)}`, (s) => form([field('Как самочувствие, своими словами', h('textarea', { name: 'x', rows: 5, maxlength: 5000, value: st().health[d]?.note || '', 'data-focus': true, placeholder: 'Выспался, но к вечеру тянуло спину' }))], (f) => { s.close(); commit((x) => put(x, d, 'note', cap(f.x.trim())), 'Ощущения сохранены'); }), T);
const WHAT = ['Голова', 'Горло', 'Спина', 'Шея', 'Живот', 'Суставы', 'Слабость', 'Температура'], LEVEL = ['Еле заметно', 'Слабо', 'Терпимо', 'Сильно', 'Очень сильно'];
export function editPain(id, d = cur || app.day) {
  const o = st().pains.find((x) => x.id === id) || {}, mine = [...new Set([...st().pains].reverse().map((x) => x.what))].filter((x) => !WHAT.some((y) => y.toLowerCase() === x.toLowerCase())).slice(0, 6), list = [...WHAT, ...mine];
  formSheet(id ? 'Что беспокоит' : 'Что беспокоит?', (s) => {
    const own = h('div', { class: 'body' }), known = !o.what || list.includes(o.what), what = pick('Что беспокоит', [...list.map((x) => [x, x]), ['+', 'Другое']], known ? o.what : '+', (v) => draw(v)), level = pick('Сила', LEVEL.map((x, i) => [i + 1, x]), o.level || 2);
    const draw = (v) => own.replaceChildren(...(v === '+' ? [field('Своими словами', text('own', known ? '' : o.what, { maxlength: 60, placeholder: 'Например, колено' }))] : [])); draw(what.value);
    return [form([what, own, h('div', { class: 'field' }, h('span', null, 'Насколько сильно'), level), field('Заметка (можно пропустить)', h('textarea', { name: 'note', rows: 2, maxlength: 1000, value: o.note || '', placeholder: 'После чего началось, что помогло' })), field('Дата', date('date', o.date || d, { max: app.day }))], (f) => {
      const w = what.value === '+' ? (f.own || '').trim() : what.value; if (!w) return 'Выбери или напиши, что беспокоит.'; if (!L.isDay(f.date) || f.date > app.day) return 'Выбери сегодняшнюю или прошедшую дату.';
      const r = { id: id || L.uid(), date: f.date, what: cap(w), level: level.value }; if (f.note.trim()) r.note = f.note.trim(); s.close(); commit((x) => upsert(x.pains, r), 'Записано');
    }), id && remover(s, 'Удалить запись', 'pains', id, 'Запись удалена')];
  }, T);
}
const strength = (n) => h('span', { class: 'week', role: 'img', 'aria-label': `Сила ${one(n)} из 5` }, [1, 2, 3, 4, 5].map((i) => h('i', { class: i <= Math.round(n) ? 'on' : '' })));
const painRow = (x, day) => delRow(x.what, drop('pains', x.id, 'Запись удалена'), [h('button', { class: 'text', onclick: () => editPain(x.id) }, x.what, h('small', null, [day && cap(rel(x.date)), LEVEL[x.level - 1], x.note].filter(Boolean).join('. '))), strength(x.level)], true, x.id);
const painLog = (what) => openSheet(what, () => { const a = st().pains.filter((x) => x.what.toLowerCase() === what.toLowerCase()).sort((x, y) => y.date.localeCompare(x.date)); return a.length ? [h('p', { class: 'hint' }, SWIPE), h('ul', null, a.map((x) => painRow(x, true)))] : h('p', { class: 'big-empty' }, 'Записей больше нет.'); }, T);

// ---------- анализы ----------
const STATE = { ok: ['ok', 'В норме'], low: ['behind', 'Ниже нормы'], high: ['behind', 'Выше нормы'] };
const norm = (x) => (x.lo !== undefined && x.hi !== undefined ? `норма ${one(x.lo, 2)}–${one(x.hi, 2)}` : x.lo !== undefined ? `норма от ${one(x.lo, 2)}` : x.hi !== undefined ? `норма до ${one(x.hi, 2)}` : ''), valText = (x) => `${one(x.value, 2)}${x.unit ? ' ' + x.unit : ''}`;
const stateLine = (x) => { const k = L.labState(x); return h('small', { class: 'pace ' + (k ? STATE[k][0] : '') }, [k && STATE[k][1], norm(x)].filter(Boolean).map((t, i) => (i ? t : cap(t))).join(', ') || 'Норма не указана'); };
export function editLab(id) {
  const o = st().labs.find((x) => x.id === id) || { vals: [{}] }; let shot = o.photo || null;
  formSheet(id ? 'Анализ' : 'Новый анализ', (s) => {
    const known = L.markers(st()), rows = h('div', { class: 'sets' }), pic = h('div', { class: 'body' });
    const row = (x = {}) => {
      const f = { value: decimal('value', x.value, { placeholder: '12,5' }), unit: text('unit', x.unit, { maxlength: 20, placeholder: 'г/л' }), lo: decimal('lo', x.lo, { placeholder: '–' }), hi: decimal('hi', x.hi, { placeholder: '–' }) };
      const name = text('vname', x.name, { maxlength: 60, placeholder: 'Показатель, например железо', 'aria-label': 'Показатель', list: 'markers', oninput: () => { const m = known.find((y) => y.key === name.value.trim().toLowerCase())?.last; if (m) { f.unit.value ||= m.unit || ''; f.lo.value ||= comma(m.lo); f.hi.value ||= comma(m.hi); } } });
      const li = h('div', { class: 'set' }, h('div', { class: 'row' }, name, h('button', { type: 'button', class: 'round', 'aria-label': 'Убрать показатель', onclick: () => li.remove() }, icon('close'))), h('div', { class: 'quad' }, field('Значение', f.value), field('Единица', f.unit), field('Норма от', f.lo), field('до', f.hi))); return li;
    };
    const draw = () => pic.replaceChildren(...(shot ? [photo(shot, 'Бланк анализа', { cls: 'sheetpic' })] : []), quiet(shot ? 'Сменить фото' : 'Добавить фото бланка', () => takePhoto((p) => { shot = p; draw(); })));
    (o.vals.length ? o.vals : [{}]).forEach((x) => rows.append(row(x))); draw();
    return [form([field('Название', text('name', o.name, { maxlength: 100, 'data-focus': !id, placeholder: 'Общий анализ крови' })), field('Дата', date('date', o.date || app.day, { max: app.day })), rows, add('Ещё показатель', () => { rows.append(row()); rows.lastChild.querySelector('input').focus(); }), pic, field('Заметка (можно пропустить)', text('note', o.note, { maxlength: 1000 })), h('datalist', { id: 'markers' }, known.map((x) => h('option', { value: x.name })))], (f) => {
      if (!f.name.trim()) return 'Напиши название анализа.'; if (!L.isDay(f.date) || f.date > app.day) return 'Выбери сегодняшнюю или прошедшую дату.'; const vals = [];
      for (const r of rows.children) { const g = (n) => r.querySelector(`[name=${n}]`).value.trim(), n = g('vname'); if (!n && !g('value')) continue; const x = { name: cap(n), value: number(g('value')) }; if (!n) return 'Напиши название показателя.'; if (x.value === null) return `Проверь значение: ${n}.`; if (g('unit')) x.unit = g('unit'); for (const k of ['lo', 'hi']) if (g(k)) { x[k] = number(g(k)); if (x[k] === null) return `Проверь норму: ${n}.`; } if (x.lo > x.hi) return `Проверь норму: ${n}.`; vals.push(x); }
      if (!vals.length && !shot) return 'Добавь хотя бы один показатель или фото бланка.'; const r = { id: id || L.uid(), date: f.date, name: cap(f.name.trim()), vals }; if (shot) r.photo = shot; if (f.note.trim()) r.note = f.note.trim();
      s.close(); commit((d) => upsert(d.labs, r), 'Анализ сохранён');
    }), id && remover(s, 'Удалить анализ', 'labs', id, 'Анализ удалён')];
  }, T);
}
export const openLab = (id) => { const o0 = st().labs.find((x) => x.id === id); if (o0) openSheet(o0.name, () => { const o = st().labs.find((x) => x.id === id); return o ? [h('p', { class: 'hint' }, [cap(rel(o.date)), o.note].filter(Boolean).join('. ')), o.vals.length > 0 && h('ul', null, o.vals.map((x) => h('li', { class: 'line' }, h('span', { class: 'text' }, x.name, stateLine(x)), h('b', null, valText(x))))), o.photo && h('button', { 'aria-label': 'Открыть фото бланка', onclick: () => viewPhoto(o.photo, o.name) }, photo(o.photo, 'Фото бланка', { full: true, cls: 'big' })), quiet('Изменить', () => editLab(id))] : h('p', { class: 'big-empty' }, 'Анализ удалён.'); }, T); };
const openMarker = (key) => openSheet(L.markers(st()).find((x) => x.key === key).name, () => { const m = L.markers(st()).find((x) => x.key === key); if (!m) return h('p', { class: 'big-empty' }, 'Записей больше нет.'); const same = m.list.filter((x) => (x.unit || '') === (m.last.unit || ''));
  return [h('div', null, h('p', { class: 'num' }, one(m.last.value, 2), h('i', null, m.last.unit ? ' ' + m.last.unit : '')), stateLine(m.last)), same.length > 1 ? lineChart({ title: m.name, pts: same.map((x) => ({ d: x.date, v: x.value })), say: (v) => `${one(v, 2)}${m.last.unit ? ' ' + m.last.unit : ''}`, band: [m.last.lo, m.last.hi], enter: true }) : h('p', { class: 'hint' }, 'График появится после второго анализа.'),
    h('ul', null, [...m.list].reverse().map((x) => h('li', { class: 'line' }, h('button', { class: 'text', onclick: () => openLab(x.lab) }, valText(x), h('small', null, cap(rel(x.date)))))))]; }, T);

// ---------- экран ----------
function dayTab() {
  const s = st(), d = cur, note = s.health[d]?.note, a = s.pains.filter((x) => x.date === d), turn = (n) => { cur = L.addDays(d, n); app.side = n; app.enter = 'soft'; app.render(); };
  return [card(null, stepper(cap(rel(d)), () => turn(-1), () => turn(1), 'h', d >= app.day), moodScale(d), energyScale(d)),
    card('Ощущения', note ? h('button', { class: 'prose', onclick: () => editFeel(d) }, note) : h('p', { class: 'hint' }, 'Пара слов о том, как себя чувствуешь.'), !note && add('Записать', () => editFeel(d))),
    card('Что беспокоит', a.length ? h('ul', null, a.map((x) => painRow(x))) : h('p', { class: 'hint' }, d === app.day ? 'Если что-то болит, отметь. Потом будет видно, как часто это бывает.' : 'В этот день ничего не отмечено.'), add(a.length ? 'Ещё' : 'Отметить', () => editPain(null, d)))];
}
function labsTab() {
  const m = L.markers(st()), labs = [...st().labs].sort((a, b) => b.date.localeCompare(a.date));
  return [card('Показатели', m.length ? h('ul', null, m.map((x) => h('li', { class: 'line' }, h('button', { class: 'text go', onclick: () => openMarker(x.key) }, h('span', null, x.name, stateLine(x.last)), h('b', null, valText(x.last)), icon('right'))))) : h('p', { class: 'hint' }, 'Перепиши числа с бланка вместе с нормой, и будет видно, что вышло за неё и как меняется со временем. Можно просто добавить фото бланка.')),
    primary('Добавить анализ', { onclick: () => editLab() }),
    labs.length > 0 && card('Сданные анализы', h('ul', null, labs.map((o) => delRow(o.name, drop('labs', o.id, 'Анализ удалён'), h('button', { class: 'text', onclick: () => openLab(o.id) }, o.name, h('small', null, [cap(rel(o.date)), o.vals.length && `${o.vals.length} ${plural(o.vals.length, 'показатель', 'показателя', 'показателей')}`, o.photo && 'фото'].filter(Boolean).join(', '))), true, o.id)))),
    m.length > 0 && h('p', { class: 'hint inset' }, 'Приложение только сравнивает числа с нормой из бланка. Что они значат, лучше спросить у врача.')];
}
function chartsTab() {
  const s = st(), day = app.day, days = [...Array(14)].map((_, i) => L.addDays(day, i - 13)), enter = app.enter, worst = Object.fromEntries(days.map((d) => [d, Math.max(0, ...s.pains.filter((x) => x.date === d).map((x) => x.level)) || null]));
  const vals = (k) => days.map((x) => (k === 'pain' ? worst[x] : s.health[x]?.[k] ?? null)), avg = (k) => { const v = vals(k).filter((x) => x !== null); return v.length ? `В среднем ${one(v.reduce((a, b) => a + b, 0) / v.length)} из 5` : 'Пока нет данных'; };
  const ch = (title, k, kind, f, summary) => daysChart({ title, days, values: vals(k), kind, max: 5, enter, summary, ticks: days.map((x, i) => (i === 0 || i === 13 ? dmy(x) : '')), text: (i) => `${cap(rel(days[i]))}: ${vals(k)[i] === null ? 'нет записи' : f(vals(k)[i])}` });
  const link = L.links(s, day), ache = L.painStats(s, L.addDays(day, -89), day), n = days.filter((d) => worst[d]).length;
  return [card('Две недели', ch('Настроение', 'mood', 'dots', (v) => MOODS[v - 1].toLowerCase(), avg('mood')), ch('Энергия', 'energy', 'dots', (v) => ENERGY[v - 1].toLowerCase(), avg('energy')), n > 0 && ch('Боли', 'pain', 'bars', (v) => LEVEL[v - 1].toLowerCase(), nDays(n))),
    ache.length > 0 && card('Что беспокоило за 90 дней', h('ul', null, ache.map((x) => h('li', { class: 'line' }, h('button', { class: 'text go', onclick: () => painLog(x.what) }, h('span', null, x.what, h('small', null, `${nDays(x.days)}, последний раз ${rel(x.last)}`)), strength(x.level), icon('right')))))),
    card('Совпадения', link.length ? [h('ul', { class: 'links' }, link.map((x) => h('li', null, h('p', null, `${x.by === 'sport' ? 'В дни с тренировкой' : 'В дни, когда воды хватает,'} ${x.key === 'mood' ? 'настроение' : 'энергия'} ${x.with > x.without ? 'выше' : 'ниже'}: ${one(x.with)} против ${one(x.without)}`), h('small', null, `По ${x.n} ${plural(x.n, 'дню', 'дням', 'дням')}`)))), h('p', { class: 'hint' }, 'Это совпадение, а не доказанная причина: на самочувствие влияет многое другое.')] : h('p', { class: 'hint' }, 'Когда наберётся достаточно дней с отметками, здесь появится, как движение и вода совпадают с настроением и энергией.'))];
}
export function view() {
  cur ||= app.day; const opts = [['day', 'День'], ['labs', 'Анализы'], ['charts', 'Графики']];
  return [segs('Здоровье', opts, seg, (v) => { seg = v; app.enter = 'soft'; app.render(); }), { day: dayTab, labs: labsTab, charts: chartsTab }[seg]()];
}
