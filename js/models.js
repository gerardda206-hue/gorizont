// 3D-модели. Blender нарисовал каждую с 60 сторон, здесь мы только листаем кадры: телефону легко, а вид как в студии.
// models/<имя>.webp это один кадр, models/<имя>-spin.webp все шестьдесят, сеткой 10×6. Рисует их tools/models.py.
import { h, calm } from './dom.js';
const N = 60, COLS = 10, SIDE = 320, url = (n) => `models/${n}.webp`, wrap = (f) => ((Math.round(f) % N) + N) % N, soft = (p) => 1 - (1 - p) ** 3;
export const model = (name, cls = '') => h('img', { class: 'm3 ' + cls, src: url(name), alt: '', width: SIDE, height: SIDE, draggable: 'false', decoding: 'async' });

// Развёрнутый лист занимает около 25 МБ памяти, поэтому держим только два последних
const kept = new Map();
function sheet(name) {
  let p = kept.get(name); if (p) { kept.delete(name); kept.set(name, p); return p; }
  p = fetch(url(name + '-spin')).then((r) => { if (!r.ok) throw new Error('нет ' + r.url); return r.blob(); }).then((b) => createImageBitmap(b));
  kept.set(name, p); p.catch(() => kept.delete(name));
  if (kept.size > 2) { const [k, old] = kept.entries().next().value; kept.delete(k); old.then((b) => b.close()).catch(() => {}); }
  return p;
}
// Модель, которую можно крутить пальцем. fixed: только показывает себя, на касания не отвечает
export function spinner(name, cls = '', fixed = false) {
  const c = h('canvas', { width: SIDE, height: SIDE }), box = h('div', { class: 'spin3 ' + cls + (fixed ? ' fixed' : ''), 'aria-hidden': 'true' }, c), x = c.getContext('2d');
  let bmp = null, at = 0, vel = 0, held = null, moved = 0, last = 0, run = null, going = false, rest = 0;
  const first = new Image(); first.onload = () => { if (!bmp) x.drawImage(first, 0, 0, SIDE, SIDE); }; first.src = url(name);
  const draw = () => { if (!bmp) return; if (!bmp.width) { bmp = null; return load(); } const f = wrap(at); x.clearRect(0, 0, SIDE, SIDE); x.drawImage(bmp, f % COLS * SIDE, Math.floor(f / COLS) * SIDE, SIDE, SIDE, 0, 0, SIDE, SIDE); };
  const load = () => sheet(name).then((b) => { bmp = b; draw(); }).catch((e) => console.warn(e.message)); // без листа остаётся один кадр
  const step = (t) => {
    const dt = Math.min(.05, (t - last) / 1000); last = t; if (!box.isConnected) { going = false; return; }
    if (run) { const p = Math.min(1, (t - run.t) / run.ms); at = run.from + (run.to - run.from) * soft(p); if (p === 1) run = null; }
    else if (held === null) { at += vel * dt; vel *= Math.exp(-dt * 2.4); if (Math.abs(vel) < 5) vel = 0; }
    draw(); going = !!(run || held !== null || vel); if (going) requestAnimationFrame(step); else nap();
  };
  const go = () => { clearTimeout(rest); if (!going) { going = true; last = performance.now(); requestAnimationFrame(step); } };
  const turn = (n = 1, ms = 1500) => { vel = 0; const front = Math.ceil(at / N) * N; run = { from: at, to: (front - at < N / 3 ? front + N * n : front + N * (n - 1)) || N, t: performance.now(), ms }; go(); }; // всегда заканчиваем лицом
  const nap = () => { clearTimeout(rest); if (!calm()) rest = setTimeout(() => { if (!box.isConnected) return; document.hidden || document.querySelector('dialog[open]') && !box.closest('dialog') ? nap() : turn(1, 2200); }, 9000); };
  if (!fixed) {
    box.addEventListener('pointerdown', (e) => { if (e.button) return; e.stopPropagation(); held = e.clientX; moved = 0; vel = 0; run = null; try { box.setPointerCapture(e.pointerId); } catch { /* палец уже поднят */ } go(); });
    box.addEventListener('pointermove', (e) => { if (held === null) return; const d = (e.clientX - held) / box.clientWidth * N * .55, dt = Math.max(8, e.timeStamp - (box.t || 0)); box.t = e.timeStamp; held = e.clientX; at += d; moved += Math.abs(d); vel = vel * .5 + d / dt * 1000 * .5; });
    for (const ev of ['pointerup', 'pointercancel']) box.addEventListener(ev, (e) => { if (held === null) return; held = null; if (e.timeStamp - (box.t || 0) > 90) vel = 0; vel = calm() ? 0 : Math.max(-170, Math.min(170, vel)); if (ev === 'pointerup' && moved < .6 && !calm()) turn(1, 1300); });
  }
  load().then(() => { if (!calm()) turn(1, 1700); });
  return box;
}
