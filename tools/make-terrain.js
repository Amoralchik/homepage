'use strict';
/* Makes terrain.js, the highlands behind Courbes and Gravure. Not part of the
   page: run it only to get different land, with
     node tools/make-terrain.js [seed]

   The land rises slowly while rivers cut it down, each as hard as the water it
   collects (the stream power law). That is what gives it the branching valleys
   and sharp ridges of real mountains. All four sides meet, so it can repeat. */

const fs = require('fs'), path = require('path'), zlib = require('zlib');
const SIZE = 384, MIN = 650, MAX = 4250; // cells a side, metres in the valleys and on the highest summit
const SPAN = 768, CREEP = +process.env.CREEP || 22; // the land's width in the units of the rates below; how fast soil slides
let seed = +process.argv[2] || 7;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

// smooth noise that meets itself at the sides, f bumps across
function field(n, f) {
  const g = Float64Array.from({ length: f * f }, rnd), out = new Float64Array(n * n);
  const s = t => t * t * t * (t * (t * 6 - 15) + 10);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n * f, v = y / n * f, i = u | 0, j = v | 0, a = s(u - i), b = s(v - j), i1 = (i + 1) % f, j1 = (j + 1) % f;
    out[y * n + x] = (g[j * f + i] * (1 - a) + g[j * f + i1] * a) * (1 - b) + (g[j1 * f + i] * (1 - a) + g[j1 * f + i1] * a) * b;
  }
  return out;
}
const rough = (n, f, octaves) => {
  const out = new Float64Array(n * n);
  let k = 1, sum = 0;
  for (let o = 0; o < octaves; o++, f *= 2, k /= 2) { const a = field(n, f); for (let i = 0; i < out.length; i++) out[i] += a[i] * k; sum += k; }
  return out.map(v => v / sum);
};
function resize(a, n, m) {
  const out = new Float64Array(m * m);
  for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) {
    const u = x / m * n, v = y / m * n, i = u | 0, j = v | 0, p = u - i, q = v - j, i1 = (i + 1) % n, j1 = (j + 1) % n;
    out[y * m + x] = (a[j * n + i] * (1 - p) + a[j * n + i1] * p) * (1 - q) + (a[j1 * n + i] * (1 - p) + a[j1 * n + i1] * p) * q;
  }
  return out;
}

// water leaves every cell for the lowest neighbour. Filling from the lowlands up
// (a heap by height) visits each cell after the one it drains to, lakes included
function drain(h, n, base) {
  const N = n * n, to = new Int32Array(N).fill(-1), order = new Int32Array(N), level = Float64Array.from(h), dist = new Float64Array(N);
  const heap = [], less = (a, b) => level[a] < level[b];
  const push = v => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && less(heap[c + 1], heap[c])) c++; if (!less(heap[c], heap[i])) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; }
    }
    return top;
  };
  for (let i = 0; i < N; i++) if (base[i]) { to[i] = i; push(i); }
  let count = 0;
  while (heap.length) {
    const c = pop(), x = c % n, y = (c / n) | 0;
    order[count++] = c;
    for (let d = 0; d < 9; d++) {
      const dx = d % 3 - 1, dy = (d / 3 | 0) - 1;
      if (!dx && !dy) continue;
      const q = ((y + dy + n) % n) * n + (x + dx + n) % n;
      if (to[q] >= 0) continue;
      to[q] = c; dist[q] = dx && dy ? Math.SQRT2 : 1;
      if (level[q] <= level[c]) level[q] = level[c] + 1e-7;
      push(q);
    }
  }
  // the steepest way down, where there is one (not in a lake)
  for (let i = 0; i < N; i++) {
    if (base[i] || h[i] < level[i]) continue;
    const x = i % n, y = (i / n) | 0;
    let best = 0;
    for (let d = 0; d < 9; d++) {
      const dx = d % 3 - 1, dy = (d / 3 | 0) - 1;
      if (!dx && !dy) continue;
      const q = ((y + dy + n) % n) * n + (x + dx + n) % n, l = dx && dy ? Math.SQRT2 : 1, s = (level[i] - level[q]) / l * (0.55 + rnd()); // a loose choice, or valleys follow the grid
      if (s > best) { best = s; to[i] = q; dist[i] = l; }
    }
  }
  return { to, dist, order: [...order].sort((a, b) => level[a] - level[b]) };
}

