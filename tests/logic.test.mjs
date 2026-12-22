import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
const eq = assert.deepEqual;

test('разбор расходов', () => {
  const p = (s) => { const r = L.parseExpense(s); return r && [r.amount, r.note, r.cat]; };
  eq(p('кофе 3,50'), [350, 'Кофе', 'food']);
  eq(p('такси 15 евро 50 центов'), [1550, 'Такси', 'transport']);
  eq(p('аренда 1 200 €'), [120000, 'Аренда', 'home']);
  eq(p('аренда 1.200,50'), [120050, 'Аренда', 'home']);
  eq(p('2 кофе 7 евро'), [700, '2 кофе', 'food']);
  eq(p('€12 кино'), [1200, 'Кино', 'fun']);
  eq(p('жвачка 80 центов'), [80, 'Жвачка', 'fun']);
  eq(p('15'), [1500, '', 'fun']);
  eq(p('просто текст'), null);
  eq(p('ноль 0'), null);
});
test('суммы', () => {
  eq(L.parseAmount('1 200,5'), 120050); eq(L.parseAmount('-5'), null); eq(L.parseAmount('abc'), null); eq(L.parseAmount('12 €'), 1200);
});
test('даты', () => {
  eq(L.monday('2026-12-27'), '2026-12-21'); eq(L.monday('2026-12-21'), '2026-12-21');
  eq(L.nextMonth('2027-01-31', 31), '2027-02-28'); eq(L.nextMonth('2027-02-28', 31), '2027-03-31'); eq(L.nextMonth('2026-12-15', 15), '2027-01-15');
  eq(L.isDay('2026-02-30'), false);
});
test('перенос: внутри недели на сегодня, с прошлой недели ждёт решения', () => {
  const s = L.empty();
  s.tasks = [{ id: 'a', text: 'a', day: '2026-12-21', done: null }, { id: 'b', text: 'b', day: '2026-12-18', done: null },
    { id: 'c', text: 'c', day: '2026-12-21', done: '2026-12-21' }, { id: 'd', text: 'd', day: null, done: null }];
  eq(L.roll(s, '2026-12-23'), 1);
  eq(s.tasks[0].day, '2026-12-23');
  eq(L.stale(s, '2026-12-23').map((t) => t.id), ['b']);
  eq(L.tasksOn(s, '2026-12-21').map((t) => t.id), ['c']);
});
test('месяц: остаток, платежи и сумма на день', () => {
  const s = L.empty(); s.limit = 100000;
  s.expenses = [{ id: '1', amount: 30000, cat: 'food', note: '', date: '2026-12-02' }, { id: '2', amount: 99, cat: 'food', note: '', date: '2026-11-30' }];
  s.payments = [{ id: 'p', name: 'Аренда', amount: 20000, date: '2026-12-31', anchor: 31, monthly: true }];
  const m = L.month(s, '2026-12', '2026-12-22');
  eq([m.spent, m.left, m.due, m.daysLeft, m.perDay, m.cum.length], [30000, 70000, 20000, 10, 5000, 22]);
  L.pay(s, 'p', '2026-12-22');
  eq(s.payments[0].date, '2027-01-31'); eq(L.month(s, '2026-12', '2026-12-22').spent, 50000);
});
test('копия: круг туда-обратно и мусор', () => {
  const s = L.empty(); s.tasks.push({ id: 'a', text: 'x', day: '2026-12-22', done: null }); s.health['2026-12-22'] = { mood: 4 };
  eq(L.normalize(JSON.parse(JSON.stringify(s))), s);
  eq(L.normalize({}), null); eq(L.normalize(null), null); eq(L.normalize([]), null);
  const bad = L.normalize({ v: 1, tasks: [null, 5, { text: 7 }], expenses: [{ amount: 'x' }], health: { zzz: {}, '2026-12-22': { mood: 99 } } });
  eq([bad.tasks, bad.expenses, bad.health], [[], [], {}]);
});
test('напоминание о копии через неделю', () => {
  const s = L.empty(); s.started = '2026-12-01'; eq(L.backupDue(s, '2026-12-22'), false);
  s.ideas.push({ id: 'i', text: 'i', at: null }); eq(L.backupDue(s, '2026-12-22'), true);
  s.lastBackup = '2026-12-20'; eq(L.backupDue(s, '2026-12-22'), false);
});
