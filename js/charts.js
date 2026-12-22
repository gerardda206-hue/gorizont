import { h, calm } from './dom.js';
import { euro } from './logic.js';
const W = 340;

// Общий слой касания: палец, мышь или стрелки выбирают день, подпись сверху показывает точное значение
function scrub(svg, n, xOf, readout, text, mark) {
  const base = readout.textContent; let cur = -1;
  const show = (i) => { cur = i; readout.textContent = i < 0 ? base : text(i); mark(i); };
  const at = (e) => { const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W; let b = 0; for (let i = 1; i < n; i++) if (Math.abs(xOf(i) - x) < Math.abs(xOf(b) - x)) b = i; show(b); };
  svg.addEventListener('pointerdown', at); svg.addEventListener('pointermove', at);
  for (const ev of ['pointerleave', 'pointercancel', 'blur']) svg.addEventListener(ev, () => show(-1));
  svg.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault(); show(Math.max(0, Math.min(n - 1, (cur < 0 ? n - 1 : cur) + (e.key === 'ArrowRight' ? (cur < 0 ? 0 : 1) : -1))));
  });
}
const cls = (enter) => (enter && !calm() ? 'chart draw' : 'chart');

// Траты с начала месяца нарастающим итогом против ровного темпа к лимиту
export function monthChart({ cum, dim, limit, name, enter }) {
  const H = 168, top = 24, bot = H - 22, total = cum.at(-1) || 0;
  const max = Math.max(limit || 0, total, 100) * 1.06;
  const x = (d) => 6 + (d / dim) * (W - 12), y = (v) => bot - (v / max) * (bot - top);
  const pts = [[x(0), y(0)], ...cum.map((v, i) => [x(i + 1), y(v)])], d = 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L');
  const readout = h('p', { class: 'readout' }, limit ? 'Пунктир – ровный темп до лимита' : 'Траты с начала месяца');
  const cross = h('line', { class: 'cross', y1: top, y2: bot, visibility: 'hidden' }), dot = h('circle', { class: 'dot', r: 5, cx: pts.at(-1)[0], cy: pts.at(-1)[1] });
  const svg = h('svg', { viewBox: `0 0 ${W} ${H}`, class: cls(enter), role: 'img', tabindex: 0, 'data-k': 'chart-month', 'aria-label': `Траты за ${name}: ${euro(total)}${limit ? ` из ${euro(limit)}` : ''}. Стрелками можно пройти по дням.` },
    h('line', { class: 'axis', x1: 6, x2: W - 6, y1: bot, y2: bot }),
    limit && h('line', { class: 'ref', x1: x(0), y1: y(0), x2: x(dim), y2: y(limit) }),
    limit && h('text', { x: W - 6, y: y(limit) - 8, 'text-anchor': 'end' }, `Лимит ${euro(limit)}`),
    h('path', { class: 'area', d: `${d}L${pts.at(-1)[0]} ${bot}L${pts[0][0]} ${bot}Z` }),
    h('path', { class: 'line', d, pathLength: 1 }), cross, dot,
    [1, 10, 20, dim].map((n) => h('text', { x: x(n), y: H - 5, 'text-anchor': n === 1 ? 'start' : n === dim ? 'end' : 'middle' }, n)));
  if (cum.length) scrub(svg, cum.length, (i) => x(i + 1), readout, (i) => `${i + 1} ${name}: всего ${euro(cum[i])}${limit ? `, темп ${euro(Math.round(limit * (i + 1) / dim / 100) * 100)}` : ''}`,
    (i) => { const p = i < 0 ? pts.at(-1) : pts[i + 1]; dot.setAttribute('cx', p[0]); dot.setAttribute('cy', p[1]); cross.setAttribute('x1', p[0]); cross.setAttribute('x2', p[0]); cross.setAttribute('visibility', i < 0 ? 'hidden' : 'visible'); });
  return h('div', null, readout, svg);
}

// Столбики или точки за 14 дней
export function daysChart({ title, days, values, max, text, summary, kind = 'bars', ticks = [], enter }) {
  const bars = kind.startsWith('bars'), H = 94, bot = H - 22, top = 10, step = (W - 8) / days.length, bw = Math.min(14, step - 6);
  const x = (i) => 4 + step * (i + .5), y = (v) => bot - (v / Math.max(max, ...values.map((v) => v || 0))) * (bot - top);
  const readout = h('span', { class: 'readout' }, summary);
  const marks = values.map((v, i) => {
    if (bars) {
      if (!v) return h('line', { class: 'none', x1: x(i) - bw / 2, x2: x(i) + bw / 2, y1: bot, y2: bot });
      const yy = Math.min(y(v), bot - 4), l = x(i) - bw / 2, r = x(i) + bw / 2;
      return h('path', { class: 'col', style: { '--i': i }, d: `M${l} ${bot}V${yy + 4}Q${l} ${yy} ${l + 4} ${yy}H${r - 4}Q${r} ${yy} ${r} ${yy + 4}V${bot}Z` });
    }
    return v ? h('circle', { class: 'dot', r: 5, cx: x(i), cy: y(v) }) : h('line', { class: 'none', x1: x(i) - 3, x2: x(i) + 3, y1: bot, y2: bot });
  });
  const seg = bars ? '' : values.map((v, i) => (v ? `${values[i - 1] ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}` : '')).join('');
  const svg = h('svg', { viewBox: `0 0 ${W} ${H}`, class: cls(enter), role: 'img', tabindex: 0, 'data-k': 'chart-' + title, 'aria-label': `${title}, 14 дней. ${days.map((_, i) => text(i)).join('; ')}` },
    h('line', { class: 'axis', x1: 4, x2: W - 4, y1: bot, y2: bot }), seg && h('path', { class: 'line', d: seg, pathLength: 1 }), marks,
    ticks.map((t, i) => t && h('text', { x: x(i), y: H - 5, 'text-anchor': ticks.length > 6 ? (i ? 'end' : 'start') : 'middle', dx: ticks.length > 6 ? (i ? step / 2 : 4 - x(0)) : 0 }, t)));
  scrub(svg, days.length, x, readout, text, (i) => marks.forEach((m, k) => m.classList.toggle('dim', i >= 0 && k !== i)));
  return h('div', { class: 'mini ' + kind }, h('div', { class: 'row' }, h('h3', null, title), readout), svg);
}
