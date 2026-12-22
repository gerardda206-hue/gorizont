// Маленькие помощники для экрана. Текст пользователя всегда вставляется как текст, не как HTML.
const SVG = new Set('svg g path circle rect line text defs linearGradient radialGradient stop ellipse'.split(' '));
export function h(tag, props, ...kids) {
  const el = SVG.has(tag) ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Числа и полосы плавно переходят от прошлого значения к новому, даже если экран перерисован
const seen = new Map();
export const forget = () => seen.clear();
export function count(key, value, fmt, props) {
  const from = seen.has(key) ? seen.get(key) : 0;
  seen.set(key, value);
  const el = h('span', props, fmt(value));
  if (from === value || calm() || document.hidden) return el;
  const t0 = performance.now(), dur = 700;
  const step = (t) => {
    const p = Math.min(1, (t - t0) / dur), e = 1 - (1 - p) ** 4;
    el.textContent = fmt(p === 1 ? value : Math.round((from + (value - from) * e) / 100) * 100);
    if (p < 1 && (el.isConnected || p < 0.1)) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return el;
}
export function bar(key, share, cls = '') {
  const v = Math.max(0, Math.min(1, share || 0)), from = seen.get(key) ?? 0;
  seen.set(key, v);
  const fill = h('i', { style: { transform: `scaleX(${calm() ? v : from})` } });
  if (!calm()) requestAnimationFrame(() => requestAnimationFrame(() => fill.style.setProperty('transform', `scaleX(${v})`)));
  return h('div', { class: 'bar ' + cls, 'aria-hidden': 'true' }, fill);
}

const P = {
  home: 'M3 18h18M6.5 14a5.5 5.5 0 0 1 11 0M12 5V3M4.9 7.9 3.5 6.5M19.1 7.9l1.4-1.4',
  tasks: 'm4 7 2 2 3.5-4M13 7h7M4 16l2 2 3.5-4M13 16h7',
  money: 'M17 6.5A7 7 0 1 0 17 17.5M4 10.3h9M4 13.7h8',
  health: 'M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z',
  plus: 'M12 5v14M5 12h14', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', close: 'm6 6 12 12M18 6 6 18',
  left: 'm14.5 5-7 7 7 7', right: 'm9.5 5 7 7-7 7', check: 'm5 12.5 4.5 4.5L19 7.5', back: 'M20 6H9l-6 6 6 6h11zM12 9.5l5 5M17 9.5l-5 5',
  drop: 'M12 3.5s6 6.3 6 10.7a6 6 0 0 1-12 0C6 9.8 12 3.5 12 3.5Z',
};
export const icon = (n, cls = '') => h('svg', { viewBox: '0 0 24 24', class: 'ic ' + cls, 'aria-hidden': 'true' }, h('path', { d: P[n] }));
