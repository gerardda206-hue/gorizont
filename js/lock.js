// Экран кода. Космос виден сквозь него, данные под ним скрыты.
import * as S from './store.js';
import { h, icon, calm } from './dom.js';
import { app, $ } from './ui.js';
let dlgNow = null, onOpen = () => {}, waiting = null;
export const whenOpen = (fn) => (app.locked ? (waiting = fn) : fn());
export const setup = (fn) => { onOpen = fn; };
export function lock(mode) { // unlock | create | change
  dlgNow?.remove();
  let code = '', first = null, busy = false, timer;
  const title = h('h1', { 'aria-live': 'polite' }), sub = h('p', { 'aria-live': 'polite' }), dots = h('div', { class: 'dots', 'aria-hidden': 'true' }, [0, 1, 2, 3].map(() => h('i')));
  const say = (a, b = '') => { title.textContent = a; sub.textContent = b; };
  const paint = () => [...dots.children].forEach((x, i) => x.classList.toggle('on', i < code.length));
  const wait = () => { const n = S.pinWait(); if (n) { say('Слишком много попыток', `Попробуй через ${n} с`); timer = setTimeout(wait, 500); } else say('Введи код'); };
  const finish = () => { clearTimeout(timer); app.locked = false; dlgNow = null; dlg.classList.add('open'); $('app').hidden = false; onOpen(); setTimeout(() => { dlg.close(); dlg.remove(); }, calm() ? 0 : 420); const f = waiting; waiting = null; f?.(); };
  const press = async (k) => {
    if (busy || (mode === 'unlock' && S.pinWait())) return;
    if (k === '<') { code = code.slice(0, -1); return paint(); }
    code += k; paint();
    if (code.length < 4) return;
    busy = true; const c = code;
    if (mode === 'unlock') {
      if (await S.checkPin(c)) return finish();
      shake(); S.pinWait() ? wait() : say('Код не подошёл', 'Попробуй ещё раз');
    } else if (!first) { first = c; await new Promise((r) => setTimeout(r, 180)); say('Повтори код'); }
    else if (first === c) { try { await S.setPin(c); navigator.storage?.persist?.(); return finish(); } catch { first = null; say('Не получилось сохранить код', 'Проверь, что открыт обычный, не приватный режим.'); } }
    else { first = null; shake(); say('Коды не совпали', 'Придумай код ещё раз'); }
    code = ''; paint(); busy = false;
  };
  const shake = () => { dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake'); };
  const forgot = () => { dlg.querySelector('.pad').replaceWith(h('div', { class: 'forgot' }, h('p', null, 'Код нельзя узнать. Можно стереть всё на этом устройстве и начать заново, а потом восстановить данные из файла копии. Без копии они пропадут.'), h('button', { class: 'wipe', onclick: async () => { await S.wipe(); location.reload(); } }, 'Стереть данные и начать заново'), h('button', { onclick: () => lock('unlock') }, 'Назад'))); say('Код не вспомнить?'); dots.hidden = true; };
  const dlg = h('dialog', { class: 'lock', tabindex: -1, 'aria-label': 'Вход' }, h('div', { class: 'inner' }, h('div', { class: 'eclipse', 'aria-hidden': 'true' }), mode === 'create' && h('p', { class: 'brand' }, 'Горизонт'), title, sub, dots,
    h('div', { class: 'pad' }, [...'123456789'].map((n) => h('button', { onclick: () => press(n) }, n)), mode === 'unlock' ? h('button', { class: 'word', onclick: forgot }, 'Не помню') : mode === 'change' ? h('button', { class: 'word', onclick: () => finish() }, 'Отмена') : h('span'), h('button', { onclick: () => press('0') }, '0'), h('button', { class: 'word', 'aria-label': 'Стереть цифру', onclick: () => press('<') }, icon('back')))));
  dlg.addEventListener('cancel', (e) => e.preventDefault());
  dlg.addEventListener('close', () => { if (app.locked && dlgNow === dlg) dlg.showModal(); });
  dlg.addEventListener('keydown', (e) => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('<'); });
  mode === 'unlock' ? wait() : say(mode === 'create' ? 'Придумай код из 4 цифр' : 'Новый код из 4 цифр', mode === 'create' ? 'Он закроет твои записи от чужих глаз' : '');
  app.locked = true; dlgNow = dlg; $('app').hidden = true; $('toast').replaceChildren(); document.body.append(dlg); dlg.showModal(); dlg.focus();
}
