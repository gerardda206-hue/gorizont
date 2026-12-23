// Движение: плавные перестановки строк, переходы между экранами, бегунок вкладок, графики при прокрутке.
// Всё выключается, если в iPhone включено «Уменьшение движения».
import { h, calm } from './dom.js';
export const EASE = 'cubic-bezier(.22,1,.36,1)';
const off = () => calm() || document.hidden;

// Перерисовка с перестановкой: строки и карточки с data-f едут со старого места на новое, новые мягко проявляются
export function flip(root, fn) {
  if (off()) return fn();
  const look = () => { const m = new Map(); for (const e of root.querySelectorAll('[data-f]')) { const r = e.getBoundingClientRect(); if (r.height) m.set(e.dataset.f, [e, r.top, r.bottom]); if (m.size > 220) break; } return m; };
  const was = look(); fn(); if (!was.size) return; const now = look(), gone = new Map(), H = innerHeight;
  for (const [k, [e, top, bottom]] of now) {
    const old = was.get(k), up = e.parentElement.closest('[data-f]'), lead = (up && gone.get(up.dataset.f)) || 0, by = old ? old[1] - top : lead; gone.set(k, by); const own = by - lead;
    if (bottom < -80 || top > H + 80) continue;
    if (!old) e.animate([{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: EASE });
    else if (Math.abs(own) > 1 && Math.abs(own) < H) e.animate([{ transform: `translateY(${own}px)` }, { transform: 'none' }], { duration: 460, easing: EASE });
  }
}
// Прошлый экран тает поверх нового. side: в какую сторону листаем, 0 значит другой раздел
export function ghost(view, host, side = 0, keep = '.segbar') {
  if (off()) return; const H = innerHeight, all = [...view.children].filter((e) => !e.matches(keep)).map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.height && r.bottom > 0 && r.top < H); if (!all.length) return;
  const g = h('div', { class: `ghost ${view.className.replace(/enter|soft/g, '')}`, 'aria-hidden': 'true', inert: true });
  for (const [e, r] of all) { e.removeAttribute('id'); Object.assign(e.style, { position: 'absolute', margin: 0, top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', animation: 'none' }); g.append(e); }
  host.append(g); const a = g.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: side ? `translateX(${-Math.sign(side) * 36}px)` : 'scale(.985)' }], { duration: side ? 200 : 240, easing: 'ease-out', fill: 'forwards' }); a.onfinish = a.oncancel = () => g.remove(); setTimeout(() => g.remove(), 600);
}
// Бегунок под выбранной вкладкой переезжает с прошлого места
const spots = new Map();
export function thumbs(root, jump = false) {
  for (const b of root.querySelectorAll('[data-thumb]')) {
    const on = b.querySelector('[aria-pressed=true],[aria-current]'), k = b.dataset.thumb; let p = b.querySelector(':scope>.thumb'); if (!on) { spots.delete(k); p?.remove(); continue; } if (!p) b.prepend(p = h('i', { class: 'thumb', 'aria-hidden': 'true' }));
    const to = { width: on.offsetWidth + 'px', transform: `translateX(${on.offsetLeft}px)` }, was = spots.get(k); spots.set(k, to); Object.assign(p.style, to);
    if (was && !jump && !off() && was.transform !== to.transform) p.animate([was, to], { duration: 440, easing: EASE });
  }
}
addEventListener('resize', () => thumbs(document, true));
// Карточки и графики ниже экрана ждут, пока до них долистают
const eye = 'IntersectionObserver' in window ? new IntersectionObserver((list) => { for (const x of list) if (x.isIntersecting) { x.target.classList.remove('wait'); eye.unobserve(x.target); } }, { rootMargin: '0px 0px -6% 0px' }) : null;
export function reveal(root, sel) { if (!eye || off()) return; eye.disconnect(); const H = innerHeight; for (const e of root.querySelectorAll(sel)) if (e.getBoundingClientRect().top > H * .94) { e.classList.add('wait'); eye.observe(e); } }
