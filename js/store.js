// Единственное место, которое знает, где лежат данные. Для облака и входа понадобится заменить только этот файл.
import { empty, normalize, iso, roll } from './logic.js';
const KEY = 'horizon-data', PIN = 'horizon-pin';
export const today = () => iso(new Date());
export let state = empty();
export let problem = null;
let undoCopy = null;

export function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { problem = 'Браузер не даёт сохранять данные. Открой приложение не в приватном режиме.'; }
  if (raw) {
    let ok = null;
    try { ok = normalize(JSON.parse(raw)); } catch { /* битый JSON */ }
    if (ok) state = ok;
    else { // не затираем: откладываем то, что было
      try { localStorage.setItem(KEY + '-broken', raw); } catch { /* места нет */ }
      problem = 'Данные не прочитались. Восстанови их из копии в настройках.';
      state = empty();
    }
  } else state = empty();
  if (!state.started) state.started = today();
  roll(state, today());
}
const write = () => {
  try { localStorage.setItem(KEY, JSON.stringify(state)); problem = null; return true; }
  catch { problem = 'Не получилось сохранить: на телефоне нет места или включён приватный режим.'; return false; }
};
export function change(fn) { undoCopy = JSON.stringify(state); fn(state); return write(); }
export function undo() { if (undoCopy) { state = JSON.parse(undoCopy); undoCopy = null; write(); } }
export function replace(s) { undoCopy = JSON.stringify(state); state = s; if (!state.started) state.started = today(); roll(state, today()); return write(); }
export function newDay() { if (roll(state, today())) write(); }
export function wipe() { localStorage.removeItem(KEY); localStorage.removeItem(KEY + '-broken'); localStorage.removeItem(PIN); }
export const onOtherTab = (fn) => addEventListener('storage', (e) => { if (e.key === KEY) { load(); fn(); } });

// ---------- код из 4 цифр: храним только отпечаток ----------
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function digest(code, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 150000 }, k, 256));
}
const pin = () => { try { return JSON.parse(localStorage.getItem(PIN)); } catch { return null; } };
export const hasPin = () => !!pin()?.hash;
export async function setPin(code) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  localStorage.setItem(PIN, JSON.stringify({ salt, hash: await digest(code, salt), fails: 0, until: 0 }));
}
export const pinWait = () => Math.max(0, Math.ceil(((pin()?.until || 0) - Date.now()) / 1000));
export async function checkPin(code) {
  const p = pin();
  if (pinWait()) return false;
  const ok = (await digest(code, p.salt)) === p.hash;
  p.fails = ok ? 0 : p.fails + 1;
  p.until = !ok && p.fails % 5 === 0 ? Date.now() + 30000 : 0;
  localStorage.setItem(PIN, JSON.stringify(p));
  return ok;
}
