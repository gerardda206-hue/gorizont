import { h, calm } from './dom.js';
import { euro, toDate } from './logic.js';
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
export const table = (head, rows) => h('details', { class: 'tbl' }, h('summary', null, 'Показать числами'), h('table', null, h('thead', null, h('tr', null, head.map((x) => h('th', { scope: 'col' }, x)))), h('tbody', null, rows.map((r) => h('tr', null, r.map((x, i) => h(i ? 'td' : 'th', i ? null : { scope: 'row' }, x)))))));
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
export function daysChart({ title, days, values, max, text, summary, kind = 'bars', ticks = [], enter, tint, norm = null, normText = '' }) {
  const bars = kind.startsWith('bars'), H = norm ? 118 : 94, bot = H - 22, top = norm ? 24 : 10, step = (W - 8) / days.length, bw = Math.min(14, step - 6);
  const x = (i) => 4 + step * (i + .5), y = (v) => bot - (v / Math.max(max, norm || 0, ...values.map((v) => v || 0))) * (bot - top);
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
  const svg = h('svg', { viewBox: `0 0 ${W} ${H}`, class: cls(enter), role: 'img', tabindex: 0, 'data-k': 'chart-' + title, 'aria-label': `${title}. ${normText ? normText + '. ' : ''}${days.map((_, i) => text(i)).join('; ')}` },
    h('line', { class: 'axis', x1: 4, x2: W - 4, y1: bot, y2: bot }), seg && h('path', { class: 'line', d: seg, pathLength: 1 }), marks, norm && [h('line', { class: 'ref', x1: 4, x2: W - 4, y1: y(norm), y2: y(norm) }), h('text', { x: W - 4, y: y(norm) - 5, 'text-anchor': 'end', class: 'halo' }, normText)],
    ticks.map((t, i) => t && h('text', { x: x(i), y: H - 5, 'text-anchor': ticks.length > 7 ? (i ? 'end' : 'start') : 'middle', dx: ticks.length > 7 ? (i ? step / 2 : 4 - x(0)) : 0 }, t)));
  scrub(svg, days.length, x, readout, text, (i) => marks.forEach((m, k) => m.classList.toggle('dim', i >= 0 && k !== i)));
  return h('div', { class: 'mini ' + kind + (tint ? ' t-' + tint : '') }, h('div', { class: 'row' }, h('h3', null, title), readout), svg);
}

// Два ряда столбиков по месяцам: доходы и траты
export function duoChart({ title, months, a, b, names, text, summary, enter }) {
  const H = 150, top = 20, bot = H - 22, step = (W - 8) / months.length, bw = Math.min(12, (step - 8) / 2), max = Math.max(...a, ...b, 1), x = (i) => 4 + step * (i + .5), y = (v) => bot - v / max * (bot - top), every = months.length > 8 ? 2 : 1;
  const readout = h('p', { class: 'readout', 'aria-live': 'polite' }, summary);
  const col = (v, l, i, c) => { if (!v) return h('line', { class: 'none', x1: l + 1, x2: l + bw - 1, y1: bot, y2: bot }); const t = Math.min(y(v), bot - 4), r = l + bw, q = Math.min(4, bw / 2); return h('path', { class: 'col ' + c, style: { '--i': i }, d: `M${l} ${bot}V${t + q}Q${l} ${t} ${l + q} ${t}H${r - q}Q${r} ${t} ${r} ${t + q}V${bot}Z` }); };
  const marks = months.map((_, i) => h('g', null, col(a[i], x(i) - bw - 1, i, 'inn'), col(b[i], x(i) + 1, i, 'out')));
  const svg = h('svg', { viewBox: `0 0 ${W} ${H}`, class: cls(enter), role: 'img', tabindex: 0, 'data-k': 'chart-' + title, 'aria-label': `${title}. ${months.map((_, i) => text(i)).join('; ')}` }, h('line', { class: 'axis', x1: 4, x2: W - 4, y1: top, y2: top, opacity: .5 }), h('text', { x: 4, y: top - 6 }, euro(Math.round(max / 100) * 100)), h('line', { class: 'axis', x1: 4, x2: W - 4, y1: bot, y2: bot }), marks,
    months.map((m, i) => (months.length - 1 - i) % every === 0 && h('text', { x: x(i), y: H - 5, 'text-anchor': 'middle' }, toDate(m + '-01').toLocaleDateString('ru-RU', { month: 'short' }).slice(0, 3))));
  scrub(svg, months.length, x, readout, text, (i) => marks.forEach((m, k) => m.classList.toggle('dim', i >= 0 && k !== i)));
  return h('div', null, readout, h('div', { class: 'duo-key', 'aria-hidden': 'true' }, h('i', { class: 'inn' }), names[0], h('i', { class: 'out' }), names[1]), svg);
}

