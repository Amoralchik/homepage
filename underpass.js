'use strict';
/* ================= underpass ================= */
/* Under a road bridge: posts in a row, daylight from the left and through the slots
   at the far end, a painted pier on the right. Printed in four colours whose order
   is by brightness, so shade turns red and light turns bone.

   The place is built once per size, as boxes seen from one spot, and kept as a
   brightness per pixel. paint() then only moves the light and dithers. Nothing here
   touches the page: it fills an ImageData. */

const Underpass = (() => {
  const RAMP = [[52, 13, 11], [172, 8, 8], [54, 98, 106], [218, 211, 162]]; // dark to light

  const EYE = 1.6, ROOF = 4.4, LEFT = -3.2, BACK = 30, FRONT = 3; // metres; the bridge starts at z = FRONT
  const SUN = [-0.75, 0.5, -0.45]; // towards it
  const PIER = 4.4; // how far off the painted pier stands
  const AT = { x: 0.31, y: 0.47 }; // the vanishing point, as a share of the picture

  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
  const hash = (x, y) => {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0;
    h = Math.imul(h ^ h >>> 13, 1274126177);
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
  };
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v);
    return mix(mix(hash(i, j), hash(i + 1, j), p), mix(hash(i, j + 1), hash(i + 1, j + 1), p), q);
  }
  const rough = (x, y) => noise(x, y) * 0.5 + noise(x * 2.1 + 9, y * 2.1) * 0.3 + noise(x * 4.7, y * 4.7 + 5) * 0.2;

  // 8 x 8 ordered dither, thresholds between 0 and 1
  const BAYER = Float32Array.from({ length: 64 }, (_, i) => {
    let v = 0;
    for (let b = 0, x = i & 7, y = i >> 3; b < 3; b++) v = v << 2 | ((x >> b & 1) ^ (y >> b & 1)) << 1 | y >> b & 1;
    return (v + 0.5) / 64;
  });

  /* ---------- the place ---------- */

  const GROUND = 0, CEILING = 1, END = 2, SKY = 3, STONE = 4, BEAM = 5, POST = 6, PAINTED = 7, PAVEMENT = 8, HOUSE = 9;

  // boxes: [x0, x1, y0, y1, z0, z1, kind, lean]; pierX: where the pier begins
  function build(pierX) {
    const out = [];
    const box = (...b) => { b[7] = b[7] || 0; out.push(b); };
    for (let z = 5; z < BACK; z += 1.5) box(LEFT, 40, ROOF - 0.42, ROOF, z, z + 0.32, BEAM);
    for (const x of [LEFT, 5.5, 11, 16.5]) box(x, x + 0.45, ROOF - 0.7, ROOF, FRONT, BACK, BEAM);
    box(1.1, 1.24, ROOF - 0.72, ROOF - 0.58, FRONT, BACK, BEAM); // a pipe
    for (let z = 7.5; z < BACK; z += 5) box(LEFT, LEFT + 0.5, 0, ROOF, z, z + 0.55, STONE);
    for (const x of [5.5, 11, 16.5]) for (let z = 13; z < BACK; z += 5) box(x, x + 0.5, 0, ROOF, z, z + 0.55, STONE);
    for (let i = 0; i < 7; i++) box(3.5 - i * 0.82 + i * i * 0.03, 3.59 - i * 0.82 + i * i * 0.03, 0, 2.1 - hash(i, 3) * 0.12, 5.2 + i * 2.5, 5.29 + i * 2.5, POST, (hash(i, 5) - 0.5) * 0.05);
    box(pierX, pierX + 30, 0, ROOF, PIER, PIER + 0.6, PAINTED);
    box(-9, LEFT + 0.75, 0, 0.15, 0, BACK + 30, PAVEMENT);
    box(-14, -9, 0, 11, 3, BACK + 30, HOUSE);
    return out;
  }

  /* where a ray from (0, EYE, 0) along (dx, dy, 1) enters a box: its distance, and
     in face which side it met (0: x, 1: y, 2: z) */
  let face = 0;
  function enter(b, ox, oy, oz, dx, dy, dz) {
    ox -= b[7] * oy; dx -= b[7] * dy; // a leaning box is an upright one in a slanted world
    let near = 0, far = Infinity;
    for (let a = 0; a < 3; a++) {
      const o = a === 0 ? ox : a === 1 ? oy : oz, d = (a === 0 ? dx : a === 1 ? dy : dz) || 1e-9;
      let p = (b[a * 2] - o) / d, q = (b[a * 2 + 1] - o) / d;
      if (p > q) { const s = p; p = q; q = s; }
      if (p > near) { near = p; face = a; }
      if (q < far) far = q;
    }
    return near < far && near > 0 ? near : Infinity;
  }

  /* ---------- the paint on the pier ---------- */

  // fat round letters as strokes, in a box 1 wide and 1.5 high, y down
  const LETTERS = [
    [[0.15, 0.1, 0.12, 1.4], [0.85, 0.1, 0.88, 1.4], [0.15, 0.75, 0.85, 0.7]],
    [[0.5, 0.1, 0.12, 0.45], [0.12, 0.45, 0.14, 1.1], [0.14, 1.1, 0.5, 1.4], [0.5, 1.4, 0.88, 1.05], [0.88, 1.05, 0.86, 0.42], [0.86, 0.42, 0.5, 0.1]],
    [[0.1, 1.4, 0.15, 0.1], [0.15, 0.1, 0.5, 0.85], [0.5, 0.85, 0.87, 0.1], [0.87, 0.1, 0.92, 1.4]],
    [[0.15, 0.1, 0.15, 1.4], [0.15, 0.1, 0.85, 0.14], [0.15, 0.75, 0.75, 0.72], [0.15, 1.4, 0.88, 1.36]],
  ];
  // how far (x, y) is from letter n's strokes
  function toLetter(n, x, y) {
    let best = 9;
    for (const [ax, ay, bx, by] of LETTERS[n]) {
      const ux = bx - ax, uy = by - ay, k = clamp(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy));
      best = Math.min(best, Math.hypot(x - ax - ux * k, y - ay - uy * k));
    }
    return best;
  }
  // brightness of the paint at (u, v) metres from the pier's edge and the ground, or -1.
  // HO over ME, each letter s wide
  function tag(u, v, s) {
    const X = (u - s * 0.42) / s, Y = (2.72 - v) / s;
    let out = -1;
    for (let n = 0; n < 4; n++) {
      const tilt = (n % 2 ? -0.06 : 0.05), px = X - (n % 2) * 1.16, py = Y - (n >> 1) * 1.72 - (n % 2) * 0.1;
      if (px < -0.5 || px > 1.5 || py < -0.5 || py > 2) continue;
      const d = toLetter(n, px + tilt * py, py - tilt * px);
      if (d < 0.155) out = 0.97 - 0.2 * smooth(0.5, 1.5, py) * noise(px * 9, py * 9);
      else if (d < 0.245) out = Math.max(out, 0.34);
      else if (d < 0.29 && out < 0) out = 0.86;
    }
    return out;
  }

  /* ---------- light ---------- */

  // direct sun on (x, y, z): past the edge of the bridge, the columns, and the leaves outside
  function sunAt(x, y, z, blockers) {
    const side = x > LEFT ? (x - LEFT) / -SUN[0] : 0, front = z > FRONT ? (z - FRONT) / -SUN[2] : 0;
    const edge = 1 - smooth(ROOF - 1.5, ROOF - 0.5, y + SUN[1] * Math.min(side, front));
    if (!edge) return 0;
    for (const b of blockers) if (enter(b, x, y, z, SUN[0], SUN[1], SUN[2]) < Infinity) return 0;
    return edge * smooth(0.3, 0.55, rough(x * 0.55 + z * 0.3 + 3, z * 0.45 + 11));
  }
  // how much open sky reaches a point: from the left side and from in front
  const fromLeft = (x, y) => { const d = Math.max(0, x - LEFT); return 1 - d / Math.hypot(d, ROOF - y * 0.5); };
  const fromFront = z => { const d = Math.max(0, z - 1); return 1 - d / Math.hypot(d, 7); };

  function shade(kind, side, x, y, z, blockers, pierX, tagSize) {
    const sky = fromLeft(x, y), front = fromFront(z), depth = smooth(8, BACK, z);
    switch (kind) {
      case GROUND: {
        const stain = rough(x * 0.7, z * 0.5), grit = noise(x * 13, z * 9);
        let v = 0.17 + 0.36 * sky + 0.34 * front + (stain - 0.5) * 0.5 + (grit - 0.5) * 0.24 - 0.1 * depth;
        v += 0.34 * sunAt(x, 0.001, z, blockers);
        if (noise(x * 11 + 40, z * 7) * noise(x * 1.3, z * 0.9 + 7) > 0.6) v -= 0.36; // litter and leaves
        for (const b of blockers) { // dark where things stand
          const d = Math.hypot(Math.max(b[0] - x, 0, x - b[1]), Math.max(b[4] - z, 0, z - b[5]));
          if (d < 0.5) v -= 0.22 * (1 - d / 0.5);
        }
        return v;
      }
      case CEILING: return 0.03 + 0.26 * sky + 0.2 * front + (rough(x * 0.8, z * 0.8) - 0.5) * 0.3;
      case BEAM: {
        const v = side === 1 ? 0.07 + 0.24 * sky : side === 2 ? 0.27 + 0.24 * sky : 0.18 + 0.3 * sky;
        return v + 0.2 * front - 0.13 * depth + (rough(x * 1.1, z * 1.1 + y * 3) - 0.5) * 0.4 - 0.1 * smooth(0, 9, x);
      }
      case STONE: {
        const v = side === 0 ? 0.12 + 0.2 * sky : 0.24 + 0.3 * sky;
        return v + 0.16 * front - 0.1 * depth + (rough(x * 2 + z, y * 1.3) - 0.5) * 0.3 - 0.12 * (1 - smooth(0, 0.5, y));
      }
      case POST: return (side === 0 ? 0.55 : 0.98) - 0.32 * smooth(10, 24, z) - (noise(z * 7, y * 9) > 0.8 ? 0.25 : 0);
      case PAINTED: {
        if (side !== 2) return 0.3 + (rough(z * 2, y * 2) - 0.5) * 0.3;
        const u = x - pierX, streak = noise(u * 9, y * 0.6);
        const paint = tagSize ? tag(u, y, tagSize) : -1; // no room for it on a phone
        if (paint >= 0) return paint - 0.06 * streak;
        const edge = u < 0.22 ? 0.17 : 0; // the corner is worn down to the red
        return 0.63 - edge + (rough(u * 1.6, y * 1.4) - 0.5) * 0.34 - 0.16 * streak * smooth(1, 4, y) - 0.2 * (1 - smooth(0, 0.45, y));
      }
      case PAVEMENT: return side === 0 ? 0.3 : 0.86 + (rough(x * 2, z * 2) - 0.5) * 0.3 - (Math.abs(z % 1.2) < 0.06 ? 0.2 : 0) - 0.12 * depth;
      case HOUSE: { // sunlit, with windows, behind leaves
        const window = (z % 2.6) > 1.5 && (y % 2.9) > 1.1 && (y % 2.9) < 2.5;
        const leaf = rough(z * 0.9, y * 0.9 + 30) + 0.25 * noise(z * 6, y * 6) > 0.72;
        return leaf ? 0.36 + 0.4 * noise(z * 8, y * 8) : window ? 0.56 : 0.95 - 0.12 * noise(z, y * 4);
      }
      case END: {
        const v = 0.1 + 0.12 * sky + (rough(x * 0.7, y) - 0.5) * 0.2;
        return v;
      }
      default: return 1;
    }
  }
  // the slots in the far wall, full of daylight
  const isSlot = (x, y) => x > 1 && y > 1.25 && y < 3.05 && (x % 3.1) > 0.45 && (x * 2.4 % 1) > 0.2;

  /* ---------- a picture instead ---------- */

  const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const STEPS = RAMP.map(c => luma(...c));

  // a picture already printed in these four colours, dots and all: where each pixel lies
  // on the way from maroon to bone. null if it is any other picture
  function ownTones(rgba) {
    const n = rgba.length / 4, out = new Float32Array(n);
    let off = 0;
    for (let i = 0; i < n; i++) {
      let best = Infinity;
      for (let s = 0; s < 3; s++) {
        const a = RAMP[s], b = RAMP[s + 1];
        let dot = 0, len = 0, d = 0;
        for (let c = 0; c < 3; c++) { dot += (rgba[i * 4 + c] - a[c]) * (b[c] - a[c]); len += (b[c] - a[c]) ** 2; }
        const k = clamp(dot / len);
        for (let c = 0; c < 3; c++) d += (rgba[i * 4 + c] - mix(a[c], b[c], k)) ** 2;
        if (d < best) { best = d; out[i] = (s + k) / 3; }
      }
      if (best > 32 * 32) off++;
    }
    return off < n * 0.3 ? out : null;
  }

  /* rgba image data as brightness for the four colours. It goes through how bright
     they really are, then the middle is moved so that any picture gets both its red
     and its bone. bright: 1 is as is */
  function tones(rgba, bright = 1) {
    const own = ownTones(rgba);
    if (own) return own.map(v => v ** (1 / (bright * bright)));
    const n = rgba.length / 4, out = new Float32Array(n), count = new Uint32Array(256);
    const rank = share => { let k = 0, sum = count[0]; while (sum < n * share && k < 255) sum += count[++k]; return k; };
    for (let i = 0; i < n; i++) count[Math.round(out[i] = luma(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]))]++;
    const lo = rank(0.02), span = Math.max(24, rank(0.98) - lo);
    count.fill(0);
    for (let i = 0; i < n; i++) {
      const l = mix(STEPS[0], STEPS[3], clamp((out[i] - lo) / span)), k = l < STEPS[1] ? 0 : l < STEPS[2] ? 1 : 2;
      out[i] = (k + (l - STEPS[k]) / (STEPS[k + 1] - STEPS[k])) / 3;
      count[Math.round(out[i] * 255)]++;
    }
    const bend = clamp(Math.log(0.48) / Math.log(clamp(rank(0.5) / 255, 0.02, 0.98)), 0.6, 1.9) / (bright * bright);
    for (let i = 0; i < n; i++) out[i] **= bend;
    return out;
  }

  /* ---------- drawing ---------- */

  function create() {
    let cols = 0, rows = 0, shown = null; // shown: the picture in place of the bridge
    let lit, dim, slot; // brightness by day and by night; where a slot is, its x in metres, else 0

    function size(w, h) {
      const n = w * h, f = Math.max(w * 0.62, h * 0.8), cx = w * AT.x, cy = h * AT.y;
      const pierX = (w * 0.835 - cx) / f * PIER, tagSize = w * 0.165 < 45 ? 0 : w * 0.165 / f * PIER / 2.9;
      const boxes = build(pierX), blockers = boxes.filter(b => b[6] === STONE || b[6] === POST || b[6] === PAINTED);
      const dist = new Float32Array(n).fill(Infinity), kind = new Uint8Array(n).fill(SKY), side = new Uint8Array(n);
      lit = new Float32Array(n); dim = new Float32Array(n); slot = new Float32Array(n);
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        const dx = (x + 0.5 - cx) / f, dy = (cy - y - 0.5) / f;
        let t = dy < 0 ? EYE / -dy : (ROOF - EYE) / Math.max(dy, 1e-6), k = dy < 0 ? GROUND : CEILING;
        if (k === CEILING && dx * t < LEFT) { t = Infinity; k = SKY; }
        if (t > BACK && dx * BACK > LEFT) { t = BACK; k = END; }
        dist[i] = t; kind[i] = t < 200 ? k : SKY;
      }
      for (const b of boxes) { // only where it can be on the picture
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const z of [Math.max(b[4], 0.2), b[5]]) for (const X of [b[0] - 0.1, b[1] + 0.1]) { x0 = Math.min(x0, cx + f * X / z); x1 = Math.max(x1, cx + f * X / z); }
        for (const z of [Math.max(b[4], 0.2), b[5]]) for (const Y of [b[2], b[3]]) { y0 = Math.min(y0, cy - f * (Y - EYE) / z); y1 = Math.max(y1, cy - f * (Y - EYE) / z); }
        x0 = clamp(Math.floor(x0), 0, w); x1 = clamp(Math.ceil(x1) + 1, 0, w); y0 = clamp(Math.floor(y0), 0, h); y1 = clamp(Math.ceil(y1) + 1, 0, h);
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
          const t = enter(b, 0, EYE, 0, (x + 0.5 - cx) / f, (cy - y - 0.5) / f, 1), i = y * w + x;
          if (t < dist[i]) { dist[i] = t; kind[i] = b[6]; side[i] = face; }
        }
      }
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        const t = dist[i], X = (x + 0.5 - cx) / f * t, Y = EYE + (cy - y - 0.5) / f * t;
        if (kind[i] === END && isSlot(X, Y)) { slot[i] = X; lit[i] = 0.98; continue; }
        lit[i] = kind[i] === SKY ? 1 : Math.max(0, shade(kind[i], side[i], X, Y, t, blockers, pierX, tagSize) + (hash(x, y) - 0.5) * 0.07);
      }
      darken();
    }
    // night deepens the shade, street lamps keep the rest
    function darken() { for (let i = 0; i < lit.length; i++) dim[i] = 0.92 * lit[i] ** 1.9; }
    function show(photo) { lit = photo; dim = new Float32Array(photo.length); slot = new Float32Array(photo.length); darken(); }

    /* px: Uint32Array of w * h (ABGR) · opts: t in ms · day 0 to 1 · ramp: four
       colours, dark to light · torch: { x, y, k } in pixels · still: no motion ·
       photo: w * h from tones(), to print instead of the bridge */
    function paint(px, w, h, opts) {
      const photo = opts.photo || null;
      if (w !== cols || h !== rows || photo !== shown) {
        cols = w; rows = h; shown = photo;
        if (photo) show(photo); else size(w, h);
      }
      const T = opts.still ? 0 : (opts.t || 0) / 1000, day = opts.day ?? 1;
      const color = (opts.ramp || RAMP).map(([r, g, b]) => (255 << 24 | Math.round(b) << 16 | Math.round(g) << 8 | Math.round(r)) >>> 0);
      const torch = opts.torch && opts.torch.k > 0.01 && !opts.still ? opts.torch : null, R = Math.min(w, h) * 0.34;
      // clouds pass over: a slow wave of shade, coarse, blended across
      const wave = new Float32Array(w + 1);
      for (let x = 0; x <= w; x++) wave[x] = 1 - 0.13 * smooth(0.4, 0.75, noise(x / w * 1.6 - T * 0.05, T * 0.035));
      // every so often something long drives by behind the slots
      const lorry = opts.still ? -99 : 34 - (T % 47) * 5;
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        let v = mix(dim[i], lit[i], day) * wave[x];
        if (slot[i] && slot[i] > lorry && slot[i] < lorry + 9) v *= 0.42;
        if (torch) {
          const dx = x - torch.x, dy = y - torch.y, d = (dx * dx + dy * dy) / (R * R);
          if (d < 1) v += torch.k * (1 - d) * (1 - d) * (0.1 + 0.55 * lit[i]);
        }
        const s = clamp(v, 0, 0.9999) * 3, k = s | 0;
        px[i] = color[s - k > BAYER[(y & 7) << 3 | x & 7] ? k + 1 : k];
      }
    }
    return { paint };
  }

  return { create, tones, RAMP };
})();

if (typeof module !== 'undefined') module.exports = Underpass;
