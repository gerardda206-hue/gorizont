// Каркас: разделы, быстрая запись, вечерний итог, настройки и копия.
import * as L from './logic.js';
import * as S from './store.js';
import { h, icon, calm } from './dom.js';
import { app, st, $, flat, keepFocus, commit, toast, undo, redraw, openSheet, formSheet, form, field, decimal, primary, quiet, number, one, euro, plural, nTasks, rel, dm, wdFull, pick } from './ui.js';
import * as home from './home.js';
import * as tasks from './tasks.js';
import * as money from './money.js';
import * as health from './health.js';
import * as goals from './goals.js';
import * as diary from './diary.js';
import * as study from './study.js';
import * as charts from './graphs.js';
import * as sport from './sport.js';
import { meal } from './fuel.js';
import { flip, ghost, thumbs, reveal } from './motion.js';
import { lock, setup, whenOpen } from './lock.js';
const V = { home, tasks, money, health, sport, goals, diary, study, charts };

// ---------- быстрая запись ----------
export function capture(kind = null) {
  const only = kind === 'expense';
  formSheet(only ? 'Новые расходы' : 'Быстрая запись', (s) => {
    const now = app.day, err = h('p', { class: 'err', role: 'alert' }), note0 = h('p', { class: 'hint' }), other = h('div'); let day = now;
    const area = h('textarea', { rows: 3, 'data-focus': true, 'aria-label': 'Текст записи', maxlength: 5000, placeholder: only ? 'Кофе 3,50\nПродукты 42' : 'Скажи или напиши, что в голове' });
    const need = () => { const x = L.lines(area.value); if (!x.length) { err.textContent = 'Сначала напиши или продиктуй что-нибудь.'; area.focus(); } return x; };
    const cat = only && pick('Категория', [[null, 'Сама'], ...money.catPairs()], null);
    const task = () => {
      const x = need(); if (!x.length) return; const items = x.map((t) => { const r = L.parseEvery(t, day); return { id: L.uid(), text: (r ? r.text : L.cap(t)).slice(0, 500), day: r ? L.firstEvery(r.every, day) : day, done: null, ...(r && { every: r.every }) }; }), one1 = items.length === 1;
      s.close(); commit((d) => d.tasks.push(...items), one1 ? `Дело: ${rel(items[0].day)}${items[0].every ? `, ${L.everyText(items[0].every)}` : ''}` : `${nTasks(items.length)}: ${rel(day)}`, one1 ? 'Изменить' : null, one1 ? () => tasks.edit(items[0].id) : null);
    };
    const idea = () => { if (!need().length) return; s.close(); commit((d) => d.ideas.unshift({ id: L.uid(), text: L.cap(area.value.trim()), at: now }), 'Идея сохранена'); };
    const diaryNote = () => { if (!need().length) return; s.close(); commit((d) => { const o = (d.diary[day] ||= {}); o.text = ((o.text ? o.text + '\n\n' : '') + L.cap(area.value.trim())).slice(0, 20000); }, `Записано в дневник: ${rel(day)}`); };
    const expense = () => {
      const x = need(); if (!x.length) return;
      const good = [], bad = [];
      for (const t of x) { const p = L.expense(st(), t); p ? good.push({ id: L.uid(), date: day, ...p, ...(cat?.value && { cat: cat.value }) }) : bad.push(t); }
      if (good.length) {
        const single = good.length === 1 && !bad.length;
        commit((d) => d.expenses.push(...good), (single ? `${euro(good[0].amount)}, ${money.catName(good[0].cat).toLowerCase()}` : `Расходы: ${good.length} на ${euro(L.sum(good))}`) + (day === now ? '' : `, ${rel(day)}`), single ? 'Изменить' : null, single ? () => money.editExpense(good[0].id) : null);
      }
      if (bad.length) { area.value = bad.join('\n'); err.textContent = 'Не вижу суммы. Допиши её цифрами, например «Кофе 3,50».'; area.focus(); } else s.close();
    };
    const food = () => {
      const x = need(); if (!x.length) return; const good = [], bad = []; for (const t of x) { const p = meal(st(), t); p ? good.push({ id: L.uid(), date: day, ...p }) : bad.push(t); }
      if (good.length) { const sum = good.reduce((n, y) => n + y.kcal, 0).toLocaleString('ru-RU'); commit((d) => d.meals.push(...good), `${good.length > 1 ? `Еда: ${good.length} на` : good[0].note ? `${good[0].note}:` : 'Еда:'} ${sum} ккал${day === now ? '' : `, ${rel(day)}`}`, good.length === 1 && !bad.length ? 'Изменить' : null, good.length === 1 && !bad.length ? () => sport.editMeal(good[0].id) : null); }
      if (bad.length) { area.value = bad.join('\n'); err.textContent = 'Не вижу калорий. Допиши их, например «Обед 650» или «Гречка 150 г». Новый продукт добавляется в «Спорт», «По граммам».'; area.focus(); } else s.close();
    };
    const feel = () => { if (!need().length) return; s.close(); commit((d) => { const o = (d.health[day] ||= {}); o.note = ((o.note ? o.note + '\n' : '') + L.cap(area.value.trim())).slice(0, 5000); }, `Самочувствие записано: ${rel(day)}`); };
    const kinds = [['tasks', 'Дело', task], ['money', 'Расход', expense], ['sport', 'Еда', food], ['health', 'Самочувствие', feel], ['goals', 'Идея', idea], ['diary', 'Дневник', diaryNote]].map(([c, t, f]) => h('button', { type: 'button', class: 'kind t-' + c, onclick: f }, h('i'), t));
    // Записи без текста: одно касание или сразу нужная форма. Набранный текст при этом не теряем
    const form0 = (f) => () => { if (area.value.trim()) { err.textContent = 'Сначала сохрани текст: выбери, что это.'; return; } f(); };
    const quick = [['sport', '+0,25 л', () => sport.setWater(day, .25)], ['sport', '+0,5 л', () => sport.setWater(day, .5)], ['sport', 'КБЖУ', form0(() => sport.editMeal(null, day))], ['sport', 'Тренировка', form0(() => sport.editWorkout(null, day))], ['sport', 'Замер', form0(() => sport.editBody(null, day))], ['health', 'Боль', form0(() => health.editPain(null, day))], ['money', 'Доход', form0(() => money.editIncome(null, day))]].map(([c, t, f]) => h('button', { type: 'button', class: 'chip t-' + c, onclick: f }, h('i'), t));
    const dates = [[L.addDays(now, -1), 'Вчера'], [now, 'Сегодня'], ...(only ? [] : [[L.addDays(now, 1), 'Завтра']]), ['', 'Дата']];
    const sync = () => { const past = day < now, next = day > now; kinds[0].disabled = past; for (const b of [kinds[1], kinds[2], kinds[3], kinds[5], ...quick]) b.disabled = next; err.textContent = '';
      note0.textContent = next ? 'На будущий день можно записать только дело.' : past ? 'За прошлый день можно записать всё, кроме дела.' : only ? 'Каждая новая строка это отдельный расход.' : 'Микрофон есть на клавиатуре. Каждая новая строка это отдельная запись.'; };
    const when = pick('День', dates, now, (v) => { if (v) { day = v; other.replaceChildren(); } else { const inp = h('input', { type: 'date', 'aria-label': 'Дата записи', value: day, max: only ? now : null, onchange: () => { if (L.isDay(inp.value) && !(only && inp.value > now)) { day = inp.value; sync(); } } }); other.replaceChildren(inp); } sync(); });
    when.className = 'when'; sync();
    return [area, when, other, only && field2('Категория', cat), note0, err, only ? primary('Записать расходы', { onclick: expense }) : [h('div', { class: 'kinds' }, kinds), h('section', { class: 'quick' }, h('h3', null, 'Без текста'), h('div', { class: 'chips' }, quick))]];
  });
}
const field2 = (t, x) => h('div', { class: 'field' }, h('span', null, t), x);

