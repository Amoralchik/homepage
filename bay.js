'use strict';
/* ================= bay ================= */
/* A bay with a lighthouse, drawn as pixels in five colours. The hour picks the
   colours, the light and where the sun is; the weather adds cloud, rain, snow,
   fog and storms. Nothing here touches the page: paint() fills an ImageData.

   Every pixel gets a tone from 0 to 1. An ordered dither then picks one of the
   two nearest colours of the ramp, dark to light. */

const Bay = (() => {
  const RAMPS = {
    night:   ['#090e24', '#17234c', '#2d4180', '#6d86c8', '#f5edc6'],
    dawn:    ['#231a3d', '#5f2f5e', '#c0566c', '#f6a07a', '#ffe9c4'],
    morning: ['#1b2a49', '#3b5d8a', '#6f9fc2', '#f0cfa8', '#fff6de'],
    noon:    ['#14304c', '#1f608f', '#3f97c6', '#a4dcea', '#fffbe6'],
    golden:  ['#2a1b3c', '#74395a', '#d56c50', '#f8b564', '#ffeebc'],
    dusk:    ['#151337', '#3a2868', '#823f86', '#e2756d', '#ffdba4'],
    greyDay:   ['#14222c', '#324c5b', '#5f7d88', '#a3b9b8', '#eef0e2'],
    greyNight: ['#0a101d', '#1a2839', '#32475b', '#688297', '#eae5c8'],
  };
  for (const k in RAMPS) RAMPS[k] = RAMPS[k].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));

  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, k) => a + (b - a) * k;
  const mixRamp = (a, b, k) => a.map((c, i) => c.map((v, j) => mix(v, b[i][j], k)));

  /* ---------- the hour ---------- */

  // which ramp at which hour; in step with the page's phases, not the real sun,
  // so that the text on the page always suits the sky
  const RISE = 6, SET = 20;
  const STOPS = [
    [4.4, 'night'], [5.7, 'dawn'], [6.8, 'dawn'], [8.4, 'morning'], [10, 'noon'],
    [17, 'noon'], [19.2, 'golden'], [20.4, 'dusk'], [21.7, 'night'],
  ];

  // hour 0–24 → colours, daylight 0–1 and the sun and moon (x as a share of the
  // width, y as a share of the sky, 1 = on the horizon)
  function sky(hour) {
    let ramp = RAMPS.night;
    for (let i = 0; i < STOPS.length - 1; i++) {
      const [t0, a] = STOPS[i], [t1, b] = STOPS[i + 1];
      if (hour >= t0 && hour < t1) { ramp = mixRamp(RAMPS[a], RAMPS[b], (hour - t0) / (t1 - t0)); break; }
    }
    const day = clamp(Math.min((hour - RISE + 1.2) / 1.8, (SET + 1.2 - hour) / 1.8));
    const arc = p => ({ x: 0.1 + 0.62 * p, y: 1.06 - 0.86 * Math.sin(clamp(p) * Math.PI) });
    const p = (hour - RISE) / (SET - RISE);
    const q = (hour - SET + 24) % 24 / (24 - SET + RISE);
    return { ramp, day, sun: p > -0.05 && p < 1.05 ? arc(p) : null, moon: q <= 1 ? arc(q) : null };
  }

  /* ---------- the weather ---------- */

  // cover: how much cloud · grey: how far the colours drain
  const WX = {
    none:    { cover: 0.12, grey: 0,    rain: 0,    snow: 0, fog: 0,   storm: 0 },
    clear:   { cover: 0.12, grey: 0,    rain: 0,    snow: 0, fog: 0,   storm: 0 },
    clouds:  { cover: 0.55, grey: 0.3,  rain: 0,    snow: 0, fog: 0,   storm: 0 },
    overcast:{ cover: 0.85, grey: 0.65, rain: 0,    snow: 0, fog: 0,   storm: 0 },
    fog:     { cover: 0.5,  grey: 0.6,  rain: 0,    snow: 0, fog: 1,   storm: 0 },
    drizzle: { cover: 0.75, grey: 0.6,  rain: 0.3,  snow: 0, fog: 0.2, storm: 0 },
    rain:    { cover: 0.9,  grey: 0.8,  rain: 0.7,  snow: 0, fog: 0.15, storm: 0 },
    snow:    { cover: 0.8,  grey: 0.65, rain: 0,    snow: 1, fog: 0.15, storm: 0 },
    storm:   { cover: 1,    grey: 0.9,  rain: 1,    snow: 0, fog: 0.1, storm: 1 },
  };
  function weather(a, b = a, k = 0) {
    const A = WX[a] || WX.none, B = WX[b] || WX.none, out = {};
    for (const key in A) out[key] = mix(A[key], B[key], k);
    return out;
  }

  /* ---------- noise ---------- */

  const hash = (x, y) => {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  // a cloud texture that repeats every 256 px, so it can drift for ever
  const N = 256;
  let tile = null;
  function noiseTile() {
    if (tile) return tile;
    tile = new Float32Array(N * N);
    const sm = t => t * t * (3 - 2 * t);
    let amp = 0.5;
    for (const p of [4, 8, 16, 32, 64]) {
      const s = N / p;
      for (let y = 0; y < N; y++) {
        const yi = Math.floor(y / s), yf = sm(y / s - yi), y1 = (yi + 1) % p;
        for (let x = 0; x < N; x++) {
          const xi = Math.floor(x / s), xf = sm(x / s - xi), x1 = (xi + 1) % p;
          const a = hash(xi + p * 91, yi), b = hash(x1 + p * 91, yi), c = hash(xi + p * 91, y1), d = hash(x1 + p * 91, y1);
          tile[y * N + x] += amp * mix(mix(a, b, xf), mix(c, d, xf), yf);
        }
      }
      amp *= 0.5;
    }
    return tile;
  }
  const noise = (x, y) => noiseTile()[(Math.floor(y) & 255) * N + (Math.floor(x) & 255)];

  const BAYER = (() => {
    let b = [[0]];
    while (b.length < 8) {
      const n = b.length;
      b = Array.from({ length: n * 2 }, (_, y) => Array.from({ length: n * 2 }, (_, x) =>
        4 * b[y % n][x % n] + [[0, 2], [3, 1]][(y / n) | 0][(x / n) | 0]));
    }
    return Float32Array.from(b.flat(), v => (v + 0.5) / 64);
  })();

  /* ---------- the land: drawn once per size ---------- */

  const SKY = 0, FAR = 1, HILL = 2, TREE = 3, ROCK = 4, TOWER = 5, WINDOW = 6, LAMP = 7, NEAR = 8, WATER = 9, ROOF = 10;
  // tone = night + shade * nightSpan, by day the same with the second pair
  const TONES = [];
  TONES[FAR] = [0.15, 0.2, 0.38, 0.46];
  TONES[HILL] = [0.09, 0.09, 0.2, 0.24];
  TONES[TREE] = [0.02, 0.1, 0.07, 0.26];
  TONES[ROCK] = [0.06, 0.14, 0.13, 0.36];
  TONES[TOWER] = [0.18, 0.42, 0.34, 0.66];
  TONES[NEAR] = [0, 0.05, 0.01, 0.15];
  TONES[ROOF] = [0.02, 0.08, 0.1, 0.16];

  function land(cols, rows) {
    const u = rows / 120, hz = Math.round(rows * 0.66);
    const kind = new Uint8Array(cols * rows), shade = new Float32Array(cols * rows), snowy = new Uint8Array(cols * rows);
    for (let i = hz * cols; i < kind.length; i++) kind[i] = WATER;
    const put = (x, y, k, s) => {
      x = Math.round(x); y = Math.round(y);
      if (x < 0 || y < 0 || x >= cols || y >= rows) return;
      kind[y * cols + x] = k;
      shade[y * cols + x] = clamp(s);
    };
    // a shape given as rows: half width at each height
    const stack = (cx, top, bottom, half, k, s) => {
      for (let y = Math.round(top); y < Math.round(bottom); y++) {
        const f = (y - top) / Math.max(1, bottom - top), w = half(f, y);
        for (let x = Math.round(cx - w); x <= Math.round(cx + w); x++) put(x, y, k, s((x - cx) / Math.max(1, w), f, x, y));
      }
    };

    // far mountains: a sunny left face, a shaded right one, snow on top
    const peaks = [[0.05, 30, 0.2], [0.27, 46, 0.2], [0.45, 31, 0.15], [0.61, 40, 0.18], [0.93, 34, 0.24]];
    for (let x = 0; x < cols; x++) {
      let h = 0, pk = peaks[0];
      for (const p of peaks) {
        const v = p[1] * u * (1 - Math.abs(x / cols - p[0]) / p[2]);
        if (v > h) { h = v; pk = p; }
      }
      h = Math.max(6 * u, h + (noise(x / u * 2.2, 40) - 0.48) * 15 * u);
      for (let y = Math.round(hz - h); y < hz; y++) {
        const n = noise(x / u * 2 + y / u * 1.3, y / u * 2 + 90) - 0.48;
        // the ridge between them wanders down to the right
        const down = 1 - (hz - y) / (pk[1] * u);
        const lit = x / cols + n * 0.05 + (noise(7, y / u * 4) - 0.48) * 0.05 < pk[0] + down * 0.05;
        const cap = hz - y > (pk[1] * 0.66 + n * 34) * u;
        put(x, y, FAR, cap ? (lit ? 1 : 0.62) : (lit ? 0.46 : 0.16) + n * 0.6);
      }
    }

    const pine = (cx, base, h, k, lift = 0) => stack(cx, base - h, base, (f, y) => {
      const step = Math.max(2, Math.round(h / 6));
      return f * h * 0.27 * (0.55 + 0.45 * (((y - Math.round(base - h)) % step) / (step - 1)));
    }, k, (s, f, x, y) => 0.5 - s * 0.4 + (hash(x, y) - 0.5) * 0.5 + lift);

    // wooded hills on the left, sinking towards the middle
    const hill = x => (5 + 13 * clamp(1 - x / cols / 0.42) + (noise(x / u, 150) - 0.48) * 14) * u;
    for (let x = 0; x < cols; x++) {
      const h = Math.max(1.5 * u, hill(x));
      for (let y = Math.round(hz - h); y < hz; y++) put(x, y, HILL, 0.3 + noise(x / u * 3, y / u * 6));
    }
    for (let x = 0, i = 0; x < cols * 0.5; x += (2.4 + hash(i, 7) * 4) * u, i++) {
      pine(x, hz - hill(x) * (0.2 + 0.8 * hash(i, 3)) + u, (7 + hash(i, 5) * 8) * u, TREE);
    }

    // the headland on the right
    const cape = x => {
      const k = clamp((x / cols - 0.63) / 0.13);
      return k * k * (3 - 2 * k) * (11 + (noise(x / u * 1.4, 200) - 0.48) * 7) * u;
    };
    const shore = x => hz + clamp((x / cols - 0.6) / 0.12) * (3.5 + 3 * noise(x / u * 2, 230)) * u;
    for (let x = Math.floor(cols * 0.6); x < cols; x++) {
      for (let y = Math.round(hz - cape(x)); y < shore(x); y++) {
        put(x, y, ROCK, (y > hz ? -0.1 : 0.2) + (noise(x / u * 5, y / u * 9 + 20) - 0.3) * 1.2);
      }
    }
    // a pier on posts
    const pier = Math.round(hz + 1.5 * u);
    for (let x = Math.round(cols * 0.66 - 22 * u); x < cols * 0.68; x++) {
      for (let j = 0; j < Math.max(1, Math.round(u)); j++) put(x, pier + j, ROOF, 0.9);
      if (x % Math.max(3, Math.round(6 * u)) === 0) for (let y = pier; y < pier + 5 * u; y++) put(x, y, ROOF, 0.1);
    }

    const tx = Math.round(cols * 0.81), base = Math.round(hz - 9 * u);
    for (let i = 0; i < 7; i++) {
      const x = tx + (25 + i * 5.5 + hash(i, 61) * 3) * u;
      if (x < cols + 6 * u) pine(x, hz - cape(Math.min(cols - 1, x)) + 2 * u, (13 + hash(i, 62) * 11) * u, TREE);
    }
    // the keeper's cottage
    const cw = 7.5 * u, cx = tx + 13 * u;
    stack(cx, base - 7 * u, base + 2 * u, () => cw, TOWER, s => 0.62 - s * 0.14);
    stack(cx, base - 13 * u, base - 6.5 * u, f => cw * (0.62 + 0.5 * f), ROOF, (s, f) => 0.4 + f * 0.5);
    stack(cx + 4.5 * u, base - 16 * u, base - 11 * u, () => 0.9 * u, ROOF, () => 0.8);
    for (const o of [-3.6, 3.4]) stack(cx + o * u, base - 4.5 * u, base - 1.5 * u, () => 1.1 * u, WINDOW, () => 1);
    // the tower: striped, a gallery, the lamp and its cap
    const top = base - 38 * u;
    stack(tx, top, base + 2 * u, f => (2.9 + 1.7 * f) * u, TOWER, (s, f) => ((f > 0.2 && f < 0.4) || (f > 0.62 && f < 0.82) ? 0.18 : 0.9) - s * 0.22 - (s > 0.4 ? 0.2 : 0));
    stack(tx, base - 14 * u, base - 11.5 * u, () => 0.6 * u, WINDOW, () => 1);
    stack(tx, top - 1.4 * u, top + 0.6 * u, () => 4.4 * u, ROOF, () => 0.3);
    stack(tx, top - 6.4 * u, top - 1.4 * u, () => 2 * u, LAMP, () => 1);
    stack(tx, top - 10 * u, top - 6 * u, f => 3.4 * u * f, ROOF, s => 0.5 - s * 0.4);

    // dark pines and reeds close by, in the lower left corner
    for (let i = 0; i < 6; i++) pine((2 + i * 7.5 + hash(i, 81) * 4) * u, rows + 6 * u, (52 - i * 6.5 + hash(i, 82) * 9) * u, NEAR);
    for (let i = 0; i < cols / u / 5; i++) {
      const x = hash(i, 91) * cols * 0.62, h = (4 + hash(i, 92) * 11) * u, lean = (hash(i, 93) - 0.4) * 0.3;
      for (let j = 0; j < h; j++) put(x + j * lean, rows - j, NEAR, 0.4 + j / h);
    }

    // where snow can lie: the top few pixels of anything on the ground
    const deep = Math.max(1, Math.round(1.6 * u));
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = y * cols + x, k = kind[i];
      if (k === SKY || k === WATER || k === LAMP || k === WINDOW || k === TOWER) continue;
      const up = y >= deep ? kind[i - deep * cols] : SKY;
      if (k === HILL || (k === ROCK && y < hz && hash(x, y) < 0.7) || (up !== k && (k !== FAR || y < hz)) || (k === TREE && shade[i] > 0.62)) snowy[i] = 1;
    }
    return { cols, rows, u, hz, kind, shade, snowy, lampX: tx, lampY: Math.round(top - 4 * u) };
  }

  /* ---------- painting ---------- */

  function create() {
    let L = null, buf = null;

    /* px: Uint32Array of cols × rows (an ImageData's buffer).
       hour: 0–24 · wx: from weather() · t: ms
       tint(rgb): recolours the ramp · sun, moon, stars: false hides them
       still: nothing that moves by itself */
    function paint(px, cols, rows, { hour, wx, t = 0, tint, sun = true, moon = true, stars = true, still = false }) {
      if (!L || L.cols !== cols || L.rows !== rows) { L = land(cols, rows); buf = new Float32Array(cols * rows); }
      const { u, hz, kind, shade, snowy, lampX, lampY } = L;
      const T = t / 1000, S = sky(hour), day = S.day;
      const ramp = colours(S, wx, tint);

      // sun or moon, whichever is up; cloud swallows them
      const orb = S.sun && sun ? S.sun : !S.sun && S.moon && moon ? S.moon : null;
      const isSun = orb === S.sun;
      const veil = clamp(1.25 - wx.cover * 1.1 - wx.fog * 0.3);
      const ox = orb ? orb.x * cols : 0, oy = orb ? orb.y * hz : 0, or = (isSun ? 8 : 6) * u;
      const glow = orb ? (isSun ? 0.42 : 0.2) * veil : 0, reach = (isSun ? 30 : 20) * u;

      const lampOn = clamp(Math.max(1 - day * 1.3, wx.fog, wx.storm));
      const turn = T * 0.7 + 0.5, beam = still ? 0 : Math.cos(turn), face = still ? 0.5 : Math.max(0, Math.sin(turn));
      const beamR = 95 * u;

      const cut = 0.74 - 0.5 * wx.cover, heavy = Math.max(wx.rain, wx.storm, wx.snow * 0.5, wx.grey * 0.55);
      const cloudLit = mix(mix(0.36, 0.2, heavy), mix(0.86, 0.5, heavy), day);
      const drift = still ? 0 : Math.floor(T * (1.2 + wx.storm * 3));
      const tl = noiseTile();

      for (let y = 0; y < hz; y++) {
        const g = y / hz, air = mix(0.13 + 0.22 * g * g, 0.33 + 0.4 * g * Math.sqrt(g), day) - heavy * 0.05;
        const cy = Math.floor(y / u * 2.6) & 255, cu = Math.floor(y / u * 2.6 - 7) & 255;
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x, k = kind[i];
          let v;
          if (k === SKY) {
            v = air;
            if (stars && day < 0.6 && hash(x, y) < 0.0035 && g < 0.85) {
              const tw = still ? 1 : 0.7 + 0.3 * Math.sin(T * (0.6 + hash(y, x) * 1.6) + x);
              v += (0.35 + 0.5 * hash(x + 9, y)) * tw * (1 - day / 0.6) * veil;
            }
            if (orb) {
              const dx = x - ox, dy = y - oy, d = Math.sqrt(dx * dx + dy * dy);
              if (d < reach * 3) v += glow * Math.exp(-d / reach);
              if (d < or) {
                // the moon is a crescent: a bite out of its upper right
                const bite = !isSun && Math.hypot(dx - or * 0.5, dy + or * 0.3) < or * 0.85;
                v = mix(v, bite ? air + 0.08 : 1, veil);
              }
            }
            const cx = Math.floor((x + drift) / u * 1.1) & 255;
            const n = tl[cy * N + cx] - cut;
            if (n > 0) {
              const lit = clamp((tl[cy * N + cx] - tl[cu * N + cx]) * 2.2 + 0.1, -0.2, 0.25);
              v = mix(v, cloudLit + lit * (0.4 + 0.6 * day), clamp(n * 9) * 0.92);
            }
          } else v = ground(i, k);
          if (wx.fog) v = foggy(v, x, y);
          buf[i] = v;
        }
      }

      function ground(i, k) {
        if (k === WINDOW) return mix(0.98, 0.16, clamp(day * 1.4 - wx.grey * 0.5));
        if (k === LAMP) return mix(0.62, 1, lampOn);
        const c = TONES[k], s = shade[i];
        let v = mix(c[0] + s * c[1], c[2] + s * c[3], day);
        if (wx.snow && snowy[i] && hash(i, 5) < wx.snow * 1.2) v = Math.max(v, mix(k === NEAR ? 0.2 : 0.46, k === NEAR ? 0.6 : 0.88, day));
        return v;
      }
      function foggy(v, x, y) {
        const band = noise((x + drift * 1.6) / u * 0.8, y / u * 1.8 + 60);
        const near = 1 - Math.min(1, Math.abs(y - hz) / (58 * u));
        return mix(v, mix(0.32, 0.72, day), clamp(wx.fog * (near * 0.75 + (band - 0.45) * 1.5), 0, 0.88));
      }

      // the lamp's beam sweeps around; it is widest when it points sideways
      if (lampOn > 0.05) {
        const side = beam < 0 ? -1 : 1, len = Math.abs(beam) * beamR;
        for (let y = Math.max(0, Math.floor(lampY - 14 * u)); y < Math.min(hz, lampY + 14 * u); y++) {
          for (let x = Math.max(0, Math.floor(lampX - beamR)); x < Math.min(cols, lampX + beamR); x++) {
            const i = y * cols + x, dx = x - lampX, dy = Math.abs(y - lampY), ax = Math.abs(dx);
            if (kind[i] === LAMP) continue;
            let a = 0.5 * Math.exp(-Math.hypot(dx, dy) / ((3 + 4 * face) * u));
            if (dx * side > 0 && ax < len && dy < ax * 0.1 + u) a += 0.34 * (1 - ax / len) * (1 - dy / (ax * 0.1 + u) * 0.6);
            if (a > 0.01) buf[i] += a * lampOn * (kind[i] === SKY ? 1 : 0.4);
          }
        }
      }

      // water: the picture above, upside down, broken up by the ripples
      const rough = 0.5 + wx.storm * 1.6 + wx.rain * 0.6, slow = still ? 0 : Math.floor(T * 5);
      for (let y = hz; y < rows; y++) {
        const dep = (y - hz) / (rows - hz), from = Math.max(0, 2 * hz - y - 1);
        const wob = Math.round(Math.sin(y / u * 1.7 + T * 1.6 * (still ? 0 : 1)) * (0.4 + dep * 3) * rough * u);
        const wide = (4 + dep * 13) * u;
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          if (kind[i] !== WATER) { buf[i] = wx.fog ? foggy(ground(i, kind[i]), x, y) : ground(i, kind[i]); continue; }
          let v = buf[from * cols + clamp(x + wob, 0, cols - 1)] * 0.8 + 0.02 - dep * 0.1 * (0.4 + day);
          const r = tl[(Math.floor(y / u * 11) & 255) * N + (Math.floor(x / u * 1.5 + slow) & 255)];
          if (r > 0.57) v += 0.1 + 0.05 * day; else if (r < 0.37) v -= 0.08;
          if (orb && glow) {
            const off = Math.abs(x - ox) / wide;
            if (off < 1 && hash((x / (2 * u)) | 0, y * 7 + (slow >> 1)) > 0.45 + off * 0.5) v += (isSun ? 0.42 : 0.34) * veil;
          }
          if (lampOn > 0.05 && Math.abs(x - lampX) < (1.5 + dep * 4) * u && hash((x / (2 * u)) | 0, y * 5 + slow) > 0.62) v += 0.4 * lampOn;
          if (wx.fog) v = foggy(v, x, y);
          buf[i] = v;
        }
      }
      if (wx.rain > 0.05) rings();
      boat();
      if (day > 0.5 && wx.cover < 0.7) birds();
      falling();
      const pack = ramp.map(c => (255 << 24 | Math.round(c[2]) << 16 | Math.round(c[1]) << 8 | Math.round(c[0])) >>> 0);
      for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
        const q = buf[i] * 4 + BAYER[(y & 7) * 8 + (x & 7)];
        px[i] = pack[q < 0 ? 0 : q >= 4 ? 4 : q | 0];
      }

      function dot(x, y, v, add) {
        x = Math.round(x); y = Math.round(y);
        if (x < 0 || y < 0 || x >= cols || y >= rows) return;
        const i = y * cols + x;
        buf[i] = add ? buf[i] + v : v;
      }
      function rings() {
        const n = Math.round(wx.rain * cols / u * 0.16);
        for (let i = 0; i < n; i++) {
          const life = still ? 0.4 : (T * 1.5 + hash(i, 31)) % 1, gen = still ? 0 : Math.floor(T * 1.5 + hash(i, 31));
          const y = hz + 5 * u + hash(i, gen) * (rows - hz - 6 * u), x = hash(gen, i + 400) * cols;
          if (kind[Math.min(rows - 1, Math.round(y)) * cols + Math.floor(x)] !== WATER) continue;
          const w = (1 + life * 4) * u;
          for (let a = 0; a < 12; a++) dot(x + Math.cos(a / 6 * Math.PI) * w, y + Math.sin(a / 6 * Math.PI) * w * 0.35, 0.24 * (1 - life), true);
        }
      }
      function boat() {
        const bx = cols * 0.4, by = Math.round(hz + 12 * u + (still ? 0 : Math.sin(T * 1.1) * (0.6 + wx.storm * 1.6) * u));
        const lo = mix(0.03, 0.1, day), hi = mix(0.5, 0.98, day) - wx.grey * 0.12;
        for (let j = 0; j < 3 * u; j++) for (let x = -7 * u + j; x <= 7 * u - j; x++) dot(bx + x, by + j, j < u ? mix(0.3, 0.7, day) : lo);
        for (let j = 0; j < 17 * u; j++) {
          dot(bx, by - j, lo);
          if (j > 2 * u && j < 16 * u) {
            const w = (16 * u - j) * 0.42;
            for (let x = 1; x < w; x++) dot(bx - x - 1, by - j, hi);
            for (let x = 1; x < w * 0.7; x++) dot(bx + x, by - j, hi - 0.24);
          }
        }
        for (let j = 0; j < 9 * u; j++) if (j % 2 === 0) for (let x = -4 * u; x < 2 * u; x++) if (hash(x + slow, j) > 0.4) dot(bx + x, by + 4 * u + j, 0.16 * (1 - j / (9 * u)), true);
      }
      function birds() {
        for (let i = 0; i < 4; i++) {
          const x = ((still ? 0.5 : T * 0.012) + i * 0.035 + hash(i, 51) * 0.03) % 1.2 * cols, y = (34 + i * 3.5 + hash(i, 52) * 5) * u;
          const up = still || Math.sin(T * 7 + i * 2) > 0 ? 1 : 0;
          for (let j = -3; j <= 3; j++) dot(x + j * u * 0.8, y - (up ? Math.abs(j) * 0.5 : -Math.abs(j) * 0.2) * u, 0.05);
        }
      }
      function falling() {
        const rain = Math.round(wx.rain * cols / u * 0.95), snow = Math.round(wx.snow * cols / u * 0.8);
        for (let i = 0; i < rain; i++) {
          const sp = 0.9 + hash(i, 71) * 0.6, p = (hash(i, 72) + T * sp) % 1, gen = Math.floor(hash(i, 72) + T * sp);
          const y = p * (rows + 10 * u) - 5 * u, slant = 0.25 + wx.storm * 0.3, len = (2 + wx.rain * 4) * u;
          const x = hash(i, gen + 73) * (cols + rows * slant) - p * rows * slant;
          for (let j = 0; j < len; j++) dot(x + j * slant, y - j, 0.26, true);
        }
        for (let i = 0; i < snow; i++) {
          const sp = 0.07 + hash(i, 74) * 0.08, q = hash(i, 75) + T * sp, p = q % 1;
          const x = hash(i, Math.floor(q) + 76) * cols + Math.sin(T * 0.8 + i) * 3 * u, s = hash(i, 77) < 0.3 ? 2 : 1;
          for (let b = 0; b < s; b++) for (let a = 0; a < s; a++) dot(x + a, p * rows + b, 1);
        }
      }
    }
    return { paint, lamp: () => (L ? { x: L.lampX / L.cols, y: L.lampY / L.rows } : null) };
  }

  // the five colours for this light and weather, dark to light
  function colours(S, wx, tint) {
    const grey = mixRamp(RAMPS.greyNight, RAMPS.greyDay, S.day);
    const r = mixRamp(S.ramp, grey, wx.grey);
    return tint ? r.map(tint) : r;
  }

  return { create, sky, weather, HORIZON: 0.66 };
})();

if (typeof module !== 'undefined') module.exports = Bay;
