// Живое небо: цвета, солнце и луна идут за настоящим временем суток.
import { h } from './dom.js';
const KEYS = [ // час, верх, середина, горизонт
  [0, '#0a1029', '#18264f', '#34477c'], [5, '#141b40', '#3a3a70', '#8a6a92'], [7, '#3a4a80', '#a56b8b', '#f7c6a0'],
  [9.5, '#2c639f', '#5a94c9', '#dbeaf0'], [15, '#2b629f', '#5f97c6', '#efe3cf'], [17.5, '#373b75', '#b05f76', '#f8b27a'],
  [19.5, '#1f2553', '#5f4178', '#d17f7b'], [22, '#0d1432', '#1e2c5a', '#43518a'], [24, '#0a1029', '#18264f', '#34477c'],
];
const rgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
const mix = (a, b, p) => `rgb(${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * p)).join(' ')})`;
export function skyColors(hour) {
  const i = KEYS.findIndex((k) => k[0] > hour), a = KEYS[i - 1], b = KEYS[i], p = (hour - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map((n) => mix(a[n], b[n], p));
}
const STARS = Array.from({ length: 46 }, (_, i) => [(i * 61.8) % 100, ((i * 37.3) % 62) + 2, i % 7 === 0 ? 2.4 : i % 3 === 0 ? 1.7 : 1.1, (i * 0.7) % 5]);

export function sky({ enter = false, hour = null } = {}) {
  const now = new Date(), t = hour ?? now.getHours() + now.getMinutes() / 60;
  const [c0, c1, c2] = skyColors(t);
  const isDay = t >= 6.5 && t < 18.5;
  const p = isDay ? (t - 6.5) / 12 : ((t - 18.5 + 24) % 24) / 12;           // путь светила слева направо
  const night = t < 6 || t >= 19.5;
  return h('div', { class: `sky${enter ? ' enter' : ''}`, 'aria-hidden': 'true', style: { '--c0': c0, '--c1': c1, '--c2': c2 } },
    night && h('div', { class: 'stars' }, STARS.map(([x, y, s, d]) => h('i', { style: { left: x + '%', top: y + '%', width: s + 'px', height: s + 'px', 'animation-delay': `-${d}s` } }))),
    h('div', { class: isDay ? 'orb sun' : 'orb moon', style: { left: 12 + p * 76 + '%', top: 74 - Math.sin(p * Math.PI) * 26 + '%' } }, h('b')),
    h('svg', { class: 'hills', viewBox: '0 0 400 140', preserveAspectRatio: 'none' },
      h('path', { class: 'h1', d: 'M0 62C48 30 84 34 128 56s74 20 116-8 92-26 156 14v78H0Z' }),
      h('path', { class: 'h2', d: 'M0 86c54-24 96-14 146 4s92 10 138-10 78-16 116-2v62H0Z' }),
      h('path', { class: 'h3', d: 'M0 112c70-22 128-8 190 0s142 8 210-12v42H0Z' })));
}

// Настроение 1–5 = насколько высоко взошло солнце
export function moodSun(n, cls = '') {
  const cy = [22, 18.5, 15, 12, 10][n - 1], r = 4.6;
  const rays = n < 4 ? [] : (n === 5 ? [0, 45, 90, 135, 180, 225, 270, 315] : [180, 225, 270, 315, 0]);
  return h('svg', { viewBox: '0 0 24 24', class: 'mood ' + cls, 'aria-hidden': 'true' },
    n === 1 ? h('path', { d: 'M8.5 18a3.7 3.7 0 0 1 7 0Z' }) : n === 2 ? h('path', { d: 'M7.4 18a4.6 4.6 0 0 1 9.2 0Z' })
      : n === 3 ? h('path', { d: 'M8.5 18a4.6 4.6 0 1 1 7 0Z' }) : h('circle', { cx: 12, cy, r }),
    rays.map((a) => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); return h('line', { x1: 12 + c * 6.8, y1: cy + s * 6.8, x2: 12 + c * 8.8, y2: cy + s * 8.8 }); }),
    h('line', { x1: 3, y1: 20.5, x2: 21, y2: 20.5 }));
}