// ---------- вечерний итог ----------
export function evening() {
  let draft = '', err = '', eat = '', err2 = '', note = st().diary[app.day]?.text || ''; const day = app.day;
  openSheet('Вечерний итог', (s) => {
    const ex = st().expenses.filter((e) => e.date === day), left = L.tasksOn(st(), day).filter((t) => !t.done);
    const add = () => { const bad = [], good = []; for (const t of L.lines(draft)) { const p = L.expense(st(), t); p ? good.push({ id: L.uid(), date: day, ...p }) : bad.push(t); }
      draft = bad.join('\n'); err = bad.length ? 'Не вижу суммы. Допиши её цифрами.' : good.length ? '' : 'Напиши хотя бы один расход с суммой.'; good.length ? commit((d) => d.expenses.push(...good)) : s.draw(); };
    const fed = st().meals.filter((x) => x.date === day), feed = () => { const bad = [], good = []; for (const t of L.lines(eat)) { const p = meal(st(), t); p ? good.push({ id: L.uid(), date: day, ...p }) : bad.push(t); }
      eat = bad.join('\n'); err2 = bad.length ? 'Не вижу калорий. Допиши их числом.' : good.length ? '' : 'Напиши, например, «Обед 650».'; good.length ? commit((d) => d.meals.push(...good)) : s.draw(); };
    return [h('section', { class: 't-money' }, h('div', { class: 'row' }, h('h3', null, 'Расходы за день'), h('b', null, euro(L.sum(ex)))),
      ex.length > 0 && h('ul', null, ex.map((e) => money.expRow(e, false))),
      h('div', { class: 'inline' }, h('textarea', { rows: 2, value: draft, 'data-k': 'ev', 'aria-label': 'Расходы за день', placeholder: 'Продукты 24\nТакси 9,50', oninput: (e) => { draft = e.target.value; } }), h('button', { class: 'round solid', 'aria-label': 'Добавить расходы', onclick: add }, icon('plus'))), h('p', { class: 'err', role: 'alert' }, err)),
    h('section', { class: 't-sport' }, h('div', { class: 'row' }, h('h3', null, 'Еда за день'), h('b', null, `${fed.reduce((n, x) => n + x.kcal, 0).toLocaleString('ru-RU')} ккал`)),
      h('div', { class: 'inline' }, h('textarea', { rows: 2, value: eat, 'data-k': 'ev2', 'aria-label': 'Еда за день', placeholder: 'Обед 650\nГречка 150 г', oninput: (e) => { eat = e.target.value; } }), h('button', { class: 'round solid', 'aria-label': 'Добавить еду', onclick: feed }, icon('plus'))), h('p', { class: 'err', role: 'alert' }, err2)),
    st().habits.length > 0 && h('section', { class: 't-sport' }, h('h3', null, 'Привычки'), h('ul', null, st().habits.map((x) => sport.habitRow(x, day)))),
    h('section', { class: 't-health' }, health.moodScale(day), health.energyScale(day)),
    h('section', { class: 't-diary' }, h('h3', null, 'Пара слов о дне'), h('textarea', { rows: 3, value: note, 'data-k': 'note', 'aria-label': 'Запись в дневник', maxlength: 20000, placeholder: 'Что запомнилось?', oninput: (e) => { note = e.target.value; } })),
    left.length > 0 && h('p', { class: 'hint' }, L.monday(L.addDays(day, 1)) === L.monday(day) ? `На сегодня осталось ${nTasks(left.length)}. Завтра всё само окажется в новом дне.` : `На этой неделе осталось ${nTasks(left.length)}. Завтра решим, что с этим делать.`),
    primary('Закрыть день', { onclick: () => { s.close(); commit((d) => { if (!d.evenings.includes(day)) d.evenings.push(day); const t = note.trim(), o = d.diary[day] || {}; if (t) o.text = t; else delete o.text; if (Object.keys(o).length) d.diary[day] = o; else delete d.diary[day]; }); toast('День закрыт. Можно отдыхать.'); } })];
  });
}