function erode(h, n, up, base, hard, rounds) {
  const N = n * n, cell = SPAN / n, dt = 1;
  for (let r = 0; r < rounds; r++) {
    const { to, dist, order } = drain(h, n, base), water = new Float64Array(N).fill(cell * cell);
    for (let k = N - 1; k >= 0; k--) { const i = order[k]; if (to[i] !== i) water[to[i]] += water[i]; }
    for (const i of order) {
      if (to[i] === i) { h[i] = 0; continue; }
      const f = 0.11 * hard[i] * dt * Math.sqrt(water[i]) / (dist[i] * cell);
      h[i] = Math.max((h[i] + up[i] * dt + f * h[to[i]]) / (1 + f), h[to[i]]);
      h[i] = Math.min(h[i], h[to[i]] + 2.2 * dist[i] * cell); // steeper slopes slide
    }
    // soil creep: strong, so that slopes are broad and smooth and only real
    // valleys stay. With little of it the contours come out as crumpled paper
    for (let left = CREEP / (cell * cell); left > 0; left -= 0.6) {
      const was = Float64Array.from(h), k = Math.min(0.6, left);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const i = y * n + x, m = (was[y * n + (x + 1) % n] + was[y * n + (x + n - 1) % n] + was[((y + 1) % n) * n + x] + was[((y + n - 1) % n) * n + x]) / 4;
        h[i] += (m - h[i]) * k;
      }
    }
  }
}

// where the ranges are: bands of noise, with lowlands between
const plan = rough(SIZE, 3, 5), ridge = rough(SIZE, 2, 4), hardness = rough(SIZE, 6, 4);
const sorted = Float64Array.from(plan).sort(), low = sorted[SIZE * SIZE * 0.05 | 0], high = sorted[SIZE * SIZE * 0.95 | 0];
const lift = plan.map((v, i) => {
  const k = Math.max(0, Math.min(1, (v - low) / (high - low))), band = 1 - Math.min(1, Math.abs(ridge[i] - 0.5) * 5);
  return v <= low ? 0 : 0.10 + 0.95 * k * (0.35 + 0.65 * band);
});
let h, n = 96;
for (const [m, rounds] of [[48, 120], [96, 90], [192, 70]]) {
  const jitter = rough(m, m / 4, 2);
  h = h ? resize(h, n, m) : rough(m, 4, 4).map(v => v * 4);
  n = m;
  const up = resize(lift, SIZE, n), hard = resize(hardness, SIZE, n).map(v => 0.6 + 0.8 * v);
  for (let i = 0; i < h.length; i++) if (up[i] > 0.02) h[i] += (jitter[i] - 0.5) * 1.2 * (SPAN / n);
  erode(h, n, up, up.map(v => v <= 0.02), hard, rounds);
  console.log(n, 'highest', Math.max(...h.subarray(0, 60000)).toFixed(1));
}
// up to the final size, with the corners between the coarse cells rounded off
h = resize(h, n, SIZE);
for (let k = 0; k < 5; k++) {
  const was = h, S = SIZE;
  h = was.map((v, i) => { const x = i % S, y = i / S | 0; return (v * 2 + was[y * S + (x + 1) % S] + was[y * S + (x + S - 1) % S] + was[((y + 1) % S) * S + x] + was[((y + S - 1) % S) * S + x]) / 6; });
}
// bend the whole land a little, so that nothing runs straight along the grid
{
  const a = rough(SIZE, 5, 3), b = rough(SIZE, 5, 3), was = h, S = SIZE, BEND = 40;
  h = was.map((_, i) => {
    const u = i % S + (a[i] - 0.5) * BEND + S, v = (i / S | 0) + (b[i] - 0.5) * BEND + S, x = u | 0, y = v | 0, p = u - x, q = v - y;
    const get = (c, d) => was[(d % S) * S + c % S];
    return (get(x, y) * (1 - p) + get(x + 1, y) * p) * (1 - q) + (get(x, y + 1) * (1 - p) + get(x + 1, y + 1) * p) * q;
  });
}
let top = 0;
for (const v of h) top = Math.max(top, v);

// 12 bits a cell, each stored as the miss of a guess from its neighbours
const N = SIZE * SIZE, q = Int32Array.from(h, v => Math.round(Math.pow(v / top, 0.92) * 4095)), bytes = Buffer.alloc(N * 2);
for (let i = 0; i < N; i++) {
  const x = i % SIZE, l = x ? q[i - 1] : 0, u = i >= SIZE ? q[i - SIZE] : 0, d = q[i] - (x && i >= SIZE ? l + u - q[i - SIZE - 1] : l || u), z = d < 0 ? -2 * d - 1 : 2 * d;
  bytes[i] = z & 255; bytes[N + i] = z >> 8;
}
const data = zlib.deflateRawSync(bytes, { level: 9 }).toString('base64');
fs.writeFileSync(path.join(__dirname, '..', 'terrain.js'), `'use strict';
/* The highlands behind Courbes and Gravure, made by tools/make-terrain.js. Loaded
   only when one of them is shown; read by Prints.unpack(). */
const TERRAIN = { size: ${SIZE}, min: ${MIN}, max: ${MAX}, data: '${data}' };
if (typeof module !== 'undefined') module.exports = TERRAIN;
`);
console.log((data.length / 1024).toFixed(0) + ' KB');
if (process.env.PREVIEW) fs.writeFileSync(process.env.PREVIEW, Buffer.from(Uint16Array.from(q).buffer));
