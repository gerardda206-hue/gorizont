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
export function count(key, value, fmt, props, unit = 100) {
  const from = seen.has(key) ? seen.get(key) : 0;
  seen.set(key, value);
  const el = h('span', props, fmt(value));
  if (from === value || calm() || document.hidden) return el;
  const t0 = performance.now(), dur = 700;
  const step = (t) => {
    const p = Math.min(1, (t - t0) / dur), e = 1 - (1 - p) ** 4;
    el.textContent = fmt(p === 1 ? value : Math.round((from + (value - from) * e) / unit) * unit);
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
  home: 'M12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7ZM4.2 16.6C1.6 14.6 4.5 10 10 7.2S20.7 4.5 21 7.4s-3.9 7-9.4 9.6-7 .8-7.4-.4Z',
  tasks: 'm4 7 2 2 3.5-4M13 7h7M4 16l2 2 3.5-4M13 16h7', money: 'M17 6.5A7 7 0 1 0 17 17.5M4 10.3h9M4 13.7h8', charts: 'M4 19V11M9.3 19V5M14.7 19v-6M20 19V8',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', close: 'm6 6 12 12M18 6 6 18',
  left: 'm14.5 5-7 7 7 7', right: 'm9.5 5 7 7-7 7', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', later: 'M5 12h13M13 6.5l5.5 5.5-5.5 5.5', check: 'm5 12.5 4.5 4.5L19 7.5', back: 'M20 6H9l-6 6 6 6h11zM12 9.5l5 5M17 9.5l-5 5',
  bin: 'M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10.3 10.5v5.5M13.7 10.5v5.5', find: 'M10.5 4.5a6 6 0 1 1 0 12 6 6 0 0 1 0-12ZM15 15l5 5',
  photo: 'M4 8.5h3.5L9.5 6h5l2 2.5H20v10H4zM12 10.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z', repeat: 'M5 11a7 7 0 0 1 12-4.5l2 2M19 4v4.5h-4.5M19 13a7 7 0 0 1-12 4.5l-2-2M5 20v-4.5h4.5', star: 'm12 4 2.3 5.2 5.7.6-4.3 3.8 1.3 5.6-5-3-5 3 1.3-5.6L4 9.8l5.7-.6z',
};
export const icon = (n, cls = '') => h('svg', { viewBox: '0 0 24 24', class: 'ic ' + cls, 'aria-hidden': 'true' }, h('path', { d: P[n] }));
// Плавный переход CSS-переменной от прошлого значения к новому (кольца дня)
export function tween(key, el, prop, v) {
  const from = calm() ? v : seen.get(key) ?? 0; seen.set(key, v); el.style.setProperty(prop, from);
  if (from !== v) requestAnimationFrame(() => requestAnimationFrame(() => el.style.setProperty(prop, v)));
  return el;
}