// ---------- настройки и копия ----------
export async function backup() {
  const { parts, photos, lost } = await S.backupParts(), name = `gorizont-${app.day}.json`, file = new File(parts, name, { type: 'application/json' });
  const done = () => { S.change((d) => { d.lastBackup = app.day; }); redraw(); toast(lost ? `Копия сохранена, но ${lost} фото не прочитались` : photos ? `Копия сохранена вместе с фото: ${photos}` : 'Копия сохранена'); };
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    const share = async () => { try { await navigator.share({ files: [file] }); app.sheet?.close(); done(); return true; } catch (e) { if (e.name === 'AbortError') toast('Копия не сохранена'); return e.name === 'AbortError'; } };
    if (await share()) return;
    return formSheet('Копия готова', () => [h('p', { class: 'hint' }, 'Файл собран. Осталось выбрать, куда его положить.'), primary('Сохранить файл', { onclick: share })]); // большой файл собирался дольше, чем телефон помнит касание
  }
  const url = URL.createObjectURL(file), a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); done();
}
function restore() {
  const inp = h('input', { type: 'file' });
  inp.addEventListener('change', async () => {
    const f = inp.files[0]; if (!f) return; let got = null;
    try { got = await S.readBackup(f); } catch { /* не копия или нет места для фото */ }
    if (!got) return toast('Это не похоже на копию «Горизонта». Выбери файл gorizont-….json.');
    const { data, photos } = got;
    whenOpen(() => formSheet('Восстановить копию?', (s) => [h('p', null, `В файле: ${nTasks(data.tasks.length)}, ${data.ideas.length} ${plural(data.ideas.length, 'идея', 'идеи', 'идей')}, ${data.expenses.length} ${plural(data.expenses.length, 'расход', 'расхода', 'расходов')}, фото: ${photos}.`),
      h('p', { class: 'hint' }, 'Данные из файла заменят всё, что сейчас в приложении.'), primary('Заменить данные', { onclick: () => { s.close(); S.replace(data); for (const k in V) V[k].reset?.(); redraw(); toast('Копия восстановлена', 'Отменить', undo); } }), quiet('Оставить как есть', s.close)]));
  });
  inp.click();
}
const editWater = () => formSheet('Норма воды', (s) => form([field('Литров в день', decimal('v', st().waterNorm, { 'data-focus': true }))], (f) => { const v = number(f.v); if (!v || v < .5 || v > 10) return 'Введи число от 0,5 до 10.'; s.close(); commit((d) => { d.waterNorm = Math.round(v * 100) / 100; }, 'Норма сохранена'); }), { tint: 'sport' });
export function settings() {
  openSheet('Настройки', (s) => [
    h('section', null, h('h3', null, 'Копия данных'), h('p', { class: 'hint' }, `Данные есть только на этом устройстве. ${st().lastBackup ? `Последняя копия: ${rel(st().lastBackup)}.` : 'Копии пока нет.'} В файл входят и фото. Он не зашифрован, храни его в надёжном месте.`),
      h('div', { class: 'two' }, primary('Сохранить', { onclick: backup }), quiet('Восстановить', restore))),
    h('section', null, h('div', { class: 'row' }, h('h3', null, 'Норма воды'), quiet(`${one(st().waterNorm, 2)} л в день`, editWater))),
    h('section', null, h('h3', null, 'Вечернее напоминание'), h('ol', { class: 'hint' }, ['Открой «Напоминания» на iPhone.', 'Создай напоминание «Вечерний итог».', 'Поставь время, например 21:00, и повтор «Ежедневно».'].map((t) => h('li', null, t)))),
    h('section', null, h('h3', null, 'Код'), h('p', { class: 'hint' }, 'Закрывает экран от случайных глаз. Если забудешь код, данные вернутся только из копии.'), quiet('Сменить код', () => { s.close(); lock('change'); }))]);
}

