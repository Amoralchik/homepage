'use strict';
/* ================= blood ================= */
/* Masses of liquid drifting around the page in the dark, printed in three tones: shadow,
   ink and highlight. In honour of the fluid on blood-lang.org; the simulation
   and the shading here are our own.
   Nothing here touches the page: paint() fills an ImageData, see-through
   wherever there is no liquid.

   The liquid is a few dozen soft balls on springs. Their fields add up on a
   coarse grid, the sum gives a height and a normal for every pixel, and blue
   noise decides which of the three tones that pixel gets. */

const Blood = (() => {
  const G = 3;       // pixels per field cell
  const EDGE = 0.62; // field strength at the surface: high, so drops reach for
                     // each other early and the joins come out smooth
  // the masses: size, where on the loop (0 to 1), and how far each one wanders
  // along it. Neighbours wander out of step, so they meet, merge and part.
  const MASSES = [[1, 0.36, 0.05], [0.62, 0.52, 0.07], [0.8, 0.83, 0.05], [0.5, 0.98, 0.07], [0.68, 0.14, 0.06]];
  const PER = 4, BEADS = 12; // balls in a mass, big end first; few, or it turns lumpy
  const BODY = MASSES.length * PER;
  const LIFE = 2.4;  // seconds a splashed drop lasts

  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const step = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const pack = c => (255 << 24 | Math.round(c[2]) << 16 | Math.round(c[1]) << 8 | Math.round(c[0])) >>> 0;

  // 32 x 32 blue noise: each next rank goes to the emptiest spot left, so any
  // threshold leaves evenly spread grains and never a visible grid
  const N = 32;
  const NOISE = (() => {
    const out = new Float32Array(N * N), heat = new Float32Array(N * N), fall = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) {
      const x = Math.min(i % N, N - i % N), y = Math.min(i / N | 0, N - (i / N | 0));
      fall[i] = Math.exp(-(x * x + y * y) / 4.5);
      heat[i] = hash(i, 5) * 1e-3;
    }
    for (let rank = 0; rank < N * N; rank++) {
      let at = 0;
      for (let i = 1; i < N * N; i++) if (heat[i] < heat[at]) at = i;
      out[at] = (rank + 0.5) / (N * N);
      const ax = at % N, ay = at / N | 0;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) heat[y * N + x] += fall[((y - ay + N) % N) * N + (x - ax + N) % N];
      heat[at] = Infinity;
    }
    return out;
  })();

  // the three tones of one ink; on a light page the shadow stays a colour
  function tones(ink, light) {
    return {
      shadow: ink.map(c => c * (light ? 0.42 : 0.09)),
      ink,
      hot: ink.map(c => c + (255 - c) * 0.92),
    };
  }

  function create() {
    let cols = 0, rows = 0, S = 0, gw = 0, gh = 0, f, r, s, gx, gy;
    let balls = [], spray = [], last = null;

    // a rounded loop around the middle of the page, where the clock and the
    // search box are, measured out so that equal steps are equal distances
    let loop = [];
    function buildLoop() {
      const at = a => [0.5 * cols + 0.425 * cols * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7,
        0.5 * rows + 0.36 * rows * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.7];
      const raw = [];
      let len = 0;
      for (let i = 0; i <= 720; i++) {
        const p = at(i / 720 * Math.PI * 2);
        if (i) len += Math.hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1]);
        raw.push([p[0], p[1], len]);
      }
      loop = [];
      for (let i = 0, j = 0; i < 256; i++) {
        while (j < 720 && raw[j][2] < len * i / 256) j++;
        loop.push(raw[j]);
      }
    }
    function onLoop(u) {
      const q = (u - Math.floor(u)) * 256, i = Math.floor(q) % 256, k = q - Math.floor(q);
      const a = loop[i], b = loop[(i + 1) % 256];
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    }

    // the middle of mass m at second T: everything turns together, slowly
    const along = (m, T) => MASSES[m][1] + T * 0.006 + MASSES[m][2] * Math.sin(T * (0.09 + 0.017 * m) + m * 2.1);
    const center = (m, T) => onLoop(along(m, T));

    // where ball i would like to be at second T
    function home(i, T) {
      if (i < BODY) {
        const m = i / PER | 0, j = i % PER, u = along(m, T), [cx, cy] = onLoop(u);
        const [px, py] = onLoop(u - 0.02), [qx, qy] = onLoop(u + 0.02), d = Math.hypot(qx - px, qy - py) || 1;
        const tx = (qx - px) / d, ty = (qy - py) / d;
        // a bent drop that turns end over end, stretching and drawing in again
        const a = m * 1.9 + T * (m % 2 ? -0.07 : 0.06) + j * 0.5 * Math.sin(T * 0.17 + m * 2.3);
        const R = S * MASSES[m][0] * (j - 1) * (0.31 + 0.12 * Math.sin(T * 0.21 + m * 1.7));
        const p = Math.cos(a) * R * 1.25, n = Math.sin(a) * R * 0.8;
        return [cx + tx * p - ty * n, cy + ty * p + tx * n];
      }
      // beads: each keeps company with the loop, a little to one side
      const u = hash(i, 1) + T * 0.006 * (0.4 + 1.6 * hash(i, 2)), [x, y] = onLoop(u);
      const out = S * (hash(i, 3) - 0.5) * 1.1, side = Math.hypot(x - cols / 2, y - rows / 2) || 1;
      return [x + (x - cols / 2) / side * out + Math.sin(T * 0.2 + i) * S * 0.12, y + (y - rows / 2) / side * out + Math.cos(T * 0.23 + i) * S * 0.12];
    }

    function size(w, h) {
      cols = w; rows = h;
      S = Math.min(rows * 0.15, cols * 0.115);
      buildLoop();
      gw = Math.ceil(cols / G) + 2; gh = Math.ceil(rows / G) + 2;
      f = new Float32Array(gw * gh); r = new Float32Array(gw * gh); s = new Float32Array(gw * gh);
      gx = new Float32Array(gw * gh); gy = new Float32Array(gw * gh);
      balls = Array.from({ length: BODY + BEADS }, (_, i) => ({
        r: S * (i < BODY ? MASSES[i / PER | 0][0] * (0.92 - 0.14 * (i % PER)) : 0.14 + 0.24 * hash(i, 6) ** 2),
        x: 0, y: 0, vx: 0, vy: 0,
      }));
      spray = [];
      last = null;
    }

    function move(T, still, pull) {
      const dt = last === null || still ? 0 : clamp(T - last, 0, 0.05), fresh = last === null || still;
      last = T;
      balls.forEach((b, i) => {
        const [hx, hy] = home(i, T);
        if (fresh) { b.x = hx; b.y = hy; b.vx = b.vy = 0; return; }
        let ax = (hx - b.x) * 5 - b.vx * 2.1, ay = (hy - b.y) * 5 - b.vy * 2.1;
        if (pull && pull.k > 0.01) { // leans towards the cursor
          const dx = pull.x - b.x, dy = pull.y - b.y, d = Math.hypot(dx, dy) || 1, reach = S * 2.4;
          if (d < reach) { const k = pull.k * 3.2 * S * (1 - d / reach) * Math.min(1, d / S * 2) / d; ax += dx * k; ay += dy * k; }
        }
        b.vx += ax * dt; b.vy += ay * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
      });
      if (still) spray = [];
      for (const p of spray) {
        p.age += dt;
        const drag = Math.exp(-dt * 1.6);
        const [cx, cy] = center(p.m, T); // falls back to the nearest mass
        p.vx = p.vx * drag + (cx - p.x) * dt;
        p.vy = p.vy * drag + (cy - p.y) * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      spray = spray.filter(p => p.age < LIFE);
    }

    // knock the liquid away from (x, y) and throw a few drops; force 1 is a click
    function splash(x, y, force = 1) {
      if (!cols) return;
      for (const b of balls) {
        const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || 1, k = 1 - d / (S * 2.6);
        if (k > 0) { b.vx += dx / d * S * 6 * k * force; b.vy += dy / d * S * 6 * k * force; }
      }
      const away = m => { const [cx, cy] = center(m, last || 0); return Math.hypot(cx - x, cy - y); };
      const m = MASSES.map((_, k) => k).reduce((a, b) => (away(b) < away(a) ? b : a));
      for (let i = 0; i < 12 * force; i++) {
        const a = Math.random() * Math.PI * 2, v = S * (0.8 + Math.random() * 3.2);
        spray.push({ m, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: S * (0.13 + Math.random() * 0.24), age: 0 });
      }
      spray = spray.slice(-48);
    }

    function field() {
      f.fill(0); r.fill(0);
      const add = (bx, by, R) => {
        const x0 = Math.max(0, Math.ceil((bx - R) / G)), x1 = Math.min(gw - 1, Math.floor((bx + R) / G));
        const y0 = Math.max(0, Math.ceil((by - R) / G)), y1 = Math.min(gh - 1, Math.floor((by + R) / G));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const u = 1 - ((x * G - bx) ** 2 + (y * G - by) ** 2) / (R * R);
          if (u <= 0) continue;
          f[y * gw + x] += u * u;
          r[y * gw + x] += u * u * R;
        }
      };
      for (const b of balls) add(b.x, b.y, b.r);
      for (const p of spray) add(p.x, p.y, p.r * Math.sqrt(1 - p.age / LIFE));
      for (let i = 0; i < f.length; i++) s[i] = f[i] > 0 ? Math.sqrt(f[i]) : 0;
      // slope, already scaled so that a lone ball shades as a perfect sphere
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
        const i = y * gw + x;
        if (!f[i]) { gx[i] = gy[i] = 0; continue; }
        const k = r[i] / f[i] / (4 * G);
        gx[i] = ((x ? s[i - 1] : s[i]) - (x < gw - 1 ? s[i + 1] : s[i])) * k;
        gy[i] = ((y ? s[i - gw] : s[i]) - (y < gh - 1 ? s[i + gw] : s[i])) * k;
      }
    }

    function dust(px, T, color) {
      const n = Math.round(cols * rows / 2600), [cr, cg, cb] = color.map(Math.round);
      for (let i = 0; i < n; i++) {
        const x = hash(i, 11) * cols | 0, y = hash(i, 12) * rows | 0;
        const a = (0.12 + 0.6 * hash(i, 13) ** 3) * (0.75 + 0.25 * Math.sin(T * (0.3 + hash(i, 14)) + i));
        px[y * cols + x] = (Math.round(a * 255) << 24 | cb << 16 | cg << 8 | cr) >>> 0;
      }
    }

    /* px: Uint32Array of w * h (ABGR) · opts: t in ms · ink [r, g, b] ·
       light: the page behind is light · dust: draw the specks ·
       still: no motion · pull: { x, y, k } in pixels */
    function paint(px, w, h, opts) {
      if (w !== cols || h !== rows) size(w, h);
      const T = opts.still ? 4 : (opts.t || 0) / 1000;
      move(T, !!opts.still, opts.pull);
      field();
      px.fill(0);
      const tone = tones(opts.ink, opts.light);
      if (opts.dust !== false) dust(px, T, opts.light ? opts.ink : [255, 250, 246]);
      const SHADOW = pack(tone.shadow), INK = pack(tone.ink), HOT = pack(tone.hot);

      for (let cy = 0; cy < gh - 1; cy++) for (let cx = 0; cx < gw - 1; cx++) {
        const i = cy * gw + cx, a = s[i], b = s[i + 1], c = s[i + gw], d = s[i + gw + 1];
        if (a <= EDGE && b <= EDGE && c <= EDGE && d <= EDGE) continue;
        for (let v = 0; v < G; v++) {
          const y = cy * G + v, ky = v / G;
          if (y >= rows) break;
          for (let u = 0; u < G; u++) {
            const x = cx * G + u;
            if (x >= cols) break;
            const kx = u / G, wa = (1 - kx) * (1 - ky), wb = kx * (1 - ky), wc = (1 - kx) * ky, wd = kx * ky;
            const over = a * wa + b * wb + c * wc + d * wd - EDGE;
            if (over <= 0) continue;
            let nx = gx[i] * wa + gx[i + 1] * wb + gx[i + gw] * wc + gx[i + gw + 1] * wd;
            let ny = gy[i] * wa + gy[i + 1] * wb + gy[i + gw] * wc + gy[i + gw + 1] * wd;
            let nz = Math.sqrt(over);
            const len = Math.hypot(nx, ny, nz);
            nx /= len; ny /= len; nz /= len;
            const rim = 1 - nz;
            // white: the upper rim, a window above, a small glint below
            const hot = step(0.42, 0.8, rim) * clamp(-ny * 1.25 - nx * 0.45 - 0.25)
              + step(0.95, 0.99, -0.34 * nx - 0.58 * ny + 0.74 * nz) * 0.95
              + step(0.985, 0.997, 0.5 * nx + 0.52 * ny + 0.69 * nz) * 0.6;
            // ink: thin over the middle, solid where light comes through the edge
            const red = 0.4 + 0.3 * rim + step(0.2, 0.6, rim) * (ny > 0 ? 0.65 * ny : -0.4 * ny);
            px[y * cols + x] = hot > NOISE[(y % N) * N + x % N] ? HOT
              : red > NOISE[((y + 13) % N) * N + (x + 7) % N] ? INK : SHADOW;
          }
        }
      }
    }

    // the largest mass, as shares of the page: what lights the panels
    const core = () => { const [x, y] = center(0, last || 0); return { x: x / (cols || 1), y: y / (rows || 1) }; };
    return { paint, splash, core };
  }

  return { create, tones, INK: [232, 26, 52] };
})();

if (typeof module !== 'undefined') module.exports = Blood;