// Линия по датам с пропусками: вес, замеры, упражнения, накопления. goal рисует пунктир цели, ahead продолжает линию прогнозом, band закрашивает норму
export function lineChart({ title, pts, unit, enter, goal = null, say, ahead = null, band = null }) {
  if (band) { const v = pts.map((p) => p.v), a = Math.min(...v), b = Math.max(...v), far = 2 * Math.max(b - a, b * .1); band = band.map((x) => (x === undefined || x < a - far || x > b + far ? undefined : x)); if (band[0] === undefined && band[1] === undefined) band = null; } // далёкий край нормы не сплющивает линию
  const H = 130, top = 16, bot = H - 24, t0 = +toDate(pts[0].d), t1 = +toDate((ahead || pts.at(-1)).d), edge = [goal, ahead?.v, ...(band || [])].filter((v) => v !== null && v !== undefined), vs = pts.map((p) => p.v), min = Math.min(...vs), top0 = Math.max(...vs), lo = Math.min(min, ...edge), hi = Math.max(top0, ...edge), pad = Math.max(hi - lo ? 0 : .5, (hi - lo) * .15), one = (v) => v.toLocaleString('ru-RU', { maximumFractionDigits: 1 }), full = say || ((v) => `${one(v)} ${unit}`), dm = (d) => toDate(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');
  const at = (d) => 8 + (t1 === t0 ? .5 : (toDate(d) - t0) / (t1 - t0)) * (W - 48), x = (i) => at(pts[i].d), y = (v) => bot - (v - lo + pad) / (hi - lo + 2 * pad) * (bot - top), d = 'M' + pts.map((p, i) => `${x(i).toFixed(1)} ${y(p.v).toFixed(1)}`).join('L');
  const readout = h('p', { class: 'readout' }, say ? `От ${say(min)} до ${say(top0)}` : `От ${one(min)} до ${one(top0)} ${unit}`), dot = h('circle', { class: 'dot', r: 5, cx: x(pts.length - 1), cy: y(vs.at(-1)) });
  const svg = h('svg', { viewBox: `0 0 ${W} ${H}`, class: cls(enter), role: 'img', tabindex: 0, 'data-k': 'chart-' + title, 'aria-label': `${title}: ${pts.map((p) => `${dm(p.d)} ${full(p.v)}`).join('; ')}${goal === null ? '' : `. Цель ${full(goal)}`}${ahead ? `. По прогнозу ${dm(ahead.d)}` : ''}` }, band && (band[0] !== undefined || band[1] !== undefined) && [h('rect', { class: 'band', x: 8, width: W - 48, y: band[1] === undefined ? top - 6 : y(band[1]), height: Math.max(2, (band[0] === undefined ? bot : y(band[0])) - (band[1] === undefined ? top - 6 : y(band[1]))), rx: 6 }), h('text', { x: W - 8, y: Math.max(top + 4, band[1] === undefined ? top + 4 : y(band[1]) + 12), 'text-anchor': 'end' }, 'норма')], h('line', { class: 'axis', x1: 8, x2: W - 8, y1: bot, y2: bot }), min !== top0 && !say && !band && [min, top0].map((v) => h('text', { x: W - 8, y: y(v) + 4, 'text-anchor': 'end' }, one(v))),
    goal !== null && [h('line', { class: 'ref', x1: 8, x2: W - 40, y1: y(goal), y2: y(goal) }), h('text', { x: 8, y: y(goal) - 7 }, `Цель ${full(goal)}`)],
    h('path', { class: 'area', d: `${d}L${x(pts.length - 1)} ${bot}L${x(0)} ${bot}Z` }), ahead && h('g', { class: 'ahead' }, h('path', { d: `M${x(pts.length - 1)} ${y(vs.at(-1))}L${at(ahead.d)} ${y(ahead.v)}` }), h('circle', { cx: at(ahead.d), cy: y(ahead.v), r: 5 })), h('path', { class: 'line', d, pathLength: 1 }), dot, h('text', { x: 8, y: H - 5 }, dm(pts[0].d)), ahead && x(pts.length - 1) > 90 && x(pts.length - 1) < W - 130 && h('text', { x: x(pts.length - 1), y: H - 5, 'text-anchor': 'middle' }, dm(pts.at(-1).d)), h('text', { x: W - 40, y: H - 5, 'text-anchor': 'end' }, ahead ? `прогноз ${dm(ahead.d)}` : dm(pts.at(-1).d)));
  scrub(svg, pts.length, x, readout, (i) => `${dm(pts[i].d)}: ${full(pts[i].v)}`, (i) => { const k = i < 0 ? pts.length - 1 : i; dot.setAttribute('cx', x(k)); dot.setAttribute('cy', y(vs[k])); });
  return h('div', null, readout, svg);
}