// ---------- разделы ----------
const TABS = [['home', 'Главная'], ['tasks', 'Дела'], null, ['money', 'Деньги'], ['charts', 'Графики']];
let shown = null;
app.go = (v) => {
  if (v === app.view) return scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
  ghost($('view'), $('app'), 0, 'none'); app.view = v; app.enter = true; app.side = 0; V[v].reset?.(); app.render(); scrollTo(0, 0); reveal($('view'), '#view>*,.chart.draw');
  if (v !== 'home') $('view').focus({ preventScroll: true });
};
app.render = () => {
  if (app.locked) return;
  const y = scrollY, v = app.view, e = app.enter, side = e === 'soft' ? app.side : 0;
  const paint = () => keepFocus($('app'), () => {
    if (side && v === shown) ghost($('view'), $('app'), side);
    $('view').className = `t-${v}` + (e === true ? ' enter' : side ? ' soft' : ''); $('view').style.setProperty('--dx', Math.sign(side) * 36 + 'px'); $('view').setAttribute('aria-label', (TABS.find((t) => t?.[0] === v) || home.planets.find((p) => p.id === v) && [0, home.planets.find((p) => p.id === v).name])[1]);
    $('view').replaceChildren(...flat(V[v].view())); [...$('view').children].forEach((x, i) => { x.dataset.f ||= 'v' + (x.querySelector('h2')?.textContent || x.className + i); });
    $('date').textContent = `${wdFull(app.day)}, ${dm(app.day)}`;
    $('tabs').replaceChildren(...TABS.map((t) => (t ? h('button', { 'aria-current': t[0] === v ? 'page' : null, 'data-k': 'tab-' + t[0], onclick: () => app.go(t[0]) }, icon(t[0]), t[1]) : h('button', { class: 'plus', 'aria-label': 'Быстрая запись', 'data-k': 'plus', onclick: () => capture() }, icon('plus')))));
    home.sync(shown); shown = v;
    if (e !== true) scrollTo(0, y);
    app.enter = false; app.side = 0;
  });
  if (e) paint(); else flip($('view'), paint);
  thumbs($('app'), e === true && v !== 'home'); if (e) reveal($('view'), '.chart.draw');
};
app.after = () => charts.celebrate();

// ---------- запуск ----------
S.load(); app.day = S.today(); home.mount();
S.onOtherTab(redraw); S.sweepPhotos();
setup(() => { app.enter = true; S.newDay(); app.day = S.today(); app.render(); charts.celebrate(true); });
lock(S.hasPin() ? 'unlock' : 'create');
document.addEventListener('visibilitychange', () => { if (document.hidden && !app.locked && S.hasPin()) lock('unlock'); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !app.locked && !document.querySelector('dialog[open]') && app.view !== 'home') app.go('home'); });
setInterval(() => { if (app.day !== S.today()) { S.newDay(); app.day = S.today(); redraw(); } }, 30000);
if ('serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) navigator.serviceWorker.register('sw.js');
