'use strict';
/* ================= prints ================= */
/* Three ways to print a page. Courbes is a height map of highlands seen from
   above: contour lines with their heights, soft shading. Gravure is the same land
   under a low sun, engraved: only the thickness of the lines makes the light. Both
   can use the user's own picture as the land. Aquarelle is for pictures only, and
   paints them in watercolour.

   Drawn by WebGL 2 shaders, afresh every frame. The land itself is in terrain.js. */

const Prints = (() => {
  const INKS = { courbes: [106, 64, 176], gravure: [155, 46, 37], aquarelle: [22, 136, 143] };
  const PAPER = [239, 238, 234];
  const STEP = 100; // metres between two contour lines; every fifth is bold and numbered

  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

  /* ---------- heights ---------- */

  // three running means are close to a soft blur. wrap: the sides meet
  function blur(from, w, h, r, wrap) {
    let a = Float32Array.from(from), b = new Float32Array(w * h);
    const slide = (src, to, len, lines, step, next) => {
      const pick = i => (wrap ? ((i % len) + len) % len : clamp(i, 0, len - 1));
      for (let l = 0; l < lines; l++) {
        const o = l * next;
        let sum = 0;
        for (let i = -r; i <= r; i++) sum += src[o + pick(i) * step];
        for (let i = 0; i < len; i++) { to[o + i * step] = sum / (2 * r + 1); sum += src[o + pick(i + r + 1) * step] - src[o + pick(i - r) * step]; }
      }
    };
    for (let pass = 0; pass < 3; pass++) { slide(a, b, w, h, 1, w); slide(b, a, h, w, w, 1); }
    return a;
  }
  const pair = (a, b) => { const out = new Float32Array(a.length * 2); for (let i = 0; i < a.length; i++) { out[i * 2] = a[i]; out[i * 2 + 1] = b[i]; } return out; };

  /* the user's picture as land, dark is high: two numbers a pixel, how dark it is
     (0 to 1, stretched to the full range) and the same thing blurred, which is the
     smooth ground the lines follow. rgba: image data, w * h */
  function heights(rgba, w, h) {
    const n = w * h, tone = new Float32Array(n), count = new Uint32Array(256);
    for (let i = 0; i < n; i++) {
      tone[i] = 255 - (0.2126 * rgba[i * 4] + 0.7152 * rgba[i * 4 + 1] + 0.0722 * rgba[i * 4 + 2]);
      count[tone[i] | 0]++;
    }
    const rank = share => { let k = 0, sum = count[0]; while (sum < n * share && k < 255) sum += count[++k]; return k; };
    const lo = rank(0.02), span = Math.max(24, rank(0.98) - lo); // a plain picture stays plain
    for (let i = 0; i < n; i++) tone[i] = clamp((tone[i] - lo) / span);
    return pair(tone, blur(tone, w, h, Math.max(1, Math.round(Math.max(w, h) / 190))));
  }

  /* terrain.js, unpacked: { w, h, min, max, height, data, labels }. height is
     0 to 1, for min to max metres; data pairs it with a wide blur, which tells valleys
     from ridges */
  async function unpack({ size: n, min, max, data }) {
    const packed = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    const bytes = new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    const q = new Int32Array(n * n), height = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) { // each was stored as the miss of a guess from its neighbours
      const z = bytes[i] | bytes[n * n + i] << 8, x = i % n, l = x ? q[i - 1] : 0, u = i >= n ? q[i - n] : 0;
      q[i] = (z & 1 ? -(z + 1) / 2 : z / 2) + (x && i >= n ? l + u - q[i - n - 1] : l || u);
      height[i] = q[i] / 4095;
    }
    return { w: n, h: n, min, max, height, data: pair(height, blur(height, n, n, 5, true)), labels: findLabels(height, n, min, max) };
  }

  // the height at (x, y), both 0 to 1 across the land and repeating
  function heightAt({ height, w: n }, x, y) {
    const u = (x - Math.floor(x)) * n - 0.5 + n, v = (y - Math.floor(y)) * n - 0.5 + n, i = u | 0, j = v | 0, p = u - i, q = v - j;
    const at = (a, b) => height[(b % n) * n + a % n];
    return (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q;
  }

  /* where to write heights: summits, and spots on the bold lines where the line
     runs straight and has room. [{ x, y (0 to 1), m (metres), peak, angle }] */
  function findLabels(height, n, min, max) {
    const at = (x, y) => height[(((y | 0) + n) % n) * n + ((x | 0) + n) % n], out = [];
    const far = (x, y, d) => out.every(l => {
      const dx = Math.abs(l.x * n - x), dy = Math.abs(l.y * n - y);
      return Math.hypot(Math.min(dx, n - dx), Math.min(dy, n - dy)) > d;
    });
    const tops = [];
    for (let i = 0; i < n * n; i++) {
      const x = i % n, y = i / n | 0, v = height[i];
      if (v < 0.36 || v < at(x + 1, y) || v < at(x - 1, y) || v < at(x, y + 1) || v < at(x, y - 1)) continue;
      let top = true;
      for (let k = 0; k < 24 && top; k++) for (const r of [2, 5, 9]) if (at(x + n + Math.cos(k / 24 * 6.2832) * r, y + n + Math.sin(k / 24 * 6.2832) * r) >= v) { top = false; break; }
      if (top) tops.push([v, x, y]);
    }
    for (const [v, x, y] of tops.sort((a, b) => b[0] - a[0])) if (far(x, y, 34)) out.push({ x: (x + 0.5) / n, y: (y + 0.5) / n, m: Math.round(min + v * (max - min)), peak: true, angle: 0 });
    for (let i = 0; i < n * n; i++) {
      const c = (i * 7919) % (n * n), x = c % n, y = c / n | 0; // all over the land, not row by row
      const m = Math.round((min + height[c] * (max - min)) / STEP / 5) * STEP * 5, level = (m - min) / (max - min);
      if (Math.abs(height[c] - level) > 0.002) continue;
      const gx = (at(x + 2, y) - at(x - 2, y)) / 4, gy = (at(x, y + 2) - at(x, y - 2)) / 4, g = Math.hypot(gx, gy);
      if (g < 0.003 || g > 0.02) continue;
      const tx = -gy / g, ty = gx / g;
      if ([-4, -2, 2, 4].some(d => Math.abs(at(x + tx * d + 0.5, y + ty * d + 0.5) - level) > g * 1.5) || !far(x, y, 34)) continue;
      let angle = Math.atan2(ty, tx);
      if (Math.abs(angle) > Math.PI / 2) angle -= Math.sign(angle) * Math.PI; // never upside down
      out.push({ x: (x + 0.5) / n, y: (y + 0.5) / n, m, peak: false, angle });
    }
    return out;
  }

  /* ---------- shaders ---------- */

  const VERT = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1), 0, 1); }`;

  const COMMON = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 res;    // canvas pixels
uniform float unit;  // canvas pixels per CSS px; the shaders think in CSS px
uniform float time;
uniform vec3 ink, paper;
uniform vec3 pull;   // the cursor from the top left, and how strongly it acts
out vec4 color;
float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f *= f * (3.0 - 2.0 * f);
  vec4 a = vec4(hash(i), hash(i + vec3(1, 0, 0)), hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)));
  i.z += 1.0;
  vec4 b = vec4(hash(i), hash(i + vec3(1, 0, 0)), hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)));
  a = mix(a, b, f.z);
  return mix(mix(a.x, a.y, f.x), mix(a.z, a.w, f.x), f.y);
}
// 0 behind the clock and the search box, 1 away from them
float away(vec2 at, vec2 page) { return smoothstep(0.35, 1.15, length((at / page - vec2(0.5, 0.42)) / vec2(0.34, 0.26))); }
`;

  const LINES = COMMON + `
uniform bool engraved;   // Gravure, or else Courbes
uniform bool photo;      // the land is the user's picture
uniform bool negative;   // light ink on a dark page: cut the lights, not the shadows
uniform float bass;
uniform vec3 light;
uniform vec3 view;       // the land: where the page's corner is on it, and how wide it is
uniform vec2 levels;     // heights at the lowest and the highest point, counted in contour lines
uniform sampler2D land;

/* The land between its cells, without a kink: (height, blurred height, slope of the
   height per cell). Blended here from 16 exact samples: the card's own blending is
   so coarse that slow slopes come out in steps */
vec4 look(vec2 uv) {
  ivec2 size = textureSize(land, 0);
  vec2 p = uv * vec2(size) - 0.5, i = floor(p), f = p - i, g = 1.0 - f;
  vec2 w[4] = vec2[4](g * g * g / 6.0, 2.0 / 3.0 - f * f * (2.0 - f) * 0.5, 2.0 / 3.0 - g * g * (2.0 - g) * 0.5, f * f * f / 6.0);
  vec2 d[4] = vec2[4](-g * g * 0.5, f * (1.5 * f - 2.0), g * (2.0 - 1.5 * g), f * f * 0.5);
  vec4 sum = vec4(0);
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
    ivec2 at = ivec2(i) + ivec2(x, y) - 1;
    at = photo ? clamp(at, ivec2(0), size - 1) : ((at % size) + size) % size;
    vec2 v = texelFetch(land, at, 0).xy;
    sum += vec4(v * w[x].x * w[y].y, v.x * d[x].x * w[y].y, v.x * w[x].x * d[y].y);
  }
  return sum;
}

/* Ink for lines at whole values of v. slope: how fast v changes per pixel, so a
   line keeps its width however steep the land is. Where lines crowd closer than
   the screen can show they settle into an even tone, never into crumbs. */
float lines(float v, float slope, float width) {
  float cover = min(width * slope, 0.62), d = abs(v - floor(v + 0.5));
  float line = clamp((cover * 0.5 - d) / slope + 0.5, 0.0, 1.0);
  return mix(line, cover, smoothstep(0.4, 0.75, slope));
}
// tone: 0 light to 1 dark. along: a coordinate that runs with the lines
float engrave(float v, float slope, float tone, float along) {
  if (negative) tone = 1.0 - tone;
  float duty = 0.07 + 0.9 * smoothstep(0.05, 1.0, tone);
  duty = max(duty, min(0.9 * slope, 0.5));
  float d = abs(fract(v) - 0.5) * 2.0;
  float on = clamp((duty - d) * 0.5 / slope + 0.5, 0.0, 1.0);
  on = mix(on, duty, smoothstep(0.4, 0.75, slope));
  // in the dark the white lines break up into dashes
  float s = fract(along + floor(v) * 0.5), dash = smoothstep(0.66, 0.72, s) * (1.0 - smoothstep(0.94, 1.0, s));
  return mix(on, 1.0, dash * smoothstep(0.80, 0.88, tone));
}
float rate(float v) { return max(length(vec2(dFdx(v), dFdy(v))), 0.0025); }

void picture(vec2 at, vec2 page) {
  // a little magnified under the cursor. The slow swell keeps lines moving, and
  // gives empty skies some ground
  vec2 d = at - pull.xy, spot = at - d * 0.28 * pull.z * exp(-dot(d, d) / 26000.0);
  vec2 t = look(spot / page).xy;
  t.y += (noise(vec3(spot * 0.0045, time * 0.07)) - 0.5) * (0.14 + 0.1 * bass);
  float calm = mix(0.35, 1.0, away(at, page));
  if (!engraved) {
    float v = t.y * 20.0 + time * 0.12, r = rate(v);
    color = vec4(ink, 1) * max(lines(v, r, 1.5 * unit), lines(v / 5.0, r / 5.0, 3.6 * unit)) * calm;
  } else {
    float v = (at.y - t.y * 34.0 + 3.0 * sin(at.x * 0.006 + time * 0.4)) / 6.5;
    float tone = negative ? 1.0 - (1.0 - t.x) * calm : t.x * calm;
    color = vec4(ink, 1) * engrave(v, rate(v), tone, at.x / 9.0);
  }
}

void main() {
  vec2 page = res / unit, at = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / unit;
  if (photo) { picture(at, page); return; }
  vec4 t = look((at + view.xy) / view.z);
  float h = t.x, calm = away(at, page);
  // the slope as if the land were 1 wide, made steeper for the light only
  vec3 n = normalize(vec3(-t.z, t.w, 1.0) * vec3(vec2(float(textureSize(land, 0).x)) * (engraved ? 0.24 : 0.13), 1));
  vec3 sun = normalize(vec3(light.xy, 0.62));
  float lit = dot(n, sun) - sun.z; // 0 on flat land
  if (engraved) {
    float tone = 0.40 - lit * 0.85 + clamp((t.y - h) * 1.6, -0.12, 0.3) - 0.2 * smoothstep(0.5, 0.95, h);
    tone = clamp(tone, 0.0, 0.97);
    float v = (at.y + view.y - h * 95.0) / 5.0;
    tone = negative ? 1.0 - (1.0 - tone) * mix(0.45, 1.0, calm) : tone * mix(0.4, 1.0, calm);
    color = vec4(ink, 1) * engrave(v, rate(v), tone, (at.x + view.x) / 8.0);
    return;
  }
  float span = levels.y - levels.x, v = levels.x + h * span;
  float r = max(length(t.zw) * float(textureSize(land, 0).x) / view.z * span / unit, 0.0025);
  // quiet lines, soft shade: the shade shows the shape, the lines measure it
  float fine = lines(v, r, 0.9 * unit) * 0.62, fat = lines(v / 5.0, r / 5.0, 1.5 * unit) * 0.95;
  float tint = 0.05 + 0.10 * h + clamp(-lit, 0.0, 1.0) * 0.62 - clamp(lit, 0.0, 1.0) * 0.16;
  // the cursor picks the line at its height, near itself only. Valley floors are flat,
  // all one height: there the line runs a little up the slope, around the floor
  float m = (h - max(look((pull.xy + view.xy) / view.z).x, 0.35 / span)) * span;
  float near = pull.z * (1.0 - smoothstep(120.0, 420.0, length(at - pull.xy)));
  fat = max(fat, clamp((1.3 * unit - abs(m) / r) + 0.5, 0.0, 1.0) * near);
  float on = max(clamp(tint, 0.0, 0.6), max(fine, fat));
  color = vec4(ink, 1) * on * mix(0.38, 1.0, calm);
}`;

  // One round of brush strokes: every spot takes the mean of the calmest patch
  // around it, so small detail melts and edges stay
  const BRUSH = COMMON + `
uniform sampler2D from;
uniform int reach;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy), size = textureSize(from, 0);
  vec3 best = vec3(0);
  float least = 1e9;
  for (int q = 0; q < 8; q++) {
    float a = float(q) * 0.785398;
    vec2 to = vec2(cos(a), sin(a));
    vec3 sum = vec3(0), square = vec3(0);
    float n = 0.0;
    for (int y = -reach; y <= reach; y++) for (int x = -reach; x <= reach; x++) {
      vec2 d = vec2(x, y);
      if (dot(d, d) > float(reach * reach) + 0.5 || dot(d, to) < 0.7 * length(d) - 0.01) continue;
      vec4 px = texelFetch(from, clamp(at + ivec2(x, y), ivec2(0), size - 1), 0);
      vec3 c = mix(vec3(1), px.rgb, px.a); // see-through parts stay paper
      sum += c; square += c * c; n += 1.0;
    }
    sum /= n;
    vec3 v = abs(square / n - sum * sum);
    if (v.r + v.g + v.b < least) { least = v.r + v.g + v.b; best = sum; }
  }
  color = vec4(best, 1);
}`;

  const WATER = COMMON + `
uniform sampler2D from; // the picture after the brush
uniform bool mono;      // in one ink instead of its own colours
float grey(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
void main() {
  vec2 page = res / unit, at = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / unit;
  // wet edges wander, more where the cursor stirs the water
  vec2 d = at - pull.xy;
  float stir = 1.0 + 2.6 * pull.z * exp(-dot(d, d) / 15000.0), T = time * 0.09;
  vec2 go = (vec2(noise(vec3(at * 0.017, T)), noise(vec3(at * 0.017 + 40.0, T))) - 0.5) * 15.0 * stir
          + (vec2(noise(vec3(at * 0.085, T + 9.0)), noise(vec3(at * 0.085 + 70.0, T + 9.0))) - 0.5) * 5.0;
  vec2 uv = (at + go) / page;
  vec3 c = texture(from, uv).rgb, round_ = vec3(0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398;
    round_ += texture(from, uv + vec2(cos(a), sin(a)) * 6.0 / page).rgb / 8.0;
  }
  float l = grey(c), rim = clamp((grey(round_) - l) * 2.4, 0.0, 0.4); // pigment gathers along the edge of the darker wash
  if (mono) c = mix(ink * 0.35, vec3(1), smoothstep(0.0, 1.0, l) * 0.94) * mix(vec3(1), ink + 0.35, 0.55 * (1.0 - l));
  // a few layers of wash instead of an even slope
  float s = l * 7.0 + (noise(vec3(at * 0.012, 3.0)) - 0.5) * 0.9, step_ = (floor(s) + smoothstep(0.3, 0.7, fract(s))) / 7.0;
  c *= mix(1.0, (step_ + 0.12) / (l + 0.12), 0.45);
  c = mix(vec3(grey(c)), c, mono ? 1.0 : 1.3); // clean pigment
  c = pow(clamp(c * 0.88 + 0.12, 0.02, 1.0), vec3(0.74)); // even the darkest wash lets some paper through
  // how much pigment lies here: pools, blooms, and grains caught in the paper
  float tooth = noise(vec3(at * 0.8, 1.0)) * 0.6 + noise(vec3(at * 0.33, 2.0)) * 0.4 - 0.5;
  float much = 0.94 + (noise(vec3(at * 0.0065, 5.0 + T * 0.4)) - 0.5) * 0.75 + (noise(vec3(at * 0.03, 6.0)) - 0.5) * 0.3 + tooth * 0.5;
  c = pow(c, vec3(max(much, 0.25) * (1.0 + 1.6 * rim)));
  float on = mix(0.55, 1.0, away(at, page));
  color = vec4(paper * mix(vec3(1), c, on) + tooth * 0.02, 1);
}`;

  /* ---------- the press ---------- */

  // null when the browser has no WebGL 2: then the page stays blank paper
  function createPress() {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
    if (!gl) return null;
    const build = frag => {
      const prog = gl.createProgram();
      for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, code);
        gl.compileShader(s);
        gl.attachShader(prog, s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn('prints:', gl.getShaderInfoLog(s));
      }
      gl.linkProgram(prog);
      const at = {};
      return { prog, at: n => (n in at ? at[n] : (at[n] = gl.getUniformLocation(prog, n))) };
    };
    const made = {}, use = name => { // built when first needed
      const p = made[name] || (made[name] = build({ LINES, BRUSH, WATER }[name]));
      gl.useProgram(p.prog);
      return p.at;
    };
    const sheet = filter => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      for (const k of ['MIN_FILTER', 'MAG_FILTER']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], filter);
      for (const k of ['WRAP_S', 'WRAP_T']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl.CLAMP_TO_EDGE);
      return t;
    };
    const land = sheet(gl.NEAREST), paint = [sheet(gl.LINEAR), sheet(gl.LINEAR)], frame = gl.createFramebuffer();
    let hasLand = null, hasPaint = null;

    // the picture under the brush, once: broad strokes, then finer ones
    function brush({ w, h, rgba }) {
      const at = use('BRUSH');
      paint.forEach((t, i) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, i ? null : rgba); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.viewport(0, 0, w, h);
      [7, 4].forEach((reach, i) => {
        gl.bindTexture(gl.TEXTURE_2D, paint[i]);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, paint[1 - i], 0);
        gl.uniform1i(at('reach'), reach);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    return {
      canvas,
      lost: () => gl.isContextLost(),
      free: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
      /* w, h: canvas pixels · unit: how many of them make one CSS px · t in ms ·
         ink · pull { x, y, k } in CSS px, and one of
         picture { w, h, rgba }, with mono: Aquarelle
         land { w, h, data }, with engraved, photo, negative, bass, light (from
         lightFrom()) and, unless it is a photo, view { x, y, size } and levels */
      paint({ w, h, unit, t, ink, pull, picture, mono, land: ground, engraved, photo, negative, bass = 0, light, view, levels = [0, 1] }) {
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        if (picture && hasPaint !== picture) { brush(picture); hasPaint = picture; }
        const at = use(picture ? 'WATER' : 'LINES');
        gl.bindTexture(gl.TEXTURE_2D, picture ? paint[0] : land);
        if (!picture && hasLand !== ground) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, ground.w, ground.h, 0, gl.RG, gl.FLOAT, ground.data);
          hasLand = ground;
        }
        gl.viewport(0, 0, w, h);
        gl.uniform2f(at('res'), w, h);
        gl.uniform1f(at('unit'), unit);
        gl.uniform1f(at('time'), t / 1000 % 36000);
        gl.uniform3fv(at('ink'), ink.map(v => v / 255));
        gl.uniform3f(at('pull'), pull.x, pull.y, pull.k);
        if (picture) {
          gl.uniform3fv(at('paper'), PAPER.map(v => v / 255));
          gl.uniform1i(at('mono'), mono ? 1 : 0);
        } else {
          gl.uniform1i(at('engraved'), engraved ? 1 : 0);
          gl.uniform1i(at('photo'), photo ? 1 : 0);
          gl.uniform1i(at('negative'), negative ? 1 : 0);
          gl.uniform1f(at('bass'), bass);
          gl.uniform3fv(at('light'), light);
          gl.uniform3f(at('view'), view ? view.x : 0, view ? view.y : 0, view ? view.size : 1);
          gl.uniform2fv(at('levels'), levels);
        }
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    };
  }

  // where the light comes from; x and y from -1 to 1, right and up
  const lightFrom = (x, y) => unit(clamp(x, -1, 1) * 0.75, 0.3 + 0.5 * clamp(y, -1, 1), 0.45);

  return { INKS, PAPER, STEP, lightFrom, heights, unpack, heightAt, createPress };
})();

if (typeof module !== 'undefined') module.exports = Prints;
