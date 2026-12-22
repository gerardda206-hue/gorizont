// Единственное место, которое знает, где лежат данные. Для облака и входа понадобится заменить только этот файл.
import { empty, normalize, iso, roll, photoIds } from './logic.js';
const KEY = 'horizon-data', PIN = 'horizon-pin', OLD = 'horizon-data-v1';
export const today = () => iso(new Date());
export let state = empty();
export let problem = null;
let undoCopy = null, broken = false;

export function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { problem = 'Браузер не даёт сохранять данные. Открой приложение не в приватном режиме.'; }
  if (raw) {
    let ok = null, src = null;
    try { src = JSON.parse(raw); ok = normalize(src); } catch { /* битый JSON */ }
    if (ok) {
      state = ok;
      if (src.v === 1) try { if (!localStorage.getItem(OLD)) localStorage.setItem(OLD, raw); } catch { /* места нет: сама запись v1 ещё цела до первого изменения */ }
    } else { // не затираем: откладываем то, что было
      try { localStorage.setItem(KEY + '-broken', raw); } catch { /* места нет */ }
      problem = 'Данные не прочитались. Восстанови их из копии в настройках.'; broken = true;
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
export const note = (fn) => { fn(state); write(); }; // служебные отметки: «Отменить» их не касается
export function undo() { if (undoCopy) { state = JSON.parse(undoCopy); undoCopy = null; write(); } }
export function replace(s) { undoCopy = JSON.stringify(state); state = s; if (!state.started) state.started = today(); roll(state, today()); return write(); }
export function newDay() { if (roll(state, today())) write(); }
export function wipe() { for (const k of [KEY, OLD, KEY + '-broken', PIN]) localStorage.removeItem(k); return new Promise((ok) => { dbp?.then((d) => d.close(), () => {}); const r = indexedDB.deleteDatabase(DB); r.onsuccess = r.onerror = r.onblocked = ok; }); }
export const onOtherTab = (fn) => addEventListener('storage', (e) => { if (e.key === KEY) { load(); fn(); } });

// ---------- фото: IndexedDB, запись { id, full, thumb } со строками data: (в Safari это надёжнее, чем Blob) ----------
const DB = 'horizon-photos';
let dbp = null;
const db = () => (dbp ||= new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('p', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error); }; }));
const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('p', mode), r = fn(t.objectStore('p')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
const isPhoto = (p) => p && typeof p.id === 'string' && ['full', 'thumb'].every((k) => typeof p[k] === 'string' && /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(p[k]));
export const putPhoto = (p) => tx('readwrite', (s) => s.put({ id: p.id, full: p.full, thumb: p.thumb }));
export const getPhoto = (id) => tx('readonly', (s) => s.get(id));
// Удалённые фото стираются только при следующем запуске, чтобы «Отменить» возвращало и их
export async function sweepPhotos() {
  if (broken) return;
  try { const keep = new Set(photoIds(state)), all = await tx('readonly', (s) => s.getAllKeys()), old = all.filter((x) => !keep.has(x)); if (old.length) await tx('readwrite', (s) => { for (const x of old) s.delete(x); }); } catch { /* базы нет: фото просто не покажутся */ }
}

// ---------- копия: первая строка это данные, дальше по одному фото в строке ----------
export async function backupParts() {
  const ids = photoIds(state), parts = [JSON.stringify(state)]; let lost = 0;
  for (const id of ids) { let p = null; try { p = await getPhoto(id); } catch { /* считаем потерянным */ } p ? parts.push('\n' + JSON.stringify(p)) : lost++; }
  return { parts, photos: ids.length - lost, lost };
}
export async function readBackup(file) { // читаем по частям: файл с фото может быть большим
  const all = file.size < 5e6 ? await file.text() : null;
  if (all) { try { const data = normalize(JSON.parse(all)); return data && { data, photos: 0 }; } catch { /* копия с фото или не копия */ } }
  const rd = file.stream().getReader(), dec = new TextDecoder(); let buf = '', data = null, photos = 0;
  const line = async (x) => {
    if (!x.trim()) return true; let o; try { o = JSON.parse(x); } catch { return false; }
    if (!data) return !!(data = normalize(o));
    if (isPhoto(o)) { await putPhoto(o); photos++; } return true;
  };
  for (;;) {
    const { value, done } = await rd.read(); buf += done ? dec.decode() : dec.decode(value, { stream: true });
    const x = buf.split('\n'); buf = x.pop(); for (const l of x) if (!await line(l)) return null;
    if (done) return (await line(buf)) && data ? { data, photos } : null;
    if (!data && buf.length > 5e7) return null;
  }
}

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
