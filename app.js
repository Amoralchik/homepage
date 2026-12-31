'use strict';

/* ================= config ================= */

const CONFIG = {
  // preview a time of day regardless of the clock: 'morning' | 'day' | 'evening' | 'night'
  // (also settable via ?phase=day in the URL)
  forcePhase: new URLSearchParams(location.search).get('phase'),
};

/* ================= style ================= */
/* The page's shapes and type, independent of the color theme:
   'amochi' (default — square, solid, hard shadows, Archivo + JetBrains Mono,
   after amochi.dev), 'cloud' (the original rounded glass + Silkscreen),
   'pixel' (pixel-art UI: notched pixel borders, stepped motion, pixel fonts),
   'terminal' (a TUI, after opencode), 'editorial' (serif, newspaper rules)
   'paper' (the first editorial: serif in boxed hairline panels), 'desktop'
   (a flat 2017 desktop: title bars, a black taskbar, a clock in the tray),
   'blood' (frameless slabs and rough-edged ink stamps, after blood-lang.org) or
   'plate' (a printed specimen sheet: one grotesque, one ink, round labels).
   Applied here, before anything renders, so the first paint has the right look. */

const STYLES = ['amochi', 'cloud', 'pixel', 'terminal', 'editorial', 'paper', 'desktop', 'blood', 'plate'];
const DEFAULT_STYLE = 'amochi';
function activeStyle() {
  let v = null;
  try {
    v = localStorage.getItem('home:style');
    // v1 called the rounded glass look 'pixel'; it's 'cloud' now and 'pixel'
    // is the new pixel-art style, so carry an old choice over once
    if (localStorage.getItem('home:styleV') !== '2') {
      if (v === 'pixel') { v = 'cloud'; localStorage.setItem('home:style', v); }
      localStorage.setItem('home:styleV', '2');
    }
  } catch (e) { }
  return STYLES.includes(v) ? v : DEFAULT_STYLE;
}
document.body.dataset.style = activeStyle();
// Frame color, in every style: one color for the borders, rules, bars or
// pixel frames the style draws (auto = each style's own colors)
const FRAMES = ['auto', 'white', 'black', 'accent'];
function activeFrame() {
  let v = null;
  try {
    v = localStorage.getItem('home:frame');
    // it started as a Pixel-only setting under its own key: carry it over
    if (v === null && (v = localStorage.getItem('home:pxFrame')) !== null) {
      localStorage.setItem('home:frame', v);
      localStorage.removeItem('home:pxFrame');
    }
  } catch (e) { }
  return FRAMES.includes(v) ? v : 'auto';
}
function applyFrame() {
  const f = activeFrame();
  if (f === 'auto') document.body.removeAttribute('data-frame');
  else document.body.dataset.frame = f;
}
applyFrame();
// Bold text (Settings → Look → Font), in any style and font
try { document.body.classList.toggle('bold-text', localStorage.getItem('home:fontBold') === '1'); } catch (e) { }

const PROVIDERS = [
  { id: 'google',     name: 'Google',     letter: 'G', suggest: 'google', url: 'https://www.google.com/search?q=' },
  { id: 'ddg',        name: 'DuckDuckGo', letter: 'D', suggest: 'ddg',    url: 'https://duckduckgo.com/?q=' },
  { id: 'perplexity', name: 'Perplexity', letter: 'P', suggest: 'google', url: 'https://www.perplexity.ai/search?q=' },
];

/* ================= day cycle ================= */
/* Four phases driven by the local clock; each blends into the next near its end. */

const DayCycle = (() => {
  const PHASES = [
    { name: 'morning', start: 6 },  // 06:00–11:00 — sunny, warm light
    { name: 'day',     start: 11 }, // 11:00–17:00 — bright blue
    { name: 'evening', start: 17 }, // 17:00–21:00 — sunset
    { name: 'night',   start: 21 }, // 21:00–06:00 — stars and moon
  ];

  const PALETTES = {
    morning: {
      skyTop: [125, 171, 205], skyBot: [214, 193, 157],
      gridDim: [152, 192, 236], gridBright: [21, 101, 214],
      sparkle: [255, 255, 255], starA: 0.06,
      sun: true, sunGlow: [255, 214, 130], moon: false,
    },
    day: {
      skyTop: [90, 153, 202], skyBot: [165, 187, 200],
      gridDim: [140, 186, 235], gridBright: [18, 98, 214],
      sparkle: [255, 255, 255], starA: 0,
      sun: true, sunGlow: [255, 235, 160], moon: false,
    },
    evening: {
      skyTop: [56, 40, 84], skyBot: [255, 152, 96],
      gridDim: [186, 116, 138], gridBright: [255, 148, 88],
      sparkle: [255, 214, 180], starA: 0.5,
      sun: true, sunGlow: [255, 150, 88], moon: false,
    },
    night: {
      skyTop: [5, 10, 24], skyBot: [11, 21, 49],
      gridDim: [58, 74, 152], gridBright: [96, 140, 255],
      sparkle: [190, 210, 255], starA: 1,
      sun: false, sunGlow: [255, 200, 120], moon: true,
    },
  };

  // representative hours used when a phase is forced via config/?phase=
  const FORCE_HOUR = { morning: 8.5, day: 14, evening: 19.5, night: 2 };

  function clockHour(date, forced) {
    return forced && FORCE_HOUR[forced] !== undefined
      ? FORCE_HOUR[forced]
      : date.getHours() + date.getMinutes() / 60;
  }

  const lerp = (a, b, k) => a + (b - a) * k;
  const lerpColor = (a, b, k) => [0, 1, 2].map(i => Math.round(lerp(a[i], b[i], k)));

  function current(date, forced) {
    if (forced && PALETTES[forced]) {
      return { name: forced, next: forced, f: 0.5, k: 0 };
    }
    const h = date.getHours() + date.getMinutes() / 60;
    let idx = PHASES.length - 1;
    for (let i = 0; i < PHASES.length; i++) {
      if (h >= PHASES[i].start) idx = i;
    }
    const cur = PHASES[idx];
    const next = PHASES[(idx + 1) % PHASES.length];
    const end = next.start > cur.start ? next.start : next.start + 24;
    const f = ((h < cur.start ? h + 24 : h) - cur.start) / (end - cur.start);
    const k = f < 0.75 ? 0 : (f - 0.75) / 0.25; // blend into the next phase near its end
    return { name: cur.name, next: next.name, f, k };
  }

  function palette(date, forced) {
    const { name, next, k } = current(date, forced);
    const a = PALETTES[name], b = PALETTES[next];
    const out = { phase: name, next, k };
    for (const key of ['skyTop', 'skyBot', 'gridDim', 'gridBright', 'sparkle', 'sunGlow']) {
      out[key] = lerpColor(a[key], b[key], k);
    }
    out.starA = lerp(a.starA, b.starA, k);
    // star/sparklesOn are normally overwritten by tintPalette/applyDayCycle,
    // but the engine's reduced-motion first draw runs on this raw palette
    out.star = [150, 175, 255];
    out.hour = clockHour(date, forced);
    out.sparklesOn = true;
    out.sun = k < 0.5 ? a.sun : b.sun;
    out.moon = k < 0.5 ? a.moon : b.moon;
    return out;
  }

  // both luminaries travel left → right: the sun from 06:00 to 21:00,
  // the moon across the night from 21:00 to 06:00 (fractions of the screen)
  function sunPos(date, forced) {
    const p = Math.max(0, Math.min(1, (clockHour(date, forced) - 6) / 15));
    return { x: 0.14 + 0.72 * p, y: 0.55 - 0.45 * Math.sin(p * Math.PI) };
  }

  function moonPos(date, forced) {
    const p = Math.max(0, Math.min(1, ((clockHour(date, forced) - 21 + 24) % 24) / 9));
    return { x: 0.14 + 0.72 * p, y: 0.52 - 0.40 * Math.sin(p * Math.PI) };
  }

  return { current, palette, sunPos, moonPos, lerpColor };
})();

/* ================= themes ================= */
/* Each theme recolors the celestial body (planet/sun) and the UI accents;
   the day/night phases keep controlling sky brightness and sun position.
   `skies` is the theme's own sky, painted per phase as [top, horizon] plus
   optional [grid dim, grid bright]; hue/sat/lum tint everything else. Themes
   without `skies` (Classic, Image, custom) tint the base phase sky instead. */

// the three print themes: the same warm paper at any hour, and one ink
const PAPER_SKIES = ink => ({
  morning: ['#f1efe9', '#efe9df', '#d9d5cc', ink],
  day: ['#efeeea', '#ebe9e4', '#d6d3cb', ink],
  evening: ['#ece8e1', '#ebe0d5', '#d2ccc2', ink],
  night: ['#e6e4df', '#e1dfda', '#cbc8c0', ink],
});

const THEMES = {
  classic: {
    hue: 0, sat: 1, lum: 1,
    moonRamp: ['#24348c', '#4160c8', '#7492f0', '#b3c6ff'],
    sunRamp: ['#ff8f2e', '#ffb03a', '#ffd45e', '#fff2c8'],
    glow: [99, 132, 255],
  },
  /* normal: no costume. Plain gray-blue air, a warm sun, a stone-gray moon */
  normal: {
    hue: 0, sat: 0.35, lum: 1,
    skies: {
      morning: ['#8fabc4', '#d3c6b4', '#8193a6', '#40566f'],
      day: ['#7598b8', '#adbecb', '#6d8499', '#2f4b68'],
      evening: ['#2b303b', '#75696c', '#5a5d68', '#b9a7a2'],
      night: ['#131518', '#212429', '#353940', '#8b939f'],
    },
    moonRamp: ['#6d7075', '#94979c', '#c3c5c8', '#ececea'],
    sunRamp: ['#f0b04a', '#f6c464', '#fbd98c', '#fff1cf'],
    glow: [190, 196, 206],
  },
  /* dark & bright are the monochrome pair: near-zero saturation drains the
     palette to grayscale while lum sets the mood */
  dark: {
    hue: 0, sat: 0.1, lum: 0.65,
    skies: {
      morning: ['#2c2c2e', '#444446', '#4a4a4c', '#b4b4b6'],
      day: ['#353537', '#525254', '#58585a', '#c2c2c4'],
      evening: ['#19191a', '#363435', '#3e3e40', '#a0a0a2'],
      night: ['#050505', '#141415', '#2a2a2c', '#8a8a8c'],
    },
    moonRamp: ['#161616', '#2e2e2e', '#4d4d4d', '#7a7a7a'],
    sunRamp: ['#333333', '#525252', '#7d7d7d', '#b0b0b0'],
    glow: [110, 110, 110],
  },
  bright: {
    hue: 0, sat: 0.08, lum: 1.2,
    skies: {
      morning: ['#eeeeef', '#ffffff', '#d2d2d4', '#77777a'],
      day: ['#e2e3e5', '#fafafa', '#c8c8ca', '#6c6c6f'],
      evening: ['#c4c4c8', '#ececec', '#a8a8ac', '#5c5c60'],
      night: ['#a6a6ab', '#cfcfd3', '#8e8e93', '#f4f4f6'],
    },
    moonRamp: ['#c9c9c9', '#e0e0e0', '#f2f2f2', '#ffffff'],
    sunRamp: ['#a8a8ab', '#c6c6c9', '#e4e4e6', '#ffffff'],
    glow: [240, 240, 240],
  },
  cyberpunk: {
    hue: 75, sat: 1.5, lum: 1.05,
    skies: {
      morning: ['#c691b6', '#a7cbd6'],
      day: ['#b779b3', '#90c0d1'],
      evening: ['#201035', '#bd5183'],
      night: ['#0b061b', '#28133c'],
    },
    moonRamp: ['#14002e', '#6a0dad', '#e0189a', '#00fff0'],
    sunRamp: ['#4a0080', '#e0189a', '#ff6ec7', '#aef6ff'],
    glow: [224, 24, 154],
  },
  violet: {
    hue: 50, sat: 1.25, lum: 1.02,
    skies: {
      morning: ['#a79bd2', '#d3bdc8'],
      day: ['#9486d0', '#bab3cb'],
      evening: ['#221b41', '#ab7ec1'],
      night: ['#0b091b', '#1f1a45'],
    },
    moonRamp: ['#2a1a5e', '#5e2bc8', '#9257f0', '#c9a8ff'],
    sunRamp: ['#3a2373', '#7a4fd0', '#b28aff', '#e2d0ff'],
    glow: [146, 87, 240],
  },
  red: {
    hue: 135, sat: 1.15, lum: 0.95,
    skies: {
      morning: ['#cf9489', '#d3c0af'],
      day: ['#c77c6b', '#ccb1a5'],
      evening: ['#2e131c', '#cc6d57'],
      night: ['#12070a', '#341516'],
    },
    moonRamp: ['#4a120c', '#8f2318', '#d1482e', '#ffb08a'],
    sunRamp: ['#7a1f0f', '#c33a1a', '#f06a2e', '#ffd0a0'],
    glow: [224, 83, 54],
  },
  amber: {
    hue: 183, sat: 0.95, lum: 1.0,
    skies: {
      morning: ['#be9f70', '#cbc4a9'],
      day: ['#b28a4f', '#c2b798'],
      evening: ['#311f17', '#cf9961'],
      night: ['#110b07', '#302112'],
    },
    moonRamp: ['#4a2e08', '#8f5a12', '#d99a2b', '#ffe0a0'],
    sunRamp: ['#7a4a0f', '#c77a17', '#f0a830', '#fff0c8'],
    glow: [240, 170, 60],
  },
  teal: {
    hue: 320, sat: 0.82, lum: 1.0,
    skies: {
      morning: ['#7eafac', '#c4c7b0'],
      day: ['#5ba09f', '#a6beb7'],
      evening: ['#14272f', '#67a69a'],
      night: ['#061113', '#173334'],
    },
    moonRamp: ['#06302e', '#0f6b66', '#22b3a8', '#a8f5ec'],
    sunRamp: ['#0d4a46', '#178a80', '#3cc9bb', '#d0fff8'],
    glow: [50, 200, 185],
  },
  green: {
    hue: 265, sat: 1.1, lum: 1.0,
    skies: {
      morning: ['#85b096', '#c6c7a8'],
      day: ['#67a17e', '#acbea6'],
      evening: ['#152926', '#86b07d'],
      night: ['#06100c', '#173126'],
    },
    moonRamp: ['#0e3324', '#166b47', '#2fa869', '#a8f0c8'],
    sunRamp: ['#1a4d2e', '#2e8b57', '#4bc981', '#d0ffe0'],
    glow: [63, 188, 122],
  },
  blue: {
    hue: 354, sat: 1.1, lum: 1.05,
    skies: {
      morning: ['#8aa6cc', '#bac7cc'],
      day: ['#6395cf', '#a7bacd'],
      evening: ['#131e3a', '#6380bb'],
      night: ['#050b1a', '#13264c'],
    },
    moonRamp: ['#0f2a5e', '#1f5ec8', '#3f9af0', '#a8d8ff'],
    sunRamp: ['#1a3a7a', '#2e6bc8', '#5a9af0', '#d0e8ff'],
    glow: [63, 154, 240],
  },
  rose: {
    hue: 105, sat: 1.2, lum: 1.06,
    skies: {
      morning: ['#c793a7', '#ccc3b9'],
      day: ['#c07995', '#c6b1b7'],
      evening: ['#2e152a', '#d28196'],
      night: ['#13070f', '#37162a'],
    },
    moonRamp: ['#4a1330', '#a82660', '#e05a94', '#ffd0e0'],
    sunRamp: ['#6b1a3a', '#d14a7e', '#ff8ab0', '#ffe4ee'],
    glow: [240, 111, 168],
  },
  /* amochi: the amochi.dev look — near-neutral ink sky (low sat), with the
     acid lime (#c8ec2c, ~72°) saved for the moon/sun and the UI accents */
  amochi: {
    hue: 217, sat: 0.3, lum: 0.82,
    // light phases lift toward white paper, like the site's light scheme
    liftByPhase: { morning: 0.6, day: 0.66, evening: 0, night: 0 },
    skies: {
      morning: ['#a4a69a', '#c5c5bd'],
      day: ['#929486', '#b7b8af'],
      evening: ['#121309', '#3f4718'],
      night: ['#0b0c08', '#1a1c10'],
    },
    moonRamp: ['#1b1f08', '#5c7410', '#c8ec2c', '#f0ffc0'],
    sunRamp: ['#3a4a0c', '#8fb21a', '#c8ec2c', '#f4ffd0'],
    glow: [200, 236, 44],
  },
  /* dusk: a desktop left on after sunset. Ink-blue air over a peach horizon,
     gray windows, and system blue kept for whatever is active */
  dusk: {
    hue: 0, sat: 0.55, lum: 0.95,
    skies: {
      morning: ['#7f93b0', '#d6b8a2', '#8c93a6', '#4a5f80'],
      day: ['#6d8fb4', '#b7c0c6', '#6d8499', '#2f4b68'],
      evening: ['#1d2742', '#dc8d62', '#6a5a6c', '#e0a184'],
      night: ['#070b16', '#33253a', '#33394c', '#8790ad'],
    },
    moonRamp: ['#5d6474', '#8d94a3', '#c5c9d1', '#f2efe9'],
    sunRamp: ['#c2573a', '#e07a4c', '#f3a56c', '#ffe0b8'],
    glow: [226, 160, 128],
  },
  /* blood: the blood-lang.org look. Near-black paper at any hour, white type and
     one red ink; the clock only warms the horizon a little */
  blood: {
    hue: 118, sat: 0.25, lum: 0.95,
    skies: {
      morning: ['#0f0e0e', '#24161a', '#30181d', '#d62a43'],
      day: ['#121111', '#20191a', '#341a1f', '#dc1f3a'],
      evening: ['#0b0a0a', '#2b0e14', '#32141a', '#dc1f3a'],
      night: ['#080808', '#0f0b0c', '#2a1015', '#c81c35'],
    },
    moonRamp: ['#3d0710', '#7d1122', '#dc1f3a', '#ffb9bf'],
    sunRamp: ['#5c0c1a', '#a81730', '#e8324c', '#ffdcd9'],
    glow: [220, 31, 58],
  },
  /* amethyst, jasper, turquoise: ink on paper, for the prints in prints.js */
  amethyst: {
    hue: 0, sat: 0.2, lum: 0.6,
    skies: PAPER_SKIES('#6a40b0'),
    moonRamp: ['#4a2a80', '#6a40b0', '#9a7cce', '#cfc0ea'],
    sunRamp: ['#6a40b0', '#9a7cce', '#cfc0ea', '#f3effa'],
    glow: [106, 64, 176],
  },
  jasper: {
    hue: 0, sat: 0.2, lum: 0.6,
    skies: PAPER_SKIES('#9b2e25'),
    moonRamp: ['#6a1d17', '#9b2e25', '#c4685c', '#e6b8ae'],
    sunRamp: ['#9b2e25', '#c4685c', '#e6b8ae', '#faf0ec'],
    glow: [155, 46, 37],
  },
  turquoise: {
    hue: 0, sat: 0.2, lum: 0.6,
    skies: PAPER_SKIES('#16888f'),
    moonRamp: ['#0a4a55', '#16888f', '#6abcc0', '#b9dfdc'],
    sunRamp: ['#16888f', '#6abcc0', '#b9dfdc', '#eef8f6'],
    glow: [22, 136, 143],
  },
  /* image: rebuilt from the wallpaper's own colors by setImageTheme(); these
     classic-like values only show until a wallpaper has been sampled */
  image: {
    hue: 0, sat: 1, lum: 1,
    moonRamp: ['#24348c', '#4160c8', '#7492f0', '#b3c6ff'],
    sunRamp: ['#ff8f2e', '#ffb03a', '#ffd45e', '#fff2c8'],
    glow: [99, 132, 255],
  },
};

/* ---------- image theme: palette extraction ---------- */
/* Samples the wallpaper at ~64px, bins chromatic pixels by hue (24 × 15°),
   weighting vivid mid-tones most, and picks the strongest bin as the accent
   plus a second bin ≥60° away as the secondary. Mostly-gray images come back
   as `mono` and theme like Dark/Bright. Returns null for tainted canvases. */
function extractImagePalette(img) {
  const N = 64;
  const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
  if (!w0 || !h0) return null;
  const ar = w0 / h0;
  const c = document.createElement('canvas');
  c.width = ar >= 1 ? N : Math.max(8, Math.round(N * ar));
  c.height = ar >= 1 ? Math.max(8, Math.round(N / ar)) : N;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, c.width, c.height);
  let data;
  try { data = x.getImageData(0, 0, c.width, c.height).data; } catch (e) { return null; }

  const BINS = 24;
  const bins = Array.from({ length: BINS }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  let px = 0, lumSum = 0, satSum = 0, chroma = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const [h, s, l] = rgbToHsl(r, g, b);
    px++; lumSum += l; satSum += s;
    if (s < 15 || l < 10 || l > 92) continue;
    chroma++;
    const w = (s / 100) * (1 - Math.abs(l - 55) / 60);
    const bin = bins[Math.floor(h / (360 / BINS)) % BINS];
    bin.w += w; bin.r += r * w; bin.g += g * w; bin.b += b * w;
  }
  if (!px) return null;
  const avgL = lumSum / px, avgS = satSum / px;

  const mono = chroma / px < 0.08 || avgS < 10;
  if (mono) return { mono: true, avgL, avgS };

  // smooth across neighbours so a hue straddling two bins isn't split
  const score = bins.map((_, i) =>
    bins[i].w + 0.5 * (bins[(i + 1) % BINS].w + bins[(i + BINS - 1) % BINS].w));
  const order = score.map((s, i) => i).sort((a, b) => score[b] - score[a]);
  const colorOf = i => {
    let w = 0, r = 0, g = 0, b = 0;
    for (const j of [i - 1, i, i + 1]) {
      const bn = bins[(j + BINS) % BINS];
      w += bn.w; r += bn.r; g += bn.g; b += bn.b;
    }
    return [r / w, g / w, b / w];
  };
  const top = order[0];
  const second = order.find(i => {
    const d = Math.min(Math.abs(i - top), BINS - Math.abs(i - top));
    return d >= 4 && score[i] >= score[top] * 0.06; // a small vivid sun still counts
  });
  return {
    mono: false, avgL, avgS,
    primary: colorOf(top),
    secondary: second != null ? colorOf(second) : null,
  };
}

// turns an extracted palette into the THEMES.image entry plus the UI accent
// colors the CSS derives everything else from
function buildImageTheme(p) {
  const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  if (!p || p.mono) {
    const l = p ? clamp(p.avgL, 20, 80) : 50;
    const ramp = [l * 0.3, l * 0.55, l * 0.85, Math.min(100, l * 0.85 + 30)]
      .map(v => hex(hslToRgb(0, 0, v)));
    const g = Math.round(clamp(l * 2.55 + 60, 110, 230));
    return {
      theme: { hue: 0, sat: 0.12, lum: p && p.avgL > 60 ? 1.15 : 0.8, moonRamp: ramp, sunRamp: ramp, glow: [g, g, g] },
      accent: hex([g, g, g]), accent2: hex([g, g, g]), mono: true,
    };
  }
  const [h1, s1] = rgbToHsl(...p.primary);
  const [h2, s2] = p.secondary ? rgbToHsl(...p.secondary) : [(h1 + 35) % 360, s1];
  // accents are normalised into a legible band; the image's own saturation
  // still decides how loud the world gets
  const as1 = clamp(s1, 40, 85), as2 = clamp(s2, 40, 85);
  const accent = hslToRgb(h1, as1, 60);
  const accent2 = hslToRgb(h2, as2, 64);
  const ramp = (h, s, lift) => [14, 32, 54, 84].map((l, i) =>
    hex(hslToRgb(h, clamp(s - i * 6, 25, 90), Math.min(96, l + lift))));
  return {
    theme: {
      hue: ((h1 - HUE_REF) % 360 + 360) % 360 || 360, // 0 would mean pass-through
      sat: clamp(0.55 + p.avgS / 80, 0.6, 1.25),
      lum: 1,
      moonRamp: ramp(h1, as1, 0),
      sunRamp: ramp(h2, as2, 6),
      glow: accent,
    },
    accent: hex(accent), accent2: hex(accent2), mono: false,
  };
}

// installs a built image theme: THEMES.image for the canvas, CSS variables
// and the settings swatch for the chrome
function setImageTheme(built) {
  THEMES.image = built.theme;
  const s = document.body.style;
  s.setProperty('--img-accent', built.accent);
  s.setProperty('--img-accent-2', built.accent2);
  document.body.toggleAttribute('data-img-mono', !!built.mono);
  const sw = document.getElementById('img-sw');
  if (sw) sw.style.setProperty('--sw', `linear-gradient(135deg, ${built.accent} 50%, ${built.accent2} 50%)`);
}

/* ---------- custom themes: colors the user picks ----------
   Stored as a list in home:customThemes; each becomes THEMES['c-<id>'] for
   the canvas, and while active its colors go to body as --cu-* variables
   (style.css derives every UI token from them). */

const CUSTOM_BASE = {
  name: 'My theme', accent: '#ff7a59', accent2: '#ffd166', sky: '#22305e',
  surface: '#15151b', text: '#f2f2ee', own: false,
};

function loadCustomThemes() {
  try {
    const v = JSON.parse(localStorage.getItem('home:customThemes'));
    return Array.isArray(v) ? v.filter(t => t && t.id) : [];
  } catch (e) { return []; }
}
function saveCustomThemes(list) {
  try { localStorage.setItem('home:customThemes', JSON.stringify(list.slice(0, 24))); } catch (e) { }
}

function hexToRgb(h) {
  const m = /^#?([0-9a-f]{6})$/i.exec(h || '');
  const n = m ? parseInt(m[1], 16) : 0x808080;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// a picked palette → a THEMES entry: the sky color decides the world's hue,
// how vivid it gets and how bright (phases still darken night and evening);
// the accents build the moon and the sun the same way the Image theme does
function buildCustomTheme(c) {
  const hex = v => '#' + v.map(x => Math.round(x).toString(16).padStart(2, '0')).join('');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const [h1, s1] = rgbToHsl(...hexToRgb(c.accent));
  const [h2, s2] = rgbToHsl(...hexToRgb(c.accent2));
  const [hs, ss, ls] = rgbToHsl(...hexToRgb(c.sky));
  const ramp = (h, s, lift) => [14, 32, 54, 84].map((l, i) =>
    hex(hslToRgb(h, clamp(s - i * 6, 0, 95), Math.min(96, l + lift))));
  return {
    hue: ((hs - HUE_REF) % 360 + 360) % 360 || 360, // 0 would mean pass-through
    sat: ss < 6 ? 0.05 : clamp(ss / 55, 0.2, 1.6),
    lum: clamp(0.55 + ls / 100, 0.6, 1.4),
    lift: clamp((ls - 60) / 80, 0, 0.5), // pale skies pull every phase toward white
    moonRamp: ramp(h1, s1, 0),
    sunRamp: ramp(h2, s2, 6),
    glow: hexToRgb(c.accent),
  };
}

function installCustomThemes() {
  for (const k of Object.keys(THEMES)) if (k.startsWith('c-')) delete THEMES[k];
  for (const t of loadCustomThemes()) THEMES['c-' + t.id] = buildCustomTheme({ ...CUSTOM_BASE, ...t });
}

// puts the active custom theme's colors on body (or clears them)
function applyCustomVars(themeKey) {
  const b = document.body;
  const t = themeKey && themeKey.startsWith('c-')
    ? loadCustomThemes().find(x => 'c-' + x.id === themeKey) : null;
  if (!t) {
    b.removeAttribute('data-custom');
    b.removeAttribute('data-custom-own');
    return;
  }
  const c = { ...CUSTOM_BASE, ...t };
  b.style.setProperty('--cu-accent', c.accent);
  b.style.setProperty('--cu-accent2', c.accent2);
  b.style.setProperty('--cu-surface', c.surface);
  b.style.setProperty('--cu-text', c.text);
  b.setAttribute('data-custom', '');
  b.toggleAttribute('data-custom-own', !!c.own);
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  const d = max - min;
  if (d > 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) * 60; break;
      case g: h = ((b - r) / d + 2) * 60; break;
      default: h = ((r - g) / d + 4) * 60;
    }
  }
  return [h, s * 100, l * 100];
}

function hslToRgb(h, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

// applies the theme's hue/saturation/lightness transform. Chromatic themes
// anchor every color on their own hue: these palettes are built around a
// blue family (~215°), and rotating base oranges by a fixed delta dragged
// them clean off-theme — a "red" evening sunset went mint green.
// Done in OKLCH: HSL calls neon green and navy equally light, so the same
// recipe came out soft in one theme and fluorescent in the next. Here equal
// lightness looks equal, and chroma is capped so no large surface goes neon.
const HUE_REF = 215;
const TINT_MAX_C = 0.16;

function rgbToOklch(r, g, b) {
  const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const R = f(r), G = f(g), B = f(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const Bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, Math.hypot(A, Bb), Math.atan2(Bb, A)];
}

function oklchToRgb(L, C, h) {
  const a = C * Math.cos(h), b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  const f = v => {
    v = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
    return Math.round(Math.max(0, Math.min(1, v)) * 255);
  };
  return [
    f(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    f(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    f(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s),
  ];
}

function tintRGB(c, t) {
  if (!t.hue) {
    const [h, s, l] = rgbToHsl(c[0], c[1], c[2]);
    let nl = Math.max(0, Math.min(100, l * t.lum));
    if (t.lift) nl += (100 - nl) * t.lift;
    return hslToRgb(h, Math.max(0, Math.min(100, s * t.sat)), nl);
  }
  const [L, C] = rgbToOklch(c[0], c[1], c[2]);
  const hue = rgbToOklch(...hslToRgb((HUE_REF + t.hue) % 360, 85, 55))[2];
  let nL = Math.min(0.97, L * t.lum);
  if (t.lift) nL += (0.97 - nL) * t.lift;
  // near white there is little room for color: taper it, or pale skies clip
  // to a pure hue (a sand sky turned lemon)
  return oklchToRgb(nL, Math.min(TINT_MAX_C, C * t.sat, 0.02 + (1 - nL) * 0.6), hue);
}

// applies the theme transform to a whole phase palette
function tintPalette(pal, themeKey) {
  const t = THEMES[themeKey] || THEMES.classic;
  // phase-keyed values (lift, skies) blend into the next phase with the same
  // k the base palette uses, so the transition stays seamless
  const k = pal.k || 0;
  let tt = t;
  if (t.liftByPhase && pal.phase) {
    const a = t.liftByPhase[pal.phase] ?? 0;
    const b = t.liftByPhase[pal.next] ?? 0;
    tt = { ...t, lift: a + (b - a) * k };
  }
  const out = { ...pal };
  for (const key of ['skyTop', 'skyBot', 'gridDim', 'gridBright', 'sparkle', 'sunGlow']) {
    out[key] = tintRGB(pal[key], tt);
  }
  if (t.skies && pal.phase) {
    const a = t.skies[pal.phase], b = t.skies[pal.next] || a;
    ['skyTop', 'skyBot', 'gridDim', 'gridBright'].forEach((key, i) => {
      if (a[i] && b[i]) out[key] = DayCycle.lerpColor(hexToRgb(a[i]), hexToRgb(b[i]), k);
    });
  }
  out.star = tintRGB([150, 175, 255], tt);
  // a light sky: additive glows and white dust need another treatment on it
  out.light = (rgbToOklch(...out.skyTop)[0] + rgbToOklch(...out.skyBot)[0]) / 2 > 0.62;
  return out;
}

/* ================= flickering-grid background ================= */
/* Fullscreen canvas take on Velora's flickering grid: a grid of squares
   fading in and out on staggered timers, plus pixel stars and a sun/moon
   themed by the time of day. */

/* Does the page hold still? Either the system asks for reduced motion, or
   Settings → Look → Motion is Off. Can change while the page is open. */
const stillness = (function () {
  const os = matchMedia('(prefers-reduced-motion: reduce)');
  let off = false;
  try { off = localStorage.getItem('home:anim') === 'off'; } catch (e) { }
  const subs = [];
  const tell = () => { for (const fn of subs) fn(); };
  os.addEventListener('change', tell);
  return {
    get on() { return os.matches || off; },
    get off() { return off; },
    setOff(v) { off = !!v; tell(); },
    onChange(fn) { subs.push(fn); },
  };
})();

const bgApi = (function background() {
  const canvas = document.getElementById('bg');
  let ctx = canvas.getContext('2d'); // onFx() points it at the front layer for a moment
  // a second, see-through canvas in front of the page: see "touch" below
  const fxCanvas = document.getElementById('fx');
  const fxCtx = fxCanvas.getContext('2d');
  let reduced = stillness.on;

  const LEVELS = 32;  // opacity quantization for cached colors

  /* ---- per-UI-style rendering (Settings → Look → Style) ----
     Every background mode and the weather draw their small marks, the moon
     and sun, their lines and rain through the helpers below, so each style
     gets its own world:
       square — crisp squares (Amochi; Pixel uses chunky cells on a 1/3-res,
                pixelated canvas, so every mode turns into pixel art)
       blob   — soft round glows (Cloud)
       glyph  — ASCII characters, with scanlines (Terminal)
       ink    — halftone circles, with paper grain (Editorial)
       dash   — engraved hairline dashes, with paper grain (Paper)
     Desktop uses the squares too, at the size of a stuck pixel, and Blood a
     finer halftone, like a stipple print. Plate has Paper's dashes, closer together. */
  const BG_STYLES = {
    amochi:    { mark: 'square', pitch: 12, size: 6 },
    cloud:     { mark: 'blob', pitch: 14, size: 8 },
    pixel:     { mark: 'square', pitch: 18, size: 15, scale: 1 / 3, hair: 3 },
    terminal:  { mark: 'glyph', pitch: 12, size: 12, post: 'scan' },
    editorial: { mark: 'ink', pitch: 12, size: 10, post: 'grain', grain: 0.07 },
    paper:     { mark: 'dash', pitch: 12, size: 10, post: 'grain', grain: 0.1 },
    desktop:   { mark: 'square', pitch: 12, size: 2 },
    blood:     { mark: 'ink', pitch: 9, size: 7, post: 'grain', grain: 0.05 },
    plate:     { mark: 'dash', pitch: 10, size: 9, post: 'grain', grain: 0.05 },
  };
  // Settings → Look → Fine-tune can pin one of these regardless of the UI
  // style ('home:bgLook'); unset / 'auto' follows the style
  const bgLook = style => {
    let l = null;
    try { l = localStorage.getItem('home:bgLook'); } catch (e) { }
    return BG_STYLES[l] ? l : style;
  };
  let ST = BG_STYLES[bgLook(activeStyle())] || BG_STYLES.amochi;
  let PITCH = ST.pitch;   // distance between grid cells
  let SIZE = ST.size;     // mark size inside a cell
  let HAIR = ST.hair || 1; // line / streak width multiplier
  const GLYPHS = ' .·:-=+*#%@';
  const MONO = '"JetBrains Mono", ui-monospace, "Cascadia Mono", monospace';
  const MOON_SIZE = 264, SUN_SIZE = 240;
  // canvas pixels per CSS pixel: Pixel renders at a third and scales up crisp
  const renderScale = () => ST.scale || Math.min(devicePixelRatio || 1, 2);

  let pal = DayCycle.palette(new Date());
  let sunAt = DayCycle.sunPos(new Date());
  let moonAt = DayCycle.moonPos(new Date());
  let colorCache = [];
  let themeKey = 'classic';
  let bgMode = 'scene';
  let modeState = {};
  let wallpaperImg = null;
  let wallpaperVideo = null; // video wallpapers play live in photo mode; the img stays a static sample
  let dotSize = 14;
  // user filters for wallpaper modes (blur/brightness) + the solid gradient colors
  let filters = { blur: 0, bright: 1 };
  let solidA = '#101a3a', solidB = '#3a2a6a';
  // `scale` = target-canvas pixels per screen pixel, so the blur slider means the
  // same on-screen softness on a full-res photo canvas and a tiny dither grid
  const filterCss = (scale = 1) =>
    (filters.blur > 0 || filters.bright !== 1)
      ? `blur(${+(filters.blur * scale).toFixed(2)}px) brightness(${filters.bright})` : 'none';

  // pointer interplay: the grid/dots/particles brighten softly around the
  // cursor, and a click on empty background sends a ripple through the scene.
  // Strength eases in/out so the glow never pops; off under reduced motion.
  const pointer = { x: -1e4, y: -1e4, on: false, k: 0, enabled: true };
  let ripples = [];
  let focusBoost = 0, focusTarget = 0; // search-focus warmth (lamp)
  const POINTER_R = 150;

  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.on = true;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { pointer.on = false; });
  addEventListener('blur', () => { pointer.on = false; });

  // 0..1 extra brightness at (x, y) from the cursor glow and any live ripples
  function boostAt(x, y, now) {
    let b = 0;
    if (pointer.k > 0.01) {
      const d = Math.hypot(x - pointer.x, y - pointer.y);
      if (d < POINTER_R) b += (1 - d / POINTER_R) ** 2 * 0.55 * pointer.k;
    }
    for (const r of ripples) {
      const age = Math.max(0, now - r.t0) / 1000; // frame time can precede the click
      const ring = age * 520;
      const d = Math.abs(Math.hypot(x - r.x, y - r.y) - ring);
      if (d < 26) b += (1 - d / 26) * 0.7 * Math.max(0, 1 - age / 1.4);
    }
    return b;
  }

  /* Music (Settings → Look → Motion): music.js measures what the computer plays.
     Every background gets the same dots rising from the ground (drawSpectrum)
     and most add a move of their own from these. All 0 when nothing plays.
     In Overload there are no dots: there the music runs the whole scene. */
  let music = null;
  let bass = 0, treble = 0; // 0..1
  let kick = false;         // a beat lands in this frame
  let musicMs = 0;          // time the bass has added to things that travel
  let playing = 0;          // ms left until this counts as silence: a gap between songs is not the end
  function hearMusic(dt) {
    if (!music || reduced) { bass = treble = playing = 0; kick = false; return; }
    const lv = music.step(dt);
    bass = lv.bass; treble = lv.high; kick = lv.kick;
    playing = Math.max(bass, treble) > 0.12 ? 4000 : Math.max(0, playing - dt);
    musicMs += dt * bass * 3;
  }

  const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  // one mark as a little canvas the size of a grid cell (PITCH CSS px) at
  // render resolution; t = strength 0..1 (picks the shape), a = opacity
  function markSprite(col, a, t, glyph) {
    const rs = renderScale();
    const c = document.createElement('canvas');
    c.width = c.height = Math.max(1, Math.ceil(PITCH * rs));
    const m = c.getContext('2d');
    m.scale(rs, rs);
    const P = PITCH, mid = P / 2;
    switch (ST.mark) {
      case 'blob': {
        // a crisp round dot with a faint halo — soft, not blurry
        const g = m.createRadialGradient(mid, mid, SIZE * 0.45, mid, mid, SIZE * 0.85);
        g.addColorStop(0, rgba(col, a * 0.22));
        g.addColorStop(1, rgba(col, 0));
        m.fillStyle = g;
        m.fillRect(0, 0, P, P);
        m.fillStyle = rgba(col, a);
        m.beginPath();
        m.arc(mid, mid, SIZE / 2, 0, Math.PI * 2);
        m.fill();
        break;
      }
      case 'glyph': {
        const ch = glyph || GLYPHS[Math.min(GLYPHS.length - 1, 1 + Math.floor(t * (GLYPHS.length - 1)))];
        m.fillStyle = rgba(col, glyph ? a : Math.pow(a, 0.7));
        m.font = `700 ${P}px ${MONO}`;
        m.textAlign = 'center';
        m.textBaseline = 'middle';
        m.fillText(ch, mid, mid + 0.5);
        break;
      }
      case 'ink': {
        m.fillStyle = rgba(col, glyph ? a : Math.pow(a, 0.6));
        m.beginPath();
        m.arc(mid, mid, (SIZE / 2) * (0.2 + 0.8 * Math.sqrt(t)), 0, Math.PI * 2);
        m.fill();
        break;
      }
      case 'dash': {
        const len = SIZE * (0.15 + 0.85 * t);
        m.fillStyle = rgba(col, glyph ? a : Math.pow(a, 0.6));
        m.fillRect(mid - len / 2, mid - 0.5, len, 1);
        break;
      }
      default:
        m.fillStyle = rgba(col, a);
        m.fillRect(mid - SIZE / 2, mid - SIZE / 2, SIZE, SIZE);
    }
    return c;
  }

  // free-floating marks (particles, snow, motes) reuse one sprite per color
  let spriteMemo = new Map();
  function spriteFor(col, glyph) {
    const key = col.join(',') + '|' + (glyph || '');
    let spr = spriteMemo.get(key);
    if (!spr) { spr = markSprite(col, 1, 1, glyph); spriteMemo.set(key, spr); }
    return spr;
  }
  // a small mark of nominal size s with its top-left near (x, y)
  function blot(x, y, s, col, a, glyph = '*') {
    if (ST.mark === 'square') {
      const q = Math.max(s, HAIR);
      ctx.fillStyle = rgba(col, a);
      ctx.fillRect(x, y, q, q);
      return;
    }
    const d = ST.mark === 'glyph' ? Math.max(10, s * 4) : ST.mark === 'blob' ? s * 4.2 : s * 2.6;
    ctx.globalAlpha = Math.min(1, a);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(spriteFor(col, glyph), x + s / 2 - d / 2, y + s / 2 - d / 2, d, d);
    ctx.globalAlpha = 1;
  }

  let gridSprites = [], starSpr = null;
  function buildColorCache() {
    gridSweep = 0;
    colorCache = [];
    gridSprites = [];
    spriteMemo = new Map();
    const SQ = ST.mark === 'square';
    for (let i = 0; i < LEVELS; i++) {
      const t = i / (LEVELS - 1);
      const c = [0, 1, 2].map(j => Math.round(pal.gridDim[j] + (pal.gridBright[j] - pal.gridDim[j]) * t));
      colorCache.push(`rgba(${c[0]},${c[1]},${c[2]},${t.toFixed(3)})`);
      if (!SQ) gridSprites.push(markSprite(c, t, t));
    }
    // plus-stars: a center, arms and dots (characters in Terminal), the water sparkle
    starSpr = SQ ? null : {
      c: markSprite(pal.star, 1, 1, '+'), h: markSprite(pal.star, 1, 1, '-'),
      v: markSprite(pal.star, 1, 1, '|'), dot: markSprite(pal.star, 1, 1, '*'),
      sparkle: markSprite(pal.sparkle, 1, 1, '~'),
    };
  }

  let W = 0, H = 0, cols = 0, rows = 0;
  let o, target, speed, floor; // per-cell opacity state
  let stars = [], sparkles = [];
  let moon = null, sun = null;

  function buildGrid() {
    cols = Math.ceil(W / PITCH) + 1;
    rows = Math.ceil(H / PITCH) + 1;
    const n = cols * rows;
    o = new Float32Array(n);
    target = new Float32Array(n);
    speed = new Float32Array(n);
    floor = new Float32Array(n);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        // sky stays dark, bottom rows glow like water
        floor[i] = 0.035 + 0.22 * Math.pow(r / rows, 1.8) + Math.random() * 0.04;
        speed[i] = 1.2 + Math.random() * 2.3;
        target[i] = floor[i] * (0.4 + Math.random() * 0.6);
        o[i] = target[i];
      }
    }
    buildGridLayer();
  }

  function buildStars() {
    stars = [];
    sparkles = [];
    const nStars = 8 + Math.round((W * H) / 300000);
    for (let i = 0; i < nStars; i++) {
      stars.push({
        x: Math.round(Math.random() * (W / PITCH)) * PITCH,
        y: Math.round(Math.random() * H * 0.55 / PITCH) * PITCH,
        s: 1 + Math.round(Math.random() * 2),           // length in cells
        base: 0.2 + Math.random() * 0.3,
        w: 0.4 + Math.random() * 1.2,
        ph: Math.random() * Math.PI * 2,
        plus: Math.random() < 0.55,                      // plus-sign or dot
      });
    }
    const nSpark = 26;
    for (let i = 0; i < nSpark; i++) {
      sparkles.push({
        x: Math.round(Math.random() * (W / PITCH)) * PITCH,
        y: Math.round((H * 0.62 + Math.random() * H * 0.36) / PITCH) * PITCH,
        base: 0.15 + Math.random() * 0.35,
        w: 0.6 + Math.random() * 1.6,
        ph: Math.random() * Math.PI * 2,
      });
    }
  }

  // builds a pixel circle (like the moon) with a color ramp and optional
  // craters, then draws it in the style's own marks (see renderDisc)
  const DISC_RES = 30;
  function pixelDisc(ramp, craters) {
    const RES = DISC_RES, R = 13, C = RES / 2;
    const lv = new Int8Array(RES * RES).fill(-1);

    for (let y = 0; y < RES; y++) {
      for (let x = 0; x < RES; x++) {
        const dx = x - C + 0.5, dy = y - C + 0.5;
        const dist = Math.hypot(dx, dy);
        if (dist > R) continue;
        let lvl;
        if (craters) {
          // moon: highlight top-left, shade bottom-right, dark rim, craters
          lvl = 2;
          if (dist < R * 0.72 && dx < -1 && dy < -1) lvl = 3;
          if (dx * 0.5 + dy * 0.65 > R * 0.42 || dist > R - 1.3) lvl = Math.min(lvl, 1);
          for (const [cx, cy, cr] of craters) {
            if (Math.hypot(x - cx, y - cy) < cr) { lvl = 0; break; }
          }
        } else {
          // sun: hot core, softer rim
          lvl = dist < R * 0.62 ? 3 : dist < R - 1.6 ? 2 : 1;
        }
        if (Math.random() < 0.08) lvl += Math.random() < 0.5 ? -1 : 0; // light dither
        // the sun has no craters: its darkest step only ever read as stray dirt
        lv[y * RES + x] = Math.max(craters ? 0 : 1, Math.min(ramp.length - 1, lvl));
      }
    }
    return renderDisc(lv, ramp);
  }

  // the disc's levels as an image: 1 px per cell (scaled up crisp) for the
  // square styles; a blurred soft ball for Cloud; characters, halftone dots
  // or engraved dashes on a finer canvas for Terminal / Editorial / Paper
  function renderDisc(lv, ramp) {
    const RES = DISC_RES;
    if (ST.mark === 'square') {
      const off = document.createElement('canvas');
      off.width = off.height = RES;
      const o = off.getContext('2d');
      for (let i = 0; i < lv.length; i++) {
        if (lv[i] < 0) continue;
        o.fillStyle = ramp[lv[i]];
        o.fillRect(i % RES, (i / RES) | 0, 1, 1);
      }
      return { img: off, smooth: false };
    }
    const CELL = 10;
    const off = document.createElement('canvas');
    off.width = off.height = RES * CELL;
    const o = off.getContext('2d');
    o.textAlign = 'center';
    o.textBaseline = 'middle';
    o.font = `700 ${CELL + 1}px ${MONO}`;
    const DISC_GLYPHS = ['.', '+', '#', '@'];
    // thin marks (characters, engraved lines) get a tint wash behind them, or
    // the moon and sun dissolve into the sky
    if (ST.mark === 'glyph' || ST.mark === 'dash') {
      o.globalAlpha = 0.3;
      o.fillStyle = ramp[1];
      o.beginPath();
      o.arc(off.width / 2, off.height / 2, 13 * CELL, 0, Math.PI * 2);
      o.fill();
      o.globalAlpha = 1;
    }
    for (let i = 0; i < lv.length; i++) {
      const l = lv[i];
      if (l < 0) continue;
      const x = (i % RES) * CELL, y = ((i / RES) | 0) * CELL;
      o.fillStyle = ramp[l];
      switch (ST.mark) {
        case 'blob': // round pixels, just touching
          o.beginPath();
          o.arc(x + CELL / 2, y + CELL / 2, CELL * 0.5, 0, Math.PI * 2);
          o.fill();
          break;
        case 'glyph': o.fillText(DISC_GLYPHS[l], x + CELL / 2, y + CELL / 2 + 0.5); break;
        case 'ink':
          o.beginPath();
          o.arc(x + CELL / 2, y + CELL / 2, CELL * (0.24 + 0.1 * l), 0, Math.PI * 2);
          o.fill();
          break;
        case 'dash': {
          // engraving: tone is carried by line weight, so highlights swell
          const len = CELL * (0.55 + 0.15 * l), th = 2 + l * 1.3;
          o.fillRect(x + (CELL - len) / 2, y + (CELL - th) / 2, len, th);
          break;
        }
      }
    }
    return { img: off, smooth: true };
  }

  function buildCelestial() {
    const th = THEMES[themeKey] || THEMES.classic;
    const m = pixelDisc(th.moonRamp, [[10, 9, 2.6], [20, 12, 2.2], [14, 19, 1.8], [22, 20, 1.4], [9, 15, 1.5], [18, 6, 1.3]]);
    const s = pixelDisc(th.sunRamp, null);
    moon = { img: m.img, smooth: m.smooth, size: MOON_SIZE };
    sun = { img: s.img, smooth: s.smooth, size: SUN_SIZE };
  }

  function drawGlow(x, y, size, color, alpha) {
    const glow = ctx.createRadialGradient(x, y, size * 0.2, x, y, size * 0.85);
    glow.addColorStop(0, rgba(color, alpha));
    glow.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(x - size, y - size, size * 3, size * 3);
  }

  function step(dt) {
    const n = cols * rows;
    for (let i = 0; i < n; i++) {
      const bright = target[i] > 0.5;
      const rate = bright ? 0.85 : 0.11; // flips per second
      if (Math.random() < rate * dt / 1000) {
        target[i] = bright
          ? floor[i] * (0.35 + Math.random() * 0.5)
          : Math.min(0.8, 0.5 + Math.random() * 0.3);
      }
      o[i] += (target[i] - o[i]) * Math.min(1, dt / 1000 * speed[i]);
    }
  }

  function draw(t, dt = 16) {
    // ease the pointer glow and focus warmth, retire finished ripples
    const want = pointer.on && pointer.enabled && !reduced ? 1 : 0;
    pointer.k += (want - pointer.k) * Math.min(1, dt / 180);
    focusBoost += (focusTarget - focusBoost) * Math.min(1, dt / 400);
    if (ripples.length) ripples = ripples.filter(r => t - r.t0 < 1400);
    hearMusic(dt);
    trackSurfaces();
    clearFx();

    // base sky for every mode
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, rgba(pal.skyTop));
    g.addColorStop(1, rgba(pal.skyBot));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    if (bgMode === 'scene') drawScene(t);
    else if (bgMode === 'photo' && !modeState.photo) drawScene(t); // no wallpaper yet
    else drawAltMode(t, dt);
    drawSpectrum();
    if (!(PRINTS.includes(bgMode) && wxFx === 'clouds')) drawWeather(t, dt); // clouds would lie across the print
    const home = bgMode === 'overload-hell' && overloadOk && !reduced && modeState.ov && modeState.ov.age > Hell.LENGTH;
    if (home) drawCrowd(t, modeState.ov.age, modeState.ov.past); // going home behind the note, not over it
    if (isOverload()) drawOverload(t, dt);
    if (isOverload()) breakPicture(t, dt, bgMode === 'overload-hell' && !home);
    drawFinish();
    drawTouch(t, dt);
  }

  // the music as columns of the style's marks, bass in the middle. They stand on
  // the bottom edge, or on the horizon of Retro and the prints, and stay low: a third of the page
  // may move with the beat, not the whole of it.
  function drawSpectrum() {
    if (!music || reduced || isOverload()) return;
    const retro = bgMode === 'retro';
    const ground = retro ? Math.floor(H * 0.44 / PITCH) : Math.ceil(H / PITCH);
    const tall = H * (retro ? 0.2 : 0.32) / PITCH;
    // the theme's glow, darker on a light sky, or it would not show
    const glow = (THEMES[themeKey] || THEMES.classic).glow;
    const col = bgMode === 'blood' ? bloodColor() : PRINTS.includes(bgMode) ? printInk() : pal.light ? glow.map(v => Math.round(v * 0.55)) : glow;
    const SQ = ST.mark === 'square', half = (PITCH - SIZE) / 2, spr = SQ ? null : spriteFor(col, '#');
    if (SQ) ctx.fillStyle = rgba(col);
    else ctx.imageSmoothingEnabled = true;
    const across = Math.ceil(W / PITCH);
    for (let c = 0; c < across; c++) {
      const h = music.levels.at((c + 0.5) / across) * tall;
      for (let r = 0; r < h; r++) {
        // faint at the foot, bright at the tip, which fades in as it grows
        ctx.globalAlpha = (0.12 + 0.5 * (r + 1) / (h + 1)) * Math.min(1, h - r);
        const x = c * PITCH, y = (ground - 1 - r) * PITCH;
        if (SQ) ctx.fillRect(x + half, y + half, SIZE, SIZE);
        else ctx.drawImage(spr, x, y, PITCH, PITCH);
      }
    }
    ctx.globalAlpha = 1;
  }

  // the style's finish over everything: CRT scanlines + vignette for
  // Terminal, a fixed paper grain for Editorial and Paper
  // baked once per size and palette: per frame it is one fill
  let finish = null, finishKey = '';
  function drawFinish() {
    if (!ST.post) return;
    const key = [ST.post, canvas.width, canvas.height, pal.light, pal.light ? pal.gridBright : ''].join('|');
    if (finishKey !== key) {
      finishKey = key;
      const c = document.createElement('canvas');
      const f = c.getContext('2d');
      if (ST.post === 'scan') {
        const rs = renderScale();
        c.width = canvas.width; c.height = canvas.height;
        f.scale(rs, rs);
        // full CRT on dark skies; on light ones black scanlines just look dirty
        f.fillStyle = pal.light ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.16)';
        for (let y = 0; y < H; y += 3) f.fillRect(0, y, W, 1);
        const v = f.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.78);
        v.addColorStop(0, 'rgba(0,0,0,0)');
        v.addColorStop(1, pal.light ? rgba(pal.gridBright, 0.12) : 'rgba(0,0,0,0.32)');
        f.fillStyle = v;
        f.fillRect(0, 0, W, H);
        finish = c;
      } else {
        c.width = c.height = 180;
        const img = f.createImageData(180, 180);
        for (let i = 0; i < img.data.length; i += 4) {
          const v = 128 + (Math.random() - 0.5) * 110;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
          img.data[i + 3] = 255;
        }
        f.putImageData(img, 0, 0);
        finish = ctx.createPattern(c, 'repeat');
      }
    }
    if (ST.post === 'scan') { ctx.drawImage(finish, 0, 0, W, H); return; }
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = ST.grain || 0.07;
    ctx.fillStyle = finish;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // The flickering grid lives on its own layer. A 1440p window has ~11,000
  // cells but only a few percent change brightness step in any frame, so just
  // those are repainted and the layer goes to the screen as one image.
  let gridLayer = null, gridCtx = null, gridLevels = null;
  let gridSweep = Infinity; // next row still showing the previous palette
  function buildGridLayer() {
    const rs = renderScale();
    gridLayer = gridLayer || document.createElement('canvas');
    // whole cells in whole device pixels: neighbours never share a pixel, so
    // clearing one can't leave a seam in the next at 125% or 150% zoom
    gridLayer.width = Math.round(cols * PITCH * rs);
    gridLayer.height = Math.round(rows * PITCH * rs);
    gridCtx = gridLayer.getContext('2d');
    gridLevels = new Uint8Array(cols * rows); // 0 = empty, which it now is
    gridSweep = Infinity;
  }

  function updateGridLayer(t) {
    const rs = renderScale();
    const SQ = ST.mark === 'square';
    const half = (PITCH - SIZE) / 2;
    // cells near the cursor or a ripple ring glow brighter
    const rippling = ripples.length > 0;
    const live = pointer.k > 0.01 || rippling;
    const pr0 = Math.floor((pointer.y - POINTER_R) / PITCH), pr1 = Math.ceil((pointer.y + POINTER_R) / PITCH);
    const pc0 = Math.floor((pointer.x - POINTER_R) / PITCH), pc1 = Math.ceil((pointer.x + POINTER_R) / PITCH);
    // a palette change repaints every cell: spread it over a few frames
    const sweepEnd = gridSweep + (reduced ? rows : Math.ceil(rows / 16));
    for (let r = 0; r < rows; r++) {
      const rowLive = live && (rippling || (r >= pr0 && r <= pr1));
      const force = r >= gridSweep && r < sweepEnd;
      const y0 = Math.round(r * PITCH * rs), ch = Math.round((r + 1) * PITCH * rs) - y0;
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        let v = o[i];
        if (rowLive && (rippling || (c >= pc0 && c <= pc1))) {
          v = Math.min(1, v + boostAt(c * PITCH + PITCH / 2, r * PITCH + PITCH / 2, t));
        }
        const lv = v < 0.02 ? 0 : Math.round(v * (LEVELS - 1));
        if (lv === gridLevels[i] && !force) continue;
        const was = gridLevels[i];
        gridLevels[i] = lv;
        const x0 = Math.round(c * PITCH * rs), cw = Math.round((c + 1) * PITCH * rs) - x0;
        if (was) gridCtx.clearRect(x0, y0, cw, ch);
        if (!lv) continue;
        if (SQ) {
          const s = Math.max(1, Math.round(SIZE * rs)), h = Math.round(half * rs);
          gridCtx.fillStyle = colorCache[lv];
          gridCtx.fillRect(x0 + h, y0 + h, s, s);
        } else gridCtx.drawImage(gridSprites[lv], x0, y0, cw, ch);
      }
    }
    gridSweep = sweepEnd >= rows ? Infinity : sweepEnd;
  }

  function drawScene(t) {
    const half = (PITCH - SIZE) / 2;
    const SQ = ST.mark === 'square';
    if (!SQ) ctx.imageSmoothingEnabled = true;
    updateGridLayer(t);
    ctx.drawImage(gridLayer, 0, 0, gridLayer.width / renderScale(), gridLayer.height / renderScale());

    // twinkling plus-stars and dots
    if (pal.starA > 0.01) {
      for (const s of stars) {
        const a = Math.min(1, s.base + (1 - s.base) * Math.pow(Math.max(0, Math.sin(t / 1000 * s.w + s.ph)), 3) + treble * 0.6) * pal.starA;
        if (!SQ) {
          // sprite marks: center + arms (`+`, `-`, `|` in Terminal)
          ctx.globalAlpha = +a.toFixed(3);
          if (s.plus) {
            for (let k = -s.s; k <= s.s; k++) {
              ctx.drawImage(k === 0 ? starSpr.c : starSpr.v, s.x, s.y + k * PITCH, PITCH, PITCH);
              if (k !== 0) ctx.drawImage(starSpr.h, s.x + k * PITCH, s.y, PITCH, PITCH);
            }
          } else ctx.drawImage(starSpr.dot, s.x, s.y, PITCH, PITCH);
          ctx.globalAlpha = 1;
          continue;
        }
        ctx.fillStyle = rgba(pal.star, +a.toFixed(3));
        if (s.plus) {
          for (let k = -s.s; k <= s.s; k++) {
            ctx.fillRect(s.x + half, s.y + k * PITCH + half, SIZE, SIZE);
            if (k !== 0) ctx.fillRect(s.x + k * PITCH + half, s.y + half, SIZE, SIZE);
          }
        } else {
          ctx.fillRect(s.x + half, s.y + half, SIZE, SIZE);
        }
      }
    }

    // sparkles on the water
    if (pal.sparklesOn !== false) {
      for (const s of sparkles) {
        const a = s.base + (1 - s.base) * Math.pow(Math.max(0, Math.sin(t / 1000 * s.w + s.ph)), 4);
        if (!SQ) {
          ctx.globalAlpha = a;
          ctx.drawImage(starSpr.sparkle, s.x, s.y, PITCH, PITCH);
          ctx.globalAlpha = 1;
          continue;
        }
        ctx.fillStyle = rgba(pal.sparkle, a);
        ctx.fillRect(s.x + half, s.y + half, SIZE, SIZE);
      }
    }

    // sun by day, moon by night — both drift right → left with the clock
    if (pal.sun) {
      const sx = Math.round(sunAt.x * W / PITCH) * PITCH;
      const sy = Math.round(sunAt.y * H / PITCH) * PITCH;
      drawGlow(sx, sy, sun.size, pal.sunGlow, 0.24 + bass * 0.24);
      ctx.imageSmoothingEnabled = !!sun.smooth;
      ctx.drawImage(sun.img, sx - sun.size / 2, sy - sun.size / 2, sun.size, sun.size);
    } else if (pal.moon && moon) {
      const mx = Math.round(moonAt.x * W / PITCH) * PITCH;
      const my = Math.round(moonAt.y * H / PITCH) * PITCH;
      drawGlow(mx, my, moon.size, (THEMES[themeKey] || THEMES.classic).glow, (ST.mark === 'blob' ? 0.2 : 0.12) + bass * 0.22);
      ctx.imageSmoothingEnabled = !!moon.smooth;
      ctx.drawImage(moon.img, mx - moon.size / 2, my - moon.size / 2, moon.size, moon.size);
    }
  }

  /* ---------- alternative backgrounds (Velora-inspired) ---------- */

  function drawAltMode(t, dt) {
    switch (bgMode) {
      case 'aurora': return drawAurora(t);
      case 'grid': return drawGridPattern(t);
      case 'lamp': return drawLamp(t, dt);
      case 'noise': return drawNoise(t);
      case 'particles': return drawParticles(t, dt);
      case 'retro': return drawRetro(t + musicMs); // the road speeds up
      case 'shooting': return drawShooting(t, dt);
      case 'grain': return drawGrain(t, dt);
      case 'halftone':
      case 'halftone-color': return drawHalftone(t);
      case 'dither': return drawDither();
      case 'ruins': return drawRuins(t);
      case 'bay': return drawBay(t);
      case 'blood': return drawBlood(t);
      case 'underpass': return drawUnderpass(t);
      case 'courbes':
      case 'gravure':
      case 'aquarelle': return drawPrint(t, dt);
      case 'photo': return drawPhoto(t);
      case 'solid': return drawSolid(t);
      case 'dusk': return drawDusk(t, dt);
      case 'overload-hell':
      case 'overload': // its windows go over the weather, later
        if (!showsPhoto() || !modeState.photo) return drawDusk(t, dt);
        drawPhoto(t);
        return drawBlob(t, dt);
    }
  }

  /* dusk — the view behind the windows: a low glow, wires sagging between
     power poles, a black tree line and a town switching its lights on. A small
     white blob lives along the bottom edge and watches the cursor. The
     silhouettes are baked once per size and palette; only the town lights and
     the blob move, and nothing here flashes. */
  const duskGround = x => H * 0.86
    - H * 0.028 * Math.sin(x / W * 5.1 + 0.6) - H * 0.012 * Math.sin(x / W * 13 + 2);

  function buildDusk() {
    // a fixed seed: a resize or palette change must not reshuffle the horizon
    let seed = 20190305;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const rs = renderScale();
    const c = document.createElement('canvas');
    c.width = canvas.width; c.height = canvas.height;
    const d = c.getContext('2d');
    d.scale(rs, rs);
    // on a light sky the shapes are hazy blue-gray, after sunset near-black
    const shade = k => pal.skyTop.map(v => Math.round(v * k));
    const far = shade(pal.light ? 0.72 : 0.5), near = shade(pal.light ? 0.4 : 0.2);

    // the glow sits where the sun went down
    const gx = W * 0.7, gy = H * 0.84, gr = Math.max(W, H) * 0.55;
    const g = d.createRadialGradient(gx, gy, 0, gx, gy, gr);
    g.addColorStop(0, rgba(pal.sunGlow, pal.sun ? 0.5 : 0.16));
    g.addColorStop(1, rgba(pal.sunGlow, 0));
    d.fillStyle = g;
    d.fillRect(0, 0, W, H);

    // long flat clouds, thinner toward the horizon
    for (let i = 0; i < 9; i++) {
      const y = H * (0.42 + 0.045 * i), w = W * (0.18 + rnd() * 0.3), x = rnd() * W - w / 2;
      // a round falloff squashed flat: soft on every edge, not a bar
      d.save();
      d.translate(x + w / 2, y);
      d.scale(1, (16 - i) / w * 1.6);
      const cg = d.createRadialGradient(0, 0, 0, 0, 0, w / 2);
      cg.addColorStop(0, rgba(far, pal.light ? 0.2 : 0.36));
      cg.addColorStop(1, rgba(far, 0));
      d.fillStyle = cg;
      d.fillRect(-w / 2, -w / 2, w, w);
      d.restore();
    }

    // far hills
    d.fillStyle = rgba(far);
    d.beginPath();
    d.moveTo(0, H);
    for (let x = 0; x <= W + 12; x += 12) {
      d.lineTo(x, H * 0.8 - H * 0.03 * Math.sin(x / W * 7 + 1) - H * 0.014 * Math.sin(x / W * 19));
    }
    d.lineTo(W + 12, H);
    d.fill();

    // power poles, nearer (taller) to the right, and the wires between them
    const poles = [-0.1, 0.13, 0.36, 0.61, 0.89, 1.22].map((f, i) => {
      const x = f * W;
      return { x, base: duskGround(x) + 8, h: H * (0.2 + 0.045 * i), w: 2 + i * 0.7 };
    });
    d.fillStyle = d.strokeStyle = rgba(near);
    const armY = (p, k) => p.base - p.h * (k ? 0.84 : 0.95);
    const armW = (p, k) => p.h * (k ? 0.1 : 0.14);
    for (const p of poles) {
      d.fillRect(p.x - p.w / 2, p.base - p.h, p.w, p.h + 20);
      for (const k of [0, 1]) d.fillRect(p.x - armW(p, k), armY(p, k), armW(p, k) * 2, Math.max(HAIR, p.w * 0.7));
    }
    d.lineWidth = Math.max(1, HAIR * 0.8);
    for (let i = 1; i < poles.length; i++) {
      const a = poles[i - 1], b = poles[i];
      for (const k of [0, 1]) for (const side of [-1, 1]) {
        const x1 = a.x + side * armW(a, k), y1 = armY(a, k), x2 = b.x + side * armW(b, k), y2 = armY(b, k);
        d.beginPath();
        d.moveTo(x1, y1);
        d.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + H * 0.05, x2, y2);
        d.stroke();
      }
    }

    // ground with a ragged tree line
    d.beginPath();
    d.moveTo(0, H);
    for (let x = 0; x <= W + 5; x += 5) {
      const grove = Math.max(0, Math.sin(x / W * 9 + 4)) * H * 0.045;
      d.lineTo(x, duskGround(x) - grove * (0.65 + rnd() * 0.35) - rnd() * 4);
    }
    d.lineTo(W + 5, H);
    d.fill();

    // the town: clusters of windows on the dark slope
    const lights = [];
    for (let i = 0; i < Math.min(70, Math.round(W / 20)); i++) {
      const x = W * ((0.1 + 0.27 * Math.floor(rnd() * 4)) + (rnd() + rnd() - 1) * 0.12);
      lights.push({
        x, y: duskGround(x) + H * (0.02 + rnd() * 0.07), a: 0.3 + rnd() * 0.6,
        w: 0.15 + rnd() * 0.35, ph: rnd() * 6.28, warm: rnd() < 0.75,
      });
    }
    return { img: c, lights };
  }

  function drawDusk(t, dt) {
    drawStarsFaint(t, 0.7);
    const key = [canvas.width, canvas.height, pal.skyTop, pal.sunGlow, pal.sun, pal.light].join('|');
    if (modeState.duskKey !== key) {
      modeState.duskKey = key;
      modeState.dusk = buildDusk();
    }
    ctx.drawImage(modeState.dusk.img, 0, 0, W, H);
    const lit = pal.phase === 'day' ? 0 : pal.phase === 'morning' ? 0.45 : 1;
    if (lit) for (const l of modeState.dusk.lights) {
      const a = l.a * lit * (0.75 + 0.25 * Math.sin(t / 1000 * l.w + l.ph));
      blot(l.x, l.y, 2, l.warm ? [255, 205, 140] : [190, 215, 255], +a.toFixed(3), '.');
    }
    drawBlob(t, dt);
  }

  // strolls to a spot, sits there a while, picks another
  function drawBlob(t, dt) {
    const b = modeState.blob || (modeState.blob = { x: W * 0.62, to: W * 0.62, rest: 6000, look: 0 });
    let hop = 0;
    // called over to sit by Overload's last note: hurry if it is far
    if (b.sit != null && b.to !== b.sit) { b.to = b.sit; b.rest = 0; b.pace = Math.max(26, Math.abs(b.to - b.x) / 3.5); }
    if (b.sit != null && b.rest > 0) b.rest = 4000;
    if (b.rest > 0) {
      b.rest -= dt;
      if (b.rest <= 0) b.to = W * (0.3 + Math.random() * 0.4);
    } else {
      const left = b.to - b.x, move = Math.min(Math.abs(left), (b.pace || 26) * dt / 1000);
      b.x += Math.sign(left) * move;
      hop = Math.abs(Math.sin(t / 170)) * 4;
      if (Math.abs(left) < 1) { b.rest = 7000 + Math.random() * 14000; b.pace = 0; }
    }
    const seen = pointer.on && pointer.enabled;
    const want = seen ? Math.max(-1, Math.min(1, (pointer.x - b.x) / 240)) : b.sit != null && b.rest > 0 ? -0.8 // reading along
      : Math.sign(Math.round((b.to - b.x) / 4)) * 0.8;
    b.look += (want - b.look) * Math.min(1, dt / 250);
    const breathe = Math.sin(t / 1100) * 0.6;
    const w = 17, h = 14 + breathe, floor = H - 48; // clear of the Desktop taskbar
    const y = floor - h - hop;
    const up = seen ? Math.max(-2, Math.min(2, (pointer.y - y) / 200)) : 0;
    paintBlob(b.x, floor, w, h, y, b.look, up, !reduced && t % 5200 < 130);
  }

  function paintBlob(x, floor, w, h, y, look, up, shut) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, floor, w * 0.85, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f6f6f4';
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#16171c';
    for (const s of [-1, 1]) {
      const ex = x + s * 5 + look * 5, ey = y - 2 + up;
      if (shut) ctx.fillRect(ex - 2, ey, 4, Math.max(1, HAIR / 2));
      else ctx.fillRect(ex - 1.25, ey - 2, 2.5, 4);
    }
  }

  /* overload — the dusk desktop with far too much open. Windows of charts, logs
     and trivia pile up, a dialog now and then leaves a trail of copies, then
     most of it closes and it starts over. It runs only once the warning in the
     page has been accepted (setOverload); until then it is plain Dusk.
     Intensity comes from clutter and motion, never from strobing: windows ease
     in and out, stay well under a quarter of the screen, and nothing blinks or
     inverts the page. When a window hangs, the picture breaks around it for a
     second (hang()), and only there; and now and then a second of Hell goes
     over everything (burstMaybe()). Other than that, keep it that way: this is a page people see dozens of times a day.
     Overload Hell (below) is the same desktop for those who ask for the rest. */
  let overloadOk = false;
  let ovFx = { glitch: true, burst: true, hell: true }; // which ways of breaking the picture are allowed
  let ovEndless = false; // never closes the windows for the last note, just goes on
  let ovBack = 'dusk'; // what is behind the windows: 'dusk' or 'photo' (the wallpaper)
  const isOverload = () => bgMode === 'overload' || bgMode === 'overload-hell';
  const showsPhoto = () => bgMode === 'photo' || (isOverload() && ovBack === 'photo');
  const OV_UI = '"Segoe UI", "Selawik", system-ui, sans-serif';
  const OV_MONO = 'Consolas, "Cascadia Mono", "JetBrains Mono", monospace';
  const OV_FACTS = [
    'An octopus has three hearts.', 'A day on Venus is longer than its year.',
    'Wombat droppings are cube-shaped.', 'Bananas are berries. Strawberries are not.',
    'Sharks are older than trees.', 'Scotland\'s national animal is the unicorn.',
    'Sea otters hold hands while they sleep.', 'A group of flamingos is a flamboyance.',
    'The first webcam watched a coffee pot.', 'WannaCry spread on 12 May 2017.',
    'WannaCry was halted by registering a domain.',
    'Oxford is older than the Aztec Empire.', 'Hot water can weigh less than cold.',
  ];
  const OV_DIALOGS = [
    ['Not responding', 'The program is thinking about something else.'],
    ['Are you sure?', 'You have 47 tabs open. Open another?'],
    ['Update available', 'Restart now, or be reminded every ten minutes.'],
    ['Low disk space', 'You are running out of room for screenshots.'],
    ['Unsaved changes', 'Do you want to keep any of this?'],
    // nods to the song behind this scene, in our own words
    ['luck.dll missing', 'luck.dll was here a minute ago.'],
    ['Port 445', 'This door was open. Somebody left a note.'],
    ['charm.exe', 'charm.exe would like access to: heart'],
    ['One more copy?', 'charm.exe is about to become two.'],
    ['Visitor log', 'They came, they looked around, they left.'],
  ];
  const OV_MAIL = [
    ['Calendar', 'Reminder: the thing is in ten minutes'], ['Newsletter', 'You subscribed to this in 2014'],
    ['Me', 'note to self (no subject)'], ['Backup', 'Backup completed with 3 warnings'],
    ['Parcel', 'Your parcel is somewhere'], ['Library', 'Two books are due on Friday'],
    ['Security', 'New sign-in from this computer'], ['charm.exe', 'A small gift. Please open it'],
    ['A friend', 'Stuck on that letter? I wrote it already'], ['Luck', 'Your balance is now 0'], ['Me', 'Re: Re: Re: note to self'],
  ];
  const OV_CHARTS = ['tabs open vs. time', 'cpu.exe', 'hours slept (est.)', 'packets / sec', 'ideas per minute', 'coffee, cumulative'];
  const ovPick = a => a[Math.floor(Math.random() * a.length)];
  const ovHex = n => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  const ovLog = () => ovPick([
    () => `[+] opened window 0x${ovHex(4)}`,
    () => `[*] read ${Math.ceil(Math.random() * 4096)} bytes`,
    () => `[!] retry ${Math.ceil(Math.random() * 9)} of 9`,
    () => `    ${ovHex(8)} ${ovHex(8)} ${ovHex(8)}`,
    () => `[+] viewport ${innerWidth}x${innerHeight}`,
    () => `[*] ${new Date().toLocaleTimeString()} still here`,
    () => '[+] done. probably.',
    () => `[+] door ${Math.ceil(Math.random() * 999)}: not locked`,
    () => `[*] copies of me: ${2 ** Math.ceil(Math.random() * 12)}`,
    () => '[-] luck: 0 remaining',
    () => '[*] signed the wall, moving on',
  ])();

  // each kind: size, title, starting state, a paint of its client area and,
  // when its contents move, a tick. P is the palette read from the page.
  const ovWalk = (v, by, lo = 0.05, hi = 0.95) => Math.max(lo, Math.min(hi, v + (Math.random() - 0.5) * by));
  function ovText(g, s, x, y, size, color, max, o = {}) {
    g.font = `${o.w || 400} ${size}px ${o.mono ? ovPal.mono : ovPal.ui}`;
    g.fillStyle = color;
    g.fillText(s, x, y, max);
  }
  const OV_KINDS = {
    line: {
      w: 330, h: 200, title: () => ovPick(OV_CHARTS),
      init: () => ({ v: Array.from({ length: 48 }, (_, i) => 0.5 + 0.3 * Math.sin(i / 5)), c: Math.floor(Math.random() * 5) }),
      tick: s => { s.v.shift(); s.v.push(ovWalk(s.v.at(-1), 0.24)); },
      paint(g, s, w, h, P) {
        const col = P.cols[s.c];
        g.strokeStyle = P.line; g.lineWidth = 1;
        for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(0, h * i / 5); g.lineTo(w, h * i / 5); g.stroke(); }
        g.beginPath();
        s.v.forEach((v, i) => g.lineTo(i / 47 * w, h - v * h));
        g.strokeStyle = col; g.lineWidth = 2; g.stroke();
        g.lineTo(w, h); g.lineTo(0, h); g.globalAlpha = 0.18; g.fillStyle = col; g.fill(); g.globalAlpha = 1;
        ovText(g, (s.v.at(-1) * 100).toFixed(1) + '%', 10, 26, 20, P.text, w, { w: 600 });
      },
    },
    bars: {
      w: 290, h: 190, title: () => ovPick(OV_CHARTS),
      init: () => ({ v: Array.from({ length: 12 }, Math.random) }),
      tick: s => { s.v = s.v.map(v => ovWalk(v, 0.16, 0.06, 1)); },
      paint(g, s, w, h, P) {
        s.v.forEach((v, i) => {
          g.fillStyle = P.cols[i % 5];
          g.fillRect(10 + i * (w - 20) / 12, h - 8 - v * (h - 22), (w - 20) / 12 - 4, v * (h - 22));
        });
      },
    },
    candle: {
      w: 340, h: 200, title: () => 'TABS/USD  1m',
      init: () => { let c = 0.5; return { v: Array.from({ length: 26 }, () => { const a = c; c = ovWalk(c, 0.2, 0.15, 0.85); return [a, c, Math.random() * 0.08, Math.random() * 0.08]; }) }; },
      tick: s => { const a = s.v.at(-1)[1]; s.v.shift(); s.v.push([a, ovWalk(a, 0.2, 0.15, 0.85), Math.random() * 0.08, Math.random() * 0.08]); },
      paint(g, s, w, h, P) {
        const cw = (w - 16) / 26;
        s.v.forEach(([a, b, up, dn], i) => {
          const x = 8 + i * cw, hi = Math.max(a, b), lo = Math.min(a, b);
          g.fillStyle = b >= a ? P.cols[0] : P.cols[4];
          g.fillRect(x + cw / 2 - 1, h * (1 - hi - up), 1.5, h * (hi - lo + up + dn));
          g.fillRect(x + 1, h * (1 - hi), cw - 3, Math.max(2, h * (hi - lo)));
        });
      },
    },
    scatter: {
      w: 260, h: 190, title: () => 'correlation (none)',
      init: () => ({ v: Array.from({ length: 60 }, () => [Math.random(), Math.random(), Math.floor(Math.random() * 5)]) }),
      tick: s => { for (const p of s.v) { p[0] = ovWalk(p[0], 0.05); p[1] = ovWalk(p[1], 0.05); } },
      paint(g, s, w, h, P) {
        g.fillStyle = P.line; g.fillRect(18, 8, 1, h - 22); g.fillRect(18, h - 14, w - 28, 1);
        for (const [x, y, c] of s.v) { g.fillStyle = P.cols[c]; g.fillRect(20 + x * (w - 34), 6 + y * (h - 26), 4, 4); }
      },
    },
    heat: {
      w: 330, h: 140, title: () => 'activity, last 26 weeks',
      init: () => ({ v: Array.from({ length: 182 }, () => Math.random() ** 2) }),
      tick: s => { for (let i = 0; i < 6; i++) s.v[Math.floor(Math.random() * 182)] = Math.random() ** 2; },
      paint(g, s, w, h, P) {
        const c = (w - 20) / 26, r = (h - 16) / 7;
        s.v.forEach((v, i) => {
          g.globalAlpha = 0.1 + v * 0.9; g.fillStyle = P.cols[0];
          g.fillRect(10 + Math.floor(i / 7) * c, 8 + (i % 7) * r, c - 2, r - 2);
        });
        g.globalAlpha = 1;
      },
    },
    pie: {
      w: 250, h: 180, title: () => 'where the day went',
      init: () => ({ v: [4, 3, 2, 2, 1].map(x => x + Math.random() * 2) }),
      tick: s => { const i = Math.floor(Math.random() * 5); s.v[i] = ovWalk(s.v[i], 0.4, 0.6, 9); },
      paint(g, s, w, h, P) {
        const sum = s.v.reduce((a, b) => a + b), r = h / 2 - 12;
        let a = -Math.PI / 2;
        s.v.forEach((v, i) => {
          const e = a + v / sum * Math.PI * 2;
          g.fillStyle = P.cols[i];
          g.beginPath(); g.moveTo(r + 12, h / 2); g.arc(r + 12, h / 2, r, a, e); g.fill();
          a = e;
          g.fillRect(r * 2 + 28, 16 + i * 22, 9, 9);
          ovText(g, ['tabs', 'scrolling', 'waiting', 'snacks', 'work'][i], r * 2 + 43, 25 + i * 22, 12, P.dim, w - r * 2 - 48);
        });
      },
    },
    log: {
      w: 350, h: 210, deep: true, title: () => 'C:\\Windows\\System32\\cmd.exe',
      init: () => ({ l: Array.from({ length: 11 }, ovLog) }),
      tick: s => { s.l.shift(); s.l.push(ovLog()); },
      paint(g, s, w, h, P) { s.l.forEach((x, i) => ovText(g, x, 8, 17 + i * 15, 12, P.text, w - 14, { mono: true })); },
    },
    hex: {
      w: 320, h: 180, deep: true, title: () => `dump_${ovHex(4)}.bin`,
      init: () => ({ n: Math.floor(Math.random() * 4096), l: Array.from({ length: 10 }, () => ovHex(24)) }),
      tick: s => { s.n++; s.l.shift(); s.l.push(ovHex(24)); },
      paint(g, s, w, h, P) {
        s.l.forEach((x, i) => {
          ovText(g, ((s.n + i) * 12).toString(16).padStart(6, '0'), 8, 16 + i * 15, 12, P.accent, 48, { mono: true });
          ovText(g, x.match(/../g).join(' '), 64, 16 + i * 15, 12, P.dim, w - 70, { mono: true });
        });
      },
    },
    code: {
      w: 340, h: 210, deep: true, title: () => 'main.c - read only',
      init: () => ({ n: 0, l: ['int main(void) {', '  int tabs = 47;', '  while (awake) {', '    open(window);', '    tabs++;', '    if (tabs > limit)', '      limit = tabs;', '    // TODO: stop', '  }', '  return maybe;', '}'] }),
      tick: s => { if (Math.random() < 0.5) s.n = (s.n + 1) % 11; },
      paint(g, s, w, h, P) {
        g.globalAlpha = 0.2; g.fillStyle = P.accent; g.fillRect(0, 5 + s.n * 16, w, 16); g.globalAlpha = 1;
        s.l.forEach((x, i) => {
          ovText(g, String(i + 1), 8, 17 + i * 16, 12, P.mute, 20, { mono: true });
          ovText(g, x, 34, 17 + i * 16, 12, x.includes('//') ? P.mute : /while|if|return|int/.test(x) ? P.accent : P.text, w - 40, { mono: true });
        });
      },
    },
    inbox: {
      w: 340, h: 190, title: s => `Inbox (${s.n})`,
      init: () => ({ n: 900 + Math.floor(Math.random() * 99), v: Array.from({ length: 6 }, () => ovPick(OV_MAIL)) }),
      tick: s => { if (Math.random() < 0.25) { s.v.pop(); s.v.unshift(ovPick(OV_MAIL)); } },
      paint(g, s, w, h, P) {
        s.v.forEach(([from, what], i) => {
          g.fillStyle = P.line; g.fillRect(0, 26 + i * 26, w, 1);
          ovText(g, from, 12, 18 + i * 26, 12, P.text, 84, { w: 600 });
          ovText(g, what, 104, 18 + i * 26, 12, P.dim, w - 112);
        });
      },
    },
    ping: {
      w: 280, h: 160, deep: true, title: () => 'ping localhost -t',
      init: () => ({ v: Array.from({ length: 24 }, Math.random), n: Math.floor(Math.random() * 900) }),
      tick: s => { s.n++; s.v.shift(); s.v.push(Math.random() ** 2); },
      paint(g, s, w, h, P) {
        ovText(g, `seq=${s.n}  time=${Math.ceil(s.v.at(-1) * 90)}ms`, 10, 20, 12, P.text, w - 20, { mono: true });
        s.v.forEach((v, i) => { g.fillStyle = v > 0.7 ? P.cols[4] : P.cols[0]; g.fillRect(10 + i * (w - 20) / 24, h - 8 - v * (h - 44), (w - 20) / 24 - 2, 2 + v * (h - 44)); });
      },
    },
    copy: {
      w: 340, h: 120, title: () => 'Copying items',
      init: () => ({ p: Math.random() * 0.4, n: 200 + Math.floor(Math.random() * 9000) }),
      tick: s => { s.p = s.p >= 1 ? 0 : Math.min(1, s.p + Math.random() * 0.05); },
      paint(g, s, w, h, P) {
        ovText(g, `${Math.floor(s.p * 100)}% complete`, 14, 28, 15, P.text, w - 28);
        g.fillStyle = P.line; g.fillRect(14, 42, w - 28, 14);
        g.fillStyle = P.cols[0]; g.fillRect(14, 42, (w - 28) * s.p, 14);
        ovText(g, `Items remaining: ${Math.ceil(s.n * (1 - s.p))}`, 14, 76, 12, P.dim, w - 28);
      },
    },
    fact: {
      w: 330, h: 96, title: () => 'did you know',
      init: () => ({ x: ovPick(OV_FACTS) }),
      paint(g, s, w, h, P) {
        g.fillStyle = P.bar; g.beginPath(); g.arc(28, 34, 13, 0, 7); g.fill();
        ovText(g, 'i', 26, 40, 16, P.barFg, 9, { w: 600 });
        ovText(g, s.x, 52, 39, 13, P.text, w - 62);
      },
    },
    dialog: {
      w: 340, h: 128, title: s => s.d[0],
      init: () => ({ d: ovPick(OV_DIALOGS) }),
      paint(g, s, w, h, P) {
        g.fillStyle = P.accent; g.beginPath(); g.moveTo(28, 14); g.lineTo(43, 40); g.lineTo(13, 40); g.fill();
        ovText(g, '!', 25.5, 37, 16, P.win, 9, { w: 700 });
        ovText(g, s.d[1], 54, 33, 13, P.text, w - 64);
        g.fillStyle = P.line; g.fillRect(w - 180, h - 34, 80, 24); g.fillRect(w - 92, h - 34, 80, 24);
        ovText(g, 'OK', w - 149, h - 17, 13, P.text, 70); ovText(g, 'Cancel', w - 74, h - 17, 13, P.text, 56);
      },
    },
  };
  // four windows from the song: a charm for a heart, the wall, the luck, the lock
  const OV_HEART = ['01100110', '11111111', '11111111', '11111111', '01111110', '00111100', '00011000'];
  Object.assign(OV_KINDS, {
    charm: {
      w: 250, h: 200, title: () => 'charm.exe',
      init: () => ({ p: Math.random() * 0.3 }),
      tick: s => { s.p = s.p >= 1 ? 0 : Math.min(1, s.p + 0.02); },
      paint(g, s, w, h, P) {
        // the heart fills from the bottom as the charm settles in
        const c = 13, x0 = (w - c * 8) / 2;
        OV_HEART.forEach((row, y) => [...row].forEach((on, x) => {
          if (on === '0') return;
          g.fillStyle = 1 - y / 7 <= s.p ? P.cols[4] : P.line;
          g.fillRect(x0 + x * c, 14 + y * c, c - 1, c - 1);
        }));
        g.textAlign = 'center';
        ovText(g, s.p >= 1 ? 'attached. making another' : `attaching to heart ${Math.floor(s.p * 100)}%`, w / 2, h - 22, 12, P.dim, w - 20);
        g.textAlign = 'left';
      },
    },
    wall: {
      w: 290, h: 170, title: () => 'wall.bmp - Paint',
      init: () => ({ v: Array.from({ length: 5 }, () => [Math.random(), Math.random(), Math.floor(Math.random() * 5), ovPick(['was here', 'me too', 'hi', '<3', ':)', 'x2', 'gone', '445'])]) }),
      paint(g, s, w, h, P) {
        g.fillStyle = P.line;
        for (let y = 0, r = 0; y < h; y += 16, r++) {
          g.fillRect(0, y, w, 1);
          for (let x = r % 2 ? 18 : 0; x < w; x += 36) g.fillRect(x, y, 1, 16);
        }
        s.v.forEach(([x, y, c, t]) => ovText(g, t, 12 + x * (w - 96), 28 + y * (h - 44), 22, P.cols[c], 90, { w: 700 }));
      },
    },
    luck: {
      w: 310, h: 170, title: () => 'luck, remaining',
      init: () => ({ v: Array.from({ length: 48 }, () => 0.9) }),
      tick: s => { s.v.shift(); s.v.push(Math.max(0, s.v.at(-1) - Math.random() * 0.03)); },
      paint(g, s, w, h, P) {
        g.beginPath();
        s.v.forEach((v, i) => g.lineTo(i / 47 * w, h - 4 - v * (h - 44)));
        g.strokeStyle = P.cols[4]; g.lineWidth = 2; g.stroke();
        const v = s.v.at(-1);
        ovText(g, v > 0 ? `${Math.ceil(v * 100)}%` : 'none left', 10, 26, 20, P.text, w - 20, { w: 600 });
      },
    },
    lock: {
      w: 280, h: 124, title: () => 'feelings.zip',
      init: () => ({ n: 100 + Math.floor(Math.random() * 500) }),
      tick: s => { if (s.n > 0) s.n--; },
      paint(g, s, w, h, P) {
        g.strokeStyle = P.accent; g.lineWidth = 5;
        g.beginPath(); g.arc(42, 36, 12, Math.PI, 0); g.stroke();
        g.fillStyle = P.accent; g.fillRect(24, 36, 36, 30);
        g.fillStyle = P.win; g.fillRect(40, 45, 4, 12);
        ovText(g, 'Bottled up and locked', 78, 38, 13, P.text, w - 88, { w: 600 });
        ovText(g, `opens by itself in ${(s.n / 4).toFixed(0)}s`, 78, 60, 12, P.dim, w - 88);
      },
    },
  });
  const OV_NAMES = Object.keys(OV_KINDS);

  // Hell opens these as well, and more often than the rest
  Object.assign(OV_KINDS, {
    again: {
      w: 340, h: 170, title: () => `Untitled (${Math.ceil(Math.random() * 99)}) - Notepad`,
      init: () => ({ l: ovPick([['make a copy', 'make it two', 'again'], ['open the door', 'open them all', 'again'], ['i was one', 'i am many', 'again'], ['do not close', 'do not close', 'do not close']]) }),
      paint(g, s, w, h, P) { s.l.forEach((x, i) => ovText(g, x, 12, 40 + i * 36, 27, P.text, w - 24, { mono: true })); },
    },
    ransom: {
      w: 440, h: 300, title: () => 'feelings.decryptor',
      init: () => ({ n: 72 * 3600 - Math.floor(Math.random() * 9000) }),
      tick: s => { s.n--; },
      paint(g, s, w, h, P) {
        const clock = [s.n / 3600, s.n / 60 % 60, s.n % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':');
        g.fillStyle = '#b3121d'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(58, 42, 14, Math.PI, 0); g.stroke();
        g.fillStyle = '#fff'; g.fillRect(36, 42, 44, 36);
        ovText(g, 'Open up in', 26, 112, 13, '#ffd76a', 80); ovText(g, clock, 20, 136, 20, '#fff', 84, { w: 700, mono: true });
        g.fillStyle = '#fff'; g.fillRect(118, 14, w - 132, h - 78);
        ovText(g, 'Oops, your feelings are locked.', 130, 40, 16, '#111', w - 156, { w: 700 });
        ['What happened to me?', 'You kept everything in one folder.', '', 'Can I get them back?', 'Yes. Tell somebody. It costs nothing', 'and there is no deadline, whatever', 'the clock says.']
          .forEach((x, i) => ovText(g, x, 130, 66 + i * 19, 13, '#333', w - 156, { w: i % 3 ? 400 : 700 }));
        g.fillStyle = '#f3e9d2'; g.fillRect(118, h - 54, 142, 28); g.fillRect(w - 156, h - 54, 142, 28);
        ovText(g, 'Check feelings', 144, h - 35, 13, '#111', 100); ovText(g, 'Unlock', w - 106, h - 35, 13, '#111', 60);
      },
    },
    menu: {
      w: 300, h: 224, deep: true, title: () => 'autopilot',
      init: () => ({ v: Array.from({ length: 4 }, Math.random) }),
      tick: s => { const i = Math.floor(Math.random() * 4); s.v[i] = ovWalk(s.v[i], 0.3); },
      paint(g, s, w, h, P) {
        g.fillStyle = P.accent; g.fillRect(12, 14, 11, 11); ovText(g, 'enabled (on bad days)', 32, 24, 13, P.text, w - 40, { mono: true });
        ['small talk', 'sleep', 'smile', 'delay, ms'].forEach((x, i) => {
          const y = 42 + i * 30;
          g.fillStyle = P.line; g.fillRect(12, y, 170, 20);
          g.fillStyle = P.cols[i]; g.fillRect(12, y, 170 * s.v[i], 20);
          ovText(g, x, 192, y + 15, 13, P.text, w - 198, { mono: true });
        });
        g.fillStyle = P.accent; g.fillRect(12, 168, 11, 11); ovText(g, 'seem fine', 32, 178, 13, P.text, w - 40, { mono: true });
      },
    },
    grades: {
      w: 400, h: 226, title: () => 'Grades - Spring',
      init: () => ({ v: [['Lab 0: Get up', 10, 10], ['Homework 1: Reply', 3, 20], ['Homework 2: Rest', 0, 20], ['Project: Be normal', '-', 100], ['Final: Ask for help', '-', 50]] }),
      paint(g, s, w, h, P) {
        ovText(g, 'Grades', 14, 30, 20, P.text, 200); ovText(g, 'Total: 97.0%', w - 104, 28, 14, P.dim, 96);
        g.fillStyle = '#2b2b2b'; g.fillRect(12, 42, w - 24, 26);
        ovText(g, 'Name', 22, 60, 13, '#fff', 200); ovText(g, 'Score', w - 140, 60, 13, '#fff', 50); ovText(g, 'Out of', w - 72, 60, 13, '#fff', 50);
        s.v.forEach(([a, b, c], i) => {
          const y = 88 + i * 24;
          ovText(g, a, 22, y, 14, P.text, w - 180); ovText(g, String(b), w - 132, y, 14, P.text, 40); ovText(g, String(c), w - 64, y, 14, P.text, 40);
          g.fillStyle = P.line; g.fillRect(12, y + 7, w - 24, 1);
        });
      },
    },
  });
  const HELL_NAMES = [...OV_NAMES, 'again', 'again', 'again', 'again', 'again', 'ransom', 'ransom', 'menu', 'menu', 'grades', 'grades'];

  /* The last window: once the pile has closed, one note types itself in the
     quiet, the blob comes over to sit with it, and it closes without saving.
     Not in OV_NAMES on purpose, it never opens among the others. */
  const OV_NOTES = [
    'that was a lot.\nyou can breathe now.',
    'i opened every door\nand nobody was home.',
    'if you are reading this,\ni am glad it was you.',
    'you do not have to answer\nall of them.',
    'it got quiet.\ni think i like it here.',
    'i made a thousand copies of me.\nnone of them were company.',
    'nothing here is urgent.\ni checked.',
    'i only wanted\nto leave something nice.',
    'some things are allowed\nto stay unsaved.',
    'still here?\nme too.',
  ];
  OV_KINDS.note = {
    w: 330, h: 132, title: () => 'untitled - Notepad',
    init() {
      const left = OV_NOTES.filter(x => x !== OV_KINDS.note.last);
      return { x: OV_KINDS.note.last = ovPick(left), n: 0 };
    },
    paint(g, s, w, h, P) {
      const lines = s.x.slice(0, s.n).split('\n');
      lines.forEach((l, i) => ovText(g, l, 16, 34 + i * 24, 16, P.text, w - 32));
      const end = Math.min(g.measureText(lines.at(-1)).width, w - 32); // same font as the last line
      g.fillStyle = P.accent; g.fillRect(18 + end, 20 + (lines.length - 1) * 24, 2, 18);
    },
  };
  function openOvNote() {
    const w = openOvWindow('note', { s: OV_KINDS.note.init(), z: 1, x: 0, y: 0 });
    // it stands on the ground, with room for the blob on its right
    w.x = Math.max(8, Math.min(W / 2 - w.w / 2, W - w.w - 64));
    w.y = H - 50 - w.h;
    return w;
  }

  /* How each look builds a window: title height, corner radius, shadow and the
     frame itself. `on` is the front window: like the search box, only that one
     gets the colored bar. Fonts are used when the look is pinned to a style
     other than the page's own; otherwise the page's font wins. */
  const OV_SERIF = 'Fraunces, Georgia, serif', OV_JB = '"JetBrains Mono", Consolas, monospace';
  function ovButtons(g, w, mid, color) {
    g.strokeStyle = color; g.lineWidth = 1;
    g.beginPath();
    g.moveTo(w - 72, mid + 0.5); g.lineTo(w - 62, mid + 0.5);
    g.rect(w - 46.5, mid - 4.5, 9, 9);
    g.moveTo(w - 21, mid - 4.5); g.lineTo(w - 11, mid + 5.5); g.moveTo(w - 11, mid - 4.5); g.lineTo(w - 21, mid + 5.5);
    g.stroke();
  }
  const ovFrame = (g, w, h, color, t) => { g.strokeStyle = color; g.lineWidth = t; g.strokeRect(t / 2, t / 2, w - t, h - t); };
  const OV_LOOKS = {
    desktop: {
      font: OV_UI, bar: 28, shadow: 'soft',
      frame(g, w, h, title, on, P) {
        if (on) { g.fillStyle = P.bar; g.fillRect(0, 0, w, 28); }
        ovText(g, title, 10, 18, 12, on ? P.barFg : P.dim, w - 96);
        ovButtons(g, w, 14, on ? P.barFg : P.dim);
        ovFrame(g, w, h, on ? P.bar : P.line, 1);
      },
    },
    amochi: { // spec sheet: ink frame, hard shadow, one square to close
      font: 'Archivo, system-ui, sans-serif', bar: 28, shadow: 'hard',
      frame(g, w, h, title, on, P) {
        g.fillStyle = on ? P.accent : P.text; g.fillRect(0, 0, w, 28);
        ovText(g, title.toUpperCase(), 10, 19, 11, P.win, w - 50, { w: 700, mono: true });
        g.fillStyle = P.win; g.fillRect(w - 21, 9, 10, 10);
        ovFrame(g, w, h, P.text, 2);
      },
    },
    cloud: { // soft card with three beads
      font: 'Inter, system-ui, sans-serif', bar: 30, r: 16, shadow: 'round',
      frame(g, w, h, title, on, P) {
        for (let i = 0; i < 3; i++) {
          g.fillStyle = on ? P.cols[i] : P.line;
          g.beginPath(); g.arc(18 + i * 14, 16, 4.5, 0, 7); g.fill();
        }
        ovText(g, title, 62, 20, 12, on ? P.text : P.dim, w - 76, { w: 500 });
        g.strokeStyle = on ? P.accent : P.line; g.lineWidth = 1;
        g.beginPath(); g.roundRect(0.5, 0.5, w - 1, h - 1, 16); g.stroke();
      },
    },
    pixel: { // drawn bigger: this canvas has a third of the resolution
      font: '"Pixelify Sans", Silkscreen, monospace', mono: 'Silkscreen, monospace', bar: 26, zoom: 1.6, shadow: 'hard',
      frame(g, w, h, title, on, P) {
        g.fillStyle = on ? P.bar : P.line; g.fillRect(0, 0, w, 26);
        ovText(g, title, 10, 19, 14, on ? P.barFg : P.text, w - 44);
        g.fillStyle = on ? P.barFg : P.text; g.fillRect(w - 22, 8, 10, 10);
        ovFrame(g, w, h, on ? P.bar : P.mute, 4);
        for (const [x, y] of [[0, 0], [w - 4, 0], [0, h - 4], [w - 4, h - 4]]) g.clearRect(x, y, 4, 4); // notched corners
      },
    },
    terminal: { // a pane: the title sits in the top rule
      font: OV_JB, mono: OV_JB, bar: 22,
      frame(g, w, h, title, on, P) {
        g.strokeStyle = on ? P.accent : P.mute; g.lineWidth = 1;
        g.strokeRect(4.5, 10.5, w - 9, h - 15);
        const s = `[ ${title.toLowerCase()} ]`;
        g.font = `700 12px ${P.mono}`;
        const tw = Math.min(g.measureText(s).width, w - 40);
        g.fillStyle = P.win; g.fillRect(14, 2, tw + 8, 16);
        ovText(g, s, 18, 15, 12, on ? P.accent : P.dim, tw, { w: 700, mono: true });
      },
    },
    editorial: { // a clipping: thick and thin rules, an italic headline
      font: OV_SERIF, bar: 38,
      frame(g, w, h, title, on, P) {
        g.fillStyle = on ? P.accent : P.text; g.fillRect(0, 0, w, 4);
        g.fillStyle = P.text; g.fillRect(0, 6, w, 1); g.fillRect(10, 36, w - 20, 1);
        g.textAlign = 'center';
        ovText(g, title, w / 2, 28, 17, P.text, w - 24, { w: 'italic 500' });
        g.textAlign = 'left';
      },
    },
    paper: { // an index card
      font: OV_SERIF, bar: 30, shadow: 'soft',
      frame(g, w, h, title, on, P) {
        ovText(g, title, 14, 21, 14, on ? P.accent : P.text, w - 28);
        g.fillStyle = on ? P.accent : P.line; g.fillRect(8, 29, w - 16, 1);
        ovFrame(g, w, h, P.mute, 1);
        g.strokeStyle = P.line; g.strokeRect(3.5, 3.5, w - 7, h - 7);
      },
    },
    blood: { // a slab with no frame; the front one's name is stamped
      font: OV_JB, mono: OV_JB, bar: 30,
      frame(g, w, h, title, on, P) {
        g.font = `700 11px ${P.mono}`;
        const s = title.toUpperCase(), tw = Math.min(g.measureText(s).width, w - 32);
        if (on) {
          g.fillStyle = P.bar;
          g.beginPath(); // a stamp's edges are never straight
          for (let i = 0; i <= 12; i++) g.lineTo(8 + (tw + 12) * i / 12, 7 + (i * 5 % 3) * 0.6);
          for (let i = 12; i >= 0; i--) g.lineTo(8 + (tw + 12) * i / 12, 24 - (i * 7 % 3) * 0.6);
          g.fill();
        }
        ovText(g, s, 14, 20, 11, on ? P.barFg : P.dim, tw, { w: 700, mono: true });
        if (!on) { g.fillStyle = P.line; g.fillRect(0, h - 1, w, 1); }
      },
    },
    plate: { // a sheet with its name in ink
      font: '"Atkinson Hyperlegible Next", system-ui, sans-serif', bar: 32, r: 12,
      frame(g, w, h, title, on, P) {
        ovText(g, title, 14, 22, 14, on ? P.accent : P.dim, w - 28, { w: 500 });
        g.strokeStyle = on ? P.text : P.line; g.lineWidth = 1.5;
        g.beginPath(); g.roundRect(0.75, 0.75, w - 1.5, h - 1.5, 12); g.stroke();
      },
    },
  };
  const ovLookName = () => Object.keys(BG_STYLES).find(k => BG_STYLES[k] === ST) || 'desktop';

  // The page's own colors and font, resolved through hidden probes: whatever
  // theme, phase or custom colors are on, the windows match the search box.
  let ovPal = null, ovProbes = null, ovPalAt = -1e9;
  function readOvPalette(t) {
    if (ovPal && t - ovPalAt < 500) return false;
    ovPalAt = t;
    const hue = d => `oklch(from var(--accent) l c calc(h + ${d}))`;
    const want = {
      win: 'rgb(from var(--suggest-bg) r g b / 1)', deep: 'oklch(from var(--suggest-bg) calc(l * 0.8) c h / 1)',
      text: 'var(--text)', dim: 'var(--text-2)', mute: 'var(--text-3)', line: 'var(--border)',
      accent: 'var(--accent)', bar: 'var(--submit-bg)', barFg: 'var(--submit-fg)',
      c0: 'var(--accent)', c1: hue(45), c2: hue(-50), c3: hue(100), c4: hue(180),
    };
    if (!ovProbes) {
      const box = document.createElement('div');
      box.hidden = true;
      document.body.append(box);
      ovProbes = Object.entries(want).map(([k, v]) => {
        const i = document.createElement('i');
        i.style.color = v;
        box.append(i);
        return [k, i];
      });
    }
    const P = Object.fromEntries(ovProbes.map(([k, el]) => [k, getComputedStyle(el).color]));
    P.cols = [P.c0, P.c1, P.c2, P.c3, P.c4];
    // Hell needs white windows on a dark desktop: inverted, they turn black
    if (bgMode === 'overload-hell') Object.assign(P, { win: '#f7f7f7', deep: '#ededed', text: '#0d0d0d', dim: '#444', mute: '#777', line: '#cfcfcf' });
    P.look = ovLookName();
    const L = OV_LOOKS[P.look];
    P.ui = document.body.dataset.style === P.look ? getComputedStyle(document.body).fontFamily : L.font;
    P.mono = L.mono || OV_MONO;
    const same = ovPal && JSON.stringify(P) === JSON.stringify(ovPal);
    ovPal = P;
    return !same;
  }

  function paintOvWindow(w, on) {
    const k = renderScale() * w.z, g = w.g, K = OV_KINDS[w.kind], P = ovPal, L = OV_LOOKS[P.look];
    w.on = on;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, K.w, K.h);
    g.save();
    if (L.r) { g.beginPath(); g.roundRect(0, 0, K.w, K.h, L.r); g.clip(); }
    g.fillStyle = P.win; g.fillRect(0, 0, K.w, K.h);
    const pad = P.look === 'desktop' ? 1 : 6;
    g.save();
    g.beginPath(); g.rect(pad, L.bar, K.w - pad * 2, K.h - L.bar - pad); g.clip();
    if (K.deep) { g.fillStyle = P.deep; g.fillRect(0, L.bar, K.w, K.h); }
    g.translate(pad, L.bar);
    K.paint(g, w.s, K.w - pad * 2, K.h - L.bar - pad, P);
    g.restore();
    L.frame(g, K.w, K.h, w.title, on, P);
    g.restore();
  }
  function openOvWindow(kind, at) {
    const K = OV_KINDS[kind], rs = renderScale(), s = at ? at.s : K.init();
    const z = Math.min((at ? at.z : 0.75 + Math.random() * 0.5) * (OV_LOOKS[ovPal.look].zoom || 1), W * 0.8 / K.w);
    const w = K.w * z, h = K.h * z;
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * rs); c.height = Math.ceil(h * rs);
    return {
      kind, s, z, w, h, img: c, g: c.getContext('2d'), title: K.title(s), k: 0, closing: false, next: 0, on: null,
      x: at ? at.x : Math.random() * (W + 160 - w) - 80,
      y: at ? at.y : Math.random() ** 0.7 * Math.max(40, H - h * 0.8) - 20,
    };
  }

  function drawOvWindow(w, e) {
    const L = OV_LOOKS[ovPal.look], z = 0.94 + 0.06 * e;
    // the bass shoves the windows out from the middle, the nearer ones further
    const shove = bass * (bgMode === 'overload-hell' ? 0.2 : 0.13) * (0.4 + w.w / 600);
    const ww = w.w * z, hh = w.h * z;
    const x = w.x + (w.w - ww) / 2 + (w.x + w.w / 2 - W / 2) * shove, y = w.y + (w.h - hh) / 2 + (w.y + w.h / 2 - H / 2) * shove;
    ctx.globalAlpha = e;
    if (L.shadow === 'hard') {
      ctx.fillStyle = w.on ? ovPal.accent : 'rgba(0,0,0,0.35)';
      ctx.fillRect(x + 6, y + 6, ww, hh);
    } else if (L.shadow) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.roundRect(x + 4, y + 6, ww, hh, (L.r || 0) * w.z); ctx.fill();
    }
    if (ST.scale && e === 1) { // Pixel: whole canvas pixels, or the text smears
      const rs = renderScale();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(w.img, Math.round(x * rs) / rs, Math.round(y * rs) / rs, w.img.width / rs, w.img.height / rs);
    } else {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(w.img, x, y, ww, hh);
    }
    ctx.globalAlpha = 1;
  }

  function drawOverload(t, dt) {
    if (!overloadOk) return;
    const recolor = readOvPalette(t);
    const o = modeState.ov || (modeState.ov = { wins: [], age: 0, clock: 0, past: 0, round: Math.floor(Math.random() * 1e4), open: 0, trails: [] });
    const zoom = OV_LOOKS[ovPal.look].zoom || 1;
    const hell = bgMode === 'overload-hell', names = hell ? HELL_NAMES : OV_NAMES;
    const max = Math.round((hell ? Math.max(9, Math.min(64, W * H / 19000)) : Math.max(7, Math.min(52, W * H / 23000))) / zoom);
    if (reduced) { // one still pile, nothing moving
      if (!o.wins.length) o.wins = Array.from({ length: Math.min(14, max) }, (_, i) => openOvWindow(names[(hell ? i * 5 : i) % names.length]));
      if (!o.note) { o.note = openOvNote(); o.note.s.n = 99; o.wins.push(o.note); }
      o.wins.forEach((w, i) => { paintOvWindow(w, i === o.wins.length - 1); drawOvWindow(w, 1); });
      return;
    }
    // 42 s of piling up (Hell: all its acts), ~3 s of closing, then one note alone for ~13 s
    const full = hell ? Hell.LENGTH : 42000;
    o.age += dt; // in this round
    o.clock += dt; // since the start
    // while music plays there is no end; when it stops, the pile comes down
    if (playing) o.danced = true;
    else if (o.danced) { o.danced = false; if (!ovEndless) o.age = Math.max(o.age, full); }
    if ((ovEndless || playing) && o.age >= full) { o.past += full; o.age %= full; o.round++; }
    else if (o.age >= full + 16000) { o.past = 0; o.age %= full + 16000; o.round++; }
    const quiet = o.age > full;
    const fast = hell && ovFx.hell; // without its effects Hell keeps Overload's pace
    if (!hell && !playing) burstMaybe(o, quiet || (!ovEndless && o.age > full - 3000));
    o.open -= dt;
    const live = o.wins.filter(w => !w.closing);
    if (quiet) {
      if (!o.fell) { // the hang that brings the whole pile down
        o.fell = true;
        o.hangAt = null;
        if (live.length) hang(o, live.at(-1), 2);
      }
      o.trails = [];
      if (o.open <= 0) {
        for (const w of live.filter(x => x !== o.note).slice(0, hell ? 3 : 2)) w.closing = true;
        o.open = 110;
      }
      if (!o.note && !o.wins.length && o.age < full + 6000) {
        o.note = openOvNote();
        o.noteAt = o.age + 900;
        o.wins.push(o.note);
      }
      if (o.note) {
        const n = Math.max(0, Math.min(o.note.s.x.length, Math.floor((o.age - o.noteAt) / 75)));
        if (n !== o.note.s.n) { o.note.s.n = n; o.note.on = null; } // null: repaint below
        if (o.age > full + 15000) o.note.closing = true;
        if (modeState.blob) modeState.blob.sit = o.note.closing ? null : o.note.x + o.note.w + 26;
      }
    } else {
      if (o.note) { o.note.closing = true; o.note = null; }
      o.fell = false;
      if (modeState.blob) modeState.blob.sit = null;
      if (kick) for (let n = Math.round(fast ? 2 + bass * 5 : 1 + bass * 3); n > 0; n--) o.wins.push(openOvWindow(ovPick(names))); // a beat throws a handful open
      if (o.open <= 0) {
        const kind = ovPick(names);
        if (o.trails.length < (fast ? 3 : 2) && Math.random() < (fast ? 0.16 : 0.09)) {
          // a hung window: every step of its wandering leaves a copy behind
          const tk = Math.random() < 0.6 ? ovPick(hell ? ['again', 'again', 'dialog', 'charm'] : ['dialog', 'dialog', 'charm']) : kind, a = Math.random() * 6.28;
          o.trails.push({
            kind: tk, s: OV_KINDS[tk].init(), z: 0.7 + Math.random() * 0.3, n: 8 + Math.floor(Math.random() * 9), wait: 0, made: 0,
            x: W * (0.1 + Math.random() * 0.5), y: H * (0.05 + Math.random() * 0.5), a, turn: (Math.random() - 0.5) * 0.5,
          });
        } else o.wins.push(openOvWindow(kind));
        o.open = fast ? 40 + Math.random() * (Math.random() < 0.15 ? 900 : 110) : 150 + Math.random() * 260;
        // now and then an old window is clicked back to the front
        if (live.length > 6 && Math.random() < 0.12) {
          const w = live[Math.floor(Math.random() * live.length)];
          o.wins.splice(o.wins.indexOf(w), 1);
          o.wins.push(w);
        }
      }
      for (const a of o.trails) {
        a.wait -= dt;
        if (a.wait > 0) continue;
        a.wait = fast ? 45 : 130;
        a.a += a.turn;
        // bounce off the edges, so a trail never wanders out of sight
        if ((a.x < 0 && Math.cos(a.a) < 0) || (a.x > W * 0.75 && Math.cos(a.a) > 0)) a.a = Math.PI - a.a;
        if ((a.y < 0 && Math.sin(a.a) < 0) || (a.y > H * 0.7 && Math.sin(a.a) > 0)) a.a = -a.a;
        a.x += Math.cos(a.a) * 26; a.y += Math.sin(a.a) * 22;
        const copy = openOvWindow(a.kind, a);
        o.wins.push(copy);
        a.n--;
        if (++a.made === 4 && o.clock > 4000 && (ovEndless || o.age < full - 5000)) hang(o, copy); // it has been dragging copies for a moment: now it sticks
      }
      o.trails = o.trails.filter(a => a.n > 0);
      for (let i = 0; i < live.length - max; i++) live[i].closing = true;
    }
    o.wins = o.wins.filter(w => !(w.closing && w.k <= 0));
    const front = o.wins.findLast(w => !w.closing);
    for (const w of o.wins) {
      w.k = Math.max(0, Math.min(1, w.k + (w.closing ? -1 : 1) * dt / 260));
      const on = w === front, K = OV_KINDS[w.kind];
      const due = K.tick && t > w.next; // contents move ~4 times a second, staggered
      const hears = playing && (w.kind === 'bars' || w.kind === 'line'); // the charts plot the song
      if (due) {
        if (!hears) K.tick(w.s);
        else if (w.kind === 'bars') w.s.v = w.s.v.map((_, i, v) => Math.max(0.04, music.levels.bands[Math.floor(i * 31 / (v.length - 1))]));
        else { w.s.v.shift(); w.s.v.push(0.05 + 0.9 * bass); }
        w.next = t + (hears ? 70 : 200 + Math.random() * 120);
      }
      if (due || recolor || w.on !== on) paintOvWindow(w, on);
      drawOvWindow(w, 1 - (1 - w.k) ** 3);
    }
  }

  /* overload hell — the same desktop, but the picture itself gives way. More
     windows, a crowd of blobs along the floor, and hell.js cutting it up like a
     video edit. It ends on the same quiet note, with everything whole again. */
  // Plain Overload: a window that hangs takes the picture around it along. Seldom:
  // there are at least 8 s between two of them.
  function hang(o, w, wide = 1) {
    if (reduced || !ovFx.glitch || bgMode !== 'overload' || (o.hangAt != null && o.clock - o.hangAt < 8000)) return;
    if (o.burst && o.clock - o.burst.at < 2500) return; // one thing at a time
    o.hangAt = o.clock;
    o.hung = { w, wide, hits: Hell.glitch(Math.floor(Math.random() * 1e9)) };
  }
  // And for no reason at all, 8 to 13 s apart, a second of Hell over everything.
  function burstMaybe(o, no) {
    if (o.nextBurst == null) o.nextBurst = o.clock + 8000 + Math.random() * 5000;
    if (o.clock < o.nextBurst || (o.hangAt != null && o.clock - o.hangAt < 3500)) return;
    if (!no && ovFx.burst) o.burst = { at: o.clock, hits: Hell.burst(Math.floor(Math.random() * 1e9)) };
    o.nextBurst = null;
  }
  function brokenNow(o) {
    if (reduced || !o) return { plain: true };
    const all = o.burst && ovFx.burst ? Hell.during(o.burst.hits, o.clock - o.burst.at) : { plain: true };
    if (!all.plain || !o.hung || !ovFx.glitch) return all;
    const { w, wide, hits } = o.hung, at = Hell.during(hits, o.clock - o.hangAt);
    if (at.plain) return at;
    return { ...at, area: [w.x + w.w / 2, w.y + w.h / 2, w.w * at.reach * wide, w.h * at.reach * wide] };
  }

  let breaker = null, broken = false, breakerDead = false; // the shader; null until first needed
  let show = null; // Hell.live(), while music plays
  function breakPicture(t, dt, crowd) {
    if (!overloadOk) return;
    const o = modeState.ov, age = o ? o.age : 0;
    if (crowd) drawCrowd(t, reduced ? Hell.LENGTH : age, o ? o.past : 0);
    let at = bgMode === 'overload' ? brokenNow(o)
      : !ovFx.hell ? { plain: true } : reduced ? Hell.STILL : Hell.plan(age, o ? o.round : 0, !!(o && o.past));
    const mild = bgMode === 'overload';
    if (playing && o && !reduced && (mild ? ovFx.burst : ovFx.hell)) { // the music does the cutting
      if (!show || show.mild !== mild) show = { mild, ...Hell.live(at.plain ? 0 : at.act, mild) };
      o.burst = o.hung = null;
      at = { ...show.step(dt, { kick, bass, treble }), bands: music.levels.bands };
    } else show = null;
    broken = !at.plain && !(show && !at.act);
    if (breakerDead || at.plain) return;
    if (breaker && breaker.lost()) breaker = null;
    if (!breaker && !(breaker = Hell.create())) { breakerDead = true; return; }
    breaker.paint(canvas, { ...at, scale: renderScale(), t });
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(breaker.canvas, 0, 0, canvas.width / renderScale(), canvas.height / renderScale());
  }

  // one after another they walk in from the sides, stand around, and go home
  // when the windows close
  function drawCrowd(t, age, past = 0) {
    const n = Math.min(26, Math.round(W / 62)), floor = H - 48, last = Hell.LENGTH;
    for (let i = 0; i < n; i++) {
      const r = k => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
      const side = r(1) < 0.5 ? -1 : 1, edge = side < 0 ? -40 : W + 40;
      const spot = W * ((i + 0.15 + 0.7 * r(2)) / n), far = Math.abs(spot - edge) / (130 + 90 * r(3)) * 1000;
      const come = (past + age - 1500 - i / n * 15000) / far, go = (age - last - 1500 * r(4)) / far;
      if (come <= 0 || go >= 1) continue;
      const here = Math.min(1, come) - Math.max(0, go), walking = here < 1;
      const x = edge + (spot - edge) * here, z = 0.85 + 0.35 * r(5);
      const h = 14 * z + (reduced ? 0 : Math.sin(t / 1100 + i) * 0.6), legs = 9 * z, step = walking ? Math.sin(t / 90 + i) * 4 : 0;
      const dance = playing && !walking ? music.levels.at(0.5 + (i % 9) / 18) * 46 * (0.6 + r(8) * 0.8) : 0; // each to its own part of the sound
      const y = floor + 6 * r(6) - legs - h - Math.abs(step) * 0.6 - dance;
      ctx.strokeStyle = '#f6f6f4'; ctx.lineWidth = Math.max(2.5, HAIR);
      ctx.beginPath();
      for (const s of [-1, 1]) { ctx.moveTo(x + s * 3, y + h - 2); ctx.lineTo(x + s * 4 + s * step, floor + 6 * r(6) - dance * 0.8); }
      ctx.stroke();
      const look = walking ? (go > 0 ? side : -side) * 0.9 : reduced ? r(7) * 2 - 1 : Math.sin(t / 2600 + i * 2);
      paintBlob(x, floor + 6 * r(6), 17 * z, h, y, look, 0, !reduced && (t + i * 700) % 5200 < 130);
    }
  }

  /* solid — a two-color gradient that still breathes with the phase stars */
  function drawSolid(t) {
    const g = ctx.createLinearGradient(0, 0, W * 0.25, H);
    g.addColorStop(0, solidA);
    g.addColorStop(1, solidB);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    drawStarsFaint(t, 0.8);
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
  }

  // a video wallpaper only needs to play while Photo draws it live; the other
  // wallpaper modes use a still frame, so don't burn CPU decoding it there
  function syncVideoPlayback() {
    if (!wallpaperVideo) return;
    if (showsPhoto() && !reduced) wallpaperVideo.play().catch(() => { });
    else wallpaperVideo.pause();
  }

  /* photo — the wallpaper itself, cover-fit with a slow Ken Burns drift and a
     phase-tinted veil so it still follows the day/night cycle and the theme */
  const PHOTO_VEIL = { morning: 0.16, day: 0.08, evening: 0.34, night: 0.5 };

  function buildPhoto() {
    if (wallpaperVideo) { modeState.photo = { video: wallpaperVideo, over: 1.06 }; return; }
    const src = wallpaperImg;
    if (!src || !src.width) { modeState.photo = null; return; }
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const OVER = 1.06; // headroom for the drift
    const c = document.createElement('canvas');
    c.width = Math.round(W * OVER * dpr);
    c.height = Math.round(H * OVER * dpr);
    const oc = c.getContext('2d');
    oc.filter = filterCss(dpr);
    // blur pulls in transparent pixels at the edges; overdraw by ~2 radii so
    // the frame stays opaque instead of getting a dark halo
    const pad = filters.blur * dpr * 2;
    const scale = Math.max((c.width + pad * 2) / src.width, (c.height + pad * 2) / src.height);
    const dw = src.width * scale, dh = src.height * scale;
    oc.imageSmoothingQuality = 'high';
    oc.drawImage(src, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
    modeState.photo = { img: c, over: OVER };
  }

  function drawPhoto(t) {
    const p = modeState.photo;
    if (!p) return;
    const pw = W * p.over, ph = H * p.over;
    const drift = reduced || isOverload() ? 0 : 1; // a desktop's wallpaper holds still
    const ox = (pw - W) / 2 * (1 + 0.9 * Math.sin(t / 23000) * drift);
    const oy = (ph - H) / 2 * (1 + 0.9 * Math.sin(t / 31000 + 1.3) * drift);
    ctx.imageSmoothingEnabled = true;
    if (p.video) {
      const v = p.video;
      if (v.readyState >= 2 && v.videoWidth) {
        ctx.filter = filterCss();
        const scale = Math.max(pw / v.videoWidth, ph / v.videoHeight);
        ctx.drawImage(v, (pw - v.videoWidth * scale) / 2 - ox, (ph - v.videoHeight * scale) / 2 - oy,
          v.videoWidth * scale, v.videoHeight * scale);
        ctx.filter = 'none';
      } else {
        ctx.fillStyle = '#04070f';
        ctx.fillRect(0, 0, W, H);
      }
    } else {
      ctx.drawImage(p.img, -ox, -oy, pw, ph);
    }
    const A = PHOTO_VEIL[pal.phase] ?? 0.3, B = PHOTO_VEIL[pal.next] ?? A;
    const a = A + (B - A) * (pal.k || 0);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, rgba(pal.skyTop, a));
    g.addColorStop(1, rgba(pal.skyBot, a * 0.7));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // vignette keeps the centered UI readable on busy photos
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, `rgba(0,0,0,${(0.18 + a * 0.4).toFixed(3)})`);
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    drawStarsFaint(t, 0.5);
  }

  function drawStarsFaint(t, factor) {
    if (pal.starA <= 0.01) return;
    const half = (PITCH - SIZE) / 2;
    const SQ = ST.mark === 'square';
    for (const s of stars) {
      const a = Math.min(1, s.base + (1 - s.base) * Math.pow(Math.max(0, Math.sin(t / 1000 * s.w + s.ph)), 3) + treble * 0.6) * pal.starA * factor;
      if (!SQ) {
        ctx.globalAlpha = +a.toFixed(3);
        // round marks fill their cell: at full size a star reads as a ball
        const d = ST.mark === 'blob' || ST.mark === 'ink' ? PITCH * 0.45 : PITCH;
        ctx.drawImage(starSpr.dot, s.x + (PITCH - d) / 2, s.y + (PITCH - d) / 2, d, d);
        ctx.globalAlpha = 1;
        continue;
      }
      ctx.fillStyle = rgba(pal.star, +a.toFixed(3));
      ctx.fillRect(s.x + half, s.y + half, SIZE, SIZE);
    }
  }

  // colored light over the sky: additive on dark skies, but on light ones
  // 'lighter' only bleaches to white, so there the colors are laid on plainly
  const lightOp = () => (pal.light ? 'source-over' : 'lighter');
  // a multi-hue set for the current theme. Chromatic themes anchor every color
  // on one hue; fanning it out keeps the blobs and ribbons distinguishable.
  function themeFan(cols) {
    const t = THEMES[themeKey] || THEMES.classic;
    const fan = [-26, 30, 0, 52];
    return cols.map((c, i) => tintRGB(c, t.hue ? { ...t, hue: (t.hue + fan[i % 4] + 360) % 360 || 360 } : t));
  }

  // curtain i at x: its opacity, how it folds and how bright this ray is
  function auroraAt(x, i, t) {
    const T = t / 1000, ph = i * 2.1, u = x / W * 6.28;
    const fold = Math.sin(u * 0.9 + T * 0.11 + ph) + 0.5 * Math.sin(u * 2.3 - T * 0.17 + ph * 1.7);
    const ray = 0.72 + 0.28 * Math.sin(u * 13 + fold * 5 + T * 0.35 + ph);
    const body = 0.5 + 0.5 * Math.sin(u * 0.7 - T * 0.08 + ph * 2.3); // where this curtain is lit
    return { a: (pal.light ? 0.34 : 0.3) * ray * body, fold, ray };
  }

  /* aurora — three curtains of light: each a run of vertical rays with a
     bright lower hem fading upward, folding slowly on layered sines */
  function drawAurora(t) {
    drawStarsFaint(t, 0.6);
    // one color set per theme, as ray sprites, cached until the theme changes
    if (modeState.auroraFor !== themeKey) {
      modeState.auroraFor = themeKey;
      modeState.auroraCols = themeFan([[64, 224, 160], [120, 96, 255], [36, 160, 255]]);
      modeState.auroraRays = modeState.auroraCols.map(c => {
        const spr = document.createElement('canvas');
        spr.width = 1; spr.height = 128;
        const sc = spr.getContext('2d');
        const g = sc.createLinearGradient(0, 0, 0, 128);
        g.addColorStop(0, rgba(c, 0));
        g.addColorStop(0.45, rgba(c, 0.28));
        g.addColorStop(0.84, rgba(c, 1));
        g.addColorStop(1, rgba(c, 0));
        sc.fillStyle = g;
        sc.fillRect(0, 0, 1, 128);
        return spr;
      });
    }
    const step = ST.mark === 'blob' ? 4 : Math.max(6, PITCH / 2);
    ctx.globalCompositeOperation = lightOp();
    ctx.imageSmoothingEnabled = true;
    modeState.auroraRays.forEach((spr, i) => {
      for (let x = 0; x < W; x += step) {
        const { a, fold, ray } = auroraAt(x, i, t);
        if (a < 0.01) continue;
        const hem = H * (0.36 + 0.09 * i + 0.07 * fold);
        const h = H * (0.34 + 0.08 * ray + (bass || treble ? 0.24 * music.levels.at(x / W) : 0));
        ctx.globalAlpha = a * (1 + bass * 0.5);
        ctx.drawImage(spr, x, hem - h, step, h);
      }
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /* grid — graph paper that drifts very slowly, with brighter intersection
     ticks and a soft spotlight that follows the cursor */
  function drawGridPattern(t) {
    const k = ST.mark;
    // Paper: ruled notebook lines with a margin; Editorial: newspaper columns
    const step = k === 'dash' ? 30 : k === 'ink' ? 64 : 44;
    const shift = reduced ? 0 : (t / 1000 * 3) % step; // ~3px/s diagonal drift
    const path = new Path2D();
    if (k !== 'dash') for (let x = step - shift; x < W; x += step) { path.moveTo(x + 0.5, 0); path.lineTo(x + 0.5, H); }
    if (k !== 'ink') for (let y = step - shift; y < H; y += step) { path.moveTo(0, y + 0.5); path.lineTo(W, y + 0.5); }
    ctx.lineWidth = k === 'ink' || k === 'dash' ? 0.75 : HAIR;
    ctx.strokeStyle = rgba(pal.gridBright, k === 'blob' ? 0.05 : k === 'dash' ? 0.16 : 0.13);
    if (k === 'glyph') ctx.setLineDash([2, 6]);
    ctx.stroke(path);
    ctx.setLineDash([]);
    if (k === 'dash') {
      // the red margin rule, in the sun's glow color
      ctx.strokeStyle = rgba(pal.sunGlow, 0.32);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(W * 0.09) + 0.5, 0); ctx.lineTo(Math.round(W * 0.09) + 0.5, H);
      ctx.stroke();
    }

    // intersection ticks, fading toward the top like the scene's water glow
    if (k !== 'ink' && k !== 'dash') {
      for (let y = step - shift; y < H; y += step) {
        const a = 0.12 + 0.22 * (y / H);
        for (let x = step - shift; x < W; x += step) {
          if (k === 'square') {
            ctx.fillStyle = rgba(pal.gridBright, +a.toFixed(3));
            ctx.fillRect(x - HAIR, y - HAIR, HAIR * 3, HAIR * 3);
          } else blot(x - 2, y - 2, 4, pal.gridBright, a * (k === 'blob' ? 1.6 : 1.4), '+');
        }
      }
    }

    if (pointer.k > 0.01) {
      const R = POINTER_R * 1.8;
      const g = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, R);
      g.addColorStop(0, rgba(pal.gridBright, 0.55 * pointer.k));
      g.addColorStop(1, rgba(pal.gridBright, 0));
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.5 * HAIR;
      ctx.stroke(path);
    }
    for (const r of ripples) {
      const age = Math.max(0, t - r.t0) / 1000; // frame time can precede the click
      ctx.strokeStyle = rgba(pal.gridBright, Math.max(0, 0.5 * (1 - age / 1.4)));
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, age * 520, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  /* lamp — warm light follows the clock instead of the theme tint:
     a faint afterglow in the morning, effectively off by day,
     switching on through dusk, full Reading-Lamp amber at night */
  const LAMP_PHASES = {
    morning: { cone: [255, 217, 166], a: 0.35 },
    day:     { cone: [255, 226, 176], a: 0.08 },
    evening: { cone: [255, 188, 114], a: 0.75 },
    night:   { cone: [255, 197, 132], a: 1 },
  };
  const LAMP_CORE = [255, 243, 217];
  const LAMP_Y = -10;

  function lampNow() {
    const A = LAMP_PHASES[pal.phase] || LAMP_PHASES.night;
    const B = LAMP_PHASES[pal.next] || A;
    const k = pal.k || 0;
    return {
      cone: DayCycle.lerpColor(A.cone, B.cone, k),
      a: A.a + (B.a - A.a) * k,
    };
  }

  // the cone is pre-rendered and blurred once per palette change — stacked
  // semi-transparent polygons band visibly, and per-frame blur would cost
  function buildLamp() {
    const { cone, a } = lampNow();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const c = document.createElement('canvas');
    c.width = W * dpr;
    c.height = H * dpr;
    const oc = c.getContext('2d');
    oc.scale(dpr, dpr);
    oc.filter = 'blur(26px)';
    const g = oc.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, rgba(cone, 0.42 * a));
    g.addColorStop(0.55, rgba(cone, 0.16 * a));
    g.addColorStop(1, rgba(cone, 0.03 * a));
    oc.fillStyle = g;
    oc.beginPath();
    oc.moveTo(W / 2 - 26, -10);
    oc.lineTo(W / 2 + 26, -10);
    oc.lineTo(W / 2 + W * 0.42, H);
    oc.lineTo(W / 2 - W * 0.42, H);
    oc.closePath();
    oc.fill();
    modeState.lamp = c;
    modeState.lampKey = null;
  }

  // the cone with the panels' shadows cut out of it: whatever hangs in the
  // beam keeps the light off the wall behind and below it. Half resolution is
  // plenty for something this soft, and it is redone only when a panel moves.
  function lampBeam() {
    const blocks = surfaces.filter(blocksLight);
    if (!blocks.length) return modeState.lamp;
    if (modeState.lampKey === surfKey) return modeState.lampLit;
    modeState.lampKey = surfKey;
    const c = modeState.lampLit || (modeState.lampLit = document.createElement('canvas'));
    c.width = Math.ceil(W / 2); c.height = Math.ceil(H / 2);
    const o = c.getContext('2d');
    o.scale(0.5, 0.5);
    o.drawImage(modeState.lamp, 0, 0, W, H);
    o.globalCompositeOperation = 'destination-out';
    o.filter = 'blur(5px)';
    for (const s of blocks) {
      // the shape's outline swept away from the bulb
      const pts = [];
      for (const [x, y] of [[s.x, s.y], [s.x + s.w, s.y], [s.x, s.y + s.h], [s.x + s.w, s.y + s.h]]) {
        const k = (H * 1.6 - LAMP_Y) / Math.max(1, y - LAMP_Y);
        pts.push([x, y], [W / 2 + (x - W / 2) * k, LAMP_Y + (y - LAMP_Y) * k]);
      }
      // darkest right under the panel, filling in with stray light further down
      const g = o.createLinearGradient(0, s.y + s.h, 0, Math.max(H, s.y + s.h + 1));
      g.addColorStop(0, 'rgba(0,0,0,0.8)');
      g.addColorStop(1, 'rgba(0,0,0,0.3)');
      o.fillStyle = g;
      o.beginPath();
      hull(pts).forEach(([x, y], i) => (i ? o.lineTo(x, y) : o.moveTo(x, y)));
      o.fill();
    }
    return c;
  }

  function drawLamp(t, dt = 16) {
    const { cone, a } = lampNow();
    // gentler than the old ±6%: a bulb settles, it doesn't sputter
    const flick = reduced ? 1 : 0.975 + 0.025 * Math.sin(t / 420) * Math.sin(t / 173);
    if (modeState.lamp) {
      const beam = lampBeam();
      ctx.globalAlpha = flick;
      ctx.drawImage(beam, 0, 0, W, H);
      // search-focus warmth: the lamp brightens ~15% while you type
      const warm = focusBoost + bass;
      if (warm > 0.01) {
        ctx.globalAlpha = Math.min(1, 0.15 * warm);
        ctx.drawImage(beam, 0, 0, W, H);
      }
      ctx.globalAlpha = 1;
    }

    // dust motes drifting through the beam — the theme's signature moment
    const motes = modeState.lampMotes;
    if (motes && a > 0.05 && !reduced) {
      const topHalf = 26, botHalf = W * 0.42;
      for (const m of motes) {
        m.fy += (m.sp * dt) / (1000 * H);
        if (m.fy > 1) {
          m.fy -= 1;
          m.fx = Math.random() * 1.7 - 0.85;
        }
        const half = (topHalf + (botHalf - topHalf) * m.fy) * 0.85;
        const x = W / 2 + (m.fx + 0.06 * Math.sin(t / 1000 * m.sw + m.ph)) * half;
        const y = m.fy * H;
        const tw = 0.55 + 0.45 * Math.sin(t / 1000 * m.w + m.ph);
        const seen = lampReaches(x, y) ? 1 : 0.2; // dust in a panel's shadow goes dark
        m.lit = (m.lit ?? seen) + (seen - (m.lit ?? seen)) * Math.min(1, dt / 300);
        blot(x, y, m.s, LAMP_CORE, +(m.a * tw * a * m.lit).toFixed(3), '·');
      }
    }

    const lx = W / 2, ly = LAMP_Y;
    const rg = ctx.createRadialGradient(lx, ly + 24, 0, lx, ly + 24, 130);
    rg.addColorStop(0, rgba(LAMP_CORE, Math.min(1, 0.8 * a * flick * (1 + 0.15 * focusBoost))));
    rg.addColorStop(1, rgba(cone, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(lx - 140, ly - 116, 280, 280);
  }

  function drawNoise(t) {
    const n = modeState.noise;
    if (!n) return;
    // a slow breathing light under the grain gives the static texture depth
    const br = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t / 5200);
    const lx = W * (0.5 + 0.18 * Math.sin(t / 17000)), ly = H * (0.42 + 0.08 * Math.cos(t / 13000));
    const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, Math.max(W, H) * 0.6);
    lg.addColorStop(0, rgba(pal.gridBright, 0.10 + 0.06 * br + 0.14 * bass));
    lg.addColorStop(1, rgba(pal.gridBright, 0));
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, W, H);
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.8);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, pal.light ? rgba(pal.gridBright, 0.14) : 'rgba(0,0,0,0.28)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
    const ox = reduced ? 0 : Math.floor(Math.random() * n.width);
    const oy = reduced ? 0 : Math.floor(Math.random() * n.height);
    for (let x = -n.width; x < W + n.width; x += n.width) {
      for (let y = -n.height; y < H + n.height; y += n.height) {
        ctx.drawImage(n, x - ox, y - oy);
      }
    }
  }

  /* particles — rising dust that links into faint constellations when motes
     drift close, and reaches toward the cursor */
  // small bright marks: white-ish on dark skies, the grid's ink on light ones
  const dust = () => (pal.light ? pal.gridBright : pal.sparkle);
  function drawParticles(t, dt) {
    const parts = modeState.parts;
    for (const p of parts) {
      p.y -= (p.sp * dt) / 1000;
      p.x += Math.sin(t / 1000 + p.sw) * 0.35;
      if (p.y < -6) { p.y = H + 6; p.x = Math.random() * W; }
      if (p.x < -6) p.x = W + 6;
      if (p.x > W + 6) p.x = -6;
      // a panel in the way: slide along its underside and up around the side
      for (const s of surfaces) {
        if (p.x < s.x - 3 || p.x > s.x + s.w + 3 || p.y < s.y || p.y > s.y + s.h + 3) continue;
        const side = p.x < s.x + s.w / 2 ? -1 : 1;
        const deep = s.y + s.h + 3 - p.y;
        if (deep < 8) p.y += Math.min(deep, (p.sp * dt) / 1000 + 0.2);
        p.x += side * (p.sp * 1.6 * dt) / 1000;
      }
    }
    const LINK = 96 + 34 * bass;
    ctx.lineWidth = ST.mark === 'ink' || ST.mark === 'dash' ? 0.6 : HAIR;
    if (ST.mark === 'glyph') ctx.setLineDash([1, 3]);
    for (let i = 0; i < parts.length; i++) {
      const a = parts[i];
      for (let j = i + 1; j < parts.length; j++) {
        const b = parts[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        if (dx > LINK || dx < -LINK || dy > LINK || dy < -LINK) continue;
        const d = Math.hypot(dx, dy);
        if (d >= LINK) continue;
        ctx.strokeStyle = rgba(dust(), +((1 - d / LINK) * 0.16).toFixed(3));
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      if (pointer.k > 0.01) {
        const d = Math.hypot(a.x - pointer.x, a.y - pointer.y);
        if (d < POINTER_R * 1.2) {
          ctx.strokeStyle = rgba(dust(), +((1 - d / (POINTER_R * 1.2)) * 0.35 * pointer.k).toFixed(3));
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(pointer.x, pointer.y); ctx.stroke();
        }
      }
    }
    ctx.setLineDash([]);
    for (const p of parts) blot(p.x, p.y, p.r * 2 * (1 + bass), dust(), Math.min(1, p.a * (1 + bass)), '*');
  }

  function drawRetro(t) {
    const hz = H * 0.44;
    const c = pal.gridBright;
    drawStarsFaint(t, 0.8);

    // synthwave sun sinking into the horizon, striped toward its base;
    // colored by the theme's sun ramp (moon ramp at night)
    if (pal.sun || pal.moon) {
      const th = THEMES[themeKey] || THEMES.classic;
      const ramp = pal.sun ? th.sunRamp : th.moonRamp;
      const R = Math.min(W, H) * 0.17;
      const cx = W / 2, cy = hz - R * 0.28;
      drawGlow(cx, cy, R * 2.2, pal.sun ? pal.sunGlow : th.glow, (pal.sun ? 0.22 : 0.14) + bass * 0.24);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, hz);
      ctx.clip();
      const sg = ctx.createLinearGradient(0, cy - R, 0, cy + R);
      sg.addColorStop(0, ramp[3]);
      sg.addColorStop(0.5, ramp[2]);
      sg.addColorStop(1, ramp[1]);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      // stripes cut out of the lower half, thickening and scrolling downward
      ctx.globalCompositeOperation = 'destination-out';
      const scroll = reduced ? 0 : (t / 1000 * 6) % 14;
      for (let y = cy + scroll; y < cy + R; y += 14) {
        const f = (y - cy) / R;
        ctx.fillRect(cx - R, y, R * 2, 1 + f * 6);
      }
      ctx.restore();
      // the cut-outs punched through the sky too — repaint it behind the sun
      ctx.save();
      ctx.globalCompositeOperation = 'destination-over';
      const g0 = ctx.createLinearGradient(0, 0, 0, H);
      g0.addColorStop(0, rgba(pal.skyTop));
      g0.addColorStop(1, rgba(pal.skyBot));
      ctx.fillStyle = g0;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    const g = ctx.createLinearGradient(0, hz - 70, 0, hz + 2);
    g.addColorStop(0, rgba(c, 0));
    g.addColorStop(1, rgba(c, 0.35));
    ctx.fillStyle = g;
    ctx.fillRect(0, hz - 70, W, 72);
    ctx.strokeStyle = rgba(c, 0.55);
    ctx.lineWidth = 1.5 * HAIR;
    ctx.beginPath();
    ctx.moveTo(0, hz); ctx.lineTo(W, hz);
    ctx.stroke();
    ctx.lineWidth = ST.mark === 'ink' || ST.mark === 'dash' ? 0.7 : HAIR;
    if (ST.mark === 'glyph') ctx.setLineDash([2, 5]);
    ctx.strokeStyle = rgba(c, 0.22);
    ctx.beginPath();
    const vp = W / 2;
    for (let i = -12; i <= 12; i++) {
      ctx.moveTo(vp + i * 26, hz);
      ctx.lineTo(vp + i * W * 0.14, H);
    }
    ctx.stroke();
    const speed = t / 1000 * 0.6;
    ctx.strokeStyle = rgba(c, 0.30);
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const f = (i + (speed % 1)) / 14;
      const y = hz + (H - hz) * f * f;
      ctx.moveTo(0, y); ctx.lineTo(W, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawShooting(t, dt) {
    // dense starfield backdrop
    for (const s of modeState.shootStars) {
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t / 1000 * s.w + s.ph));
      blot(s.x, s.y, s.r, pal.light ? pal.gridBright : pal.star, +Math.min(1, s.a * (tw + treble)).toFixed(3), s.r > 2 ? '*' : '.');
    }
    if (!modeState.meteor && (Math.random() < (dt / 1000) * 0.3 || (kick && Math.random() < 0.4))) {
      const fromLeft = Math.random() < 0.5;
      modeState.meteor = {
        x: W * (0.15 + Math.random() * 0.7),
        y: H * (0.04 + Math.random() * 0.25),
        vx: (fromLeft ? 1 : -1) * (W * 0.28) / 1000,
        vy: (H * 0.16) / 1000,
        life: 900,
      };
    }
    const m = modeState.meteor;
    if (!m) return;
    m.x += m.vx * dt; m.y += m.vy * dt; m.life -= dt;
    const len = 130;
    const tailX = m.x - m.vx / Math.hypot(m.vx, m.vy) * len;
    const tailY = m.y - m.vy / Math.hypot(m.vx, m.vy) * len;
    const fade = Math.min(1, m.life / 500);
    const g = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
    g.addColorStop(0, rgba(dust(), 0.9 * fade));
    g.addColorStop(1, rgba(dust(), 0));
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.6 * HAIR;
    ctx.lineCap = ST.mark === 'blob' ? 'round' : 'butt';
    if (ST.mark === 'glyph') ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(m.x, m.y); ctx.lineTo(tailX, tailY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineCap = 'butt';
    if (m.life <= 0 || m.y > H + 40 || m.x < -60 || m.x > W + 60) modeState.meteor = null;
  }

  function grainBlob(i, t) {
    const ph = i * 1.7;
    return {
      x: W * (0.2 + 0.2 * i) + Math.sin(t / 7000 + ph) * W * 0.16,
      y: H * (0.3 + 0.1 * Math.sin(t / 5200 + ph * 1.4)),
      r: Math.min(W, H) * (0.38 + 0.08 * Math.sin(t / 4500 + ph)),
    };
  }

  function drawGrain(t, dt) {
    // vivid drifting blobs, like a living gradient wallpaper
    if (modeState.grainFor !== themeKey) {
      modeState.grainFor = themeKey;
      modeState.grainCols = themeFan([[255, 110, 170], [110, 150, 255], [255, 200, 110], [120, 230, 200]]);
    }
    ctx.globalCompositeOperation = lightOp();
    modeState.grainCols.forEach((c, i) => {
      const blob = grainBlob(i, t), { x, y } = blob, r = blob.r * (1 + 0.3 * bass);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rgba(c, pal.light ? 0.5 : 0.3));
      g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    });
    ctx.globalCompositeOperation = 'source-over';
    // film grain
    const n = modeState.noise;
    if (!n) return;
    const ox = reduced ? 0 : Math.floor(Math.random() * n.width);
    const oy = reduced ? 0 : Math.floor(Math.random() * n.height);
    ctx.globalAlpha = 0.55;
    for (let x = -n.width; x < W + n.width; x += n.width) {
      for (let y = -n.height; y < H + n.height; y += n.height) {
        ctx.drawImage(n, x - ox, y - oy);
      }
    }
    ctx.globalAlpha = 1;
  }

  // Terminal halftone: one character per brightness step, cached per cell size
  function htGlyphs(col) {
    const key = dotSize + '|' + col.join(',') + '|' + renderScale();
    if (modeState.htGlyphKey === key) return modeState.htGlyphs;
    const rs = renderScale(), set = [];
    for (const ch of '.:-=+*#%@') {
      const c = document.createElement('canvas');
      c.width = c.height = Math.ceil(dotSize * rs);
      const m = c.getContext('2d');
      m.scale(rs, rs);
      m.fillStyle = rgba(col, 1);
      m.font = `700 ${dotSize}px ${MONO}`;
      m.textAlign = 'center';
      m.textBaseline = 'middle';
      m.fillText(ch, dotSize / 2, dotSize / 2 + 0.5);
      set.push(c);
    }
    modeState.htGlyphKey = key;
    modeState.htGlyphs = set;
    return set;
  }

  // one halftone cell in the style's own mark: square / character / dash / circle
  function htCell(c, gx, gy, lum, base, warm, sample, glyphs) {
    const cell = dotSize;
    const cx = gx * cell + cell / 2, cy = gy * cell + cell / 2;
    const r = cell * 0.46 * (0.25 + lum * 0.75);
    let col;
    if (sample.rgb) {
      const j = (gy * sample.cols + gx) * 3;
      col = [sample.rgb[j], sample.rgb[j + 1], sample.rgb[j + 2]];
    } else {
      const mixX = gx / sample.cols;
      col = [0, 1, 2].map(i => Math.round(base[i] + (warm[i] - base[i]) * mixX));
    }
    const alpha = 0.35 + lum * 0.55;
    switch (ST.mark) {
      case 'square':
        c.fillStyle = rgba(col, alpha);
        c.fillRect(cx - r, cy - r, r * 2, r * 2);
        break;
      case 'dash':
        c.fillStyle = rgba(col, alpha);
        c.fillRect(cx - r * 1.25, cy - 0.75, r * 2.5, 1.5);
        break;
      case 'glyph':
        if (sample.rgb) { // per-cell colour: draw the character itself
          c.fillStyle = rgba(col, alpha);
          c.font = `700 ${cell}px ${MONO}`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('.:-=+*#%@'[Math.min(8, Math.floor(lum * 9))], cx, cy + 0.5);
          break;
        }
        c.globalAlpha = alpha;
        c.drawImage(glyphs[Math.min(glyphs.length - 1, Math.floor(lum * glyphs.length))], cx - cell / 2, cy - cell / 2, cell, cell);
        c.globalAlpha = 1;
        break;
      default:
        c.fillStyle = rgba(col, alpha);
        c.beginPath();
        c.arc(cx, cy, r, 0, Math.PI * 2);
        c.fill();
    }
  }

  // the dots only change with the wallpaper, the palette, the dot size or the
  // style, so they are baked into one image and blitted each frame; the
  // cursor glow and ripples redraw just the cells they touch on top
  function drawHalftone(t) {
    const sample = modeState.halftone;
    if (!sample) return;
    const cell = dotSize;
    // bright dots mixed with the theme accent so they read on any sky
    const base = [0, 1, 2].map(i => Math.round(pal.star[i] * 0.45 + 255 * 0.55));
    const warm = pal.sunGlow;
    const glyphs = ST.mark === 'glyph' && !sample.rgb ? htGlyphs(base) : null;
    const key = base.join() + '|' + warm.join() + '|' + cell + '|' + ST.mark + '|' + W + 'x' + H;
    if (!modeState.htBake || modeState.htBakeKey !== key || modeState.htBakeFor !== sample) {
      const rs = renderScale();
      const bake = modeState.htBake || document.createElement('canvas');
      bake.width = Math.ceil(W * rs);
      bake.height = Math.ceil(H * rs);
      const bc = bake.getContext('2d');
      bc.setTransform(rs, 0, 0, rs, 0, 0);
      bc.clearRect(0, 0, W, H);
      for (let gy = 0; gy < sample.rows; gy++) {
        for (let gx = 0; gx < sample.cols; gx++) {
          const lum = sample.data[gy * sample.cols + gx];
          if (lum >= 0.03) htCell(bc, gx, gy, lum, base, warm, sample, glyphs);
        }
      }
      modeState.htBake = bake;
      modeState.htBakeKey = key;
      modeState.htBakeFor = sample;
    }
    ctx.drawImage(modeState.htBake, 0, 0, W, H);

    // dots swell around the cursor — the image "lights up" under it
    if (!(pointer.k > 0.01 || ripples.length > 0)) return;
    let sky = null;
    for (let gy = 0; gy < sample.rows; gy++) {
      for (let gx = 0; gx < sample.cols; gx++) {
        const boost = boostAt(gx * cell + cell / 2, gy * cell + cell / 2, t);
        if (boost < 0.02) continue;
        const lum = Math.min(1, sample.data[gy * sample.cols + gx] + boost * 0.8);
        if (lum < 0.03) continue;
        // repaint the sky under the cell so the swollen mark replaces the baked one
        if (!sky) {
          sky = ctx.createLinearGradient(0, 0, 0, H);
          sky.addColorStop(0, rgba(pal.skyTop));
          sky.addColorStop(1, rgba(pal.skyBot));
        }
        ctx.fillStyle = sky;
        ctx.fillRect(gx * cell, gy * cell, cell, cell);
        htCell(ctx, gx, gy, lum, base, warm, sample, glyphs);
      }
    }
  }

  /* dither — the wallpaper as an ordered (Bayer 8×8) dither of tiny square
     pixels in the photo's own colours, faded out towards the bottom and calmed
     behind the centre column so the clock and search stay readable. Baked once
     per resize / wallpaper; the cursor lifts a soft lit patch out of it. */
  const BAYER8 = (() => {
    const m = [[0, 2], [3, 1]];
    let b = m;
    while (b.length < 8) {
      const n = b.length, nb = [];
      for (let y = 0; y < n * 2; y++) {
        nb.push([]);
        for (let x = 0; x < n * 2; x++) {
          nb[y].push(4 * b[y % n][x % n] + m[(y / n) | 0][(x / n) | 0]);
        }
      }
      b = nb;
    }
    return b.map(r => r.map(v => (v + 0.5) / 64));
  })();
  const DITHER_CELL = 2;      // CSS px per dither pixel
  const DITHER_OPACITY = 0.55;

  // tiny value noise for the no-wallpaper fallback scene
  function vnoise(seed) {
    const g = new Float32Array(256);
    let s = seed;
    for (let i = 0; i < 256; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; }
    const at = (x, y) => g[((x & 15) + (y & 15) * 16) & 255];
    const sm = t => t * t * (3 - 2 * t);
    return (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi);
      const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
      return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
    };
  }
  function fbm(n, x, y, oct) {
    let v = 0, amp = 0.5, f = 1;
    for (let i = 0; i < oct; i++) { v += amp * n(x * f, y * f); amp *= 0.5; f *= 2; }
    return v;
  }

  // a cloudy mountain range in low-res RGB, used until a wallpaper is set
  function ditherFallback(cols, rows) {
    const n = vnoise(1337);
    const out = new Uint8ClampedArray(cols * rows * 4);
    const sx = 6 / cols;
    for (let y = 0; y < rows; y++) {
      const fy = y / rows;
      for (let x = 0; x < cols; x++) {
        const fx = x / cols;
        // sky: cloud banks, brighter up top
        const cloud = Math.max(0, fbm(n, x * sx, y * sx * 1.6, 5) - 0.38) * 2.2;
        let r = 70 + 90 * cloud, g = 84 + 96 * cloud, b = 100 + 104 * cloud;
        let lum = (0.35 + 0.65 * cloud) * (1 - fy * 0.7);
        // two ridges: far blue-grey, near dark with a warm glint on the right
        const far = 0.26 + 0.22 * fbm(n, fx * 4 + 10, 3, 4) - 0.08 * Math.sin(fx * 3.1);
        const near = 0.48 + 0.18 * fbm(n, fx * 3 + 40, 7, 5) + 0.05 * Math.cos(fx * 5);
        if (fy > far) {
          // snowy far range: bright crests streaked by rock
          const rock = fbm(n, x * sx * 3, y * sx * 2 + 20, 5);
          const crest = Math.max(0, 1 - (fy - far) * 5);
          lum = 0.2 + 0.55 * crest * rock + 0.6 * Math.max(0, rock - 0.5);
          r = 150; g = 166; b = 186;
        }
        if (fy > near) {
          const rock = fbm(n, x * sx * 4 + 5, y * sx * 3, 5);
          lum = 0.06 + 0.8 * Math.max(0, rock - 0.45) * (0.5 + fx * 0.8);
          r = 170 + 40 * fx; g = 160 + 20 * fx; b = 100;
        }
        lum = Math.max(0, Math.min(1, lum));
        const i = (y * cols + x) * 4;
        out[i] = r * lum; out[i + 1] = g * lum; out[i + 2] = b * lum; out[i + 3] = 255;
      }
    }
    return out;
  }

  // the wallpaper cover-fitted to cols × rows RGBA, or null if there is none
  function sampleWallpaper(cols, rows) {
    const src = wallpaperImg;
    if (!src || !src.width) return null;
    const off = document.createElement('canvas');
    off.width = cols; off.height = rows;
    const oc = off.getContext('2d');
    oc.imageSmoothingQuality = 'high';
    oc.filter = filterCss(cols / W);
    const scale = Math.max(cols / src.width, rows / src.height);
    const dw = src.width * scale, dh = src.height * scale;
    oc.drawImage(src, (cols - dw) / 2, (rows - dh) / 2, dw, dh);
    // a cross-origin wallpaper without CORS taints the canvas
    try { return oc.getImageData(0, 0, cols, rows).data; } catch (err) { return null; }
  }

  function buildDither() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const cols = Math.ceil(W / DITHER_CELL), rows = Math.ceil(H / DITHER_CELL);
    // a hidden/unlaid-out window reports 0×0; the next resize rebuilds
    if (!cols || !rows) { modeState.dither = null; return; }
    const d = sampleWallpaper(cols, rows) || ditherFallback(cols, rows);

    // masks: opaque top third fading out by ~94% of the height, and a calm
    // ellipse behind the centre column (26% strength inside, full outside)
    const ecx = W / 2, ecy = H * 0.42;
    const erx = Math.min(580, W * 0.42), ery = Math.min(300, H * 0.3);
    const out = new ImageData(cols, rows);
    const o = out.data;
    for (let y = 0; y < rows; y++) {
      const py = (y + 0.5) * DITHER_CELL;
      const fy = py / H;
      const fade = fy <= 0.3 ? 1 : Math.max(0, 1 - (fy - 0.3) / 0.64);
      if (fade <= 0) continue;
      const brow = BAYER8[y & 7];
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        // gentle contrast lift so mid-tones split into readable patterns
        const v = Math.min(1, Math.max(0, (lum - 0.04) * 1.25));
        if (v <= brow[x & 7]) continue;
        const px = (x + 0.5) * DITHER_CELL;
        const dx = (px - ecx) / erx, dy = (py - ecy) / ery;
        const e = Math.sqrt(dx * dx + dy * dy);
        const calm = e <= 0.4 ? 0.26 : e >= 1 ? 1 : 0.26 + 0.74 * ((e - 0.4) / 0.6);
        // lift each pixel to a bright version of its source hue, so dark
        // photo areas still read as coloured dots rather than mud
        const k = (150 + 105 * v) / Math.max(r, g, b, 1);
        o[i] = Math.min(255, r * k * 0.85 + 38);
        o[i + 1] = Math.min(255, g * k * 0.85 + 38);
        o[i + 2] = Math.min(255, b * k * 0.85 + 38);
        o[i + 3] = Math.round(255 * fade * calm);
      }
    }
    // blow the low-res buffer up to device pixels with hard edges
    const small = document.createElement('canvas');
    small.width = cols; small.height = rows;
    small.getContext('2d').putImageData(out, 0, 0);
    const big = document.createElement('canvas');
    big.width = Math.round(cols * DITHER_CELL * dpr);
    big.height = Math.round(rows * DITHER_CELL * dpr);
    const bc = big.getContext('2d');
    bc.imageSmoothingEnabled = false;
    bc.drawImage(small, 0, 0, big.width, big.height);
    const R = POINTER_R * 1.3;
    const lamp = document.createElement('canvas'); // scratch for the cursor glow
    lamp.width = lamp.height = Math.ceil(R * 2 * dpr);
    modeState.dither = { img: big, w: cols * DITHER_CELL, h: rows * DITHER_CELL, lamp, R, dpr };
  }

  function drawDither() {
    const s = modeState.dither;
    if (!s) return;
    // near-black base (keeps a hint of the phase sky) so the pixels pop
    ctx.fillStyle = 'rgba(12,12,14,0.82)';
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = DITHER_OPACITY;
    ctx.drawImage(s.img, 0, 0, s.w, s.h);
    ctx.globalAlpha = 1;
    drawDotLamp(s, 'lighter');
  }

  // cursor: the same pixels again, added on top inside a soft circle
  function drawDotLamp(s, op) {
    if (pointer.k > 0.01) {
      const { lamp, R, dpr } = s;
      const lc = lamp.getContext('2d');
      const x0 = pointer.x - R, y0 = pointer.y - R;
      lc.globalCompositeOperation = 'source-over';
      lc.clearRect(0, 0, lamp.width, lamp.height);
      lc.imageSmoothingEnabled = false;
      lc.drawImage(s.img, Math.round(-x0 * dpr), Math.round(-y0 * dpr));
      lc.globalCompositeOperation = 'destination-in';
      const c = R * dpr;
      const g = lc.createRadialGradient(c, c, 0, c, c, c);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.fillRect(0, 0, lamp.width, lamp.height);
      ctx.globalCompositeOperation = op;
      ctx.globalAlpha = 0.6 * pointer.k;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(lamp, x0, y0, R * 2, R * 2);
      ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  /* ruins — a columned temple in the woods, printed in one ink: a grayscale
     scene, painted small, then ordered-dithered onto a grid of separate dots.
     Shadow is simply no dot, so the sky shows through. On a light sky the tones
     flip and the dark parts are printed instead. The picture can also be the
     user's own wallpaper (Background → Picture). Baked once per size, palette
     and picture; only a few leaves at the edge of their threshold keep moving. */
  const RUINS_CELL = 4; // CSS px from dot to dot
  let ruinsPic = 'ruins'; // 'ruins' or 'photo'

  // The scene in 16 × 10 units, cover-fitted. Red holds the tone, green marks
  // foliage (gets leaf noise), blue marks anything that is not empty air.
  function paintRuins(cols, rows) {
    let seed = 4471; // fixed: a resize must not replant the trees
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const c = document.createElement('canvas');
    c.width = cols; c.height = rows;
    const d = c.getContext('2d', { willReadFrequently: true });
    d.fillStyle = '#000';
    d.fillRect(0, 0, cols, rows);
    const k = Math.max(cols / 16, rows / 10);
    d.setTransform(k, 0, 0, k, (cols - 16 * k) / 2, rows - 10 * k);
    const tone = (v, leaf = 0) => `rgb(${Math.round(Math.max(0, Math.min(1, v)) * 255)},${leaf * 255},255)`;

    // a crown is a heap of leaf clumps, each lit from the upper left
    const crown = (cx, cy, rx, ry, lit) => {
      const clumps = Array.from({ length: Math.round(rx * ry * 16) }, () => {
        const a = rnd() * 6.283, r = Math.sqrt(rnd());
        return { x: cx + Math.cos(a) * r * rx, y: cy + Math.sin(a) * r * ry, r: 0.22 + rnd() * 0.36 };
      }).sort((a, b) => a.y - b.y);
      for (const p of clumps) {
        const up = 0.5 - (p.y - cy) / ry * 0.42 - (p.x - cx) / rx * 0.12;
        const v = lit * (0.35 + up * 0.75) * (0.75 + rnd() * 0.5);
        const g = d.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.45, 0, p.x, p.y, p.r);
        g.addColorStop(0, tone(v, 1));
        g.addColorStop(0.55, tone(v * 0.62, 1));
        g.addColorStop(1, tone(v * 0.2, 1));
        d.fillStyle = g;
        d.beginPath();
        d.arc(p.x, p.y, p.r, 0, 6.283);
        d.fill();
        // loose leaves, so the outline is ragged
        d.fillStyle = tone(v * 0.8, 1);
        for (let i = 0; i < 9; i++) {
          const a = rnd() * 6.283, r = p.r * (0.85 + rnd() * 0.5);
          d.fillRect(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 0.05, 0.05);
        }
      }
    };

    const poly = (v, ...pts) => {
      d.fillStyle = typeof v === 'number' ? tone(v) : v;
      d.beginPath();
      pts.forEach(p => d.lineTo(p[0], p[1]));
      d.fill();
    };

    // a temple with its front left corner at (ox, oy), seen from the right.
    // `whole` false leaves only broken columns and a piece of the lintel
    const temple = (ox, oy, s, front, side, whole) => {
      const vx = 16.5, vy = oy - 0.7 * s, D = 9;
      const P = (X, Y, Z) => {
        const f = D / (D + Z);
        return [vx + (ox + X * s - vx) * f, vy + (oy - Y * s - vy) * f];
      };
      const gap = 1, w = (front - 1) * gap, z = (side - 1) * gap, H0 = 0.42, H1 = 2.85;
      const slab = (y0, y1, o, face, flank, top) => {
        poly(top, P(-o, y1, -o), P(w + o, y1, -o), P(w + o, y1, z + o), P(-o, y1, z + o));
        poly(face, P(-o, y0, -o), P(w + o, y0, -o), P(w + o, y1, -o), P(-o, y1, -o));
        poly(flank, P(w + o, y0, -o), P(w + o, y0, z + o), P(w + o, y1, z + o), P(w + o, y1, -o));
      };
      for (let i = 0; i < 3; i++) slab(i * 0.14, (i + 1) * 0.14 - 0.035, 0.75 - i * 0.16, 0.72, 0.34, 0.5);
      const column = (X, Z, h, lit) => {
        const f = D / (D + Z), a = P(X, H0, Z), b = P(X, H0 + h, Z), r = 0.23 * s * f;
        const g = d.createLinearGradient(a[0] - r, 0, a[0] + r, 0);
        g.addColorStop(0, tone(0.5 * lit));
        g.addColorStop(0.3, tone(lit));
        g.addColorStop(0.62, tone(0.5 * lit));
        g.addColorStop(1, tone(0.12 * lit));
        poly(g, [a[0] - r, a[1]], [a[0] + r, a[1]], [b[0] + r * 0.8, b[1]], [b[0] - r * 0.8, b[1]]);
        if (h > H1 - H0 - 0.01) { // capital
          poly(0.95 * lit, [b[0] - r * 1.35, b[1]], [b[0] + r * 1.35, b[1]], [b[0] + r * 0.8, b[1] + r * 0.75], [b[0] - r * 0.8, b[1] + r * 0.75]);
        }
      };
      const full = H1 - H0;
      if (whole) { // the dark hall behind the columns
        poly(0.03, P(0, H0, 0.5), P(w, H0, 0.5), P(w, H1, 0.5), P(0, H1, 0.5));
        poly(0.03, P(w, H0, 0), P(w, H0, z), P(w, H1, z), P(w, H1, 0));
      }
      for (let j = side - 1; j > 0; j--) column(w, j * gap, whole ? full : full * (0.3 + rnd() * 0.7), 0.55);
      for (let i = 0; i < front; i++) column(i * gap, 0, whole || i < 2 ? full : full * (0.25 + rnd() * 0.6), 0.95);
      if (!whole) {
        poly(0.8, P(-0.3, H1, 0), P(1.35, H1, 0), P(1.2, H1 + 0.3, 0), P(-0.3, H1 + 0.38, 0));
        return;
      }
      slab(H1, H1 + 0.26, 0.3, 0.62, 0.26, 0.2);
      slab(H1 + 0.3, H1 + 0.56, 0.3, 0.86, 0.36, 0.3);
      // triglyphs: a rhythm of dark notches in the frieze
      for (let x = 0; x <= w; x += gap / 2) poly(0.3, P(x - 0.07, H1 + 0.32, -0.3), P(x + 0.07, H1 + 0.32, -0.3), P(x + 0.07, H1 + 0.5, -0.3), P(x - 0.07, H1 + 0.5, -0.3));
      const e = H1 + 0.6, top = e + w * 0.2, m = w / 2;
      poly(0.22, P(w + 0.45, e, -0.3), P(w + 0.45, e, z + 0.3), P(m, top, z + 0.3), P(m, top, -0.3)); // roof
      poly(0.34, P(-0.4, e, -0.3), P(w + 0.4, e, -0.3), P(m, top, -0.3)); // pediment
      poly(1, P(-0.5, e, -0.3), P(m, top + 0.16, -0.3), P(m, top, -0.3), P(-0.15, e, -0.3));
      poly(0.8, P(w + 0.5, e, -0.3), P(m, top + 0.16, -0.3), P(m, top, -0.3), P(w + 0.15, e, -0.3));
    };

    crown(9.6, 3.5, 2.5, 2.2, 0.72);
    crown(5.6, 5.0, 2.0, 1.2, 0.6);
    crown(12.9, 4.9, 2.2, 1.6, 0.62);
    crown(0.9, 4.6, 2.2, 1.7, 0.62);
    crown(15.7, 4.2, 1.5, 2.3, 0.8);
    crown(3.4, 5.7, 1.4, 0.7, 0.45);
    // undergrowth along the far edge of the clearing
    for (let x = -0.5; x < 17; x += 1.1) crown(x, 6.7 + rnd() * 0.2, 0.9, 0.45, 0.3 + rnd() * 0.25);
    temple(1.2, 7.5, 0.72, 4, 3, false);
    temple(5.35, 7.7, 0.98, 6, 7, true);
    crown(11.9, 7.4, 0.8, 0.4, 0.5);
    crown(4.4, 7.7, 0.5, 0.3, 0.55);

    const px = d.getImageData(0, 0, cols, rows).data;
    const n = vnoise(77), v = new Float32Array(cols * rows), solid = new Uint8Array(cols * rows), leaf = new Uint8Array(cols * rows);
    for (let y = 0; y < rows; y++) {
      const sy = (y - (rows - 10 * k)) / k;
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x, sx = (x - (cols - 16 * k) / 2) / k;
        let a = px[i * 4] / 255;
        solid[i] = px[i * 4 + 2] > 127 ? 1 : 0;
        if (px[i * 4 + 1] > 127) {
          leaf[i] = 1;
          // steep, so leaves gather in lit masses with real gaps between
          a = a * (0.2 + 2.9 * fbm(n, sx * 2.3 + 40, sy * 2.3 + 40, 4)) - 0.07;
        } else if (!solid[i] && sy > 7) {
          // the clearing: flat tufts of grass, brightest by the steps
          const near = (sy - 7) / 3;
          const g = fbm(n, sx * 1.3 + 9, sy * 3.4 + 50, 4);
          a = Math.max(0, g - 0.46 - near * 0.03) * (4.4 - near * 1.8);
          if (a > 0) { solid[i] = 1; leaf[i] = 2; }
        }
        v[i] = Math.min(1, a);
      }
    }
    return { v, solid, leaf };
  }

  // the wallpaper as tones, stretched to the full range: one ink has no
  // colour to fall back on, so a flat photo would turn into an even screen
  function photoTones(cols, rows) {
    const d = sampleWallpaper(cols, rows);
    if (!d) return null;
    const v = new Float32Array(cols * rows), hist = new Uint32Array(256);
    for (let i = 0; i < v.length; i++) {
      const l = 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2];
      v[i] = l;
      hist[Math.round(l)]++;
    }
    const at = share => { let n = 0, i = 0; while (i < 255 && (n += hist[i]) < v.length * share) i++; return i; };
    const lo = at(0.05), span = Math.max(24, at(0.97) - lo);
    for (let i = 0; i < v.length; i++) v[i] = Math.max(0, Math.min(1, (v[i] - lo) / span)) * 0.9;
    return { v, solid: null, leaf: null };
  }

  function buildRuins(key) {
    modeState.ruinsKey = key;
    modeState.ruins = null;
    if (!canvas.width || !canvas.height) return;
    // whole device pixels, so every dot is the same size at any zoom
    const rs = renderScale(), cell = Math.max(2, Math.round(RUINS_CELL * rs));
    const cols = Math.ceil(canvas.width / cell), rows = Math.ceil(canvas.height / cell);
    // the painting outlives palette changes, which only re-ink it
    const picKey = [cols, rows, ruinsPic].join('|');
    if (modeState.ruinsPicKey !== picKey) {
      modeState.ruinsPicKey = picKey;
      modeState.ruinsTones = (ruinsPic === 'photo' && photoTones(cols, rows)) || paintRuins(cols, rows);
    }
    const { v, solid, leaf } = modeState.ruinsTones;

    const glow = (THEMES[themeKey] || THEMES.classic).glow;
    const lift = 232 / Math.max(...glow);
    const ink = glow.map(c => Math.round(pal.light ? c * 0.42 : Math.min(255, c * lift)));
    const dot = document.createElement('canvas');
    dot.width = dot.height = cell;
    const m = dot.getContext('2d');
    m.fillStyle = rgba(ink);
    const s = Math.max(1, Math.round(cell * 0.5));
    if (ST.mark === 'glyph') {
      m.fillRect((cell - s) >> 1, cell >> 1, s, Math.max(1, Math.round(rs)));
      m.fillRect(cell >> 1, (cell - s) >> 1, Math.max(1, Math.round(rs)), s);
    } else if (ST.mark === 'dash') {
      m.fillRect(0, cell >> 1, cell - 1, Math.max(1, Math.round(rs)));
    } else if (ST.mark === 'square') {
      m.fillRect((cell - s) >> 1, (cell - s) >> 1, s, s);
    } else {
      m.beginPath();
      m.arc(cell / 2, cell / 2, cell * 0.33, 0, 6.283);
      m.fill();
    }

    const img = document.createElement('canvas');
    img.width = canvas.width; img.height = canvas.height;
    const g = img.getContext('2d');
    const restless = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        if (solid && !solid[i]) continue;
        // by day: dark halls in full ink, leaves in half of it, grass as it is
        const kind = leaf ? leaf[i] : 0;
        const tone = !pal.light || kind === 2 ? v[i] : (1 - v[i]) * (kind ? 0.5 : 0.85);
        const over = tone - BAYER8[y & 7][x & 7];
        if (kind && Math.abs(over) < 0.03) restless.push([x * cell, y * cell]);
        else if (over > 0) g.drawImage(dot, x * cell, y * cell);
      }
    }
    // quieter behind the clock and search
    g.globalCompositeOperation = 'destination-out';
    g.setTransform(Math.min(620 * rs, img.width * 0.45), 0, 0, Math.min(300 * rs, img.height * 0.32), img.width / 2, img.height * 0.42);
    const calm = g.createRadialGradient(0, 0, 0.3, 0, 0, 1);
    calm.addColorStop(0, 'rgba(0,0,0,0.55)');
    calm.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = calm;
    g.fillRect(-1, -1, 2, 2);

    const step = Math.max(1, restless.length / 420);
    const leaves = [];
    for (let i = 0; i < restless.length; i += step) {
      const [x, y] = restless[Math.floor(i)];
      leaves.push({ x: x / rs, y: y / rs, w: 0.35 + Math.random() * 0.6, ph: Math.random() * 6.28 });
    }
    const R = POINTER_R * 1.3, lamp = document.createElement('canvas');
    lamp.width = lamp.height = Math.ceil(R * 2 * rs);
    modeState.ruins = { img, w: W, h: H, lamp, R, dpr: rs, dot, size: cell / rs, leaves, ink };
  }

  // the wallpaper or its filters changed: print it again on the next frame
  function dropRuinsPhoto() {
    pressPic = {}; // the prints sample it again too
    underPhoto = null; // and Underpass
    if (ruinsPic === 'photo') modeState.ruinsKey = modeState.ruinsPicKey = null;
  }

  function drawRuins(t) {
    // the palette creeps along with the clock; only a real change re-inks
    const glow = (THEMES[themeKey] || THEMES.classic).glow;
    const key = [canvas.width, canvas.height, glow, pal.light, ST.mark, ruinsPic].join('|');
    if (modeState.ruinsKey !== key) buildRuins(key);
    const s = modeState.ruins;
    if (!s) return;
    if (!pal.light) {
      // night-dark whatever the phase, warming towards the ground
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(9,11,18,0.72)');
      g.addColorStop(1, rgba(s.ink.map(c => Math.round(12 + c * 0.06)), 0.88));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.globalAlpha = 0.85;
    ctx.drawImage(s.img, 0, 0, W, H);
    for (const l of s.leaves) {
      const a = 0.5 + 0.9 * Math.sin(t / 1000 * l.w + l.ph);
      if (a <= 0.02) continue;
      ctx.globalAlpha = Math.min(1, a) * 0.8;
      ctx.drawImage(s.dot, l.x, l.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    drawDotLamp(s, pal.light ? 'source-over' : 'lighter');
  }

  /* bay — a lighthouse over the water, painted by bay.js in five colours that
     follow the clock and the weather, or the theme if asked. It is redrawn twelve
     times a second, like a printed animation, and scaled up with hard edges.
     It draws the rain and snow far off; the weather overlay adds the near ones,
     which land on the panels, and the lightning. */
  const BAY_CELL = 4; // CSS px per pixel; larger on very wide screens
  let bayInk = 'day'; // 'day': its own colours · 'theme': tinted
  let bayMix = null; // finer weather than wxFx: overcast, or between two hours
  const bayWx = () => bayMix || Bay.weather(wxFx);
  function drawBay(t) {
    const rs = renderScale();
    const cell = Math.max(1, Math.round(BAY_CELL * rs), Math.ceil(canvas.width / 480));
    const cols = Math.ceil(canvas.width / cell), rows = Math.ceil(canvas.height / cell);
    if (!cols || !rows) return;
    let b = modeState.bay;
    if (!b || b.c.width !== cols || b.c.height !== rows) {
      const c = document.createElement('canvas');
      c.width = cols; c.height = rows;
      const g = c.getContext('2d'), img = g.createImageData(cols, rows);
      b = modeState.bay = { c, g, img, px: new Uint32Array(img.data.buffer), art: Bay.create(), at: -1e9 };
    }
    if (reduced || t - b.at >= (wxFx === 'none' || wxFx === 'clear' || wxFx === 'clouds' ? 83 : 62) || t < b.at) {
      b.at = t;
      const th = THEMES[themeKey] || THEMES.classic;
      b.art.paint(b.px, cols, rows, {
        hour: pal.hour ?? 12, wx: bayWx(), t, tint: bayInk === 'theme' ? c => tintRGB(c, th) : null,
        sun: pal.sun || !!pal.moon, moon: pal.sun || !!pal.moon, stars: pal.starA > 0, still: reduced,
      });
      b.g.putImageData(b.img, 0, 0);
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(b.c, 0, 0, cols * cell / rs, rows * cell / rs);
  }

  /* blood — masses of liquid circling the search box in the dark, simulated and printed in three
     tones by blood.js. It leans towards the cursor and a click splashes it. */
  const BLOOD_CELL = 1.5; // CSS px per pixel; larger on very wide screens
  let bloodInk = 'blood'; // 'blood': always red · 'theme': the theme's glow
  function bloodColor() {
    if (bloodInk !== 'theme') return Blood.INK;
    const glow = (THEMES[themeKey] || THEMES.classic).glow, lift = 240 / Math.max(...glow, 1);
    return glow.map(c => Math.min(255, Math.round(c * lift)));
  }
  function drawBlood(t) {
    const rs = renderScale();
    const cell = Math.max(1, Math.round(BLOOD_CELL * rs), Math.ceil(canvas.width / 1300));
    const cols = Math.ceil(canvas.width / cell), rows = Math.ceil(canvas.height / cell);
    if (!cols || !rows) return;
    let b = modeState.blood;
    if (!b || b.c.width !== cols || b.c.height !== rows) {
      const c = document.createElement('canvas');
      c.width = cols; c.height = rows;
      const g = c.getContext('2d'), img = g.createImageData(cols, rows);
      b = modeState.blood = { c, g, img, px: new Uint32Array(img.data.buffer), art: Blood.create(), at: -1e9 };
    }
    b.k = rs / cell; // CSS px to picture pixels
    if (kick) { // a beat nudges the largest mass from a random side
      const at = b.art.core(), a = Math.random() * Math.PI * 2, far = Math.min(cols, rows) * 0.08;
      b.art.splash(at.x * cols + Math.cos(a) * far, at.y * rows + Math.sin(a) * far, 0.3);
    }
    if (reduced || t - b.at >= 30 || t < b.at) {
      b.at = t;
      b.art.paint(b.px, cols, rows, {
        t, ink: bloodColor(), light: pal.light, dust: pal.sparklesOn !== false, still: reduced,
        pull: { x: pointer.x * b.k, y: pointer.y * b.k, k: pointer.k },
      });
      b.g.putImageData(b.img, 0, 0);
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(b.c, 0, 0, cols / b.k, rows / b.k);
  }

  /* courbes, gravure, aquarelle — printed by prints.js. The first two show highlands
     from above, drifting slowly by, or the wallpaper as if it were land; aquarelle
     paints the wallpaper. */
  const PRINTS = ['courbes', 'gravure', 'aquarelle'];
  const PRINT_MAX = 4e6; // canvas pixels a print may take; larger ones are scaled up
  let printInks = 'own'; // 'own': its own colours on paper · 'theme': the theme's glow
  let printPic = 'form'; // 'form': the highlands · 'photo': the wallpaper
  let press = null, pressDead = false; // the shaders; null until first needed
  let highlands = null;  // terrain.js unpacked; undefined while it loads
  let pressPic = {};     // the wallpaper as 'land' or 'paint', each { w, h, … }, sampled when needed
  let printLight = null;
  function printInk() {
    if (printInks !== 'theme') return Prints.INKS[bgMode];
    const glow = (THEMES[themeKey] || THEMES.classic).glow, top = Math.max(...glow, 1);
    const k = pal.light || bgMode === 'aquarelle' ? Math.min(1, 165 / top) : 235 / top; // enough contrast either way
    return glow.map(c => Math.min(255, Math.round(c * k)));
  }
  function loadHighlands() {
    highlands = undefined;
    const s = document.createElement('script');
    s.src = 'terrain.js';
    s.onload = async () => { highlands = await Prints.unpack(TERRAIN); if (reduced) draw(0); };
    s.onerror = () => console.warn('prints: terrain.js did not load');
    document.head.append(s);
  }
  // the wallpaper at the page's shape. Aquarelle has a sample until there is one
  function printPhoto(as) {
    const k = (as === 'paint' ? 960 : 640) / Math.max(W, H, 1), w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k));
    const had = pressPic[as];
    if (had === undefined || (had && (had.w !== w || had.h !== h))) {
      const d = sampleWallpaper(w, h);
      pressPic[as] = as === 'paint' ? { w, h, rgba: d || ditherFallback(w, h).map(v => 255 * Math.pow(v / 255, 0.55)) } : d && { w, h, data: Prints.heights(d, w, h) };
    }
    return pressPic[as];
  }
  // the page over the land: { x, y, size }, in CSS px. Slow, like a satellite
  function printView(t) {
    const size = Math.ceil(Math.max(W * 1.1, H * 1.3, 1400) / 40) * 40; // the engraving repeats every 40
    return { size, x: (t / 1000 * 3) % size, y: (t / 1000 * 1.1) % size };
  }
  function drawPrint(t, dt) {
    const own = printInks !== 'theme', paint = bgMode === 'aquarelle', ink = printInk();
    if (own || paint) { ctx.fillStyle = rgba(Prints.PAPER); ctx.fillRect(0, 0, W, H); }
    if (press && press.lost()) press = null;
    if (!press && !pressDead && !(press = Prints.createPress())) pressDead = true;
    if (!press) return;

    const k = Math.min(renderScale(), Math.sqrt(PRINT_MAX / (W * H)));
    const o = { w: Math.max(1, Math.round(W * k)), h: Math.max(1, Math.round(H * k)), unit: k, t: reduced ? 9000 : t, ink, pull: pointer };
    const photo = !paint && printPic === 'photo' ? printPhoto('land') : null;
    if (paint) Object.assign(o, { picture: printPhoto('paint'), mono: !own });
    else {
      if (!photo && highlands === null) loadHighlands();
      if (!photo && !highlands) return; // the next frames will have it
      const h = ((pal.hour ?? 12) - 6 + 24) % 24, across = h < 15 ? h / 15 : (h - 15) / 9;
      const engraved = bgMode === 'gravure', turn = engraved ? pointer.k : 0; // here the cursor is the sun
      const aim = (a, b) => a + (Math.max(-1, Math.min(1, b)) - a) * turn;
      const want = [aim(-0.9 + 1.8 * across, (pointer.x / W - 0.5) * 2.4), aim(0.8, (0.5 - pointer.y / H) * 2.4)];
      printLight = !printLight || reduced ? want : printLight.map((v, i) => v + (want[i] - v) * (1 - Math.exp(-dt / 200)));
      Object.assign(o, {
        land: photo || highlands, photo: !!photo, engraved, negative: !own && !pal.light, bass, light: Prints.lightFrom(...printLight),
        view: photo ? null : printView(o.t), levels: photo ? undefined : [highlands.min / Prints.STEP, highlands.max / Prints.STEP],
      });
    }
    press.paint(o);
    ctx.imageSmoothingEnabled = !ST.scale;
    ctx.drawImage(press.canvas, 0, 0, W, H);
    if (bgMode === 'courbes' && !photo) drawHeights(o.view, ink, own ? Prints.PAPER : pal.skyTop);
  }
  // the numbers on the map, and the height under the cursor
  function drawHeights(view, ink, halo) {
    const metres = m => String(m).replace(/\B(?=(\d{3})+$)/g, ' ');
    const write = (text, x, y, angle, size, alpha) => {
      ctx.save();
      ctx.translate(x, y);
      if (angle) ctx.rotate(angle);
      ctx.globalAlpha = alpha;
      ctx.font = `600 ${size}px "Atkinson Hyperlegible Next", system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeText(text, 0, 0);
      ctx.fillText(text, 0, 0);
      ctx.restore();
    };
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.strokeStyle = rgba(halo); ctx.fillStyle = rgba(ink);
    for (const l of highlands.labels) {
      for (let x = ((l.x * view.size - view.x) % view.size + view.size) % view.size - view.size; x < W + 30; x += view.size) {
        for (let y = ((l.y * view.size - view.y) % view.size + view.size) % view.size - view.size; y < H + 30; y += view.size) {
          if (x < -30 || y < -30) continue;
          if (pointer.k > 0.02 && Math.hypot(x - pointer.x, y - pointer.y + 24) < 45) continue; // room for the cursor's own
          if (Math.hypot((x / W - 0.5) / 0.34, (y / H - 0.42) / 0.26) < 1) continue; // quiet behind the clock
          if (l.peak) { ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x + 4, y + 3); ctx.lineTo(x - 4, y + 3); ctx.closePath(); ctx.fill(); }
          write(metres(l.m), x, l.peak ? y + 12 : y, l.angle, l.peak ? 11 : 9.5, 1);
        }
      }
    }
    if (pointer.k > 0.02) {
      const m = Prints.heightAt(highlands, (pointer.x + view.x) / view.size, (pointer.y + view.y) / view.size) * (highlands.max - highlands.min) + highlands.min;
      write(metres(Math.round(m / 10) * 10) + ' m', pointer.x, pointer.y - 24, 0, 15, pointer.k);
    }
    ctx.restore();
  }

  // plain halftone tints dots with the theme; the colour one keeps the photo's
  const isHalftone = () => bgMode === 'halftone' || bgMode === 'halftone-color';

  function buildHalftoneSample() {
    const colored = bgMode === 'halftone-color';
    const src = wallpaperImg;
    const cols = Math.ceil(W / dotSize) + 1;
    const rows = Math.ceil(H / dotSize) + 1;
    const off = document.createElement('canvas');
    off.width = cols;
    off.height = rows;
    const oc = off.getContext('2d');
    oc.filter = filterCss(cols / W);
    if (src && src.width) {
      const scale = Math.max(cols / src.width, rows / src.height);
      const dw = src.width * scale;
      const dh = src.height * scale;
      oc.drawImage(src, (cols - dw) / 2, (rows - dh) / 2, dw, dh);
    } else if (colored) {
      // no wallpaper yet: the dither's cloudy mountain range, in colour
      const fb = ditherFallback(cols, rows);
      oc.putImageData(new ImageData(fb, cols, rows), 0, 0);
    } else {
      // no wallpaper yet: a dark procedural scene so the dots glow sparsely
      oc.fillStyle = '#04070f';
      oc.fillRect(0, 0, cols, rows);
      const band = oc.createLinearGradient(0, rows * 0.55, 0, rows);
      band.addColorStop(0, 'rgba(255,255,255,0)');
      band.addColorStop(1, 'rgba(255,220,180,0.85)');
      oc.fillStyle = band;
      oc.fillRect(0, rows * 0.55, cols, rows * 0.45);
      const glow = oc.createRadialGradient(cols * 0.72, rows * 0.2, 1, cols * 0.72, rows * 0.2, cols * 0.3);
      glow.addColorStop(0, 'rgba(255,255,255,0.95)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      oc.fillStyle = glow;
      oc.fillRect(0, 0, cols, rows);
    }
    let d = null;
    try { d = oc.getImageData(0, 0, cols, rows).data; }
    catch (err) {
      // cross-origin wallpaper without CORS headers taints the sample buffer
      d = null;
    }
    const data = new Float32Array(cols * rows);
    const rgb = colored ? new Uint8ClampedArray(cols * rows * 3) : null;
    if (d) {
      for (let i = 0; i < cols * rows; i++) {
        const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        data[i] = Math.max(0, Math.min(1, (lum - 0.02) / 0.95));
        if (rgb) {
          // a bright version of the pixel's own hue, so dark areas still
          // read as coloured dots rather than mud (same lift as Dither)
          const k = (150 + 105 * data[i]) / Math.max(r, g, b, 1);
          rgb[i * 3] = r * k * 0.85 + 38;
          rgb[i * 3 + 1] = g * k * 0.85 + 38;
          rgb[i * 3 + 2] = b * k * 0.85 + 38;
        }
      }
    }
    modeState.halftone = { data, cols, rows, rgb };
  }

  function buildModeExtras() {
    modeState = { meteor: null };
    if (isHalftone()) buildHalftoneSample();
    if (bgMode === 'dither') buildDither();
    if (showsPhoto()) buildPhoto();
    if (bgMode === 'lamp') {
      buildLamp();
      // motes are seeded per mode-switch/resize; the cone rebuild in
      // setPalette must not reset them mid-drift
      modeState.lampMotes = Array.from({ length: 40 }, () => ({
        fx: Math.random() * 1.7 - 0.85, // fraction of the beam's half-width
        fy: Math.random(),
        sp: 7 + Math.random() * 14,     // downward px/s
        sw: 0.3 + Math.random() * 0.5,  // sway speed
        w: 0.6 + Math.random() * 1.6,   // twinkle speed
        ph: Math.random() * Math.PI * 2,
        s: Math.random() < 0.8 ? 1 : 2, // square side
        a: 0.12 + Math.random() * 0.22,
      }));
    }
    if (bgMode === 'shooting') {
      modeState.shootStars = Array.from({ length: 150 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H * 0.9,
        r: Math.random() < 0.85 ? 2 : 3,
        a: 0.25 + Math.random() * 0.75,
        w: 0.5 + Math.random() * 1.5,
        ph: Math.random() * Math.PI * 2,
      }));
    }
    if (bgMode === 'particles') {
      modeState.parts = Array.from({ length: 90 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 1 + Math.random() * 1.5,
        sp: 8 + Math.random() * 26,
        sw: Math.random() * Math.PI * 2,
        a: 0.25 + Math.random() * 0.5,
      }));
    }
    if (bgMode === 'grain' || bgMode === 'noise') {
      const n = document.createElement('canvas');
      n.width = n.height = 200;
      const nc = n.getContext('2d');
      const img = nc.createImageData(n.width, n.height);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = 60 + Math.random() * 140;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 22;
      }
      nc.putImageData(img, 0, 0);
      modeState.noise = n;
    }
    if (bgMode === 'aurora') modeState.auroraFor = null; // force color rebuild
  }

  /* ---------- weather overlay (driven by ui via bgApi.setWeather) ----------
     One layer over every background mode: rain streaks, drifting snow, pixel
     clouds, mist blobs and lightning. Particles reseed only when the effect
     or the viewport changes, then advance cheaply in the frame loop. */

  const WX_FX_VALID = ['none', 'clear', 'clouds', 'fog', 'drizzle', 'rain', 'snow', 'storm'];
  let wxFx = 'none';
  let wxParts = [], wxClouds = [], wxFogs = [];
  let wxFlash = 0, wxNextFlash = 0;

  // a cloud sprite in the style's own hand: pixel rows (square styles),
  // a blurred puff (Cloud), shaded characters (Terminal), a line-art outline
  // (Editorial) or a hatched shape (Paper)
  function buildCloudSprite() {
    if (ST.mark !== 'square') return buildStyledCloud();
    const cell = 5 * (HAIR > 1 ? 1.8 : 1);
    const cw = 10 + Math.floor(Math.random() * 9);
    const ch = 4 + Math.floor(Math.random() * 3);
    const off = document.createElement('canvas');
    off.width = cw * cell;
    off.height = ch * cell;
    const c2 = off.getContext('2d');
    c2.fillStyle = '#ffffff';
    for (let y = 0; y < ch; y++) {
      const inset = Math.round((1 - y / (ch - 1)) * cw * 0.3);
      const x0 = inset + (Math.random() < 0.5 ? 0 : 1);
      const x1 = cw - inset - (Math.random() < 0.5 ? 0 : 1);
      for (let x = x0; x < x1; x++) {
        if (Math.random() < 0.12) continue;
        c2.fillRect(x * cell, y * cell, cell, cell);
      }
    }
    return off;
  }

  function buildStyledCloud() {
    const k = ST.mark;
    const w = 150 + Math.random() * 70, h = 80;
    const c = document.createElement('canvas');
    const PAD = 52; // room for the edge puffs, so nothing is clipped flat
    // built at device resolution and drawn 1:1, so thin hatch lines aren't
    // resampled (a 1px line at 125% zoom flickers between 1 and 2 pixels)
    const dpr = renderScale();
    const cw = Math.ceil(w) + PAD * 2, chh = h + PAD;
    c.width = Math.ceil(cw * dpr); c.height = Math.ceil(chh * dpr);
    c.cssW = c.width / dpr; c.cssH = c.height / dpr;
    const o = c.getContext('2d');
    o.scale(dpr, dpr);
    if (k === 'glyph') {
      // rows of shade characters, narrow on top like the pixel cloud
      o.fillStyle = '#ffffff';
      o.font = `700 12px ${MONO}`;
      o.textBaseline = 'top';
      const cols = Math.floor(w / 7.5), rowsN = 4 + Math.floor(Math.random() * 2);
      for (let y = 0; y < rowsN; y++) {
        const inset = Math.round((1 - y / (rowsN - 1)) * cols * 0.3);
        let line = '';
        for (let x = 0; x < cols; x++) {
          if (x < inset || x >= cols - inset) { line += ' '; continue; }
          line += Math.random() < 0.15 ? ' ' : y === 0 ? '░' : y === rowsN - 1 ? '▒' : '▓';
        }
        o.fillText(line, 0, y * 12);
      }
      return c;
    }
    // the cloud's outline: a row of overlapping circles, taller mid-way
    const n = 4 + Math.floor(Math.random() * 3), circles = [];
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const y = h * 0.7 - Math.sin(Math.PI * f) * h * 0.2;
      // neighbours overlap, so the outline reads as one puff, not beads
      const r = Math.min(y - 2, (w - 36) / (n - 1) * 0.62 + Math.sin(Math.PI * f) * 8 + Math.random() * 4);
      circles.push([PAD + 18 + (w - 36) * f, y, Math.max(12, r)]);
    }
    const blob = document.createElement('canvas');
    blob.width = c.width; blob.height = c.height;
    const bo = blob.getContext('2d');
    bo.scale(dpr, dpr);
    bo.fillStyle = '#ffffff';
    for (const [x, y, r] of circles) { bo.beginPath(); bo.arc(x, y, r, 0, Math.PI * 2); bo.fill(); }
    const baseY = h * 0.7, baseH = Math.min(circles[0][2], circles[n - 1][2]);
    bo.fillRect(circles[0][0], baseY, circles[n - 1][0] - circles[0][0], baseH);
    if (k === 'blob') {
      o.drawImage(blob, 0, 0, c.cssW, c.cssH);
      return c;
    }
    if (k === 'ink') {
      // outline only: the shape minus a slightly shrunken copy
      o.drawImage(blob, 0, 0, c.cssW, c.cssH);
      o.globalCompositeOperation = 'destination-out';
      for (const [x, y, r] of circles) { o.beginPath(); o.arc(x, y, Math.max(2, r - 1.6), 0, Math.PI * 2); o.fill(); }
      o.fillRect(circles[0][0], baseY - 1, circles[n - 1][0] - circles[0][0], baseH - 1.6);
      o.globalCompositeOperation = 'source-over';
      return c;
    }
    // dash: horizontal engraving hatch inside the shape
    // rows snapped to whole device pixels so every line has the same weight
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.fillStyle = '#ffffff';
    const lw = Math.max(1, Math.round(dpr));
    for (let y = 1; y < chh; y += 4) o.fillRect(0, Math.round(y * dpr), c.width, lw);
    o.globalCompositeOperation = 'destination-in';
    o.drawImage(blob, 0, 0);
    o.globalCompositeOperation = 'source-over';
    return c;
  }

  function buildWeather() {
    wxParts = []; wxClouds = []; wxFogs = []; wxFlash = 0;
    const scale = (W * H) / 921600; // seed density tracks the viewport (720p = 1)
    if (wxFx === 'rain' || wxFx === 'storm' || wxFx === 'drizzle') {
      const count = Math.round(scale * (wxFx === 'drizzle' ? 70 : wxFx === 'storm' ? 150 : 105));
      for (let i = 0; i < count; i++) wxParts.push({
        x: Math.random() * W,
        y: Math.random() * H,
        len: wxFx === 'drizzle' ? 2 + Math.random() * 3 : wxFx === 'storm' ? 6 + Math.random() * 6 : 4 + Math.random() * 5,
        sp: wxFx === 'drizzle' ? 340 + Math.random() * 140 : 520 + Math.random() * (wxFx === 'storm' ? 260 : 160),
        a: 0.14 + Math.random() * 0.22,
        far: Math.random() < 0.35, // falls behind the page; the rest lands on it
      });
    } else if (wxFx === 'snow') {
      const count = Math.round(scale * 85);
      for (let i = 0; i < count; i++) wxParts.push({
        x: Math.random() * W,
        y: Math.random() * H,
        s: Math.random() < 0.72 ? 1 : 2,
        sp: 22 + Math.random() * 40,
        sw: 6 + Math.random() * 16,
        w: 0.3 + Math.random() * 0.9,
        ph: Math.random() * Math.PI * 2,
        a: 0.3 + Math.random() * 0.4,
        far: Math.random() < 0.35,
      });
    } else if (wxFx === 'clouds') {
      for (let i = 0; i < 6; i++) wxClouds.push({
        img: buildCloudSprite(),
        x: Math.random() * W,
        y: Math.random() * H * 0.45,
        sp: 4 + Math.random() * 9,
        // line-art and characters need more ink than a filled pixel cloud
        a: (0.05 + Math.random() * 0.05) * ({ blob: 1.5, glyph: 2.2, ink: 4, dash: 3.2 }[ST.mark] || 1),
      });
    } else if (wxFx === 'fog') {
      for (let i = 0; i < 10; i++) wxFogs.push({
        x0: Math.random() * (W + 400),
        y: H * (0.15 + Math.random() * 0.75),
        r: 160 + Math.random() * 240,
        sp: (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 9),
        a: 0.05 + Math.random() * 0.06,
      });
    }
    if (wxFx === 'storm') wxNextFlash = performance.now() + 2000 + Math.random() * 3000;
  }

  function drawWeather(t, dt) {
    if (wxFx === 'none' || wxFx === 'clear') return;
    if (bgMode === 'bay' && (wxFx === 'clouds' || wxFx === 'fog')) return; // it paints its own
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (wxFx === 'rain' || wxFx === 'storm' || wxFx === 'drizzle') {
      const wind = wxFx === 'storm' ? 90 : 45;
      const k = ST.mark;
      const drop = k === 'glyph' ? spriteFor(pal.star, wxFx === 'storm' ? '/' : wxFx === 'drizzle' ? "'" : '|') : null;
      if (k === 'blob') { ctx.lineCap = 'round'; ctx.lineWidth = 2; }
      if (k === 'ink' || k === 'dash') ctx.lineWidth = 0.7;
      for (const p of wxParts) {
        const tip = k === 'square' ? p.len : k === 'glyph' ? 10 : 0; // where the drop's lower end is
        const was = p.y + tip;
        p.y += (p.sp * dt) / 1000;
        p.x += (wind * dt) / 1000;
        if (p.y > H + 12) { p.y = -12 - Math.random() * 60; p.x = Math.random() * (W + 100) - 50; p.dry = false; }
        if (p.x > W + 12) p.x -= W + 24;
        if (!p.far && !p.dry && !reduced) {
          const s = surfaceHit(p.x, was, p.y + tip);
          if (s) { rainOn(s, p.x, wind); p.dry = !isHigh(s); }
        }
        if (p.dry) continue; // it landed: the ground under a panel stays dry
        switch (k) {
          case 'glyph': // falling | / ' characters
            ctx.globalAlpha = Math.min(1, p.a * 2.2);
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(drop, p.x, p.y, 12, 12);
            ctx.globalAlpha = 1;
            break;
          case 'blob': // soft round-capped drops, leaning with the wind
            ctx.strokeStyle = rgba(pal.star, p.a);
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - wind * 0.03, p.y - p.len * 1.4); ctx.stroke();
            break;
          case 'ink':
          case 'dash': // long slanted engraving hairlines
            ctx.strokeStyle = rgba(pal.star, Math.min(1, p.a * 1.5));
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.len * 0.7, p.y - p.len * 2.6); ctx.stroke();
            break;
          default: // square: 1px streaks, 3px blocky dashes in Pixel
            ctx.fillStyle = rgba(pal.star, p.a);
            ctx.fillRect(p.x, p.y, HAIR, HAIR > 1 ? Math.round(p.len / HAIR + 1) * HAIR : p.len);
        }
      }
    } else if (wxFx === 'snow') {
      for (const p of wxParts) {
        const was = p.y;
        p.y += (p.sp * dt) / 1000;
        if (p.y > H + 4) { p.y = -4; p.x = Math.random() * W; p.dry = false; }
        const sway = Math.sin(t / 1000 * p.w + p.ph) * p.sw;
        if (!p.far && !p.dry && !reduced) {
          const s = surfaceHit(p.x + sway, was, p.y);
          if (s && !(isHigh(s) && Math.random() < 0.6)) { snowOn(s, p.x + sway, p.s); p.dry = true; }
        }
        if (p.dry) continue;
        blot(p.x + sway, p.y, p.s * (ST.mark === 'glyph' ? 1.4 : 1), pal.star, p.a, '*');
      }
    } else if (wxFx === 'clouds') {
      for (const c of wxClouds) {
        c.x += (c.sp * dt) / 1000;
        const iw = c.img.cssW || c.img.width, ih = c.img.cssH || c.img.height;
        if (c.x > W + 10) c.x = -iw - Math.random() * 80;
        ctx.globalAlpha = c.a;
        // snap to device pixels so the sprite maps 1:1 and never resamples
        const s = renderScale();
        ctx.drawImage(c.img, Math.round(c.x * s) / s, Math.round(c.y * s) / s, iw, ih);
      }
      ctx.globalAlpha = 1;
    } else if (wxFx === 'fog') {
      const span = W + 400;
      const k = ST.mark;
      const puff = (b, thin) => {
        const a = b.a * thin;
        const x = (((b.x0 + (t / 1000) * b.sp) % span) + span) % span - 200;
        if (k === 'glyph') {
          // drifting rows of ~ characters
          ctx.font = `700 13px ${MONO}`;
          ctx.fillStyle = rgba(pal.star, Math.min(1, a * 2.4));
          const str = '~  '.repeat(Math.ceil((b.r * 2) / 24));
          ctx.fillText(str, x - b.r, b.y);
          ctx.fillText(str, x - b.r + 12, b.y + 15);
          return;
        }
        if (k === 'ink' || k === 'dash') {
          // a band of hatched hairlines fading out at both ends
          const g = ctx.createLinearGradient(x - b.r, 0, x + b.r, 0);
          g.addColorStop(0, rgba(pal.star, 0));
          g.addColorStop(0.5, rgba(pal.star, Math.min(1, a * 3)));
          g.addColorStop(1, rgba(pal.star, 0));
          ctx.strokeStyle = g;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          for (let j = -3; j <= 3; j++) {
            const y = b.y + j * 7 + 0.5, f = 1 - Math.abs(j) / 4;
            ctx.moveTo(x - b.r * f, y); ctx.lineTo(x + b.r * f, y);
          }
          ctx.stroke();
          return;
        }
        const g = ctx.createRadialGradient(x, b.y, 20, x, b.y, b.r);
        g.addColorStop(0, rgba(pal.star, a));
        g.addColorStop(1, rgba(pal.star, 0));
        ctx.fillStyle = g;
        ctx.fillRect(x - b.r, b.y - b.r, b.r * 2, b.r * 2);
      };
      // every third bank drifts in front of the page, thin enough to read through
      wxFogs.forEach((b, i) => {
        if (touch && i % 3 === 0) onFx(() => puff(b, 0.6));
        else puff(b, 1);
      });
    }
    if (wxFx === 'storm') {
      if (t >= wxNextFlash) {
        wxFlash = 0.9;
        wxNextFlash = t + 3200 + Math.random() * 5200;
      }
      if (wxFlash > 0) {
        wxFlash = Math.max(0, wxFlash - (dt / 1000) * 3.2);
        ctx.fillStyle = rgba([255, 255, 255], Math.min(0.3, wxFlash * 0.32));
        ctx.fillRect(0, 0, W, H);
      }
    }
    ctx.restore();
  }

  /* ---------- touch: the scene acts on the page ----------
     The page's panels are known here as plain rectangles ("surfaces"), so rain
     can break on them, snow can settle, dust can drift around them and lights
     can catch their edges. What belongs in front of the page goes on #fx, a
     second canvas over the panels that never takes a click; it is hidden
     whenever there is nothing on it. */

  let touch = true;
  let surfaces = [], surfKey = '', lastTrack = -1e9, hotUntil = 0, pressed = false;
  const surfMemo = new WeakMap();
  let covers = [];    // open lists hanging off the search box: kept clear
  let drops = [];     // splashes, drips and knocked-off snow, in flight
  let trickles = [];  // water running down a panel's face
  const LIT = '.search, .pill, .hint, .tab-strip, .mod-card.mod-float';
  const SOLID = LIT + ', .settings, .settings-btn, .mod-tab, .mod-layer, .mod-alerts .mod-alert';

  addEventListener('pointerdown', () => { pressed = true; }, { passive: true, capture: true });
  for (const ev of ['pointerup', 'pointercancel', 'blur']) addEventListener(ev, () => { pressed = false; }, { passive: true, capture: true });

  // Reading layout is not free, so look five times a second, and every frame
  // only while something is moving or a button is held (a widget being dragged)
  function trackSurfaces() {
    if (!touch) return;
    const now = performance.now();
    if (!reduced && !pressed && now > hotUntil && now - lastTrack < 200) return;
    lastTrack = now;
    const style = document.body.dataset.style;
    const next = [];
    for (const el of document.querySelectorAll(SOLID)) {
      if (style === 'desktop' && el.matches('.pill, .hint, .settings-btn, .mod-tab')) continue; // on the taskbar, below
      const b = el.getBoundingClientRect();
      if (b.width < 8 || b.height < 8 || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      let s = surfMemo.get(el);
      if (!s) surfMemo.set(el, s = { el, lit: el.matches(LIT), wet: 0, snow: null });
      const cs = getComputedStyle(el), rad = cs.borderTopLeftRadius;
      // Pixel's frame is a box-shadow outside the box; Desktop's search has a title bar on top
      const out = style === 'pixel' ? parseFloat(cs.getPropertyValue('--px')) || 0 : 0;
      const bar = style === 'desktop' && el.id === 'search' ? 32 : 0;
      place(s, b.left - out, b.top - out - bar, b.width + out * 2, b.height + out * 2 + bar,
        parseFloat(rad) * (rad.includes('%') ? b.width / 100 : 1) || 0);
      // Amochi's label stands on the box's right end: things land on it, not over it
      const tag = style === 'amochi' && el.id === 'search' ? getComputedStyle(el, '::before') : null;
      s.tag = tag && tag.content !== 'none' ? { w: tag.boxSizing === 'border-box' ? parseFloat(tag.width) : parseFloat(tag.width) + parseFloat(tag.paddingLeft) + parseFloat(tag.paddingRight), up: b.top + el.clientTop + (parseFloat(tag.top) || 0) } : null;
      next.push(s);
    }
    if (style === 'desktop') {
      const h = parseFloat(getComputedStyle(document.body).getPropertyValue('--bar')) || 40;
      let s = surfMemo.get(document.body);
      if (!s) surfMemo.set(document.body, s = { el: document.body, lit: true, wet: 0, snow: null });
      place(s, 0, H - h, W, h, 0);
      next.push(s);
    }
    surfaces = next;
    trickles = trickles.filter(d => surfaces.includes(d.s));
    covers = [...document.querySelectorAll('.search.suggest-open .suggest, .provider-wrap.open .menu')].map(el => el.getBoundingClientRect());
    const key = surfaces.map(s => [s.x, s.y, s.w, s.h].map(Math.round).join()).join('|');
    if (key !== surfKey) { surfKey = key; hotUntil = Math.max(hotUntil, now + 400); }
  }

  function place(s, x, y, w, h, rad) {
    // a panel that jerks away leaves its snow behind
    if (s.snow && Math.hypot(x - s.x, y - s.y) > 3) shed(s);
    const n = Math.ceil(w / SNOW_W);
    if (!s.snow || s.snow.length !== n) {
      const old = s.snow;
      s.snow = new Float32Array(n);
      if (old) for (let i = 0; i < n; i++) s.snow[i] = old[Math.floor(i / n * old.length)];
    }
    s.x = x; s.y = y; s.w = w; s.h = h;
    s.rad = Math.min(rad, w / 2, h / 2);
  }

  // the upper edge at x, following round corners
  function topAt(s, x) {
    if (s.tag && x > s.x + s.w - s.tag.w) return Math.min(s.y, s.tag.up);
    const d = Math.max(0, Math.min(x - s.x, s.x + s.w - x));
    return d >= s.rad ? s.y : s.y + s.rad - Math.sqrt(s.rad ** 2 - (s.rad - d) ** 2);
  }
  // the first panel a thing falling from y0 to y1 lands on
  function surfaceHit(x, y0, y1) {
    let hit = null, best = Infinity;
    for (const s of surfaces) {
      if (x < s.x || x > s.x + s.w) continue;
      const top = topAt(s, x);
      if (y0 <= top && y1 >= top && top < best) { best = top; hit = s; }
    }
    return hit;
  }
  // the tab strip hugs the top edge: it gets wet, but it is no roof, or
  // nothing would ever reach the page below
  const isHigh = s => s.y < 90;
  const blocksLight = s => s.lit && !isHigh(s);

  function hull(pts) {
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = list => {
      const out = [];
      for (const p of list) {
        while (out.length > 1) {
          const [a, b] = out.slice(-2);
          if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
          out.pop();
        }
        out.push(p);
      }
      return out.slice(0, -1);
    };
    return [...half(pts), ...half(pts.slice().reverse())];
  }

  // does the lamp shine on this point, or is a panel in between?
  function lampReaches(x, y, self) {
    const dx = x - W / 2, dy = y - LAMP_Y;
    for (const s of surfaces) {
      if (s === self || !blocksLight(s)) continue;
      let a = 0, b = 1;
      for (const [d, lo, hi] of [[dx, s.x - W / 2, s.x + s.w - W / 2], [dy, s.y - LAMP_Y, s.y + s.h - LAMP_Y]]) {
        if (Math.abs(d) < 1e-6) { if (lo > 0 || hi < 0) b = -1; continue; }
        a = Math.max(a, Math.min(lo / d, hi / d));
        b = Math.min(b, Math.max(lo / d, hi / d));
      }
      if (a < b) return false;
    }
    return true;
  }

  let fxUsed = false;
  function onFx(fn) {
    const back = ctx;
    ctx = fxCtx;
    fxUsed = true;
    fn();
    ctx = back;
  }
  function clearFx() {
    if (!fxUsed) return;
    fxUsed = false;
    fxCtx.clearRect(0, 0, W, H);
  }

  // water and light marks: the rain's own color, or ink on a light page
  const wetInk = () => (pal.light ? pal.gridBright : pal.star);

  function splash(x, y, n, push = 0) {
    for (let i = 0; i < n && drops.length < 260; i++) drops.push({
      x, y: y - 1, vx: (Math.random() - 0.5) * 130 + push, vy: -50 - Math.random() * 100,
      s: 1, a: 0.35 + Math.random() * 0.35, life: 420,
    });
  }

  function rainOn(s, x, wind) {
    if (isHigh(s) && Math.random() < 0.6) return;
    splash(x, topAt(s, x), wxFx === 'drizzle' ? 1 : wxFx === 'storm' ? 3 : 2, wind * 0.3);
    s.wet = Math.min(1, s.wet + 6 / s.w);
    for (let i = 0; i < s.snow.length; i++) s.snow[i] *= 0.98; // rain washes old snow away
    // now and then a drop runs down the face; few, so text stays readable
    if (s.lit && s.w > 90 && s.h > 24 && Math.random() < 0.05 && trickles.filter(d => d.s === s).length < Math.min(4, s.w / 150)) {
      const u = Math.max(s.rad, Math.min(s.w - s.rad, x - s.x));
      trickles.push({ s, u, v: 0, sp: 20, len: 0, wait: 0 });
    }
  }

  const SNOW_W = 3; // CSS px per column of settled snow
  // thinner toward the ends, so a cap looks heaped rather than sliced off
  const snowMax = (s, i) => Math.min(11, s.w * 0.14) * Math.min(1, Math.sqrt((Math.min(i, s.snow.length - 1 - i) + 0.5) * SNOW_W / 26));

  function snowOn(s, x, size) {
    const mid = Math.floor((x - s.x) / SNOW_W);
    for (let k = -4; k <= 4; k++) {
      const i = mid + k;
      if (i < 0 || i >= s.snow.length) continue;
      s.snow[i] = Math.min(snowMax(s, i), s.snow[i] + (1 - Math.abs(k) / 5) * (size > 1 ? 1.3 : 0.8));
    }
  }

  // shake the snow off a panel, all of it or only around x
  function shed(s, x = null, reach = 0) {
    if (!s.snow) return;
    for (let i = 0; i < s.snow.length; i++) {
      const cx = s.x + (i + 0.5) * SNOW_W;
      if (s.snow[i] < 0.8 || (x !== null && Math.abs(cx - x) > reach)) continue;
      if (i % 3 === 0 && drops.length < 260 && !reduced) drops.push({
        x: cx, y: topAt(s, cx) - s.snow[i], vx: (Math.random() - 0.5) * 90, vy: -20 - Math.random() * 70,
        s: 1 + Math.random() * 1.6, a: 0.85, life: 1500, snow: true,
      });
      s.snow[i] *= 0.1;
    }
  }

  // where the light comes from in this scene. reach: how far it carries;
  /* underpass — under a road bridge, drawn by underpass.js in four dithered colours.
     Day and night follow the clock, clouds shade it, and the cursor is a torch. */
  const UNDER_CELL = 3; // CSS px per pixel; larger on very wide screens
  let underInk = 'own'; // 'own': red and teal · 'theme': tinted
  let underPic = 'place'; // 'place': the bridge · 'photo': the wallpaper, or the bridge until there is one
  let underPhoto = null; // the wallpaper's tones: { w, h, v }
  function drawUnderpass(t) {
    const rs = canvas.width / W; // not renderScale(): it can change before the canvas does
    const cell = Math.max(1, Math.round(UNDER_CELL * rs), Math.ceil(canvas.width / 900));
    const cols = Math.ceil(canvas.width / cell), rows = Math.ceil(canvas.height / cell);
    if (!cols || !rows) return;
    let b = modeState.underpass;
    if (!b || b.c.width !== cols || b.c.height !== rows) {
      const c = document.createElement('canvas');
      c.width = cols; c.height = rows;
      const g = c.getContext('2d'), img = g.createImageData(cols, rows);
      b = modeState.underpass = { c, g, img, px: new Uint32Array(img.data.buffer), art: Underpass.create(), at: -1e9 };
    }
    const k = rs / cell; // CSS px to picture pixels
    if (underPic === 'photo' && (!underPhoto || underPhoto.w !== cols || underPhoto.h !== rows)) {
      const d = sampleWallpaper(cols, rows);
      underPhoto = { w: cols, h: rows, v: d && Underpass.tones(d, filters.bright) };
      b.at = -1e9;
    }
    // slow light needs few frames, the torch more
    if (reduced || t - b.at >= (pointer.k > 0.01 ? 30 : 80) || t < b.at) {
      b.at = t;
      const th = THEMES[themeKey] || THEMES.classic;
      b.art.paint(b.px, cols, rows, {
        t, still: reduced, day: Bay.sky(pal.hour ?? 12).day,
        ramp: underInk === 'theme' ? Underpass.RAMP.map(c => tintRGB(c, th)) : null,
        torch: { x: pointer.x * k, y: pointer.y * k, k: pointer.k }, photo: underPic === 'photo' ? underPhoto.v : null,
      });
      b.g.putImageData(b.img, 0, 0);
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(b.c, 0, 0, cols / k, rows / k);
  }

  // near: a small light that makes a pool instead of washing a whole side
  function lightsNow(t) {
    const L = [];
    const th = THEMES[themeKey] || THEMES.classic;
    const scene = bgMode === 'scene' || (bgMode === 'photo' && !modeState.photo);
    const far = Math.hypot(W, H);
    if (scene && pal.sun) L.push({ x: sunAt.x * W, y: sunAt.y * H, c: pal.sunGlow, k: 0.75, reach: far });
    else if (scene && pal.moon) L.push({ x: moonAt.x * W, y: moonAt.y * H, c: th.glow, k: 0.75, reach: far });
    else if (bgMode === 'lamp') {
      const { cone, a } = lampNow();
      const flick = reduced ? 1 : 0.975 + 0.025 * Math.sin(t / 420) * Math.sin(t / 173);
      L.push({ x: W / 2, y: LAMP_Y, c: cone, k: a * flick * (1 + 0.15 * focusBoost), reach: far * 1.3, lamp: true });
    } else if (bgMode === 'retro' && (pal.sun || pal.moon)) {
      L.push({ x: W / 2, y: H * 0.44 - Math.min(W, H) * 0.05, c: pal.sun ? pal.sunGlow : th.glow, k: 0.7, reach: far * 0.7 });
    } else if (bgMode === 'dusk' || (isOverload() && !(showsPhoto() && modeState.photo))) {
      L.push({ x: W * 0.7, y: H * 0.84, c: pal.sunGlow, k: pal.sun ? 0.8 : 0.4, reach: far * 0.7 });
    } else if (bgMode === 'shooting' && modeState.meteor) {
      const m = modeState.meteor;
      L.push({ x: m.x, y: m.y, c: dust(), k: 0.9 * Math.max(0, Math.min(1, m.life / 500)), reach: 300, near: true });
    } else if (bgMode === 'grain' && modeState.grainCols) {
      modeState.grainCols.forEach((c, i) => { const b = grainBlob(i, t); L.push({ x: b.x, y: b.y, c, k: 0.7, reach: b.r, near: true }); });
    } else if (bgMode === 'bay') {
      const s = Bay.sky(pal.hour ?? 12), wx = bayWx(), orb = pal.sun || pal.moon ? s.sun || s.moon : null;
      const k = (s.sun ? 0.75 : 0.5) * (1 - wx.cover * 0.8);
      if (orb && k > 0.1) L.push({ x: orb.x * W, y: orb.y * H * Bay.HORIZON, c: s.sun ? pal.sunGlow : th.glow, k, reach: far });
      const lamp = modeState.bay && modeState.bay.art.lamp(), on = Math.max(1 - s.day * 1.3, wx.fog, wx.storm);
      if (lamp && on > 0.05) L.push({ x: lamp.x * W, y: lamp.y * H, c: [255, 226, 160], k: 0.7 * on, reach: Math.min(W, H) * 0.45, near: true });
    } else if (bgMode === 'blood' && modeState.blood) {
      const c = modeState.blood.art.core();
      L.push({ x: c.x * W, y: c.y * H, c: bloodColor(), k: 0.5, reach: Math.min(W, H) * 0.6, near: true });
    } else if (bgMode === 'underpass' && !(underPic === 'photo' && underPhoto && underPhoto.v)) { // daylight from the open side
      L.push({ x: 0, y: H * 0.4, c: Underpass.RAMP[3], k: 0.3 + 0.4 * Bay.sky(pal.hour ?? 12).day, reach: far * 0.7 });
    } else if (bgMode === 'noise') {
      L.push({ x: W * (0.5 + 0.18 * Math.sin(t / 17000)), y: H * (0.42 + 0.08 * Math.cos(t / 13000)), c: pal.gridBright, k: 0.35, reach: far * 0.5, near: true });
    }
    if (pointer.k > 0.01) L.push({ x: pointer.x, y: pointer.y, c: pal.gridBright, k: 0.55 * pointer.k, reach: POINTER_R * 1.3, near: true });
    // a click's ring lights the edges it passes, in the scenes that draw one
    if (scene || bgMode === 'grid' || isHalftone()) for (const r of ripples) {
      const age = Math.max(0, performance.now() - r.t0) / 1000;
      L.push({ x: r.x, y: r.y, c: pal.gridBright, k: 0.9 * Math.max(0, 1 - age / 1.4), reach: age * 520 + 40, ring: age * 520 });
    }
    if (wxFx === 'storm' && wxFlash > 0) L.push({ x: W / 2, y: -H, c: [255, 255, 255], k: Math.min(0.8, wxFlash), reach: far * 3 });
    return L;
  }

  function lightPanel(s, l, path) {
    const nx = Math.max(s.x, Math.min(s.x + s.w, l.x)), ny = Math.max(s.y, Math.min(s.y + s.h, l.y));
    const d = Math.hypot(nx - l.x, ny - l.y);
    if (d >= l.reach) return;
    let k = l.k, r0 = 0, r1 = l.reach;
    if (l.ring != null) r0 = Math.max(0, l.ring - 40);
    else if (!l.near) {
      // brightest on the side that faces the light, gone by the far one
      const ux = Math.abs(s.x + s.w / 2 - l.x), uy = Math.abs(s.y + s.h / 2 - l.y), u = Math.hypot(ux, uy) || 1;
      r0 = d; r1 = d + Math.max(70, (ux * s.w + uy * s.h) / u);
      k *= 1 - 0.8 * d / l.reach;
    }
    if (l.lamp && !isHigh(s)) {
      let open = 0;
      for (let i = 0; i < 5; i++) if (lampReaches(s.x + s.w * (0.1 + 0.2 * i), s.y, s)) open++;
      s.open = s.open == null ? open / 5 : s.open + (open / 5 - s.open) * 0.15;
      k *= 0.15 + 0.85 * s.open; // a panel in another one's shadow
    }
    if (k < 0.01) return;
    const wash = a => {
      const g = ctx.createRadialGradient(l.x, l.y, r0, l.x, l.y, r1);
      if (l.ring != null) { g.addColorStop(0, rgba(l.c, 0)); g.addColorStop(0.5, rgba(l.c, a)); }
      else { g.addColorStop(0, rgba(l.c, a)); g.addColorStop(0.45, rgba(l.c, a * 0.4)); }
      g.addColorStop(1, rgba(l.c, 0));
      return g;
    };
    ctx.fillStyle = wash(Math.min(1, k * (l.lamp ? 0.3 : 0.17)));
    ctx.fill(path);
    ctx.strokeStyle = wash(Math.min(1, k * 0.95));
    ctx.stroke(path);
  }

  // the curtains' colors along a panel, as they hang above it right now
  function auroraPanel(s, path, t) {
    if (!modeState.auroraCols) return;
    const g = ctx.createLinearGradient(s.x, 0, s.x + s.w, 0), n = 12;
    for (let j = 0; j <= n; j++) {
      const c = [0, 0, 0];
      let sum = 0;
      modeState.auroraCols.forEach((col, i) => {
        const a = auroraAt(s.x + s.w * j / n, i, t).a;
        sum += a;
        for (let q = 0; q < 3; q++) c[q] += col[q] * a;
      });
      g.addColorStop(j / n, rgba(c.map(v => Math.round(v / (sum || 1))), Math.min(1, sum * 1.5)));
    }
    ctx.strokeStyle = ctx.fillStyle = g;
    ctx.stroke(path);
    ctx.globalAlpha = 0.16;
    ctx.fill(path);
    ctx.globalAlpha = 1;
  }

  // settled snow, in the hand of the current look
  function drawSnow(s) {
    const h = s.snow, k = ST.mark;
    let any = false;
    for (let i = 0; i < h.length && !any; i++) any = h[i] > 0.4;
    if (!any) return;
    const white = [0, 1, 2].map(j => Math.round(248 * 0.8 + pal.star[j] * 0.2));
    const at = i => s.x + (i + 0.5) * SNOW_W;
    if (k === 'glyph') {
      ctx.font = `700 11px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = rgba(white, 0.9);
      for (let i = 1; i < h.length; i += 2) {
        const ch = h[i] > 6 ? '#' : h[i] > 3.2 ? '*' : h[i] > 1 ? '.' : '';
        if (ch) ctx.fillText(ch, at(i), topAt(s, at(i)) + (ch === '*' ? 3 : 0));
      }
      return;
    }
    ctx.fillStyle = rgba(white, 0.95);
    if (k === 'square') {
      const q = HAIR > 1 ? HAIR : 1 / renderScale(), snap = v => Math.round(v / q) * q; // whole pixels, so no seams
      for (let i = 0; i < h.length; i++) {
        const up = snap(h[i]), x = snap(s.x + i * SNOW_W);
        const x1 = snap(Math.min(s.x + s.w, s.x + (i + 1) * SNOW_W));
        if (up > 0) ctx.fillRect(x, snap(topAt(s, at(i))) - up, x1 - x, up);
      }
      return;
    }
    const heap = new Path2D(), n = h.length;
    heap.moveTo(at(0), topAt(s, at(0)));
    for (let i = 0; i < n; i++) heap.lineTo(at(i), topAt(s, at(i)) - h[i]);
    for (let i = n - 1; i >= 0; i--) heap.lineTo(at(i), topAt(s, at(i)) + Math.min(1, h[i]));
    heap.closePath();
    ctx.fill(heap);
    if (k === 'blob' && !pal.light) return;
    ctx.strokeStyle = rgba(wetInk(), 0.5);
    ctx.lineWidth = 0.7;
    ctx.beginPath(); // the outline, only where there is snow under it
    for (let i = 1; i < n; i++) {
      if (h[i] < 0.4 && h[i - 1] < 0.4) continue;
      ctx.moveTo(at(i - 1), topAt(s, at(i - 1)) - h[i - 1]);
      ctx.lineTo(at(i), topAt(s, at(i)) - h[i]);
    }
    ctx.stroke();
    if (k !== 'dash') return;
    ctx.save(); // Paper hatches everything
    ctx.clip(heap);
    ctx.beginPath();
    for (let y = s.y - 12; y < s.y + s.rad; y += 3) { ctx.moveTo(s.x, y + 0.5); ctx.lineTo(s.x + s.w, y + 0.5); }
    ctx.stroke();
    ctx.restore();
  }

  function stepTouch(t, dt) {
    const sec = dt / 1000, snowing = wxFx === 'snow';
    for (const s of surfaces) {
      s.wet = Math.max(0, s.wet - sec * 0.12);
      const h = s.snow;
      const melt = sec * (snowing ? 0.012 : 0.5);
      for (let i = 0; i < h.length; i++) {
        if (h[i] <= 0) continue;
        h[i] = Math.max(0, h[i] - melt);
        // too steep to stand: slide to the neighbour
        for (const j of [i - 1, i + 1]) {
          if (j < 0 || j >= h.length || h[i] - h[j] < 1.4) continue;
          const m = (h[i] - h[j] - 1.4) * 0.3;
          h[i] -= m; h[j] += m;
        }
      }
      // the cursor brushes snow aside
      if (pointer.on && pointer.enabled && pointer.x > s.x - 10 && pointer.x < s.x + s.w + 10
        && Math.abs(pointer.y - (topAt(s, pointer.x) - 5)) < 14) shed(s, pointer.x, 14);
    }

    for (const d of trickles) {
      // water on glass: it sticks, then runs
      d.wait -= dt;
      if (d.wait <= 0) { d.wait = 120 + Math.random() * 500; d.sp = Math.random() < 0.35 ? 4 : 30 + Math.random() * 90; }
      if (d.v < d.s.h) {
        d.v = Math.min(d.s.h, d.v + d.sp * sec);
        d.u += Math.sin(d.v / 9 + d.s.x) * 5 * sec;
        d.len += (Math.min(34, 6 + d.sp * 0.35) - d.len) * Math.min(1, sec * 3);
      } else if ((d.hang = (d.hang || 0) + dt) > 500) {
        d.done = true;
        drops.push({ x: d.s.x + d.u, y: d.s.y + d.s.h + 2, vx: 0, vy: 0, s: 2, a: 0.7, life: 3000, drip: true });
      }
    }
    trickles = trickles.filter(d => !d.done);

    for (const p of drops) {
      const was = p.y;
      p.vy += (p.snow ? 420 : 900) * sec;
      p.x += p.vx * sec;
      p.y += p.vy * sec;
      p.life -= dt;
      if (p.y > H + 6) p.life = 0;
      if (p.drip) { // it can land on the next panel down
        const s = surfaceHit(p.x, was, p.y);
        if (s) { p.life = 0; p.hit = [p.x, topAt(s, p.x)]; }
      }
    }
    const landed = drops.filter(p => p.hit);
    drops = drops.filter(p => p.life > 0);
    for (const p of landed) splash(p.hit[0], p.hit[1], 3);
  }

  function drawTouch(t, dt) {
    if (touch) {
      if (!reduced) stepTouch(t, dt);
      const lights = lightsNow(t), aurora = bgMode === 'aurora';
      const wx = surfaces.some(s => s.wet > 0.02 || s.snow.some(v => v > 0.4)) || (reduced && wxFx === 'snow');
      if (surfaces.length && (lights.length || aurora || wx || drops.length || trickles.length)) onFx(() => paintTouch(t, lights, aurora));
    }
    fxCanvas.hidden = !fxUsed;
  }

  function paintTouch(t, lights, aurora) {
    ctx.save();
    for (const s of surfaces) {
      if (s.lit && (lights.length || aurora || s.wet > 0.02)) {
        const lw = 1.5 * HAIR, path = new Path2D();
        path.roundRect(s.x + lw / 2, s.y + lw / 2, s.w - lw, s.h - lw, Math.max(0, s.rad - lw / 2));
        ctx.lineWidth = lw;
        if (aurora) auroraPanel(s, path, t);
        for (const l of lights) lightPanel(s, l, path);
        if (s.wet > 0.02) { // a wet sheen along the top
          const g = ctx.createLinearGradient(0, s.y, 0, s.y + 9);
          g.addColorStop(0, rgba(wetInk(), 0.5 * s.wet));
          g.addColorStop(1, rgba(wetInk(), 0));
          ctx.fillStyle = g;
          ctx.fill(path);
        }
      }
      if (reduced && wxFx === 'snow') for (let i = 0; i < s.snow.length; i++) s.snow[i] = snowMax(s, i) * (0.5 + 0.12 * Math.sin(i * 0.31) + 0.08 * Math.sin(i * 0.83));
      if (!reduced || wxFx === 'snow') drawSnow(s);
    }
    for (const d of trickles) {
      const x = d.s.x + d.u, y = d.s.y + d.v, y0 = Math.max(d.s.y, y - d.len);
      const g = ctx.createLinearGradient(0, y0, 0, y + 0.01);
      g.addColorStop(0, rgba(wetInk(), 0));
      g.addColorStop(1, rgba(wetInk(), 0.4));
      ctx.fillStyle = g;
      ctx.fillRect(x - HAIR / 2, y0, HAIR, y - y0);
      blot(x - 1, y - 1, 2, wetInk(), 0.6, '.');
    }
    for (const p of drops) {
      const a = p.a * Math.min(1, p.life / 200);
      if (p.drip && ST.mark !== 'glyph') { ctx.fillStyle = rgba(wetInk(), a); ctx.fillRect(p.x - HAIR / 2, p.y, Math.max(1.5, HAIR), Math.max(4, HAIR * 2)); }
      else blot(p.x, p.y, p.s, p.snow ? [240, 245, 252] : wetInk(), a, p.snow ? '*' : '.');
    }
    // lists that hang over the box stay clean
    for (const c of covers) ctx.clearRect(c.left, c.top, c.width, c.height);
    ctx.restore();
  }

  // under reduced motion nothing runs by itself: redraw only if a panel moved
  setInterval(() => {
    if (!reduced || !touch || document.hidden) return;
    const was = surfKey;
    trackSurfaces();
    if (surfKey !== was) draw(0);
  }, 500);

  // Everything here drifts slowly, so ~60 fps is plenty: on a 120-240 Hz
  // screen draw every 2nd-4th refresh, an even divisor so motion stays regular.
  // The prints are fine lines in motion, where 120 shows.
  let raf = null, last = 0, prevTick = 0, tickMs = 16.7, skipped = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const tick = now - prevTick;
    prevTick = now;
    if (tick > 2 && tick < 40) tickMs += (tick - tickMs) * 0.05;
    if (++skipped < Math.round(1000 / tickMs / (PRINTS.includes(bgMode) ? 120 : 60))) return;
    skipped = 0;
    const dt = Math.max(0, Math.min(now - last, 100)); // a frame's time can precede start()
    last = now;
    // only the scene shows the grid (Photo falls back to it with no wallpaper)
    if (bgMode === 'scene' || (bgMode === 'photo' && !modeState.photo)) step(dt);
    draw(now, dt);
  }

  function start() {
    cancelAnimationFrame(raf);
    if (reduced) { draw(0); return; } // rest at static dim pattern
    last = prevTick = performance.now();
    raf = requestAnimationFrame(frame);
  }

  document.addEventListener('visibilitychange', () => {
    if (reduced) return;
    if (document.hidden) cancelAnimationFrame(raf);
    else start();
  });

  // animation switched on or off while the page is open
  stillness.onChange(() => {
    if (reduced === stillness.on) return;
    reduced = stillness.on;
    pointer.k = 0;
    ripples = []; drops = []; trickles = [];
    modeState.ov = null; // Overload has a separate still pile
    syncVideoPlayback();
    start();
  });

  let resizeTimer;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  });

  function resize() {
    const dpr = renderScale();
    W = innerWidth; H = innerHeight;
    canvas.width = Math.ceil(W * dpr);
    canvas.height = Math.ceil(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    fxCanvas.width = canvas.width;
    fxCanvas.height = canvas.height;
    fxCanvas.style.cssText = `width:${W}px;height:${H}px`;
    fxCanvas.style.imageRendering = ST.scale ? 'pixelated' : '';
    fxCanvas.hidden = true;
    // Pixel draws at a third of the resolution and scales up with hard edges
    canvas.style.imageRendering = ST.scale ? 'pixelated' : '';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    hotUntil = performance.now() + 1500;
    buildGrid();
    buildStars();
    buildCelestial();
    buildModeExtras();
    buildWeather();
    buildColorCache();
    gridSweep = Infinity; // the layer is new and empty: nothing old to sweep
    start();
  }

  resize();
  // Terminal's characters need the mono font; redraw them once it's in
  if (document.fonts) document.fonts.ready.then(() => {
    if (ST.mark === 'glyph') { buildColorCache(); buildCelestial(); buildWeather(); modeState.htGlyphKey = null; }
  });

  return {
    // the UI style (Settings → Look → Style) re-skins the whole canvas
    setStyle(style) {
      const next = BG_STYLES[bgLook(style)] || BG_STYLES.amochi;
      if (next === ST) return;
      ST = next;
      PITCH = ST.pitch;
      SIZE = ST.size;
      HAIR = ST.hair || 1;
      resize();
    },
    setPalette(nextPal, nextSun, nextMoon) {
      // this runs every 30 s, but away from phase edges nothing has changed
      const look = p => [p.gridDim, p.gridBright, p.star, p.sparkle].join('|');
      const same = colorCache.length && look(pal) === look(nextPal);
      pal = nextPal;
      sunAt = nextSun;
      moonAt = nextMoon;
      if (!same) buildColorCache();
      if (bgMode === 'lamp') buildLamp();
      if (reduced) draw(0);
    },
    setTheme(key) {
      if (!THEMES[key]) return;
      themeKey = key;
      buildCelestial();
      modeState.grainFor = null;
      modeState.auroraFor = null;
      if (reduced) draw(0);
    },
    setMode(mode) {
      if (mode === bgMode) return;
      bgMode = mode;
      ovPalAt = -1e9; // Hell has its own window colors
      broken = false;
      if (breaker && !isOverload()) { breaker.free(); breaker = null; }
      if (press && !PRINTS.includes(mode)) { press.free(); press = null; }
      syncVideoPlayback();
      buildModeExtras();
      if (reduced) draw(0);
    },
    setWallpaper(img) {
      // stop and release the previous video, or it keeps decoding in the background
      if (wallpaperVideo && wallpaperVideo !== img) {
        wallpaperVideo.pause();
        wallpaperVideo.removeAttribute('src');
        wallpaperVideo.load();
      }
      wallpaperImg = img;
      wallpaperVideo = img instanceof HTMLVideoElement ? img : null;
      syncVideoPlayback();
      if (wallpaperVideo) {
        // keep a static frame as the sample for dither/halftone once data arrives
        const snap = () => {
          if (wallpaperVideo.readyState >= 2 && wallpaperVideo.videoWidth) {
            const c = document.createElement('canvas');
            c.width = 320;
            c.height = Math.max(1, Math.round(320 * wallpaperVideo.videoHeight / wallpaperVideo.videoWidth));
            c.getContext('2d').drawImage(wallpaperVideo, 0, 0, c.width, c.height);
            wallpaperImg = c;
            if (isHalftone()) buildHalftoneSample();
            if (bgMode === 'dither') buildDither();
            dropRuinsPhoto();
            if (reduced) draw(0);
          }
        };
        wallpaperVideo.addEventListener('loadeddata', snap, { once: true });
        snap();
      }
      if (isHalftone()) buildHalftoneSample();
      if (bgMode === 'dither') buildDither();
      dropRuinsPhoto();
      if (showsPhoto()) buildPhoto();
      if (reduced) draw(0);
    },
    // blur/brightness over wallpaper modes, set from Settings → Look
    setFilters(blur, bright) {
      filters = { blur: Math.max(0, Math.min(24, +blur || 0)), bright: Math.max(0.5, Math.min(1.5, +bright || 1)) };
      if (showsPhoto()) buildPhoto();
      if (isHalftone()) buildHalftoneSample();
      if (bgMode === 'dither') buildDither();
      dropRuinsPhoto();
      if (reduced) draw(0);
    },
    setSolid(a, b) {
      if (a) solidA = a;
      if (b) solidB = b;
      if (reduced) draw(0);
    },
    // a listening page from music.js, or null
    setMusic(m) { music = m; },
    // cursor glow + click ripples (persisted on/off from settings)
    setPointer(enabled) { pointer.enabled = !!enabled; },
    ripple(x, y) {
      if (reduced || !pointer.enabled) return;
      ripples.push({ x, y, t0: performance.now() });
      if (bgMode === 'blood' && modeState.blood) modeState.blood.art.splash(x * modeState.blood.k, y * modeState.blood.k);
      if (ripples.length > 4) ripples.shift();
    },
    // the search box is focused: lamp warms up a touch
    // Overload's backdrop: 'dusk' or 'photo'
    setBackdrop(v) {
      if (v === ovBack) return;
      ovBack = v;
      if (showsPhoto()) buildPhoto();
      syncVideoPlayback();
      if (reduced) draw(0);
    },
    // Overload goes on for good instead of ending on its note
    setEndless(v) { ovEndless = !!v; },
    // { glitch, burst, hell }: what may break the picture
    setOverloadFx(fx) { ovFx = fx; if (reduced) draw(0); },
    // what Ruins prints: its own temple or 'photo'
    setRuinsPic(v) { ruinsPic = v; if (reduced) draw(0); },
    // Bay's colours: 'day' or 'theme'
    setBayInk(v) { bayInk = v; if (modeState.bay) modeState.bay.at = -1e9; if (reduced) draw(0); },
    // Blood's colour: 'blood' or 'theme'
    setBloodInk(v) { bloodInk = v; if (modeState.blood) modeState.blood.at = -1e9; if (reduced) draw(0); },
    // Underpass's colours: 'own' or 'theme'
    setUnderInk(v) { underInk = v; if (modeState.underpass) modeState.underpass.at = -1e9; if (reduced) draw(0); },
    // what Underpass shows: 'place' or 'photo'
    setUnderPic(v) { underPic = v; if (modeState.underpass) modeState.underpass.at = -1e9; if (reduced) draw(0); },
    // the prints' ink: 'own' or 'theme'
    setPrintInk(v) { printInks = v; if (reduced) draw(0); },
    // what Courbes and Gravure show: 'form' (the highlands) or 'photo'
    setPrintPic(v) { printPic = v; if (reduced) draw(0); },
    // Overload is mid-glitch: not the moment to judge what is behind the clock
    broken: () => broken,
    // the Overload warning was accepted: let its windows open
    setOverload(ok) { overloadOk = !!ok; if (reduced) draw(0); },
    setFocus(on) {
      focusTarget = on ? 1 : 0;
      if (on) for (const s of surfaces) if (s.el.id === 'search') shed(s); // knocks the snow off
    },
    // weather, light and drifting things act on the page's panels
    setTouch(on) {
      touch = !!on;
      surfaces = []; surfKey = ''; lastTrack = -1e9; drops = []; trickles = [];
      if (reduced) draw(0);
    },
    setDotSize(v) {
      const n = Math.max(8, Math.min(26, Math.round(v) || 14));
      if (n === dotSize) return;
      dotSize = n;
      if (isHalftone()) buildHalftoneSample();
      if (reduced) draw(0);
    },
    setWeather(fx, mix = null) {
      bayMix = mix;
      if (!WX_FX_VALID.includes(fx)) fx = 'none';
      if (fx === wxFx) return;
      wxFx = fx;
      buildWeather();
      if (reduced) draw(0);
    },
  };
})();

/* ================= ui ================= */

(function ui() {
  // index.html notes these in inline scripts, which extensions don't run
  window.__origTitle = window.__origTitle || document.title;
  window.__origFav = window.__origFav || document.querySelector('link[rel="icon"]')?.href;

  const input = document.getElementById('query');
  const searchEl = document.getElementById('search');
  const wrap = document.getElementById('provider-wrap');
  const btn = document.getElementById('provider-btn');
  const menu = document.getElementById('menu');
  const ico = document.getElementById('provider-ico');
  const nameEl = document.getElementById('provider-name');
  const suggestEl = document.getElementById('suggest');

  let provider = PROVIDERS[0];
  try {
    const saved = localStorage.getItem('home:provider');
    provider = PROVIDERS.find(p => p.id === saved) || (saved === 'custom' ? customProvider() : null) || provider;
  } catch (e) { /* storage unavailable */ }

  /* ---------- day/night theming ---------- */

  const VALID_PHASES = ['morning', 'day', 'evening', 'night'];
  // greeting is opt-in (typing a name switches it on); the rest default on
  const DEFAULT_SHOW = {
    celestial: true, stars: true, input: true, time: true, help: true, pulse: true,
    clock: true, greeting: false, widgets: true,
  };

  function forcedPhase() {
    // URL preview wins, then a phase frozen in settings, then the real clock
    if (CONFIG.forcePhase && VALID_PHASES.includes(CONFIG.forcePhase)) return CONFIG.forcePhase;
    try {
      const p = localStorage.getItem('home:phase');
      if (p && VALID_PHASES.includes(p)) return p;
    } catch (e) { }
    return null;
  }

  // the Image theme's last extraction is cached so it paints on the first
  // frame instead of waiting for IndexedDB to hand the wallpaper back
  const IMAGE_THEME_DEFAULT = THEMES.image;
  let hasWallpaper = false;
  try {
    const cached = JSON.parse(localStorage.getItem('home:imgtheme'));
    if (cached && cached.theme && cached.accent) setImageTheme(cached);
  } catch (e) { }

  installCustomThemes();
  function activeTheme() {
    const t = loadStored('home:theme');
    return THEMES[t] ? t : 'amochi';
  }

  let previewHour = null; // the weather popover is showing another hour (wxDay)
  function applyDayCycle() {
    const now = new Date();
    if (previewHour !== null) now.setHours(0, previewHour * 60, 0, 0);
    const forced = previewHour === null ? forcedPhase() : null;
    const theme = activeTheme();
    const info = DayCycle.current(now, forced);
    if (document.body.dataset.phase !== info.name) {
      document.body.dataset.phase = info.name;
    }
    if (document.body.dataset.theme !== theme) {
      applyCustomVars(theme);
      document.body.dataset.theme = theme;
      bgApi.setTheme(theme);
    }
    const pal = tintPalette(DayCycle.palette(now, forced), theme);
    const show = loadShow();
    if (!show.celestial) { pal.sun = false; pal.moon = false; }
    if (!show.stars) pal.starA = 0;
    pal.sparklesOn = show.stars;
    bgApi.setPalette(pal, DayCycle.sunPos(now, forced), DayCycle.moonPos(now, forced));
    renderGreeting();
  }
  applyDayCycle();
  setInterval(applyDayCycle, 30 * 1000);

  /* ---------- settings ---------- */

  const settingsBtn = document.getElementById('settings-btn');
  const settingsEl = document.getElementById('settings');
  const phaseOpts = document.getElementById('phase-opts');

  function store(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { }
  }
  function loadStored(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  // single-key shortcuts must not fire while typing anywhere
  function isTypingTarget(el) {
    return !!el && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
      || el instanceof HTMLSelectElement || el.isContentEditable);
  }

  // an on/off setting stored as 'on' | 'off' (on unless switched off)
  function bindSwitch(id, key, apply) {
    const cb = document.getElementById(id);
    const read = () => { cb.checked = loadStored(key) !== 'off'; apply(cb.checked); };
    cb.addEventListener('change', () => {
      store(key, cb.checked ? 'on' : 'off');
      apply(cb.checked);
    });
    read();
    onKeyChange(key, read);
  }

  // tell screen readers about something that only shows on screen for a moment
  let sayTimer;
  function say(text) {
    const box = document.getElementById('sr-say');
    box.textContent = ''; // so the same message twice is still news
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => { box.textContent = text; }, 60);
  }

  // a whole card that works as a button, by mouse and by keyboard
  function pressable(card, fn) {
    card.setAttribute('role', 'button');
    card.tabIndex = 0;
    card.addEventListener('click', fn);
    card.addEventListener('keydown', e => {
      if (e.target !== card || e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      fn();
    });
  }

  // an option button's on/off state, for the eye and for screen readers.
  // Buttons that only do something (+ New, Clear) have no state to report.
  function markOn(b, on, cls = 'active') {
    b.classList.toggle(cls, !!on);
    if (!b.matches('.opt-new, .opt-action')) b.setAttribute('aria-pressed', String(!!on));
  }

  // put focus back where a panel was opened from; if that is gone or hidden
  // (a closed menu, a settings button), use `fallback`
  function returnFocus(to, fallback) {
    const ok = to && to !== document.body && to.isConnected
      && to.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    (ok ? to : fallback).focus({ preventScroll: true });
  }

  // Wallpapers and Help cover the page: while one is open the rest is inert, so
  // Tab stays inside. The last one opened is on top. (<dialog>s are left alone:
  // showModal() does this by itself, and ask() can open above these.)
  const modals = [];
  const modalOpen = () => modals.length > 0;
  function syncInert() {
    const top = modals.length ? modals[modals.length - 1].el : null;
    for (const n of document.body.children) {
      if (n.tagName !== 'DIALOG' && n.tagName !== 'SCRIPT' && n.id !== 'sr-say') n.inert = !!top && n !== top;
    }
  }
  function modalOpened(el, first) {
    if (modals.some(m => m.el === el)) return;
    modals.push({ el, from: document.activeElement });
    syncInert();
    first.focus();
  }
  function modalClosed(el) {
    const i = modals.findIndex(m => m.el === el);
    if (i < 0) return;
    const [{ from }] = modals.splice(i, 1);
    syncInert();
    if (i === modals.length) returnFocus(from, settingsBtn); // not when another is still on top
  }

  // / > W ? on their own can be switched off (Settings → More → Keyboard):
  // speech input and stray key presses would set them off
  const keysOn = () => loadStored('home:keys') !== 'off';

  // the page's own confirm() / alert(): resolves true only for the `yes` button.
  // `danger` starts on Cancel and colours the button; no `no` makes it a notice.
  // Calls wait their turn, so several notices in a row show one after another.
  let askTurn = Promise.resolve();
  function ask(title, { text = '', yes = 'OK', no = 'Cancel', danger = false } = {}) {
    const dlg = document.getElementById('ask');
    const show = () => new Promise(done => {
      const yesBtn = dlg.querySelector('.ask-yes'), noBtn = dlg.querySelector('.ask-no');
      dlg.querySelector('.ask-title').textContent = title;
      const p = dlg.querySelector('.ask-text');
      p.textContent = text;
      p.hidden = !text;
      yesBtn.textContent = yes;
      noBtn.textContent = no || '';
      noBtn.hidden = !no;
      dlg.classList.toggle('danger', danger);
      dlg.returnValue = '';
      dlg.addEventListener('close', () => done(dlg.returnValue === 'yes'), { once: true });
      dlg.showModal();
      (danger && no ? noBtn : yesBtn).focus();
    });
    return (askTurn = askTurn.then(show));
  }
  {
    const dlg = document.getElementById('ask');
    // to the page underneath, nothing happened: no shortcuts, no outside clicks
    for (const ev of ['keydown', 'pointerdown', 'mousedown', 'click', 'contextmenu']) {
      dlg.addEventListener(ev, e => e.stopPropagation());
    }
    // a held Enter must not answer the question it has just opened
    dlg.addEventListener('keydown', e => { if (e.repeat && e.key === 'Enter') e.preventDefault(); });
    // the dialog itself is only hit on its backdrop; the box covers the rest
    let downOn = null; // selecting text and letting go outside must not close it
    dlg.addEventListener('mousedown', e => { downOn = e.target; });
    dlg.addEventListener('click', e => { if (e.target === dlg && downOn === dlg) dlg.close(); });
  }

  // frozen phase
  function renderPhaseOpts() {
    const cur = loadStored('home:phase') || 'auto';
    for (const b of phaseOpts.children) {
      markOn(b, b.dataset.phase === cur);
    }
  }
  phaseOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-phase]');
    if (!b) return;
    store('home:phase', b.dataset.phase);
    renderPhaseOpts();
    applyDayCycle();
  });
  renderPhaseOpts();
  onKeyChange('home:phase', () => { renderPhaseOpts(); applyDayCycle(); });

  // celestial theme
  const themeOpts = document.getElementById('theme-opts');
  function renderThemeOpts() {
    const cur = activeTheme();
    for (const b of themeOpts.children) {
      markOn(b, b.dataset.theme === cur);
    }
    nameTheme();
  }
  // the swatches have no visible names: the line above them names the theme in
  // use, or the one under the pointer / with keyboard focus
  const themeNow = document.getElementById('theme-now');
  function nameTheme(b) {
    b = b || themeOpts.querySelector('.active');
    themeNow.textContent = !b ? '' : b.classList.contains('opt-new') ? 'New theme…' : b.textContent.trim();
  }
  for (const type of ['pointerover', 'focusin']) {
    themeOpts.addEventListener(type, e => nameTheme(e.target.closest('button')));
  }
  for (const type of ['pointerleave', 'focusout']) themeOpts.addEventListener(type, () => nameTheme());
  themeOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-theme]');
    if (!b) return;
    store('home:theme', b.dataset.theme);
    renderThemeOpts();
    applyDayCycle();
    // the Image theme has nothing to read yet: ask for a picture
    if (b.dataset.theme === 'image' && !hasWallpaper) setWallModal(true);
  });
  renderThemeOpts();

  // style (shapes + type), independent of the colors above
  const styleOpts = document.getElementById('style-opts');
  function renderStyleOpts() {
    const cur = activeStyle();
    for (const b of styleOpts.children) markOn(b, b.dataset.style === cur);
  }
  styleOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-style]');
    if (!b) return;
    store('home:style', b.dataset.style);
    applyStyle();
  });
  function applyStyle() {
    const style = activeStyle();
    document.body.dataset.style = style;
    bgApi.setStyle(style); // the canvas background re-skins too
    renderStyleOpts();
  }
  renderStyleOpts();
  onKeyChange('home:style', applyStyle);

  // frame color, for whichever style is on
  const frameOpts = document.getElementById('frame-opts');
  function renderFrameOpts() {
    const cur = activeFrame();
    for (const b of frameOpts.children) markOn(b, b.dataset.frame === cur);
  }
  frameOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-frame]');
    if (!b) return;
    store('home:frame', b.dataset.frame);
    applyFrame();
    renderFrameOpts();
  });
  renderFrameOpts();
  onKeyChange('home:frame', () => { applyFrame(); renderFrameOpts(); });

  // custom themes: a button per saved theme in the theme row, "+ New" to make
  // one, and an editor that shows while one of them is active
  const customEditor = document.getElementById('custom-editor');
  const cuName = document.getElementById('cu-name');
  const cuOwn = document.getElementById('cu-own');
  const cuInputs = [...customEditor.querySelectorAll('input[data-cu]')];
  const activeCustom = () => {
    const key = activeTheme();
    return key.startsWith('c-') ? loadCustomThemes().find(t => 'c-' + t.id === key) : null;
  };
  const swatchOf = c => `linear-gradient(135deg, ${c.accent} 50%, ${c.accent2} 50%)`;
  function renderCustomButtons() {
    for (const b of themeOpts.querySelectorAll('.cu-btn')) b.remove();
    const before = themeOpts.querySelector('[data-theme="image"]');
    for (const t of loadCustomThemes()) {
      const c = { ...CUSTOM_BASE, ...t };
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cu-btn';
      b.dataset.theme = 'c-' + t.id;
      b.title = 'Your theme';
      const sw = document.createElement('i');
      sw.className = 'sw';
      sw.style.setProperty('--sw', swatchOf(c));
      const name = document.createElement('span');
      name.className = 'sr-only';
      name.textContent = c.name || 'Untitled';
      b.append(sw, name);
      themeOpts.insertBefore(b, before);
    }
    renderThemeOpts();
  }
  function renderCustomEditor() {
    const t = activeCustom();
    customEditor.hidden = !t;
    if (!t) return;
    const c = { ...CUSTOM_BASE, ...t };
    if (document.activeElement !== cuName) cuName.value = c.name;
    for (const inp of cuInputs) inp.value = c[inp.dataset.cu];
    cuOwn.checked = !!c.own;
    customEditor.classList.toggle('own', !!c.own);
  }
  // saves a change to the active custom theme and repaints page + canvas;
  // color pickers fire continuously while dragging, so repaint once a frame
  let cuFrame = 0;
  function updateCustom(patch, rebuildButtons) {
    const key = activeTheme();
    const list = loadCustomThemes();
    const t = list.find(x => 'c-' + x.id === key);
    if (!t) return;
    Object.assign(t, patch);
    saveCustomThemes(list);
    if (rebuildButtons) renderCustomButtons();
    else {
      const sw = themeOpts.querySelector(`.cu-btn[data-theme="${key}"] .sw`);
      if (sw) sw.style.setProperty('--sw', swatchOf({ ...CUSTOM_BASE, ...t }));
    }
    customEditor.classList.toggle('own', !!t.own);
    cancelAnimationFrame(cuFrame);
    cuFrame = requestAnimationFrame(() => {
      THEMES[key] = buildCustomTheme({ ...CUSTOM_BASE, ...t });
      applyCustomVars(key);
      bgApi.setTheme(key);
      applyDayCycle();
    });
  }
  function addCustom(from) {
    const list = loadCustomThemes();
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const t = { ...CUSTOM_BASE, ...(from || {}), id };
    t.name = from && from.id ? `${from.name} copy`.slice(0, 20) : `Theme ${list.length + 1}`;
    list.push(t);
    saveCustomThemes(list);
    installCustomThemes();
    store('home:theme', 'c-' + id);
    renderCustomButtons();
    applyDayCycle();
    renderCustomEditor();
    cuName.focus();
    cuName.select();
  }
  // "+ New" starts from the accent that's on screen, so it feels like a fork
  document.getElementById('custom-new').addEventListener('click', () => {
    const cur = activeCustom();
    if (cur) return addCustom(cur);
    const probe = document.createElement('i');
    probe.style.color = 'var(--accent)';
    document.body.appendChild(probe);
    const m = /rgba?\(([^)]+)\)/.exec(getComputedStyle(probe).color);
    probe.remove();
    const accent = m
      ? '#' + m[1].split(/[ ,/]+/).slice(0, 3).map(x => Math.round(+x).toString(16).padStart(2, '0')).join('')
      : CUSTOM_BASE.accent;
    addCustom({ accent });
  });
  document.getElementById('cu-dup').addEventListener('click', () => { const t = activeCustom(); if (t) addCustom(t); });
  document.getElementById('cu-del').addEventListener('click', async () => {
    const t = activeCustom();
    if (!t || !await ask(`Delete the theme “${t.name}”?`, { yes: 'Delete', danger: true })) return;
    saveCustomThemes(loadCustomThemes().filter(x => x.id !== t.id));
    installCustomThemes();
    store('home:theme', 'amochi');
    renderCustomButtons();
    applyDayCycle();
    renderCustomEditor();
  });
  cuName.addEventListener('input', () => updateCustom({ name: cuName.value.trim().slice(0, 20) || 'Untitled' }, true));
  for (const inp of cuInputs) inp.addEventListener('input', () => updateCustom({ [inp.dataset.cu]: inp.value }));
  cuOwn.addEventListener('change', () => updateCustom({ own: cuOwn.checked }));
  themeOpts.addEventListener('click', e => { if (e.target.closest('button[data-theme]')) renderCustomEditor(); });
  renderCustomButtons();
  renderCustomEditor();
  onKeyChange(['home:theme', 'home:customThemes'], () => {
    installCustomThemes();
    renderCustomButtons();
    applyDayCycle();
    // the theme can be the same one with other colors
    applyCustomVars(activeTheme());
    bgApi.setTheme(activeTheme());
    renderCustomEditor();
  });

  // show/hide toggles: planet, stars, input, time, help
  const showOpts = document.getElementById('show-opts');

  function loadShow() {
    try {
      const v = JSON.parse(loadStored('home:show'));
      return v && typeof v === 'object' ? { ...DEFAULT_SHOW, ...v } : { ...DEFAULT_SHOW };
    } catch (e) { return { ...DEFAULT_SHOW }; }
  }

  function applyShow(show) {
    document.body.classList.toggle('no-input', !show.input);
    document.body.classList.toggle('no-time', !show.time);
    document.body.classList.toggle('no-help', !show.help);
    document.body.classList.toggle('no-pulse', !show.pulse);
    document.body.classList.toggle('no-clock', !show.clock);
    document.body.classList.toggle('no-widgets', !show.widgets);
    applyDayCycle(); // also re-renders the greeting
    if (typeof tick === 'function' && clockReady) tick();
  }

  function renderShowOpts() {
    const show = loadShow();
    for (const b of showOpts.children) {
      markOn(b, !!show[b.dataset.show]);
    }
  }

  showOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-show]');
    if (!b) return;
    const show = loadShow();
    show[b.dataset.show] = !show[b.dataset.show];
    store('home:show', JSON.stringify(show));
    applyShow(show);
    renderShowOpts();
  });
  renderShowOpts();
  applyShow(loadShow());
  onKeyChange('home:show', () => { applyShow(loadShow()); renderShowOpts(); });

  // background style
  const bgSelect = document.getElementById('bg-select');
  const VALID_BGS = ['scene', 'aurora', 'grid', 'lamp', 'noise', 'particles', 'retro', 'shooting', 'grain', 'halftone', 'halftone-color', 'dither', 'photo', 'solid', 'dusk', 'overload', 'overload-hell', 'ruins', 'bay', 'blood', 'underpass', 'courbes', 'gravure', 'aquarelle'];
  const PRINT_BGS = ['courbes', 'gravure', 'aquarelle'];
  const WALL_BGS = ['halftone', 'halftone-color', 'dither', 'photo']; // modes that draw the wallpaper
  // Overload can sit on the wallpaper too (Background → Behind)
  const ovBackdrop = () => (loadStored('home:ovBack') === 'photo' ? 'photo' : 'dusk');
  // Ruins can print the wallpaper instead of its temple (Background → Picture)
  const ruinsPicture = () => (loadStored('home:ruinsPic') === 'photo' ? 'photo' : 'ruins');
  // so can Courbes and Gravure, instead of their highlands. Aquarelle always does
  const printPicture = () => (loadStored('home:printPic') === 'photo' ? 'photo' : 'form');
  // and Underpass, instead of its bridge
  const underPicture = () => (loadStored('home:underPic') === 'photo' ? 'photo' : 'place');
  const onOverload = () => currentBg().startsWith('overload');
  const usesWall = () => WALL_BGS.includes(currentBg()) || (onOverload() && ovBackdrop() === 'photo')
    || (currentBg() === 'ruins' && ruinsPicture() === 'photo') || (currentBg() === 'underpass' && underPicture() === 'photo') || currentBg() === 'aquarelle' || (PRINT_BGS.includes(currentBg()) && printPicture() === 'photo');
  function currentBg() {
    const b = loadStored('home:bg');
    return VALID_BGS.includes(b) ? b : 'scene';
  }
  const ovBackOpts = document.getElementById('ov-back-opts');
  function setBackdrop(v) {
    store('home:ovBack', v);
    bgApi.setBackdrop(v);
    renderBgOpts();
  }
  ovBackOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-back]');
    if (!b) return;
    setBackdrop(b.dataset.back);
    if (b.dataset.back === 'photo' && !hasWallpaper) setWallModal(true); // nothing to show yet
  });
  bgApi.setBackdrop(ovBackdrop());
  // what breaks the picture in either Overload can be switched off, for people it
  // could harm: the windows alone are a scene too
  const OV_FX = {
    'ov-glitch-on': { bg: 'overload', name: 'glitch', key: 'home:ovGlitch' },
    'ov-burst-on': { bg: 'overload', name: 'burst', key: 'home:ovBurst' },
    'ov-hell-on': { bg: 'overload-hell', name: 'hell', key: 'home:ovHell' },
  };
  const fxOn = fx => loadStored(fx.key) !== 'off';
  const applyFx = () => bgApi.setOverloadFx(Object.fromEntries(Object.values(OV_FX).map(fx => [fx.name, fxOn(fx)])));
  function fxOff() { // all of this background's effects
    for (const fx of Object.values(OV_FX)) if (fx.bg === currentBg()) store(fx.key, 'off');
    applyFx();
    renderBgOpts();
  }
  for (const [id, fx] of Object.entries(OV_FX)) document.getElementById(id).addEventListener('change', e => {
    store(fx.key, e.target.checked ? 'on' : 'off');
    applyFx();
    askOverload(); // turning one on may need the full warning
  });
  applyFx();
  // both Overloads end each round on a quiet note, unless told never to stop
  const ovEndOpts = document.getElementById('ov-end-opts');
  const ovEnd = () => (loadStored('home:ovEnd') === 'never' ? 'never' : 'note');
  ovEndOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-end]');
    if (!b) return;
    store('home:ovEnd', b.dataset.end);
    bgApi.setEndless(b.dataset.end === 'never');
    renderBgOpts();
  });
  bgApi.setEndless(ovEnd() === 'never');
  const ruinsPicOpts = document.getElementById('ruins-pic-opts');
  function setRuinsPic(v) {
    store('home:ruinsPic', v);
    bgApi.setRuinsPic(v);
    renderBgOpts();
  }
  ruinsPicOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-pic]');
    if (!b) return;
    setRuinsPic(b.dataset.pic);
    if (b.dataset.pic === 'photo' && !hasWallpaper) setWallModal(true); // nothing to show yet
  });
  bgApi.setRuinsPic(ruinsPicture());
  // Bay keeps its own time-of-day colours unless told to take the theme's
  const bayInkOpts = document.getElementById('bay-ink-opts');
  const bayInk = () => (loadStored('home:bayInk') === 'theme' ? 'theme' : 'day');
  bayInkOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-ink]');
    if (!b) return;
    store('home:bayInk', b.dataset.ink);
    bgApi.setBayInk(b.dataset.ink);
    renderBgOpts();
  });
  bgApi.setBayInk(bayInk());
  // Blood is red unless told to take the theme's colour
  const bloodInkOpts = document.getElementById('blood-ink-opts');
  const bloodInk = () => (loadStored('home:bloodInk') === 'theme' ? 'theme' : 'blood');
  bloodInkOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-ink]');
    if (!b) return;
    store('home:bloodInk', b.dataset.ink);
    bgApi.setBloodInk(b.dataset.ink);
    renderBgOpts();
  });
  bgApi.setBloodInk(bloodInk());
  // Underpass is red and teal unless told to take the theme's tint
  const underInkOpts = document.getElementById('under-ink-opts');
  const underInk = () => (loadStored('home:underInk') === 'theme' ? 'theme' : 'own');
  underInkOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-ink]');
    if (!b) return;
    store('home:underInk', b.dataset.ink);
    bgApi.setUnderInk(b.dataset.ink);
    renderBgOpts();
  });
  bgApi.setUnderInk(underInk());
  const underPicOpts = document.getElementById('under-pic-opts');
  underPicOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-pic]');
    if (!b) return;
    store('home:underPic', b.dataset.pic);
    bgApi.setUnderPic(b.dataset.pic);
    renderBgOpts();
    if (b.dataset.pic === 'photo' && !hasWallpaper) setWallModal(true); // nothing to show yet
  });
  bgApi.setUnderPic(underPicture());
  // the prints keep their own ink and paper unless told to take the theme's
  const printInkOpts = document.getElementById('print-ink-opts');
  const printInk = () => (loadStored('home:printInk') === 'theme' ? 'theme' : 'own');
  printInkOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-ink]');
    if (!b) return;
    store('home:printInk', b.dataset.ink);
    bgApi.setPrintInk(b.dataset.ink);
    renderBgOpts();
  });
  bgApi.setPrintInk(printInk());
  const printPicOpts = document.getElementById('print-pic-opts');
  printPicOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-pic]');
    if (!b) return;
    store('home:printPic', b.dataset.pic);
    bgApi.setPrintPic(b.dataset.pic);
    renderBgOpts();
    if (b.dataset.pic === 'photo' && !hasWallpaper) setWallModal(true); // nothing to show yet
  });
  bgApi.setPrintPic(printPicture());
  function renderBgOpts() {
    const cur = currentBg();
    bgSelect.value = cur;
    // only show the knobs that do something in the current mode
    document.getElementById('wall-row').hidden = !usesWall();
    document.getElementById('dots-row').hidden = !cur.startsWith('halftone');
    document.getElementById('solid-row').hidden = cur !== 'solid';
    const wallKnobs = usesWall();
    document.getElementById('ov-back-row').hidden = !onOverload();
    for (const b of ovBackOpts.children) markOn(b, b.dataset.back === ovBackdrop());
    document.getElementById('ov-end-row').hidden = !onOverload();
    for (const [id, fx] of Object.entries(OV_FX)) {
      document.getElementById(id).checked = fxOn(fx);
      document.getElementById(id).closest('label').hidden = fx.bg !== cur;
    }
    for (const b of ovEndOpts.children) markOn(b, b.dataset.end === ovEnd());
    document.getElementById('ruins-pic-row').hidden = cur !== 'ruins';
    for (const b of ruinsPicOpts.children) markOn(b, b.dataset.pic === ruinsPicture());
    document.getElementById('bay-ink-row').hidden = cur !== 'bay';
    for (const b of bayInkOpts.children) markOn(b, b.dataset.ink === bayInk());
    document.getElementById('blood-ink-row').hidden = cur !== 'blood';
    for (const b of bloodInkOpts.children) markOn(b, b.dataset.ink === bloodInk());
    document.getElementById('under-pic-row').hidden = cur !== 'underpass';
    for (const b of underPicOpts.children) markOn(b, b.dataset.pic === underPicture());
    document.getElementById('under-ink-row').hidden = cur !== 'underpass';
    for (const b of underInkOpts.children) markOn(b, b.dataset.ink === underInk());
    document.getElementById('print-ink-row').hidden = !PRINT_BGS.includes(cur);
    for (const b of printInkOpts.children) markOn(b, b.dataset.ink === printInk());
    printInkOpts.firstElementChild.textContent = cur === 'aquarelle' ? 'Its own colours' : 'Ink on paper';
    document.getElementById('print-pic-row').hidden = !PRINT_BGS.includes(cur) || cur === 'aquarelle';
    for (const b of printPicOpts.children) markOn(b, b.dataset.pic === printPicture());
    document.getElementById('bg-blur-row').hidden = !wallKnobs;
    document.getElementById('bg-bright-row').hidden = !wallKnobs;
  }
  function setBg(mode) {
    store('home:bg', mode);
    bgApi.setMode(mode);
    renderBgOpts();
    askOverload();
    dispatchEvent(new Event('bgchange'));
  }

  // Overload asks before it runs. The answer is kept outside the 'home:' keys
  // on purpose: a synced, imported or shared setup must ask on each device.
  const ovKey = () => (currentBg() === 'overload-hell' ? 'overload-hell:ok' : 'overload:ok3'); // 3: it got harsher, so it asks again
  function ovSaid(v) {
    try { if (v) localStorage.setItem(ovKey(), v); return localStorage.getItem(ovKey()); } catch (e) { return v || null; }
  }
  let ovAsked = ''; // which of the two the open warning is about
  // '1': everything · 'calm': only without effects, so an effect that is on asks again
  function ovAllowed() {
    const said = ovSaid();
    return said === '1' || (said === 'calm' && !Object.values(OV_FX).some(fx => fx.bg === currentBg() && fxOn(fx)));
  }
  function askOverload() {
    if (!onOverload()) return;
    const ok = ovAllowed();
    bgApi.setOverload(ok); // a yes to one is not a yes to the other
    if (ok) return;
    const dlg = document.getElementById('ov-warn');
    for (const el of dlg.querySelectorAll('[data-for]')) el.hidden = el.dataset.for !== currentBg();
    ovAsked = currentBg();
    if (!dlg.open) dlg.showModal();
  }
  {
    const dlg = document.getElementById('ov-warn');
    dlg.addEventListener('keydown', e => e.stopPropagation()); // no page shortcuts behind it
    dlg.addEventListener('close', () => {
      // the answer is only good for the scene it was asked about
      if (ovAsked !== currentBg()) { dlg.returnValue = ''; return askOverload(); }
      const back = ovSaid() === 'calm'; // it already ran without effects: a no goes back to that
      if (dlg.returnValue === 'run') {
        ovSaid('1');
        bgApi.setOverload(true);
      } else if (dlg.returnValue === 'calm' || back) {
        fxOff();
        ovSaid('calm');
        bgApi.setOverload(true);
      } else setBg('dusk'); // Don't run, × and Esc
      dlg.returnValue = '';
    });
  }
  bgSelect.addEventListener('change', () => setBg(bgSelect.value));
  renderBgOpts();
  // Changed in another tab. That tab asks about Overload; this one holds it
  // back until the answer is in, and drops a question that got answered there.
  onKeyChange(['home:bg', 'home:ovBack', 'home:ovEnd', 'home:ruinsPic', 'home:bayInk', 'home:bloodInk', 'home:underInk', 'home:underPic', 'home:printInk', 'home:printPic',
    ...Object.values(OV_FX).map(fx => fx.key), 'overload:ok3', 'overload-hell:ok'], () => {
    const ok = !onOverload() || ovAllowed();
    bgApi.setOverload(onOverload() && ok);
    applyFx();
    bgApi.setBackdrop(ovBackdrop());
    bgApi.setEndless(ovEnd() === 'never');
    bgApi.setRuinsPic(ruinsPicture());
    bgApi.setBayInk(bayInk());
    bgApi.setBloodInk(bloodInk());
    bgApi.setUnderInk(underInk());
    bgApi.setUnderPic(underPicture());
    bgApi.setPrintInk(printInk());
    bgApi.setPrintPic(printPicture());
    bgApi.setMode(currentBg());
    renderBgOpts();
    const dlg = document.getElementById('ov-warn');
    if (ok && dlg.open) { ovAsked = ''; dlg.close(); } // '' = not an answer
    dispatchEvent(new Event('bgchange'));
  });

  // background look: follow the UI style, or pin one style's rendering
  const bgLookSel = document.getElementById('bg-look');
  const renderBgLook = () => {
    bgLookSel.value = loadStored('home:bgLook') || 'auto';
    if (!bgLookSel.value) bgLookSel.value = 'auto';
  };
  renderBgLook();
  onKeyChange('home:bgLook', () => { renderBgLook(); bgApi.setStyle(activeStyle()); });
  bgLookSel.addEventListener('change', () => {
    store('home:bgLook', bgLookSel.value);
    bgApi.setStyle(activeStyle());
  });
  bgApi.setMode(currentBg());
  askOverload();

  // everything that moves by itself: background, weather, video, search hints
  bindSwitch('anim-on', 'home:anim', on => {
    if (stillness.off === on) stillness.setOff(!on);
    document.body.classList.toggle('still', !on);
  });

  // pointer glow / click ripples
  bindSwitch('motion-on', 'home:motion', on => bgApi.setPointer(on));
  // rain, snow and light land on the search box, pill and widgets
  bindSwitch('touch-on', 'home:touch', on => bgApi.setTouch(on));
  /* What the computer plays moves the background. Not a stored setting: the
     browser asks what to share each time it starts, so the switch shows whether
     sound is coming in right now, in every tab. */
  const musicSwitch = document.getElementById('music-on');
  const musicNote = document.getElementById('music-note');
  const MUSIC_WHY = {
    silent: 'No sound was shared. Try again, pick Entire screen and turn on “Also share system audio”.',
    failed: 'This browser can’t share the computer’s sound.',
  };
  const musicHint = musicNote.textContent;
  const music = Music.connect(({ on, why }) => {
    musicSwitch.checked = on;
    musicNote.textContent = (on ? 'Listening. Overload is the one to try.' : MUSIC_WHY[why]) || musicHint;
    bgApi.setMusic(on || music.levels.bands.some(v => v > 0) ? music : null);
    if (settingsEl.contains(musicSwitch)) sumGroups();
  });
  musicSwitch.addEventListener('change', () => {
    if (musicSwitch.checked) music.start(); else music.stop();
  });
  // a click on empty background sends a ripple through the scene
  document.querySelector('.page').addEventListener('pointerdown', e => {
    if (e.target.closest('.center-wrap')) return;
    bgApi.ripple(e.clientX, e.clientY);
  });

  // wallpaper for the halftone/photo backgrounds (stored locally in IndexedDB)
  const wallOpenBtn = document.getElementById('wall-open');
  const wallClearBtn = document.getElementById('wall-clear');
  const wallClearModalBtn = document.getElementById('wall-clear-modal');
  const wallBrowse = document.getElementById('wall-browse');
  const wallInput = document.getElementById('wall-input');
  const wallModal = document.getElementById('wall-modal');
  const wallDrop = document.getElementById('wall-drop');
  const wallUrl = document.getElementById('wall-url');

  function idbOpen() {
    return new Promise((res, rej) => {
      const req = indexedDB.open('homepage', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('kv');
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
  }
  async function idbSet(key, val) {
    const db = await idbOpen();
    return new Promise((res, rej) => {
      const tx = db.transaction('kv', 'readwrite');
      if (val === null) tx.objectStore('kv').delete(key);
      else tx.objectStore('kv').put(val, key);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }
  async function idbGet(key) {
    const db = await idbOpen();
    return new Promise((res, rej) => {
      const tx = db.transaction('kv', 'readonly');
      const req = tx.objectStore('kv').get(key);
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
  }

  // a stored video (data:video/…) or a pasted link to a video file
  function isVideoSrc(src) {
    return typeof src === 'string' &&
      (src.startsWith('data:video/') || /^https?:\/\/[^?#]+\.(mp4|webm|ogv|ogg|mov|m4v)([?#]|$)/i.test(src));
  }

  // cheap identity for a wallpaper source (data: URLs are megabytes long)
  function wallKey(src) {
    return typeof src === 'string' ? `${src.length}:${src.slice(0, 48)}…${src.slice(-48)}` : '';
  }

  /* fast first paint: the wallpaper the NEXT new tab will show is prepared
     ahead of time — already cover-fitted to the screen, encoded as a small
     WebP, with its Image-theme colors — and kept under one IndexedDB key.
     A new tab reads just that (not the whole multi-MB list), decodes it off
     the main thread and paints it; the full list loads afterwards. With
     several wallpapers the next pick is made in advance, so shuffling never
     needs a visible second swap. */
  const READY_KEY = 'wallReady';
  let readyTimer = 0;
  function scheduleReady() {
    clearTimeout(readyTimer);
    // after the page settles, so preparing never competes with first paint
    readyTimer = setTimeout(() => {
      const run = () => prepareReady().catch(() => { });
      'requestIdleCallback' in window ? requestIdleCallback(run, { timeout: 4000 }) : run();
    }, 1500);
  }
  function readyTargetSize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    let w = Math.round(Math.max(screen.width, innerWidth) * dpr);
    let h = Math.round(Math.max(screen.height, innerHeight) * dpr);
    const k = Math.min(1, 3840 / Math.max(w, h)); // 4K is plenty for a background
    return { w: Math.round(w * k), h: Math.round(h * k) };
  }
  // a decoded still of any wallpaper source (videos give their first frame)
  function loadStill(src) {
    return new Promise(resolve => {
      if (isVideoSrc(src)) {
        const v = document.createElement('video');
        v.muted = true; v.playsInline = true; v.preload = 'auto';
        if (!src.startsWith('data:')) v.crossOrigin = 'anonymous';
        v.onloadeddata = () => resolve(v);
        v.onerror = () => resolve(null);
        v.src = src;
        return;
      }
      const img = new Image();
      if (!src.startsWith('data:')) img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }
  async function prepareReady() {
    if (!walls.length) return;
    // which wallpaper will the next tab show? a schedule rule, else (with
    // shuffle) a random one other than the current, else the current one
    const r = activeRule();
    const i = r ? r.i : walls.length > 1 ? pickRandomWall() : 0;
    const src = walls[i];
    if (!src) return;
    const key = wallKey(src);
    const size = readyTargetSize();
    // prepared stills are kept per wallpaper ('wallStill:<key>'), so each
    // image is processed once; the pointer just says which one is next
    const ptr = (await idbGet(READY_KEY).catch(() => null)) || {};
    const live = new Set(walls.map(wallKey));
    const kept = (ptr.keys || []).filter(k => live.has(k));
    for (const k of ptr.keys || []) if (!live.has(k)) await idbSet('wallStill:' + k, null).catch(() => { });
    const have = kept.includes(key) ? await idbGet('wallStill:' + key).catch(() => null) : null;
    const point = theme => {
      if (theme && i !== wallShown) { // the next tab paints this one first: cache its colors
        store('home:imgtheme', JSON.stringify(theme));
        store('home:imgthemeKey', key);
      }
      return idbSet(READY_KEY, { key, i, count: walls.length, keys: kept.includes(key) ? kept : [...kept, key] });
    };
    if (have && have.w >= size.w * 0.9 && have.h >= size.h * 0.9) return point(have.theme); // nothing to process
    const still = await loadStill(src);
    if (!still) return;
    const sw = still.videoWidth || still.naturalWidth || still.width;
    const sh = still.videoHeight || still.naturalHeight || still.height;
    if (!sw || !sh) return;
    const c = document.createElement('canvas');
    c.width = size.w;
    c.height = size.h;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    const s = Math.max(size.w / sw, size.h / sh);
    g.drawImage(still, (size.w - sw * s) / 2, (size.h - sh * s) / 2, sw * s, sh * s);
    let blob = null;
    try { blob = await new Promise(res => c.toBlob(res, 'image/webp', 0.9)); } catch (e) { return; } // CORS-tainted
    if (!blob) return;
    let theme = null;
    try { const p = extractImagePalette(still); if (p) theme = buildImageTheme(p); } catch (e) { }
    if (isVideoSrc(src)) { still.removeAttribute('src'); still.load(); }
    await idbSet('wallStill:' + key, { blob, w: size.w, h: size.h, theme });
    await point(theme);
  }
  // drop every prepared still (Clear all)
  async function clearReady() {
    const ptr = await idbGet(READY_KEY).catch(() => null);
    for (const k of (ptr && ptr.keys) || []) await idbSet('wallStill:' + k, null).catch(() => { });
    await idbSet(READY_KEY, null).catch(() => { });
  }

  // resolves true once the image is decoded and handed to the background
  function applyWallpaper(src) {
    if (!src) { bgApi.setWallpaper(null); return Promise.resolve(false); }
    // video wallpapers play muted & looped in the Photo background
    if (isVideoSrc(src)) {
      const load = cors => new Promise(resolve => {
        const v = document.createElement('video');
        v.muted = true; v.loop = true; v.playsInline = true;
        // remote videos: ask for CORS first so the frame can be sampled for the
        // Image theme / dither / halftone; retry without it if the host refuses
        if (cors) v.crossOrigin = 'anonymous';
        v.onloadeddata = () => {
          bgApi.setWallpaper(v);
          hasWallpaper = true;
          const c = document.createElement('canvas');
          c.width = 320;
          c.height = Math.max(1, Math.round(320 * v.videoHeight / v.videoWidth));
          c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
          try { wallColors(c, wallKey(src)); } catch (e) { /* tainted frame: keep the current theme */ }
          resolve(true); // playback is started/paused by the background per mode
        };
        v.onerror = () => {
          v.removeAttribute('src'); v.load();
          resolve(cors ? load(false) : false);
        };
        v.src = src;
      });
      return load(!src.startsWith('data:'));
    }
    return new Promise(resolve => {
      const img = new Image();
      if (!src.startsWith('data:')) img.crossOrigin = 'anonymous';
      img.onload = () => {
        bgApi.setWallpaper(img);
        hasWallpaper = true;
        wallColors(img, wallKey(src));
        resolve(true);
      };
      img.onerror = () => resolve(false);
      img.src = src;
    });
  }

  // up to WALL_MAX wallpapers live in IndexedDB as a list of image sources;
  // every page load shows one of them at random (never the same one twice in
  // a row when there's a choice), so a new tab feels a little different
  const WALL_MAX = 5;
  const VIDEO_MAX_BYTES = 40 * 1048576;
  const wallStrip = document.getElementById('wall-strip');
  const wallCount = document.getElementById('wall-count');
  let walls = [];      // image sources (data: URLs or http(s) URLs)
  let wallShown = -1;  // index of the one on screen
  let wallChangedAt = Date.now(); // when the shown one last changed (for the timer)

  /* crossfade: freeze the current frame in an overlay canvas, swap the
     wallpaper underneath, then fade the frozen frame out */
  const bgCanvas = document.getElementById('bg');
  function snapshotBg() {
    if (!bgCanvas.width || stillness.on) return null;
    document.querySelectorAll('.bg-fade').forEach(el => el.remove());
    const c = document.createElement('canvas');
    c.className = 'bg-fade';
    c.setAttribute('aria-hidden', 'true');
    c.width = bgCanvas.width;
    c.height = bgCanvas.height;
    try { c.getContext('2d').drawImage(bgCanvas, 0, 0); } catch (e) { return null; }
    bgCanvas.after(c);
    return c;
  }
  function releaseFade(c) {
    c.getBoundingClientRect(); // flush layout so the opacity change transitions
    c.classList.add('out');
    c.addEventListener('transitionend', () => c.remove(), { once: true });
    setTimeout(() => c.remove(), 3000); // in case transitionend never fires
  }

  /* timed rotation: 0 = only a new tab picks a new one */
  const ROTATE_OPTS = [0, 1, 5, 15, 60]; // minutes
  function rotateMins() {
    const m = parseInt(loadStored('home:wallRotate'), 10);
    return ROTATE_OPTS.includes(m) ? m : 0;
  }

  /* schedule rules: "from HH:MM show image #n", repeating daily. The rule in
     force is the latest one at or before now (before the first rule of the
     day, last night's final rule still holds). Rules beat the random pick
     and the timer; a manual pick sticks until the next rule kicks in. */
  function loadRules() {
    try {
      const r = JSON.parse(loadStored('home:wallRules'));
      return Array.isArray(r) ? r.filter(x => x && /^\d\d:\d\d$/.test(x.t) && Number.isInteger(x.i) && x.i >= 0) : [];
    } catch (e) { return []; }
  }
  let rules = loadRules();
  function saveRules() { store('home:wallRules', JSON.stringify(rules)); }
  const toMin = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  function activeRule(now = new Date(), count = walls.length) {
    const valid = rules.filter(r => r.i < count).sort((a, b) => toMin(a.t) - toMin(b.t));
    if (!valid.length) return null;
    const m = now.getHours() * 60 + now.getMinutes();
    let cur = valid[valid.length - 1];
    for (const r of valid) if (toMin(r.t) <= m) cur = r;
    return cur;
  }
  const ruleKey = r => (r ? `${r.t}>${r.i}` : null);
  let ruleApplied = null;

  function wallTick() {
    if (!walls.length || document.hidden) return;
    const r = activeRule();
    if (r) {
      const k = ruleKey(r);
      if (k !== ruleApplied) {
        ruleApplied = k;
        if (r.i !== wallShown) showWall(r.i, true);
      }
      return;
    }
    ruleApplied = null;
    const mins = rotateMins();
    if (mins && walls.length > 1 && Date.now() - wallChangedAt >= mins * 60000) showWall(pickRandomWall(), true);
  }
  setInterval(wallTick, 15000);
  document.addEventListener('visibilitychange', wallTick);

  function persistWalls() {
    return idbSet('wallpapers', walls.length ? walls.slice() : null).catch(() => { });
  }

  /* the pictures are in IndexedDB, which has no change event: tell the other
     open tabs by hand. `show` is the key of a wallpaper they should switch to;
     without it each keeps its own, as long as it still exists. */
  const wallChan = 'BroadcastChannel' in window ? new BroadcastChannel('home:walls') : null;
  function tellWalls(show = '') { if (wallChan) wallChan.postMessage({ show }); }
  let wallNews = 0;
  if (wallChan) wallChan.onmessage = async ({ data }) => {
    const turn = ++wallNews;
    let list;
    try { list = await idbGet('wallpapers'); } catch (e) { return; }
    if (turn !== wallNews) return; // newer news is on its way
    const had = wallShown >= 0 ? walls[wallShown] : null;
    walls = Array.isArray(list) ? list.slice(0, WALL_MAX) : [];
    rules = loadRules();
    if (!walls.length) { dropWallpaper(); return; }
    let i = data.show ? walls.findIndex(src => wallKey(src) === data.show) : -1;
    if (i < 0) i = Math.max(0, walls.indexOf(had));
    if (walls[i] !== had) { showWall(i, true); return; }
    wallShown = i;
    renderWallStrip();
  };

  function pickRandomWall() {
    if (!walls.length) return -1;
    if (walls.length === 1) return 0;
    const last = parseInt(loadStored('home:wallLast'), 10);
    let i;
    do { i = Math.floor(Math.random() * walls.length); } while (i === last);
    return i;
  }

  // fade only when the change would be visible (a wallpaper mode, one already up)
  async function showWall(i, fade) {
    wallShown = i;
    wallChangedAt = Date.now();
    store('home:wallLast', String(i));
    renderWallStrip();
    const shot = fade && hasWallpaper && usesWall() ? snapshotBg() : null;
    const ok = await applyWallpaper(walls[i]);
    if (shot) releaseFade(shot);
    scheduleReady();
    return ok;
  }

  // chosen by hand: the other open tabs show it too
  async function pickWall(i) {
    const key = wallKey(walls[i]);
    await showWall(i, true);
    tellWalls(key);
  }

  // video thumbnails are reused across re-renders (the strip is rebuilt on every
  // wallpaper change, and re-parsing a multi-MB data: URL each time is wasteful)
  const videoThumbs = new Map();
  function videoThumb(src) {
    let vid = videoThumbs.get(src);
    if (!vid) {
      vid = document.createElement('video');
      vid.muted = true; vid.playsInline = true; vid.preload = 'metadata';
      vid.src = src;
      videoThumbs.set(src, vid);
    }
    return vid;
  }

  function renderWallStrip() {
    wallStrip.textContent = '';
    for (const [src, vid] of videoThumbs) {
      if (!walls.includes(src)) { vid.removeAttribute('src'); vid.load(); videoThumbs.delete(src); }
    }
    walls.forEach((src, i) => {
      const cell = document.createElement('div');
      cell.className = 'wall-thumb' + (i === wallShown ? ' active' : '');
      const pick = document.createElement('button');
      pick.type = 'button';
      pick.className = 'wall-thumb-pick';
      pick.title = 'Show this one now';
      pick.setAttribute('aria-label', `Show wallpaper ${i + 1}`);
      if (isVideoSrc(src)) {
        pick.appendChild(videoThumb(src));
      } else {
        pick.style.backgroundImage = `url("${src.replace(/"/g, '%22')}")`;
      }
      pick.addEventListener('click', () => pickWall(i));
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'wall-thumb-del';
      del.textContent = '×';
      del.title = 'Remove';
      del.setAttribute('aria-label', `Remove wallpaper ${i + 1}`);
      del.addEventListener('click', () => removeWall(i));
      const num = document.createElement('span');
      num.className = 'wall-thumb-num';
      num.textContent = i + 1;
      cell.append(pick, num, del);
      wallStrip.appendChild(cell);
    });
    wallStrip.hidden = !walls.length;
    wallCount.textContent = walls.length
      ? `${walls.length} / ${WALL_MAX} · a random one shows on each new tab`
      : `add up to ${WALL_MAX} — a random one shows on each new tab`;
    const full = walls.length >= WALL_MAX;
    wallDrop.classList.toggle('full', full);
    wallBrowse.disabled = full;
    document.getElementById('wall-url-load').disabled = full;
    renderWallSched();
  }

  // ---- "Change" timer + schedule rules UI ----
  const wallSched = document.getElementById('wall-sched');
  const wallRotate = document.getElementById('wall-rotate');
  const wallRuleList = document.getElementById('wall-rule-list');
  const wallSchedHint = document.getElementById('wall-sched-hint');

  function renderWallSched() {
    wallSched.hidden = walls.length < 2;
    const mins = rotateMins();
    for (const b of wallRotate.children) markOn(b, +b.dataset.min === mins);
    const live = activeRule();
    wallRuleList.textContent = '';
    rules.forEach((r, k) => {
      const row = document.createElement('div');
      row.className = 'wall-rule' + (live === r ? ' live' : '') + (r.i >= walls.length ? ' broken' : '');
      const from = document.createElement('span');
      from.textContent = 'from';
      const time = timePicker(r.t, v => { r.t = v; rulesChanged(); });
      time.dataset.focus = `t${k}`;
      const show = document.createElement('span');
      show.textContent = 'show';
      const sel = wallPicker(r.i, v => { r.i = v; rulesChanged(); });
      sel.dataset.focus = `i${k}`;
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'mod-icon-btn';
      del.textContent = '×';
      del.setAttribute('aria-label', 'Remove rule');
      del.addEventListener('click', () => { rules.splice(k, 1); rulesChanged(); });
      row.append(from, time, show, sel, del);
      wallRuleList.appendChild(row);
    });
    wallSchedHint.textContent = rules.length
      ? 'Repeats daily. Rules win over the random pick and the timer.'
      : 'e.g. from 18:00 show #3 — repeats every day.';
    wallRotate.classList.toggle('muted', rules.length > 0);
  }

  /* ---- custom pickers: a chip that opens a small popover inside the
     dialog, instead of the browser's native time/select controls ---- */
  const wallBox = wallModal.querySelector('.wall-box');
  let pop = null;
  let popAnchor = null;
  let popOnClose = null;
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (tag === 'button') n.type = 'button';
    return n;
  }
  // closes the open popover; refocus puts focus back on its chip (found again
  // by data-focus, since committing a change re-renders the rule rows)
  function closePop(refocus = true) {
    if (!pop) return false;
    const anchor = popAnchor, done = popOnClose;
    pop.remove();
    pop = popAnchor = popOnClose = null;
    anchor.setAttribute('aria-expanded', 'false');
    const key = anchor.dataset.focus;
    if (done) done();
    if (refocus) {
      const again = key && wallBox.querySelector(`[data-focus="${key}"]`);
      (again || anchor).focus();
    }
    return true;
  }
  function openPop(anchor, label, fill) {
    const same = popAnchor === anchor;
    closePop(false);
    if (same) return;
    pop = el('div', 'wall-pop');
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', label);
    popOnClose = fill(pop) || null;
    wallBox.appendChild(pop);
    const b = wallBox.getBoundingClientRect(), a = anchor.getBoundingClientRect();
    let top = a.bottom - b.top + 6;
    if (a.bottom + pop.offsetHeight + 12 > innerHeight) top = a.top - b.top - pop.offsetHeight - 6;
    pop.style.top = `${Math.max(8, top)}px`;
    pop.style.left = `${Math.max(8, Math.min(a.left - b.left, b.width - pop.offsetWidth - 8))}px`;
    popAnchor = anchor;
    anchor.setAttribute('aria-expanded', 'true');
    (pop.querySelector('.sel') || pop.querySelector('button')).focus();
  }
  document.addEventListener('pointerdown', e => {
    if (pop && !pop.contains(e.target) && !popAnchor.contains(e.target)) closePop(false);
  });
  // arrow keys move between the cells of a popover grid
  function gridKeys(grid, cols) {
    grid.addEventListener('keydown', e => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key];
      if (!step) return;
      const cells = [...grid.children];
      const i = cells.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      const next = cells[Math.max(0, Math.min(cells.length - 1, i + step))];
      next.focus();
    });
  }

  const pad2 = n => String(n).padStart(2, '0');
  // hour grid (00–23) + minute grid (5-minute steps); picking a minute
  // commits and closes, picking only an hour commits when the popover closes
  function timePicker(value, onChange) {
    const btn = el('button', 'wall-pick wall-time', value);
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', `Start time ${value}`);
    btn.addEventListener('click', () => openPop(btn, 'Pick a time', p => {
      let h = +value.slice(0, 2), m = +value.slice(3, 5);
      const hg = el('div', 'pop-grid hours'), mg = el('div', 'pop-grid mins');
      const mark = () => {
        [...hg.children].forEach(c => markOn(c, +c.dataset.v === h, 'sel'));
        [...mg.children].forEach(c => markOn(c, +c.dataset.v === m, 'sel'));
        btn.textContent = `${pad2(h)}:${pad2(m)}`;
      };
      for (let i = 0; i < 24; i++) {
        const c = el('button', null, pad2(i));
        c.dataset.v = i;
        c.addEventListener('click', () => { h = i; mark(); mg.querySelector('.sel, button').focus(); });
        hg.appendChild(c);
      }
      for (let i = 0; i < 60; i += 5) {
        const c = el('button', null, `:${pad2(i)}`);
        c.dataset.v = i;
        c.addEventListener('click', () => { m = i; mark(); closePop(); });
        mg.appendChild(c);
      }
      gridKeys(hg, 6);
      gridKeys(mg, 6);
      p.append(el('div', 'pop-label', 'Hour'), hg, el('div', 'pop-label', 'Minute'), mg);
      mark();
      return () => {
        const v = `${pad2(h)}:${pad2(m)}`;
        if (v !== value) onChange(v);
      };
    }));
    return btn;
  }

  // a thumbnail chip that opens a grid of the saved wallpapers
  function wallPicker(index, onChange) {
    const btn = el('button', 'wall-pick wall-img');
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', `Wallpaper #${index + 1}`);
    const sw = el('i', 'pick-sw');
    if (walls[index]) {
      if (isVideoSrc(walls[index])) sw.textContent = '▶';
      else sw.style.backgroundImage = `url("${walls[index].replace(/"/g, '%22')}")`;
    }
    btn.append(sw, el('span', null, `#${index + 1}`));
    btn.addEventListener('click', () => openPop(btn, 'Pick a wallpaper', p => {
      const g = el('div', 'pop-grid walls');
      walls.forEach((src, i) => {
        const c = el('button', i === index ? 'sel' : null);
        c.setAttribute('aria-label', `Wallpaper #${i + 1}`);
        c.setAttribute('aria-pressed', String(i === index));
        if (isVideoSrc(src)) c.appendChild(el('span', null, '▶ ' + (i + 1)));
        else {
          c.style.backgroundImage = `url("${src.replace(/"/g, '%22')}")`;
          c.appendChild(el('span', null, i + 1));
        }
        c.addEventListener('click', () => {
          closePop();
          if (i !== index) onChange(i);
        });
        g.appendChild(c);
      });
      gridKeys(g, 5);
      p.appendChild(g);
    }));
    return btn;
  }

  function rulesChanged() {
    saveRules();
    ruleApplied = null; // re-evaluate right away
    renderWallSched();
    wallTick();
  }

  wallRotate.addEventListener('click', e => {
    const b = e.target.closest('button[data-min]');
    if (!b) return;
    store('home:wallRotate', b.dataset.min);
    wallChangedAt = Date.now();
    renderWallSched();
  });

  onKeyChange(['home:wallRotate', 'home:wallRules'], () => { rules = loadRules(); renderWallSched(); });

  document.getElementById('wall-rule-add').addEventListener('click', () => {
    // default: the hour after the latest rule (or the next full hour)
    const last = rules.length ? Math.max(...rules.map(r => toMin(r.t))) : new Date().getHours() * 60;
    const h = Math.floor(last / 60 + 1) % 24;
    rules.push({ t: `${String(h).padStart(2, '0')}:00`, i: Math.max(0, wallShown) });
    rulesChanged();
  });

  // a new wallpaper on a mode that ignores it would look like nothing
  // happened — hop to Photo so the pick is visible right away
  function showWallpaperMode() {
    if (usesWall()) return;
    if (onOverload()) setBackdrop('photo');
    else setBg('photo');
  }

  async function addWallpaper(src) {
    if (walls.includes(src)) { await showWall(walls.indexOf(src)); tellWalls(wallKey(src)); return true; }
    if (walls.length >= WALL_MAX) return false;
    const ok = await applyWallpaper(src);
    if (!ok) {
      wallUrl.value = '';
      wallUrl.placeholder = "couldn't load that image — try another";
      return false;
    }
    walls.push(src);
    await persistWalls();
    wallShown = walls.length - 1;
    store('home:wallLast', String(wallShown));
    wallUrl.placeholder = 'paste image URL…';
    renderWallStrip();
    showWallpaperMode();
    tellWalls(wallKey(src));
    scheduleReady();
    return true;
  }

  async function removeWall(i) {
    walls.splice(i, 1);
    rules = rules.filter(r => r.i !== i).map(r => (r.i > i ? { t: r.t, i: r.i - 1 } : r));
    saveRules();
    if (!walls.length) { clearWallpaper(); return; }
    await persistWalls();
    tellWalls();
    if (i === wallShown) await showWall(Math.min(i, walls.length - 1));
    else {
      if (i < wallShown) wallShown--;
      store('home:wallLast', String(wallShown));
      renderWallStrip();
      scheduleReady(); // the prepared next one may have been the removed image
    }
  }

  async function clearWallpaper() {
    walls = [];
    wallShown = -1;
    rules = [];
    saveRules();
    try { await idbSet('wallpapers', null); } catch (e) { }
    try { await idbSet('wallpaper', null); } catch (e) { }
    try { await clearReady(); } catch (e) { }
    dropWallpaper();
    tellWalls();
  }
  // nothing left to show
  function dropWallpaper() {
    wallShown = -1;
    bgApi.setWallpaper(null);
    hasWallpaper = false;
    resetImageTheme();
    renderWallStrip();
  }

  // re-sample the wallpaper's colors into the Image theme; a tainted
  // (cross-origin, no CORS) image keeps whatever was there before
  function refreshImageTheme(img, key) {
    const p = extractImagePalette(img);
    if (!p) return;
    const built = buildImageTheme(p);
    setImageTheme(built);
    store('home:imgtheme', JSON.stringify(built));
    store('home:imgthemeKey', key || '');
    if (activeTheme() === 'image') { bgApi.setTheme('image'); applyDayCycle(); }
  }

  // the Image theme for the wallpaper now on screen. Its colors may be cached
  // already, by this page or by another tab
  function wallColors(img, key) {
    if (loadStored('home:imgthemeKey') === key) {
      try {
        const cached = JSON.parse(loadStored('home:imgtheme'));
        if (cached && cached.theme && cached.accent) {
          setImageTheme(cached);
          if (activeTheme() === 'image') { bgApi.setTheme('image'); applyDayCycle(); }
          return;
        }
      } catch (e) { }
    }
    refreshImageTheme(img, key);
  }

  function resetImageTheme() {
    THEMES.image = IMAGE_THEME_DEFAULT;
    try { localStorage.removeItem('home:imgtheme'); localStorage.removeItem('home:imgthemeKey'); } catch (e) { }
    document.body.style.removeProperty('--img-accent');
    document.body.style.removeProperty('--img-accent-2');
    document.body.removeAttribute('data-img-mono');
    const sw = document.getElementById('img-sw');
    if (sw) sw.style.removeProperty('--sw');
    if (activeTheme() === 'image') { bgApi.setTheme('image'); applyDayCycle(); }
  }

  function setWallModal(open) {
    if (!open) closePop(false);
    wallModal.classList.toggle('open', open);
    wallModal.setAttribute('aria-hidden', String(!open));
    if (open) modalOpened(wallModal, document.getElementById('wall-close'));
    else modalClosed(wallModal);
  }
  wallOpenBtn.addEventListener('click', () => setWallModal(true));
  document.getElementById('wall-close').addEventListener('click', () => setWallModal(false));
  wallModal.addEventListener('click', e => { if (e.target === wallModal) setWallModal(false); });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !modalOpen() || modals[modals.length - 1].el !== wallModal) return;
    e.preventDefault(); // handled: Settings underneath stays open
    if (closePop()) return; // Esc closes an open picker before the dialog
    setWallModal(false);
  });

  function readAsDataURL(file) {
    return new Promise((res, rej) => {
      const reader = new FileReader();
      reader.onload = () => res(reader.result);
      reader.onerror = () => rej(reader.error);
      reader.readAsDataURL(file);
    });
  }
  // several files can be dropped or picked at once; extras past the cap are skipped
  async function loadWallFiles(files) {
    for (const file of Array.from(files || [])) {
      if (walls.length >= WALL_MAX) break;
      if (!/^(image|video)\//.test(file.type)) continue;
      // videos are kept as data: URLs (in memory + IndexedDB), so keep them small
      if (file.type.startsWith('video/') && file.size > VIDEO_MAX_BYTES) {
        await ask('This video is too large', {
          text: `“${file.name}” is ${Math.round(file.size / 1048576)} MB — videos up to ${VIDEO_MAX_BYTES / 1048576} MB are supported. Trim or compress it, or paste a link to it instead.`,
          no: null,
        });
        continue;
      }
      try { await addWallpaper(await readAsDataURL(file)); } catch (e) { }
    }
  }

  ['dragenter', 'dragover'].forEach(ev =>
    wallDrop.addEventListener(ev, e => { e.preventDefault(); wallDrop.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach(ev =>
    wallDrop.addEventListener(ev, e => { e.preventDefault(); wallDrop.classList.remove('drag'); }));
  wallDrop.addEventListener('drop', e => loadWallFiles(e.dataTransfer.files));
  wallBrowse.addEventListener('click', () => wallInput.click());
  wallInput.addEventListener('change', async () => { await loadWallFiles(wallInput.files); wallInput.value = ''; });

  function loadWallUrl() {
    const u = wallUrl.value.trim();
    if (!u || !/^(https?:|data:(image|video)\/)/i.test(u)) return;
    wallUrl.value = '';
    addWallpaper(u); // URLs persist too
  }
  document.getElementById('wall-url-load').addEventListener('click', loadWallUrl);
  wallUrl.addEventListener('keydown', e => { if (e.key === 'Enter') loadWallUrl(); });

  wallClearBtn.addEventListener('click', clearWallpaper);
  wallClearModalBtn.addEventListener('click', () => { clearWallpaper(); setWallModal(false); });
  // startup: paint the prepared wallpaper first (one small read + an
  // off-thread decode), then load the full list for the strip, rotation and
  // rules. Without a usable prepared copy, fall back to the full load.
  (async () => {
    let fast = null;
    try {
      const ptr = await idbGet(READY_KEY);
      // a schedule rule in force for another image wins over the prepared pick
      const rr = ptr ? activeRule(new Date(), ptr.count || 0) : null;
      const still = ptr && Number.isInteger(ptr.i) && (!rr || rr.i === ptr.i)
        ? await idbGet('wallStill:' + ptr.key) : null;
      if (still && still.blob) {
        bgApi.setWallpaper(await createImageBitmap(still.blob)); // decoded off the main thread
        hasWallpaper = true;
        // its colors were cached when it was prepared — no re-sampling
        if (still.theme && loadStored('home:imgthemeKey') !== ptr.key) {
          setImageTheme(still.theme);
          store('home:imgtheme', JSON.stringify(still.theme));
          store('home:imgthemeKey', ptr.key);
          if (activeTheme() === 'image') { bgApi.setTheme('image'); applyDayCycle(); }
        }
        fast = ptr;
      }
    } catch (e) { fast = null; }

    try {
      let list = await idbGet('wallpapers');
      if (!Array.isArray(list)) {
        const legacy = await idbGet('wallpaper');
        list = legacy ? [legacy] : [];
        if (legacy) { await idbSet('wallpapers', list); await idbSet('wallpaper', null); }
      }
      walls = list.slice(0, WALL_MAX);
    } catch (e) { walls = []; }
    const r = activeRule();
    ruleApplied = ruleKey(r);

    // the prepared copy is still one of the wallpapers: keep it on screen
    if (fast && walls[fast.i] && wallKey(walls[fast.i]) === fast.key && (!r || r.i === fast.i)) {
      wallShown = fast.i;
      wallChangedAt = Date.now();
      store('home:wallLast', String(fast.i));
      renderWallStrip();
      // a video plays over its own still (same picture, so no visible swap)
      if (isVideoSrc(walls[fast.i])) await applyWallpaper(walls[fast.i]);
      scheduleReady(); // line up the one after
      return;
    }
    // stale or missing prepared copy: the normal path, crossfading if
    // something (a now-outdated still) is already on screen
    const i = r ? r.i : pickRandomWall();
    if (i >= 0) showWall(i, !!fast);
    else {
      if (fast) { bgApi.setWallpaper(null); hasWallpaper = false; }
      renderWallStrip();
    }
  })();

  // halftone dot size slider
  const dotSlider = document.getElementById('dot-size');
  const dotVal = document.getElementById('dot-size-val');
  function readDots() {
    const v = Math.max(8, Math.min(26, +(loadStored('home:dots') || 14)));
    dotSlider.value = String(v);
    dotVal.textContent = String(v);
    bgApi.setDotSize(v);
  }
  readDots();
  onKeyChange('home:dots', readDots);
  dotSlider.addEventListener('input', () => {
    const v = +dotSlider.value;
    dotVal.textContent = String(v);
    store('home:dots', String(v));
    bgApi.setDotSize(v);
  });

  /* ---------- quick bar (middle top) ---------- */

  // A line of shortcuts on the middle top: "recent" lists the tabs you had
  // open last (click focuses that tab), "top" lists your most used sites,
  // ranked by background.js, and "bookmarks" mirrors the bookmarks bar with
  // its real folder tree. Ctrl/Cmd/middle click opens in a background tab.

  const stripEl = document.getElementById('tab-strip');
  const tabsRow = document.getElementById('tabs-row');
  const tabsOpts = document.getElementById('tabs-opts');
  const VALID_TAB_MODES = ['off', 'top', 'recent', 'bookmarks', 'custom'];
  const STRIP_MAX = 8;        // recent / most used are top-N lists
  const BOOKMARKS_MAX = 40;   // bookmarks show what fits, the rest → "more" chip
  const OPEN_ALL_CONFIRM = 12;

  function tabsApi() {
    return typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query ? chrome : null;
  }

  function currentTabMode() {
    const m = loadStored('home:tabs');
    return VALID_TAB_MODES.includes(m) ? m : 'recent';
  }

  function renderTabOpts() {
    const cur = currentTabMode();
    for (const b of tabsOpts.children) {
      markOn(b, b.dataset.tabs === cur);
    }
  }

  function hostOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return url; }
  }

  // storage key background.js ranks sites by (origin with trailing slash)
  function originKey(url) {
    try {
      const u = new URL(url);
      return u.protocol === 'http:' || u.protocol === 'https:' ? u.origin + '/' : null;
    } catch (e) { return null; }
  }

  // Chrome's own favicon cache (MV3 "favicon" permission) knows every site
  // you've visited — far more reliable than favicons the tracker happened to see
  const HAS_FAVICON_API = (() => {
    try { return chrome.runtime.getManifest().permissions.includes('favicon'); } catch (e) { return false; }
  })();
  function faviconFor(pageUrl) {
    if (!HAS_FAVICON_API || !/^https?:/.test(pageUrl || '')) return '';
    return chrome.runtime.getURL('/_favicon/?pageUrl=' + encodeURIComponent(pageUrl) + '&size=32');
  }

  // bookmarks mode: the bookmarks bar (or the newest bookmarks when the bar
  // is empty). Folders keep their nesting — menus drill into subfolders.
  async function bookmarkItems(api) {
    if (!(api.bookmarks && api.bookmarks.getTree)) return [];
    const toItem = n => {
      if (n.url) {
        return /^https?:/.test(n.url) ? { kind: 'bookmark', label: n.title || hostOf(n.url), url: n.url, exact: true } : null;
      }
      return { kind: 'folder', label: n.title || 'Folder', children: (n.children || []).map(toItem).filter(Boolean) };
    };
    let barKids = [];
    try {
      const tree = await api.bookmarks.getTree();
      const barId = api.bookmarks.BAR_FOLDER_ID || '1';
      const bar = ((tree[0] && tree[0].children) || []).find(c => c.id === barId);
      barKids = (bar && bar.children) || [];
    } catch (e) { barKids = []; }

    let items = barKids.map(toItem).filter(Boolean);
    // no bookmarks bar content — fall back to the newest bookmarks overall
    if (!items.length) {
      try {
        const recent = await api.bookmarks.getRecent(STRIP_MAX * 4);
        items = recent.map(toItem).filter(it => it && it.kind === 'bookmark');
      } catch (e) { items = []; }
    }
    items = items.slice(0, BOOKMARKS_MAX);

    let tracked = {};
    try {
      if (api.storage && api.storage.local) {
        const got = await api.storage.local.get('home:tabCounts');
        tracked = (got && got['home:tabCounts']) || {};
      }
    } catch (e) { }
    const decorate = list => {
      for (const it of list) {
        if (it.kind === 'folder') decorate(it.children);
        else it.fav = faviconFor(it.url) || (tracked[originKey(it.url)] || {}).fav || '';
      }
    };
    decorate(items);
    return items;
  }

  // "custom" mode shows the links the user manages in Settings → Links
  function loadLinks() {
    try {
      const v = JSON.parse(loadStored('home:links'));
      return Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];
    } catch (e) { return []; }
  }
  function saveLinks(list) { store('home:links', JSON.stringify(list.slice(0, 60))); }
  function toStripItem(l) {
    if (l.kind === 'folder') {
      return { kind: 'folder', label: l.label || 'Folder', children: (l.children || []).map(toStripItem), custom: true };
    }
    return {
      label: l.label || hostOf(l.url),
      url: l.url,
      fav: faviconFor(l.url),
      icon: l.icon || '',
      custom: true,
    };
  }

  async function stripItems(mode) {
    const api = tabsApi();
    if (mode === 'custom') return loadLinks().map(toStripItem);
    if (!api) return [];
    if (mode === 'bookmarks') return bookmarkItems(api);
    if (mode === 'top') {
      if (!(api.storage && api.storage.local)) return [];
      const got = await api.storage.local.get('home:tabCounts');
      const data = (got && got['home:tabCounts']) || {};
      return Object.values(data)
        .sort((a, b) => b.count - a.count || b.last - a.last)
        .slice(0, STRIP_MAX)
        .map(e => ({ label: hostOf(e.url), url: e.url, fav: faviconFor(e.url) || e.fav || '' }));
    }
    const selfPrefix = location.origin + '/';
    const tabs = await api.tabs.query({});
    return tabs
      .filter(t => t.url
        && !t.url.startsWith(selfPrefix)
        // Chrome reports overridden new-tab pages as chrome://newtab/ — that's us
        && !/^chrome:\/\/newtab\/?$/.test(t.url)
        && t.url !== 'about:blank')
      .sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))
      .slice(0, STRIP_MAX)
      .map(t => ({ label: t.title || hostOf(t.url), url: t.url, fav: t.favIconUrl || faviconFor(t.url), tabId: t.id, windowId: t.windowId }));
  }

  function stripFavicon(it) {
    const holder = document.createElement('span');
    holder.className = 'tab-fav';
    if (it.icon) { holder.textContent = it.icon; return holder; } // custom emoji/letter icon
    holder.textContent = (it.label[0] || '·').toUpperCase();
    if (it.fav && /^(https?:|chrome-extension:|data:)/.test(it.fav)) {
      const img = document.createElement('img');
      img.src = it.fav;
      img.alt = '';
      img.addEventListener('error', () => img.remove());
      holder.appendChild(img);
    }
    return holder;
  }

  function stripFolderIcon() {
    const holder = document.createElement('span');
    holder.className = 'tab-fav';
    holder.innerHTML = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 6.5V18a1.5 1.5 0 0 0 1.5 1.5h15A1.5 1.5 0 0 0 21 18V9a1.5 1.5 0 0 0-1.5-1.5h-7L10 5H4.5A1.5 1.5 0 0 0 3 6.5z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
    return holder;
  }

  // mode: undefined (focus an open tab, else open here), 'new' or 'bg'
  async function openStripItem(it, mode) {
    const api = tabsApi();
    if (!api) { if (it.url) location.href = it.url; return; }
    if (it.tabId != null) {
      try {
        await api.tabs.update(it.tabId, { active: true });
        if (it.windowId != null) await api.windows.update(it.windowId, { focused: true });
      } catch (e) { /* tab closed since the last refresh */ }
      return;
    }
    if (mode === 'new' || mode === 'bg') {
      try { await api.tabs.create({ url: it.url, active: mode === 'new' }); } catch (e) { }
      return;
    }
    // already open in some tab? focus it (exact URL for bookmarks, site-wide for most used)
    try {
      const open = await api.tabs.query(it.exact ? {} : { url: it.url + '*' });
      const hit = it.exact ? open.find(t => t.url === it.url) : open[0];
      if (hit) {
        await api.tabs.update(hit.id, { active: true });
        await api.windows.update(hit.windowId, { focused: true });
        return;
      }
    } catch (e) { }
    location.href = it.url;
  }

  // every bookmark directly inside a folder, each in a background tab
  async function openAll(list) {
    const urls = list.filter(it => it.kind !== 'folder').map(it => it.url);
    if (!urls.length) return;
    if (urls.length > OPEN_ALL_CONFIRM && !await ask(`Open ${urls.length} tabs?`, { yes: 'Open all' })) return;
    const api = tabsApi();
    for (const url of urls) {
      try { await api.tabs.create({ url, active: false }); } catch (e) { }
    }
  }

  /* ---------- bar menus (folder + overflow dropdowns) ---------- */

  // One dropdown at a time, anchored under its chip. Folder rows drill into
  // the next level with a back row on top, so the "more" chip can park whole
  // folders too. Fully keyboard driven: ↑/↓ move, → enters a folder,
  // ←/Backspace goes back, Esc closes.

  let stripMenu = null;

  function closeStripMenu() {
    if (!stripMenu) return;
    const chip = stripMenu._chip;
    stripMenu.remove();
    stripMenu = null;
    if (chip) { chip.classList.remove('menu-open'); chip.setAttribute('aria-expanded', 'false'); }
    kickStrip(); // catch up on changes skipped while the menu was open
  }

  function labelSpan(text) {
    const s = document.createElement('span');
    s.className = 'tab-chip-label';
    s.textContent = text;
    return s;
  }

  function caretSpan(direction) {
    const d = direction === 'right' ? 'M9 6l6 6-6 6' : direction === 'left' ? 'M15 6l-6 6 6 6' : 'M6 9l6 6 6-6';
    const s = document.createElement('span');
    s.className = 'tab-caret';
    s.innerHTML = `<svg width="9" height="9" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="${d}" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    return s;
  }

  function countSpan(n) {
    const s = document.createElement('span');
    s.className = 'tab-menu-count';
    s.textContent = String(n);
    return s;
  }

  function menuRow(cls) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'tab-menu-item' + (cls ? ' ' + cls : '');
    row.setAttribute('role', 'menuitem');
    return row;
  }

  function openStripMenu(chip, entries, title, focusFirst) {
    const wasOpen = stripMenu && stripMenu._chip === chip;
    closeStripMenu();
    if (wasOpen) return;
    const menu = document.createElement('div');
    menu.className = 'tab-menu';
    menu.setAttribute('role', 'menu');
    menu._chip = chip;
    const stack = [{ entries, title }];

    const renderList = focus => {
      const level = stack[stack.length - 1];
      menu.innerHTML = '';
      if (stack.length > 1) {
        const back = menuRow('tab-menu-back');
        back.addEventListener('click', () => { stack.pop(); renderList(true); });
        back.append(caretSpan('left'), labelSpan(level.title));
        menu.appendChild(back);
      }
      for (const it of level.entries) {
        const row = menuRow();
        if (it.kind === 'folder') {
          row.dataset.folder = '1';
          row.addEventListener('click', () => {
            stack.push({ entries: it.children, title: it.label });
            renderList(true);
          });
          row.append(stripFolderIcon(), labelSpan(it.label), countSpan(it.children.length), caretSpan('right'));
        } else {
          row.title = it.label + (it.url && it.url !== it.label ? '\n' + it.url : '');
          row.addEventListener('click', e => { const m = mouseMode(e); closeStripMenu(); openStripItem(it, m); });
          row.addEventListener('auxclick', e => { if (e.button === 1) { e.preventDefault(); openStripItem(it, 'bg'); } });
          row.append(stripFavicon(it), labelSpan(it.label));
        }
        menu.appendChild(row);
      }
      if (!level.entries.length) {
        const empty = document.createElement('div');
        empty.className = 'tab-menu-empty';
        empty.textContent = 'empty folder';
        menu.appendChild(empty);
      }
      const marks = level.entries.filter(it => it.kind !== 'folder' && !it.tabId);
      if (marks.length > 1 && tabsApi()) {
        const all = menuRow('tab-menu-openall');
        all.append(labelSpan(`open all (${marks.length})`));
        all.addEventListener('click', () => { closeStripMenu(); openAll(marks); });
        menu.appendChild(all);
      }
      // anchor under the chip; flip to its right edge near the screen edge
      menu.style.left = chip.offsetLeft + 'px';
      menu.style.right = 'auto';
      const box = menu.getBoundingClientRect();
      if (box.right > innerWidth - 8) {
        menu.style.left = 'auto';
        menu.style.right = Math.max(0, stripEl.clientWidth - chip.offsetLeft - chip.offsetWidth) + 'px';
      }
      if (focus) { const first = menu.querySelector('.tab-menu-item'); if (first) first.focus(); }
    };

    menu.addEventListener('click', e => e.stopPropagation());
    menu.addEventListener('keydown', e => {
      const items = [...menu.querySelectorAll('.tab-menu-item')];
      const i = items.indexOf(document.activeElement);
      const go = j => { e.preventDefault(); items[(j + items.length) % items.length].focus(); };
      if (e.key === 'ArrowDown') go(i + 1);
      else if (e.key === 'ArrowUp') go(i - 1);
      else if (e.key === 'Home') go(0);
      else if (e.key === 'End') go(items.length - 1);
      else if (e.key === 'ArrowRight' && document.activeElement && document.activeElement.dataset.folder) {
        e.preventDefault();
        document.activeElement.click();
      } else if ((e.key === 'ArrowLeft' || e.key === 'Backspace') && stack.length > 1) {
        e.preventDefault();
        stack.pop();
        renderList(true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeStripMenu();
        chip.focus();
      } else if (e.key === 'Tab') {
        closeStripMenu();
      }
    });

    stripEl.appendChild(menu);
    stripMenu = menu;
    chip.classList.add('menu-open');
    chip.setAttribute('aria-expanded', 'true');
    renderList(focusFirst);
  }

  document.addEventListener('click', e => { if (stripMenu && !stripEl.contains(e.target)) closeStripMenu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeStripMenu(); });

  // ←/→ walk the chips, ↓ opens a folder/more chip's menu
  stripEl.addEventListener('keydown', e => {
    if (!e.target.classList || !e.target.classList.contains('tab-chip')) return;
    const chips = [...stripEl.querySelectorAll('.tab-chip')];
    const i = chips.indexOf(e.target);
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      chips[(i + (e.key === 'ArrowRight' ? 1 : -1) + chips.length) % chips.length].focus();
    } else if (e.key === 'ArrowDown' && e.target._menu) {
      e.preventDefault();
      e.target._menu(true);
    }
  });

  function buildChip(it) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'tab-chip';
    chip._item = it;
    if (it.kind === 'folder') {
      chip.classList.add('tab-chip-folder');
      chip.title = `${it.label} — ${it.children.length} item${it.children.length === 1 ? '' : 's'}`;
      chip.setAttribute('aria-haspopup', 'menu');
      chip.setAttribute('aria-expanded', 'false');
      chip._menu = focus => openStripMenu(chip, it.children, it.label, focus);
      chip.addEventListener('click', e => { e.stopPropagation(); chip._menu(e.detail === 0); });
      chip.append(stripFolderIcon(), labelSpan(it.label), caretSpan());
    } else {
      chip.title = it.label + (it.url && it.url !== it.label ? '\n' + it.url : '');
      chip.addEventListener('click', e => openStripItem(it, mouseMode(e)));
      chip.addEventListener('auxclick', e => { if (e.button === 1) { e.preventDefault(); openStripItem(it, 'bg'); } });
      chip.append(stripFavicon(it), labelSpan(it.label));
    }
    return chip;
  }

  function buildMoreChip(overflow) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'tab-chip tab-chip-more';
    chip.title = 'More';
    chip.setAttribute('aria-haspopup', 'menu');
    chip.setAttribute('aria-expanded', 'false');
    chip._menu = focus => openStripMenu(chip, overflow, 'more', focus);
    chip.addEventListener('click', e => { e.stopPropagation(); chip._menu(e.detail === 0); });
    const holder = document.createElement('span');
    holder.className = 'tab-fav';
    holder.innerHTML = '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
    chip.append(holder, labelSpan('more'), caretSpan());
    return chip;
  }

  // rebuild only when the content actually changed — the old 5s full
  // re-render reloaded every favicon and dropped hover/focus mid-gesture
  let stripSig = '';
  var lastStripItems = []; // for the Alt+1..9 quick-open shortcut
  async function refreshTabStrip(force) {
    if (document.body.classList.contains('no-tabs')) return;
    if (stripMenu) return; // don't yank an open menu from under the cursor
    let items = [];
    try { items = await stripItems(currentTabMode()); } catch (e) { items = []; }
    lastStripItems = items;
    const sig = currentTabMode() + innerWidth + JSON.stringify(items, ['kind', 'label', 'url', 'fav', 'tabId', 'children']);
    if (!force && sig === stripSig) return;
    stripSig = sig;
    const focusedIdx = [...stripEl.querySelectorAll('.tab-chip')].indexOf(document.activeElement);
    stripEl.innerHTML = '';
    stripEl.classList.toggle('has-items', items.length > 0);
    const chips = items.map(buildChip);
    const overflow = [];
    const moreChip = buildMoreChip(overflow);
    for (const c of chips) stripEl.appendChild(c);
    stripEl.appendChild(moreChip);
    // whatever doesn't fit the line tucks into the "more" chip
    while (stripEl.scrollWidth > stripEl.clientWidth + 1 && chips.length) {
      const popped = chips.pop();
      overflow.unshift(popped._item);
      popped.remove();
    }
    if (!overflow.length) moreChip.remove();
    if (focusedIdx >= 0) {
      const again = stripEl.querySelectorAll('.tab-chip')[focusedIdx];
      if (again) again.focus();
    }
  }

  let stripKickTimer = 0;
  function kickStrip() {
    clearTimeout(stripKickTimer);
    stripKickTimer = setTimeout(() => { if (!document.hidden) refreshTabStrip(); }, 250);
  }

  function applyTabStrip() {
    const mode = currentTabMode();
    document.body.classList.toggle('no-tabs', mode === 'off' || (!tabsApi() && mode !== 'custom'));
    closeStripMenu();
    refreshTabStrip(true);
  }

  tabsOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-tabs]');
    if (!b) return;
    store('home:tabs', b.dataset.tabs);
    renderTabOpts();
    applyTabStrip();
  });
  if (!tabsApi()) tabsRow.closest('details').hidden = true; // no tab data outside the extension
  renderTabOpts();
  applyTabStrip();
  onKeyChange('home:tabs', () => { renderTabOpts(); applyTabStrip(); });

  // live updates: react to bookmark/tab/usage changes as they happen; a slow
  // poll remains only as a safety net
  (function watchStrip() {
    const api = tabsApi();
    if (!api) return;
    const on = ev => { try { if (ev && ev.addListener) ev.addListener(kickStrip); } catch (e) { } };
    if (api.bookmarks) ['onCreated', 'onRemoved', 'onChanged', 'onMoved', 'onChildrenReordered'].forEach(k => on(api.bookmarks[k]));
    ['onActivated', 'onRemoved', 'onCreated'].forEach(k => on(api.tabs[k]));
    try {
      api.tabs.onUpdated.addListener((id, info) => {
        if (info.title || info.favIconUrl || info.status === 'complete') kickStrip();
      });
    } catch (e) { }
    try {
      api.storage.onChanged.addListener(ch => { if (ch['home:tabCounts'] && currentTabMode() === 'top') kickStrip(); });
    } catch (e) { }
  })();
  setInterval(() => { if (!document.hidden) refreshTabStrip(); }, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kickStrip(); });
  let stripResizeTimer;
  addEventListener('resize', () => {
    clearTimeout(stripResizeTimer);
    stripResizeTimer = setTimeout(() => { closeStripMenu(); refreshTabStrip(true); }, 150);
  });

  // settings are split into tabs (Look / Layout / Links / Search / …); the
  // last tab you used is where the panel reopens
  const setTabs = document.getElementById('set-tabs');
  const SET_TABS = [...setTabs.querySelectorAll('[data-tab]')].map(b => b.dataset.tab);
  function showSetTab(tab, focus) {
    if (!SET_TABS.includes(tab)) tab = SET_TABS[0];
    focus = focus || setTabs.contains(document.activeElement); // focus follows the selected tab
    for (const b of setTabs.children) {
      const on = b.dataset.tab === tab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    }
    for (const p of settingsEl.querySelectorAll('.set-pane')) p.hidden = p.dataset.pane !== tab;
    settingsEl.scrollTop = 0;
    store('home:setTab', tab);
  }
  setTabs.addEventListener('click', e => {
    const b = e.target.closest('[data-tab]');
    if (b) showSetTab(b.dataset.tab);
  });
  setTabs.addEventListener('keydown', e => {
    const i = SET_TABS.indexOf(loadStored('home:setTab'));
    if (e.key === 'ArrowRight') { e.preventDefault(); showSetTab(SET_TABS[(i + 1) % SET_TABS.length], true); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); showSetTab(SET_TABS[(i - 1 + SET_TABS.length) % SET_TABS.length], true); }
  });
  showSetTab(loadStored('home:setTab'));

  // what a closed group says about itself, read from the controls inside it
  const inSet = id => document.getElementById(id);
  const chosen = id => { const b = inSet(id).querySelector('.active'); return b ? b.textContent.trim() : ''; };
  const picked = id => { const o = inSet(id).selectedOptions[0]; return o ? o.textContent.split(' — ')[0].trim() : ''; };
  const onOff = id => (inSet(id).checked ? 'On' : 'Off');
  const SET_SUMS = {
    tune: () => [chosen('phase-opts'), chosen('frame-opts'), inSet('bg-look').value === 'auto' ? 'Auto' : picked('bg-look')]
      .filter(v => v && v !== 'Auto').join(' · ') || 'Auto',
    font: () => (inSet('set-font').value === '__custom' && inSet('set-font-custom').value.trim()) || picked('set-font'),
    motion: () => {
      const n = ['anim-on', 'motion-on', 'touch-on'].filter(id => inSet(id).checked).length;
      return (n === 3 ? 'On' : n ? `${n} of 3 on` : 'Off') + (inSet('music-on').checked ? ' · Music' : '');
    },
    clock: () => [chosen('clock-size-opts'), inSet('clock-size-opts').querySelector('[data-csize="big"].active')
      && chosen('clock-face-opts') === 'Analog' ? 'Analog' : chosen('clock-opts')].join(' · '),
    greeting: () => (loadShow().greeting ? inSet('set-greet').value.trim() || 'On' : 'Off'),
    bar: () => chosen('tabs-opts'),
    show: () => {
      const all = inSet('show-opts').children;
      const n = [...all].filter(b => b.classList.contains('active')).length;
      return n === all.length ? 'Everything' : `${n} of ${all.length}`;
    },
    engine: () => inSet('set-cengine-name').value.trim() || 'None',
    bangs: () => { const n = inSet('bang-list').querySelectorAll('.preset-row').length; return n ? `${n} of your own` : 'Built-in'; },
    place: () => (inSet('lock-pos').checked ? 'Locked' : `Snap: ${chosen('snap-opts').toLowerCase()}`),
    weather: () => (!inSet('wx-on').checked ? 'Off' : chosen('wx-loc-opts') === 'Auto' ? 'On' : chosen('wx-loc-opts')),
    presets: () => { const n = inSet('preset-list').querySelectorAll('.preset-row').length; return n ? `${n} saved` : ''; },
    sync: () => onOff('sync-on'),
    tab: () => inSet('set-tabtitle').value.trim() || inSet('set-favicon').value.trim() || 'Default',
    keys: () => onOff('keys-on'),
    css: () => (inSet('set-css').value.trim() ? 'On' : 'None'),
  };
  function sumGroups() {
    for (const el of settingsEl.querySelectorAll('[data-sum]')) el.textContent = SET_SUMS[el.dataset.sum]();
  }
  // after the control's own handler has run
  for (const type of ['click', 'change', 'input']) settingsEl.addEventListener(type, () => setTimeout(sumGroups));

  // wipe every home:* key (and the wallpaper) after a confirm, then reload
  document.getElementById('reset-all').addEventListener('click', async () => {
    if (!await ask('Reset everything?', {
      text: 'This clears all Home settings, search history and wallpapers. It can’t be undone.', yes: 'Reset', danger: true,
    })) return;
    pomoAlarm(null);
    try {
      Object.keys(localStorage).filter(k => k.startsWith('home:')).forEach(k => localStorage.removeItem(k));
    } catch (e) { }
    try { await idbSet('wallpaper', null); await idbSet('wallpapers', null); } catch (e) { }
    tellWalls();
    location.reload();
  });

  let settingsFrom = null; // what had focus when Settings opened
  function setSettings(open) {
    const was = settingsEl.classList.contains('open');
    const inside = settingsEl.contains(document.activeElement);
    if (open && !was) { settingsFrom = document.activeElement; sumGroups(); }
    settingsEl.classList.toggle('open', open);
    settingsBtn.setAttribute('aria-expanded', String(open));
    if (open && !inside) setTabs.querySelector('[aria-selected="true"]').focus({ preventScroll: true });
    // a click elsewhere has already moved focus out: leave it there
    if (!open && inside) returnFocus(settingsFrom, settingsBtn);
  }
  settingsBtn.addEventListener('click', e => {
    e.stopPropagation();
    setSettings(!settingsEl.classList.contains('open'));
  });
  // (a click on a control that re-rendered itself away isn't an outside click)
  document.addEventListener('click', e => {
    if (e.target.isConnected && !settingsEl.contains(e.target) && !settingsBtn.contains(e.target)) setSettings(false);
  });
  // an open dropdown keeps its keys: Esc closes only the list, and typing to
  // find an option must not reach the page's shortcuts
  for (const sel of document.querySelectorAll('select.set-input')) {
    sel.addEventListener('keydown', e => { if (e.target !== sel) e.stopPropagation(); });
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !e.defaultPrevented && !modalOpen() && settingsEl.classList.contains('open')) setSettings(false);
  });

  /* ---------- mod layer (widgets) ---------- */

  // Pomodoro notifications (extension only). While a session runs, a Chrome alarm
  // is set just after its end; an open Home tab normally gets there first,
  // cancels it and asks for the notification itself. With no tab open the
  // alarm fires and background.js shows it.
  const POMO_ALARM_LAG = 1500;
  const ext = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id ? chrome : null;
  const pomoNotifyOn = () => loadStored('home:pomoNotify') !== 'off';
  function pomoAlarm(st) {
    if (!ext || !ext.alarms) return;
    const mode = st && st.running && st.endsAt > Date.now() && pomoNotifyOn() ? st.mode : null;
    for (const m of ['work', 'short', 'long']) if (m !== mode) ext.alarms.clear('home:pomo:' + m);
    if (mode) ext.alarms.create('home:pomo:' + mode, { when: st.endsAt + POMO_ALARM_LAG });
  }
  function pomoNotify(ended) {
    if (!ext || !ext.notifications || !pomoNotifyOn()) return;
    try { Promise.resolve(ext.runtime.sendMessage({ type: 'home:pomo-ended', mode: ended })).catch(() => { }); } catch (e) { }
  }

  // small helpers shared by the list widgets (countdown, clocks, habits)
  function loadList(key) {
    try { const v = JSON.parse(loadStored(key)); return Array.isArray(v) ? v.filter(Boolean) : []; } catch (e) { return []; }
  }
  // re-render when the key changes in another tab or through sync
  function onKeyChange(key, fn) { // one key, or a list of them
    const keys = [].concat(key);
    const h = e => { if (e.key === null || keys.includes(e.key)) fn(); };
    addEventListener('storage', h);
    return () => removeEventListener('storage', h);
  }
  // a page restored by Back missed the events: look at everything again
  addEventListener('pageshow', e => { if (e.persisted) dispatchEvent(new StorageEvent('storage', { key: null })); });
  // put a stored value in a text field, but never under someone's typing
  function refill(field, value) { if (document.activeElement !== field) field.value = value; }
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const localDay = d => { const t = new Date(d); return Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()); };
  const dayKey = ms => new Date(ms).toISOString().slice(0, 10); // for localDay() values
  function mk(tag, cls, text, props) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (props) for (const [k, v] of Object.entries(props)) if (k.includes('-')) n.setAttribute(k, v); else n[k] = v;
    return n;
  }
  // a list plus an "+ add" button that unfolds a small form
  function listWidget(body, { addLabel, fields, onAdd }) {
    const list = mk('div', 'wg-list');
    const form = mk('form', 'wg-form');
    const err = mk('div', 'wg-err', '', { role: 'status' });
    const row = mk('div', 'wg-form-btns');
    const cancel = mk('button', 'wall-btn', 'Cancel', { type: 'button' });
    row.append(mk('button', 'wall-btn', 'Add', { type: 'submit' }), cancel);
    form.append(...fields, err, row);
    form.noValidate = true;
    const open = mk('button', 'wall-btn wg-add', addLabel, { type: 'button' });
    body.append(list, form, open);
    const toggle = on => {
      form.hidden = !on;
      open.hidden = on;
      err.textContent = '';
      if (on) fields[0].focus();
    };
    open.addEventListener('click', () => toggle(true));
    cancel.addEventListener('click', () => { toggle(false); open.focus(); });
    form.addEventListener('keydown', e => { if (e.key === 'Escape') { toggle(false); open.focus(); } });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const problem = onAdd();
      if (problem) { err.textContent = problem; return; }
      form.reset();
      toggle(false);
      open.focus();
    });
    form.hidden = true;
    return list;
  }
  const removeBtn = (label, fn) => {
    const b = mk('button', 'wg-x', '×', { type: 'button', title: label, 'aria-label': label });
    b.addEventListener('click', fn);
    return b;
  };

  // Add a widget by registering it here: mount(cardBody) draws the content
  // and may return a cleanup function; persistence is handled by the layer.
  const WIDGETS = {
    vibes: {
      name: 'Good vibes',
      blurb: 'random little reminders',
      mount(body) {
        const MESSAGES = [
          'be happy', 'good to see you', 'remember i love you', 'stay happy',
          'be safe', "you've got this", 'proud of you', 'drink some water',
          'take a deep breath', 'you are enough', 'stay cozy', 'shine on',
          'one step at a time', 'smile — it looks good on you',
          'you built something beautiful today', 'the world is better with you in it',
          'your future self is proud of you',
        ];

        const msg = document.createElement('div');
        msg.className = 'wg-vibes-msg';
        msg.textContent = pick(); // show one right away, more follow on the timer
        const hint = document.createElement('div');
        hint.className = 'wg-vibes-hint';
        hint.textContent = 'click for another';
        const card = document.createElement('div');
        card.className = 'wg-vibes';
        card.appendChild(msg);
        card.appendChild(hint);
        card.title = 'Show another message';
        body.appendChild(card);

        const toasts = new Set();
        const timers = [];

        function pick() {
          return MESSAGES[Math.floor(Math.random() * MESSAGES.length)];
        }

        function safeSpot() {
          for (let i = 0; i < 12; i++) {
            const fx = 0.06 + Math.random() * 0.88;
            const fy = 0.10 + Math.random() * 0.72;
            const inCenterX = fx > 0.22 && fx < 0.78;
            const inCenterY = fy > 0.30 && fy < 0.68;
            if (!(inCenterX && inCenterY)) return { x: fx * innerWidth, y: fy * innerHeight };
          }
          return { x: innerWidth * 0.12, y: innerHeight * 0.15 };
        }

        function spawn(custom) {
          const text = custom || pick();
          msg.textContent = text;
          if (stillness.on) return;
          const t = document.createElement('div');
          t.className = 'vibe-toast';
          t.textContent = '♥ ' + text;
          const spot = safeSpot();
          t.style.left = Math.round(spot.x) + 'px';
          t.style.top = Math.round(spot.y) + 'px';
          document.body.appendChild(t);
          toasts.add(t);
          requestAnimationFrame(() => t.classList.add('show'));
          timers.push(setTimeout(() => {
            t.classList.remove('show');
            timers.push(setTimeout(() => { t.remove(); toasts.delete(t); }, 600));
          }, 5200));
        }

        function loop() {
          spawn();
          timers.push(setTimeout(loop, 20000 + Math.random() * 25000));
        }

        pressable(card, () => spawn());
        timers.push(setTimeout(loop, 6000)); // first one shows up shortly after load

        return () => {
          timers.forEach(clearTimeout);
          toasts.forEach(t => t.remove());
          toasts.clear();
        };
      },
    },

    bus: {
      name: 'Bus tracker',
      blurb: 'Next arrivals, simulated feed',
      mount(body) {
        const lines = [
          { n: '8', dest: 'Center' },
          { n: '15', dest: 'Station' },
          { n: '23', dest: 'Airport' },
        ];
        const head = document.createElement('div');
        head.className = 'wg-bus-head';
        head.innerHTML = '<span class="live-dot"></span><span>NEXT ARRIVALS · SIM</span>';
        const list = document.createElement('div');
        list.className = 'wg-bus-list';
        body.appendChild(head);
        body.appendChild(list);

        const rows = lines.map(l => ({ ...l, at: Date.now() + (45 + Math.random() * 840) * 1000 }));
        const fmt = ms => {
          const s = Math.max(0, Math.round(ms / 1000));
          return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
        };

        const render = () => {
          const now = Date.now();
          list.innerHTML = '';
          for (const r of rows) {
            if (r.at - now < 0) r.at = now + (480 + Math.random() * 900) * 1000;
            const row = document.createElement('div');
            row.className = 'wg-bus-row';
            row.innerHTML =
              `<span class="wg-badge">${r.n}</span>` +
              `<span class="wg-dest">${r.dest}</span>` +
              `<span class="wg-eta">${fmt(r.at - now)}</span>`;
            list.appendChild(row);
          }
        };
        render();
        const timer = setInterval(render, 1000);
        return () => clearInterval(timer);
      },
    },

    quotes: {
      name: 'Quote',
      blurb: 'a quote of the day — click for another',
      mount(body) {
        const BUILTIN = [
          ['The best way to predict the future is to invent it.', 'Alan Kay'],
          ['Simplicity is the soul of efficiency.', 'Austin Freeman'],
          ['Well begun is half done.', 'Aristotle'],
          ['It always seems impossible until it is done.', 'Nelson Mandela'],
          ['Do or do not — there is no try.', 'Yoda'],
          ['Stay hungry, stay foolish.', 'Steve Jobs'],
          ['The only way out is through.', 'Robert Frost'],
          ['What we think, we become.', 'Buddha'],
          ['Everything you can imagine is real.', 'Pablo Picasso'],
          ['Make it work, make it right, make it fast.', 'Kent Beck'],
          ['Premature optimization is the root of all evil.', 'Donald Knuth'],
          ['Talk is cheap. Show me the code.', 'Linus Torvalds'],
          ['The quieter you become, the more you can hear.', 'Ram Dass'],
          ['Fall seven times, stand up eight.', 'Japanese proverb'],
          ['A journey of a thousand miles begins with a single step.', 'Laozi'],
          ['You miss 100% of the shots you don’t take.', 'Wayne Gretzky'],
          ['The best time to plant a tree was 20 years ago. The second best time is now.', 'Chinese proverb'],
          ['Small deeds done are better than great deeds intended.', 'Peter Marshall'],
          ['Not all those who wander are lost.', 'J.R.R. Tolkien'],
          ['In the middle of difficulty lies opportunity.', 'Albert Einstein'],
          ['The only limit to our realization of tomorrow is our doubts of today.', 'F. D. Roosevelt'],
          ['Happiness is not something ready-made. It comes from your own actions.', 'Dalai Lama'],
          ['Turn your wounds into wisdom.', 'Oprah Winfrey'],
          ['Dream big and dare to fail.', 'Norman Vaughan'],
        ].map(([q, a]) => ({ q, a }));
        // custom quotes: one per line, "Author, quote"
        const custom = () => (loadStored('home:quotesCustom') || '')
          .split('\n').map(l => l.trim()).filter(Boolean)
          .map(l => {
            const i = l.indexOf(',');
            return i > 0 ? { q: l.slice(i + 1).trim(), a: l.slice(0, i).trim() } : { q: l, a: '' };
          });
        const all = () => [...BUILTIN, ...custom()];
        let idx = 0;
        const card = document.createElement('div');
        card.className = 'wg-quote';
        card.title = 'Click for another quote';
        const q = document.createElement('div');
        q.className = 'wg-quote-text';
        const a = document.createElement('div');
        a.className = 'wg-quote-author';
        const hint = document.createElement('div');
        hint.className = 'wg-vibes-hint';
        hint.textContent = 'click for another';
        card.append(q, a, hint);
        body.appendChild(card);
        function show() {
          const list = all();
          if (!list.length) { q.textContent = 'Add your own quotes in Settings → Widgets'; a.textContent = ''; return; }
          idx = ((idx % list.length) + list.length) % list.length;
          q.textContent = '“' + list[idx].q + '”';
          a.textContent = list[idx].a ? '— ' + list[idx].a : '';
        }
        function next() {
          const list = all();
          if (list.length < 2) return show();
          let n = idx;
          while (n === idx) n = Math.floor(Math.random() * list.length);
          idx = n;
          show();
        }
        // quote of the day on load
        const d = new Date();
        const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
        idx = ((day % all().length) + all().length) % all().length;
        pressable(card, next);
        const onNext = () => next();
        document.addEventListener('home:next-quote', onNext);
        show();
        return () => document.removeEventListener('home:next-quote', onNext);
      },
    },

    notes: {
      name: 'Notes',
      blurb: 'markdown-ish notes & to-dos',
      mount(body) {
        const KEY = 'home:notes';
        const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
        const view = document.createElement('div');
        view.className = 'wg-notes-view';
        view.title = 'Click to edit';
        const ta = document.createElement('textarea');
        ta.className = 'wg-notes-edit';
        ta.spellcheck = false;
        ta.placeholder = '# heading\n- bullet\n- [ ] todo';
        ta.setAttribute('aria-label', 'Notes');
        ta.hidden = true;
        // the way in without a mouse: shows itself when Tab gets to it
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'wall-btn wg-notes-open';
        open.textContent = 'Edit notes';
        open.addEventListener('click', () => edit());
        body.appendChild(open);
        body.appendChild(view);
        body.appendChild(ta);
        function render() {
          const src = loadStored(KEY) || '';
          const todos = [];
          const html = src.split('\n').map((line, li) => {
            let m;
            if ((m = line.match(/^###\s+(.*)/))) return `<h6>${esc(m[1])}</h6>`;
            if ((m = line.match(/^##\s+(.*)/))) return `<h5>${esc(m[1])}</h5>`;
            if ((m = line.match(/^#\s+(.*)/))) return `<h4>${esc(m[1])}</h4>`;
            if ((m = line.match(/^-\s+\[x\]\s+(.*)/i))) { todos.push(li); return `<label class="wg-todo done"><input type="checkbox" checked> ${esc(m[1])}</label>`; }
            if ((m = line.match(/^-\s+\[ \]\s+(.*)/))) { todos.push(li); return `<label class="wg-todo"><input type="checkbox"> ${esc(m[1])}</label>`; }
            if ((m = line.match(/^-\s+(.*)/))) return `<div class="wg-li">•&nbsp;${esc(m[1])}</div>`;
            if (!line.trim()) return '<div class="wg-gap"></div>';
            return `<p>${esc(line)}</p>`;
          }).join('');
          view.innerHTML = html || '<span class="wg-notes-empty">click to write…</span>';
          view.querySelectorAll('.wg-todo input').forEach((cb, k) => {
            cb.addEventListener('change', () => {
              const lines = (loadStored(KEY) || '').split('\n');
              const li = todos[k];
              if (li == null || !lines[li]) return;
              lines[li] = lines[li].replace(/^-\s+\[[ xX]\]/, cb.checked ? '- [x]' : '- [ ]');
              store(KEY, lines.join('\n'));
              const focused = document.activeElement === cb;
              render();
              if (focused) view.querySelectorAll('.wg-todo input')[k]?.focus();
            });
          });
        }
        // typing saves itself a moment later, and at once when the page goes away;
        // `dirty` keeps an editor that changed nothing from writing back old text
        let dirty = false, saveTimer = 0;
        function flush() {
          clearTimeout(saveTimer);
          if (!dirty) return;
          dirty = false;
          store(KEY, ta.value);
        }
        function touched() {
          dirty = true;
          clearTimeout(saveTimer);
          saveTimer = setTimeout(flush, 250);
        }
        // the notes changed elsewhere (another tab, the command palette)
        function pull() {
          if (dirty) return; // what's being typed here wins
          if (ta.hidden) { render(); return; }
          const src = loadStored(KEY) || '';
          if (ta.value === src) return;
          const a = ta.selectionStart, b = ta.selectionEnd;
          ta.value = src;
          ta.setSelectionRange(a, b);
        }
        function edit() {
          ta.value = loadStored(KEY) || '';
          view.hidden = open.hidden = true;
          ta.hidden = false;
          ta.focus();
        }
        function done() {
          flush();
          ta.hidden = true;
          view.hidden = open.hidden = false;
          render();
        }
        // ticking a to-do must not bubble up and open the editor (which would
        // load the pre-tick text and save it back over the tick on blur)
        view.addEventListener('click', e => { if (!e.target.closest('.wg-todo')) edit(); });
        ta.addEventListener('blur', done);
        ta.addEventListener('input', touched);
        ta.addEventListener('keydown', e => {
          // Ctrl/Cmd+Shift+1..5 prefix the current line, like Bonjourr's notes
          if ((e.ctrlKey || e.metaKey) && e.shiftKey) {
            // e.code, not e.key: with Shift held the key is '!', '@', … not a digit
            const prefixes = { Digit1: '# ', Digit2: '## ', Digit3: '### ', Digit4: '- ', Digit5: '- [ ] ',
              Numpad1: '# ', Numpad2: '## ', Numpad3: '### ', Numpad4: '- ', Numpad5: '- [ ] ' };
            const p = prefixes[e.code];
            if (p) {
              e.preventDefault();
              const s = ta.selectionStart;
              const lineStart = ta.value.lastIndexOf('\n', s - 1) + 1;
              ta.value = ta.value.slice(0, lineStart) + p + ta.value.slice(lineStart);
              ta.selectionStart = ta.selectionEnd = lineStart + p.length;
              touched(); // setting .value fires no input event
            }
          }
          if (e.key === 'Escape' || ((e.ctrlKey || e.metaKey) && e.key === 'Enter')) { done(); open.focus(); }
        });
        const onStorage = e => { if (e.key === KEY || e.key === null) pull(); };
        const onVisible = () => (document.hidden ? flush() : pull());
        addEventListener('storage', onStorage);
        addEventListener('pagehide', flush);
        addEventListener('pageshow', pull); // a page restored by Back missed the events
        document.addEventListener('visibilitychange', onVisible);
        document.addEventListener('home:notes-changed', pull);
        render();
        return () => {
          flush();
          removeEventListener('storage', onStorage);
          removeEventListener('pagehide', flush);
          removeEventListener('pageshow', pull);
          document.removeEventListener('visibilitychange', onVisible);
          document.removeEventListener('home:notes-changed', pull);
        };
      },
    },

    pomo: {
      name: 'Pomodoro',
      blurb: 'focus timer — countdown also in the tab title',
      mount(body) {
        const KEY = 'home:pomo';
        const load = () => { try { return JSON.parse(loadStored(KEY)); } catch (e) { return null; } };
        const save = s => { store(KEY, JSON.stringify(s)); pomoAlarm(s); };
        const cfg = () => loadPomoCfg();
        const fresh = () => ({ mode: 'work', running: false, endsAt: 0, left: cfg().work * 60000, focus: false, done: 0 });
        // localStorage is the single source of truth, so several open new tabs
        // share one timer instead of each running (and ringing) their own
        const sync = () => { const v = load(); st = v && typeof v === 'object' ? v : fresh(); };
        let st = null;
        sync();
        // a session that ended while no tab was open just advances silently
        // (render isn't touched here — the card elements don't exist yet)
        if (st.running && st.endsAt <= Date.now()) advance(true);
        function advance(silent) {
          sync();
          // another tab may have advanced it already — then just follow along
          if (silent !== 'skip' && !(st.running && st.endsAt <= Date.now())) return false;
          const ended = st.mode, late = Date.now() - st.endsAt;
          if (st.mode === 'work') { st.done = (st.done || 0) + 1; st.mode = st.done % 4 === 0 ? 'long' : 'short'; }
          else st.mode = 'work';
          st.left = cfg()[st.mode] * 60000;
          st.endsAt = Date.now() + st.left;
          st.running = true;
          save(st);
          if (silent !== true) {
            ring();
            say({ work: 'Pomodoro: back to work', short: 'Pomodoro: short break', long: 'Pomodoro: long break' }[st.mode]);
          }
          // noticed late (a throttled background tab): the alarm already told you
          if (silent === false && late < POMO_ALARM_LAG) pomoNotify(ended);
          return true;
        }
        function ring() {
          try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            ring.ac = ring.ac || new AC();
            const ac = ring.ac;
            for (let i = 0; i < 3; i++) {
              const o = ac.createOscillator(), g = ac.createGain();
              o.type = 'square';
              o.frequency.value = i % 2 ? 660 : 880;
              o.connect(g); g.connect(ac.destination);
              const t0 = ac.currentTime + i * 0.3;
              g.gain.setValueAtTime(0.0001, t0);
              g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02);
              g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.26);
              o.start(t0); o.stop(t0 + 0.28);
            }
          } catch (e) { }
        }
        const card = document.createElement('div');
        card.className = 'wg-pomo';
        const time = document.createElement('div');
        time.className = 'wg-pomo-time';
        const mode = document.createElement('div');
        mode.className = 'wg-pomo-mode';
        const btns = document.createElement('div');
        btns.className = 'wg-pomo-btns';
        const start = document.createElement('button');
        start.type = 'button'; start.className = 'wall-btn';
        const skip = document.createElement('button');
        skip.type = 'button'; skip.className = 'wall-btn'; skip.textContent = 'skip';
        const focus = document.createElement('button');
        focus.type = 'button'; focus.className = 'wall-btn';
        const doneEl = document.createElement('div');
        doneEl.className = 'wg-pomo-done';
        btns.append(start, skip, focus);
        card.append(time, mode, btns, doneEl);
        body.appendChild(card);
        const fmt = ms => {
          const s = Math.max(0, Math.ceil(ms / 1000));
          return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
        };
        function render() {
          const ms = st.running ? st.endsAt - Date.now() : (st.left || cfg()[st.mode] * 60000);
          time.textContent = fmt(ms);
          mode.textContent = st.mode + (st.running ? '' : ' · paused');
          start.textContent = st.running ? 'pause' : 'start';
          focus.textContent = st.focus ? 'focus on' : 'focus off';
          focus.classList.toggle('active', !!st.focus);
          doneEl.textContent = st.done ? `${st.done} pomodoro${st.done === 1 ? '' : 's'} done` : '';
          document.body.classList.toggle('pomo-focus', !!st.focus && st.running);
          renderTabTitle();
        }
        const toggleRun = () => {
          sync();
          if (st.running) { st.left = Math.max(0, st.endsAt - Date.now()); st.running = false; st.endsAt = 0; }
          else { st.endsAt = Date.now() + (st.left || cfg()[st.mode] * 60000); st.running = true; }
          save(st); render();
        };
        const skipNow = () => { advance('skip'); render(); };
        const toggleFocus = () => { sync(); st.focus = !st.focus; save(st); render(); };
        start.addEventListener('click', toggleRun);
        skip.addEventListener('click', skipNow);
        focus.addEventListener('click', toggleFocus);
        // the command palette drives the timer through this event
        const onCmd = e => ({ toggle: toggleRun, skip: skipNow, focus: toggleFocus }[e.detail]?.());
        document.addEventListener('home:pomo-cmd', onCmd);
        const timer = setInterval(() => {
          sync();
          // whichever tab notices first advances (and rings); advance() re-reads
          // storage, so the others then see the new session and stay quiet
          if (st.running && st.endsAt <= Date.now()) advance(false);
          render();
        }, 500);
        render();
        pomoAlarm(st); // after an import or an update there may be none yet
        return () => {
          clearInterval(timer);
          pomoAlarm(null);
          document.removeEventListener('home:pomo-cmd', onCmd);
          document.body.classList.remove('pomo-focus');
          renderTabTitle();
        };
      },
    },

    countdown: {
      name: 'Countdown',
      blurb: 'days until (or since) your dates',
      mount(body) {
        const KEY = 'home:countdowns';
        const save = l => { store(KEY, JSON.stringify(l.slice(0, 30))); render(); };
        const name = mk('input', 'set-input', null, { type: 'text', maxLength: 40, placeholder: 'What for?', 'aria-label': 'Countdown name' });
        const date = mk('input', 'set-input', null, { type: 'date', 'aria-label': 'Date' });
        const yearly = mk('input', '', null, { type: 'checkbox' });
        const yl = mk('label', 'set-check');
        yl.append(yearly, 'Every year');
        const list = listWidget(body, {
          addLabel: '+ Add date', fields: [name, date, yl],
          onAdd() {
            if (!name.value.trim()) return 'Give it a name.';
            if (!date.value) return 'Pick a date.';
            save([...loadList(KEY), { id: newId(), name: name.value.trim(), date: date.value, yearly: yearly.checked }]);
          },
        });
        // days from today; yearly dates roll over to their next occurrence
        function target(c) {
          const [y, m, d] = String(c.date).split('-').map(Number);
          const today = localDay(Date.now());
          let t = Date.UTC(y, m - 1, d);
          if (c.yearly) {
            const now = new Date(today).getUTCFullYear();
            t = Date.UTC(now, m - 1, d);
            if (t < today) t = Date.UTC(now + 1, m - 1, d);
          }
          return { t, left: Math.round((t - today) / 864e5) };
        }
        function render() {
          const items = loadList(KEY).filter(c => c.name && /^\d{4,}-\d\d-\d\d$/.test(c.date)).map(c => ({ c, ...target(c) }));
          // what's coming first, then the past, most recent first
          items.sort((a, b) => (a.left < 0) - (b.left < 0) || Math.abs(a.left) - Math.abs(b.left));
          list.textContent = '';
          if (!items.length) list.append(mk('div', 'wg-notes-empty', 'A birthday, a trip, a deadline…'));
          for (const { c, t, left } of items) {
            const row = mk('div', 'wg-row' + (left < 0 ? ' past' : ''));
            const text = mk('div', 'wg-row-text');
            const day = new Date(t).toLocaleDateString([], { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
            text.append(mk('div', 'wg-row-name', c.name), mk('div', 'wg-row-sub', day + (c.yearly ? ' · yearly' : '')));
            const n = Math.abs(left);
            row.append(text, mk('div', 'wg-row-val', left === 0 ? 'today' : `${n} day${n === 1 ? '' : 's'}${left < 0 ? ' ago' : ''}`),
              removeBtn(`Remove ${c.name}`, () => save(loadList(KEY).filter(x => x.id !== c.id))));
            list.append(row);
          }
        }
        let shown = localDay(Date.now());
        const timer = setInterval(() => { const d = localDay(Date.now()); if (d !== shown) { shown = d; render(); } }, 30000);
        const off = onKeyChange(KEY, render);
        render();
        return () => { clearInterval(timer); off(); };
      },
    },

    clocks: {
      name: 'World clocks',
      blurb: 'the time in other cities',
      mount(body) {
        const KEY = 'home:clocks';
        const load = () => loadList(KEY).filter(z => typeof z === 'string' && HomeLib.findZone(z));
        const save = l => { store(KEY, JSON.stringify([...new Set(l)].slice(0, 12))); render(); };
        const city = mk('input', 'set-input', null, { type: 'text', maxLength: 40, placeholder: 'City, e.g. Tokyo', 'aria-label': 'City or time zone' });
        const list = listWidget(body, {
          addLabel: '+ Add city', fields: [city],
          onAdd() {
            const z = HomeLib.findZone(city.value);
            if (!z) return 'No time zone found. Try the nearest big city.';
            save([...load(), z]);
          },
        });
        let rows = [];
        function render() {
          list.textContent = '';
          rows = [];
          const zones = load();
          if (!zones.length) list.append(mk('div', 'wg-notes-empty', 'Add the cities you keep looking up.'));
          for (const z of zones) {
            const row = mk('div', 'wg-row');
            const text = mk('div', 'wg-row-text');
            const sub = mk('div', 'wg-row-sub'), val = mk('div', 'wg-row-val');
            text.append(mk('div', 'wg-row-name', HomeLib.cityOf(z)), sub);
            row.append(text, val, removeBtn(`Remove ${HomeLib.cityOf(z)}`, () => save(load().filter(x => x !== z))));
            list.append(row);
            rows.push({ z, sub, val });
          }
          update();
        }
        function update() {
          const now = Date.now();
          const here = HomeLib.wallParts(now, '');
          const h12 = loadStored('home:clock') === '12';
          for (const { z, sub, val } of rows) {
            const w = HomeLib.wallParts(now, z);
            const mm = String(w.mi).padStart(2, '0');
            const time = h12 ? `${w.h % 12 || 12}:${mm} ${w.h < 12 ? 'AM' : 'PM'}` : `${String(w.h).padStart(2, '0')}:${mm}`;
            const day = HomeLib.dayDiff(w, here);
            const diff = day * 1440 + (w.h - here.h) * 60 + (w.mi - here.mi);
            const a = Math.abs(diff), hrs = `${Math.floor(a / 60)}${a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''}h`;
            const label = `${day === 0 ? 'Today' : day > 0 ? 'Tomorrow' : 'Yesterday'}, ${diff === 0 ? 'same time' : (diff > 0 ? '+' : '−') + hrs}`;
            if (val.textContent !== time) val.textContent = time;
            if (sub.textContent !== label) sub.textContent = label;
          }
        }
        const timer = setInterval(update, 1000);
        const off = onKeyChange(KEY, render);
        render();
        return () => { clearInterval(timer); off(); };
      },
    },

    habits: {
      name: 'Habits',
      blurb: 'tick off a week at a time, keep the streak',
      mount(body) {
        // [{ id, name, days: ['2026-12-22', …] }]
        const KEY = 'home:habits';
        const load = () => loadList(KEY).filter(h => h.name && Array.isArray(h.days));
        const save = l => { store(KEY, JSON.stringify(l.slice(0, 20))); render(); };
        const name = mk('input', 'set-input', null, { type: 'text', maxLength: 40, placeholder: 'Habit, e.g. Read', 'aria-label': 'Habit name' });
        const list = listWidget(body, {
          addLabel: '+ Add habit', fields: [name],
          onAdd() {
            if (!name.value.trim()) return 'Give it a name.';
            save([...load(), { id: newId(), name: name.value.trim(), days: [] }]);
          },
        });
        // consecutive days up to today; an unticked today doesn't break it yet
        function streak(days, today) {
          const has = new Set(days);
          let t = has.has(dayKey(today)) ? today : today - 864e5, n = 0;
          while (has.has(dayKey(t))) { n++; t -= 864e5; }
          return n;
        }
        function toggle(id, key) {
          const l = load();
          const h = l.find(x => x.id === id);
          if (!h) return;
          const oldest = dayKey(localDay(Date.now()) - 400 * 864e5);
          h.days = (h.days.includes(key) ? h.days.filter(d => d !== key) : [...h.days, key]).filter(d => d >= oldest).sort();
          save(l);
        }
        function render() {
          const focus = list.contains(document.activeElement) ? document.activeElement.dataset.k : null;
          const today = localDay(Date.now());
          list.textContent = '';
          const habits = load();
          if (!habits.length) list.append(mk('div', 'wg-notes-empty', 'Small things, every day.'));
          for (const h of habits) {
            const row = mk('div', 'wg-habit');
            const head = mk('div', 'wg-habit-head');
            const n = streak(h.days, today);
            head.append(mk('span', 'wg-row-name', h.name), mk('span', 'wg-row-sub', n ? `${n}-day streak` : ''),
              removeBtn(`Remove ${h.name}`, async () => {
                if (!h.days.length || await ask(`Remove “${h.name}” and its history?`, { yes: 'Remove', danger: true })) save(load().filter(x => x.id !== h.id));
              }));
            const days = mk('div', 'wg-habit-days');
            for (let i = 6; i >= 0; i--) {
              const t = today - i * 864e5, key = dayKey(t), on = h.days.includes(key);
              const fmt = o => new Date(t).toLocaleDateString([], { timeZone: 'UTC', ...o });
              const long = i === 0 ? 'Today' : fmt({ weekday: 'long', day: 'numeric', month: 'long' });
              const b = mk('button', 'wg-day' + (on ? ' on' : '') + (i === 0 ? ' today' : ''), fmt({ weekday: 'narrow' }),
                { type: 'button', title: long, 'aria-label': `${h.name}, ${long}`, 'aria-pressed': String(on) });
              b.dataset.k = h.id + key;
              b.addEventListener('click', () => toggle(h.id, key));
              days.append(b);
            }
            row.append(head, days);
            list.append(row);
          }
          if (focus) [...list.querySelectorAll('[data-k]')].find(b => b.dataset.k === focus)?.focus();
        }
        let shown = localDay(Date.now());
        const timer = setInterval(() => { const d = localDay(Date.now()); if (d !== shown) { shown = d; render(); } }, 30000);
        const off = onKeyChange(KEY, render);
        render();
        return () => { clearInterval(timer); off(); };
      },
    },

    calendar: {
      name: 'Calendar',
      blurb: 'next events from an ICS link',
      mount(body) {
        const KEY = 'home:ics', CACHE = 'home:icsCache';
        const STALE = 30 * 60 * 1000, SPAN = 30 * 864e5, SHOWN = 8;
        const getUrl = () => loadStored(KEY) || '';
        const getCache = () => {
          try { const c = JSON.parse(loadStored(CACHE)); return c && c.url === getUrl() && Array.isArray(c.events) ? c : null; } catch (e) { return null; }
        };
        let busy = false, error = '', editing = false, gone = false;

        const list = mk('div', 'wg-list');
        const form = mk('form', 'wg-form');
        form.noValidate = true;
        const urlIn = mk('input', 'set-input', null, { type: 'text', spellcheck: false, autocomplete: 'off', placeholder: 'https://…/basic.ics', 'aria-label': 'Calendar ICS link' });
        const btns = mk('div', 'wg-form-btns');
        const connect = mk('button', 'wall-btn', 'Connect', { type: 'submit' });
        const cancel = mk('button', 'wall-btn', 'Cancel', { type: 'button' });
        const disconnect = mk('button', 'wall-btn', 'Disconnect', { type: 'button' });
        btns.append(connect, cancel, disconnect);
        form.append(urlIn, mk('div', 'wg-row-sub', 'Google Calendar: Settings → your calendar → “Secret address in iCal format”. The link stays on this computer.'), btns);
        const status = mk('div', 'wg-err', '', { role: 'status' });
        const foot = mk('div', 'wg-form-btns');
        const refresh = mk('button', 'wall-btn', 'Refresh', { type: 'button' });
        const change = mk('button', 'wall-btn', 'Change link', { type: 'button' });
        foot.append(refresh, change);
        body.append(list, form, status, foot);

        function render() {
          const url = getUrl(), cache = getCache();
          form.hidden = !!url && !editing;
          cancel.hidden = disconnect.hidden = !url;
          foot.hidden = !url || editing;
          list.hidden = !url || editing;
          refresh.disabled = busy;
          refresh.textContent = busy ? 'Loading…' : 'Refresh';
          status.textContent = error;
          list.textContent = '';
          if (!url || !cache) return;
          const now = Date.now(), today = localDay(now);
          const h12 = loadStored('home:clock') === '12';
          const time = ms => new Date(ms).toLocaleTimeString([], h12 ? { hour: 'numeric', minute: '2-digit', hour12: true } : { hour: '2-digit', minute: '2-digit', hour12: false });
          const next = cache.events.filter(e => e.end > now || (e.start === e.end && e.start >= now)).slice(0, SHOWN);
          if (!next.length) list.append(mk('div', 'wg-notes-empty', 'Nothing in the next 30 days.'));
          let head = null;
          for (const e of next) {
            const day = Math.max(localDay(e.start), today); // already running → under today
            if (day !== head) {
              head = day;
              const n = Math.round((day - today) / 864e5);
              list.append(mk('div', 'wg-cal-day', n === 0 ? 'Today' : n === 1 ? 'Tomorrow'
                : new Date(day).toLocaleDateString([], { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })));
            }
            const row = mk('div', 'wg-cal-row' + (!e.allDay && e.start <= now ? ' now' : ''));
            const text = mk('div', 'wg-row-text');
            text.append(mk('div', 'wg-row-name', e.title, { title: e.title }));
            if (e.place) text.append(mk('div', 'wg-row-sub', e.place, { title: e.place }));
            row.append(mk('span', 'wg-cal-time', e.allDay ? 'all day' : e.start <= now ? 'now' : time(e.start)), text);
            if (!e.allDay) row.title = `${time(e.start)} – ${time(e.end)}`;
            list.append(row);
          }
        }

        async function load(force) {
          const url = getUrl();
          if (!url || busy) return;
          const cache = getCache();
          if (!force && cache && Date.now() - cache.ts < STALE) return;
          busy = true;
          render();
          try {
            let res;
            try { res = await fetch(url, { credentials: 'omit', cache: 'no-cache', signal: AbortSignal.timeout(15000) }); }
            catch (e) {
              throw new Error(!navigator.onLine ? 'You’re offline. Showing the last copy.'
                : ext ? 'Couldn’t reach the calendar. Check the link, or press Change link → Connect to allow access again.'
                  : 'This calendar doesn’t allow websites to read it. It works in the installed extension.');
            }
            if (!res.ok) throw new Error(`The calendar answered with error ${res.status}. The link may have been reset.`);
            let events;
            try { events = HomeLib.parseIcs(await res.text()); }
            catch (e) { throw new Error('That link isn’t an ICS calendar.'); }
            const now = Date.now();
            const upcoming = HomeLib.expandEvents(events, now, now + SPAN).slice(0, 80);
            if (getUrl() === url) store(CACHE, JSON.stringify({ url, ts: now, events: upcoming }));
            error = '';
          } catch (e) { error = e.message; }
          busy = false;
          if (gone) return;
          render();
          if (getUrl() !== url) load(true); // changed while loading
        }

        form.addEventListener('submit', async e => {
          e.preventDefault();
          let u = null;
          try { u = new URL(urlIn.value.trim().replace(/^webcals?:/i, 'https:')); } catch (err) { }
          if (!u || u.protocol !== 'https:') { status.textContent = 'Paste a link that starts with https:// or webcal://'; return; }
          status.textContent = '';
          // reading another site needs your OK, asked for that one site only
          if (ext && ext.permissions) {
            let ok = false;
            try { ok = await ext.permissions.request({ origins: [`${u.protocol}//${u.hostname}/*`] }); } catch (err) { }
            if (!ok) { status.textContent = `Home needs access to ${u.hostname} to read the calendar.`; return; }
          }
          store(KEY, u.href);
          editing = false;
          error = '';
          load(true);
          render();
        });
        change.addEventListener('click', () => { editing = true; error = ''; urlIn.value = getUrl(); render(); urlIn.focus(); });
        cancel.addEventListener('click', () => { editing = false; render(); });
        disconnect.addEventListener('click', () => {
          try { localStorage.removeItem(KEY); localStorage.removeItem(CACHE); } catch (e) { }
          editing = false;
          error = '';
          urlIn.value = '';
          render();
        });
        refresh.addEventListener('click', () => load(true));
        const poll = () => { if (!document.hidden) { load(false); if (!editing) render(); } };
        const timer = setInterval(poll, 60000);
        document.addEventListener('visibilitychange', poll);
        const offs = [onKeyChange(KEY, () => { if (!editing) render(); }), onKeyChange(CACHE, () => { if (!editing) render(); })];
        render();
        load(false);
        return () => { gone = true; clearInterval(timer); document.removeEventListener('visibilitychange', poll); offs.forEach(f => f()); };
      },
    },
  };

  const modTab = document.getElementById('mod-tab');
  const modLayer = document.getElementById('mod-layer');
  const modBody = document.getElementById('mod-body');
  const modAdd = document.getElementById('mod-add');
  const modHide = document.getElementById('mod-hide');
  const modAddMenu = document.getElementById('mod-add-menu');

  let widgetSeq = 0;
  const widgetCleanups = new Map();

  function loadWidgets() {
    try {
      const v = JSON.parse(localStorage.getItem('home:widgets'));
      // unknown types are kept — they may be provided by personal mods.js later
      return Array.isArray(v) ? [...new Set(v)] : [];
    } catch (e) { return []; }
  }
  function saveWidgets(list) { store('home:widgets', JSON.stringify([...new Set(list)])); }

  function addWidget(type, restore = false) {
    const def = WIDGETS[type];
    if (!def) return;
    const id = ++widgetSeq;

    const card = document.createElement('div');
    card.className = 'mod-card';
    card.dataset.idx = id;

    const head = document.createElement('div');
    head.className = 'mod-card-head';
    const name = document.createElement('h3');
    name.textContent = def.name;
    const rm = document.createElement('button');
    rm.className = 'mod-remove';
    rm.type = 'button';
    rm.textContent = '×';
    rm.title = 'Remove widget';
    rm.setAttribute('aria-label', `Remove ${def.name}`);
    rm.addEventListener('click', () => removeWidget(id, type));
    const pin = document.createElement('button');
    pin.className = 'mod-pin';
    pin.type = 'button';
    pin.title = 'Pin to the page';
    pin.setAttribute('aria-label', `Pin ${def.name} to the page`);
    pin.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 3h6l-1 6 4 4H6l4-4-1-6zM12 13v8" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>';
    pin.addEventListener('click', e => { e.stopPropagation(); togglePin(type); });
    head.appendChild(name);
    const mv = document.createElement('button');
    mv.className = 'mod-move';
    mv.type = 'button';
    mv.title = 'Move: pick a place, or press the arrow keys (Shift: 1 px)';
    mv.setAttribute('aria-label', `Move ${def.name}`);
    mv.setAttribute('aria-haspopup', 'menu');
    mv.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>';
    bindMoveButton(mv, card, type);
    head.appendChild(mv);
    head.appendChild(pin);
    head.appendChild(rm);
    card.appendChild(head);
    card.dataset.type = type;

    const body = document.createElement('div');
    body.className = 'mod-card-body';
    card.appendChild(body);
    modBody.appendChild(card);

    widgetCleanups.set(id, def.mount ? def.mount(body) : null);

    // free placement: a saved spot pins the card onto the page instead of the panel
    const stored = loadWidgetPos()[type];
    const savedPos = posToPx(stored);
    if (savedPos) { pinCard(card, savedPos.x, savedPos.y); placeStored(card, stored); }
    bindCardDrag(card, type);

    if (!restore) {
      const list = loadWidgets();
      list.push(type);
      saveWidgets(list);
      renderAddMenu();
      renderEmptyHint();
    }
    renderWidgetList();
  }

  function removeWidget(id, type) {
    const card = document.querySelector(`.mod-card[data-idx="${id}"]`);
    if (card) card.remove();
    widgetCleanups.get(id)?.();
    widgetCleanups.delete(id);
    const list = loadWidgets();
    const pos = list.indexOf(type);
    if (pos !== -1) list.splice(pos, 1);
    saveWidgets(list);
    const pp = loadWidgetPos();
    delete pp[type];
    saveWidgetPos(pp);
    renderAddMenu();
    renderEmptyHint();
    renderWidgetList();
  }

  function renderEmptyHint() {
    modBody.querySelector('.mod-empty')?.remove();
    if (modBody.querySelector('.mod-card')) return;
    const hint = document.createElement('div');
    hint.className = 'mod-empty';
    hint.textContent = 'Empty layer — add a widget with +';
    modBody.appendChild(hint);
  }

  function renderAddMenu() {
    const counts = {};
    loadWidgets().forEach(t => { counts[t] = (counts[t] || 0) + 1; });
    modAddMenu.innerHTML = '';
    for (const [type, def] of Object.entries(WIDGETS)) {
      const b = document.createElement('button');
      b.type = 'button';
      const added = (counts[type] || 0) > 0;
      if (added) b.disabled = true;
      b.innerHTML = `<strong>${def.name}</strong><span>${added ? 'already on the layer' : def.blurb}</span>`;
      b.addEventListener('click', () => {
        if (b.disabled) return;
        addWidget(type);
        modAddMenu.classList.remove('open');
        modAdd.focus();
      });
      modAddMenu.appendChild(b);
    }
  }

  function showLayer(open) {
    if (!open && modLayer.contains(document.activeElement)) modTab.focus();
    modLayer.classList.toggle('open', open);
    modTab.setAttribute('aria-expanded', String(open));
  }
  let layerAsked = false; // opened by hand although it covers the search box
  function setLayer(open) {
    layerAsked = open;
    showLayer(open);
    store('home:layerOpen', open ? '1' : '0');
  }
  // zoomed in (or in a small window) the panel would lie over the search box:
  // there it stays closed until you open it. Your saved choice is untouched.
  function fitLayer() {
    const a = modLayer.getBoundingClientRect(), b = searchEl.getBoundingClientRect();
    const covers = b.width > 0
      && a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
    if (!covers) layerAsked = false;
    showLayer(loadStored('home:layerOpen') !== '0' && (!covers || layerAsked));
  }
  addEventListener('resize', fitLayer);

  modTab.addEventListener('click', () => setLayer(!modLayer.classList.contains('open')));
  modHide.addEventListener('click', () => setLayer(false));
  modAdd.addEventListener('click', e => {
    e.stopPropagation();
    renderAddMenu();
    modAddMenu.classList.toggle('open');
    // the panel sits near the bottom of the screen: cap the list to the room
    // left below its top edge so it scrolls instead of running off-screen
    if (modAddMenu.classList.contains('open')) {
      modAddMenu.style.maxHeight = '';
      const top = modAddMenu.getBoundingClientRect().top;
      modAddMenu.style.maxHeight = Math.max(140, innerHeight - top - 14) + 'px';
    }
  });
  document.addEventListener('click', e => {
    if (!modAddMenu.contains(e.target) && e.target !== modAdd) modAddMenu.classList.remove('open');
  });
  document.addEventListener('keydown', e => {
    const inField = isTypingTarget(document.activeElement);
    if ((e.key === 'w' || e.key === 'W') && keysOn() && !inField && !modalOpen() && !e.ctrlKey && !e.metaKey && !e.altKey) {
      setLayer(!modLayer.classList.contains('open'));
    }
  });

  // first run seeds the bus tracker; afterwards the saved set is restored as-is
  if (loadStored('home:widgets') === null) saveWidgets(['bus']);
  loadWidgets().forEach(t => addWidget(t, true));
  saveWidgets(loadWidgets()); // normalize any legacy duplicates
  renderAddMenu();
  renderEmptyHint();
  fitLayer();

  /* ---------- widget alerts dock ---------- */

  // widgets (e.g. bus trackers in mods.js) pop alerts at the bottom of the
  // page. They all live in one dock: it stacks the visible ones without gaps
  // (a switched-off widget leaves no hole) and can be dragged anywhere —
  // the spot is remembered; double-click an alert to put the dock back.
  const alertDock = document.createElement('div');
  alertDock.className = 'mod-alerts';
  alertDock.id = 'mod-alerts';
  alertDock.setAttribute('aria-live', 'polite'); // an alert is read out when it shows
  alertDock.title = 'Drag to move · double-click to reset';
  document.body.appendChild(alertDock);
  function adoptAlert(el) {
    el.style.bottom = ''; // older mods positioned each alert themselves
    el.style.top = '';
    if (el.parentElement !== alertDock) alertDock.appendChild(el);
  }
  // any .mod-alert added straight to <body> (older mods.js) is moved in
  new MutationObserver(muts => {
    for (const m of muts) for (const n of m.addedNodes) {
      if (n.nodeType === 1 && n.classList.contains('mod-alert')) adoptAlert(n);
    }
  }).observe(document.body, { childList: true });
  function placeAlertDock() {
    let p = null;
    try { p = JSON.parse(loadStored('home:alertPos')); } catch (e) { }
    if (!p || !isFinite(p.fx) || !isFinite(p.fy)) {
      alertDock.classList.remove('moved');
      alertDock.style.left = alertDock.style.top = '';
      return;
    }
    alertDock.classList.add('moved');
    const r = alertDock.getBoundingClientRect();
    const x = p.cx ? (innerWidth - r.width) / 2 : p.fx * innerWidth;
    const y = p.cy ? (innerHeight - r.height) / 2 : p.fy * innerHeight;
    alertDock.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x)) + 'px';
    alertDock.style.top = Math.max(8, Math.min(innerHeight - r.height - 8, y)) + 'px';
  }
  /* ---------- snap grid & alignment guides ----------
     While a pinned widget or the alert stack is dragged, its position snaps
     to a grid (Settings → Widgets → Placement → Snap: off / fine 8px / grid 24px / wide
     48px), and — when guides are on — to the page centre and the edges and
     centres of the other pinned things, drawing a guide line for each match.
     Hold Alt while dragging to place freely. (Function declarations only:
     restored widgets are pinned before this part of the file has run.) */
  function snapGridSize() {
    const raw = loadStored('home:snapGrid');
    if (raw == null || raw === '') return 8; // the old fixed 8px behaviour
    const v = +raw;
    return [0, 8, 24, 48].includes(v) ? v : 8;
  }
  function snapGuidesOn() { return loadStored('home:snapGuides') !== '0'; }
  function snapOverlay() {
    let o = document.getElementById('snap-overlay');
    if (!o) {
      o = document.createElement('div');
      o.id = 'snap-overlay';
      o.className = 'snap-overlay';
      o.setAttribute('aria-hidden', 'true');
      document.body.appendChild(o);
    }
    return o;
  }
  function snapBegin() {
    const o = snapOverlay(), g = snapGridSize();
    o.style.setProperty('--snap', g + 'px');
    o.classList.toggle('show-grid', g >= 24);
    o.classList.toggle('show-centre', snapGuidesOn());
    o.classList.add('on');
  }
  function snapEnd() {
    const o = document.getElementById('snap-overlay');
    if (!o) return;
    o.classList.remove('on');
    o.querySelectorAll('.snap-guide').forEach(n => n.remove());
  }
  // rects of everything a dragged element can line up with
  function snapTargets(el) {
    const rects = [];
    document.querySelectorAll('.mod-card.mod-float').forEach(c => {
      if (c !== el && c.offsetWidth) rects.push(c.getBoundingClientRect());
    });
    const dock = document.getElementById('mod-alerts');
    if (dock && dock !== el && dock.offsetWidth && dock.offsetHeight) rects.push(dock.getBoundingClientRect());
    return rects;
  }
  // one axis: the closest edge/centre match within reach, else the grid
  function snapAxis(pos, size, lines, grid) {
    const pts = [0, size / 2, size];
    let best = null;
    for (const l of lines) for (const off of pts) {
      const d = l.at - (pos + off);
      if (Math.abs(d) <= 6 && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, line: l };
    }
    if (best) return { pos: pos + best.d, line: best.line };
    return { pos: grid ? Math.round(pos / grid) * grid : Math.round(pos), line: null };
  }
  // snapped top-left for an element of size w×h dragged to (x, y)
  function snapPoint(el, x, y, w, h, free) {
    const o = snapOverlay();
    o.querySelectorAll('.snap-guide').forEach(n => n.remove());
    if (free) return { x: Math.round(x), y: Math.round(y) };
    const xs = [], ys = [];
    if (snapGuidesOn()) {
      xs.push({ at: innerWidth / 2, centre: true });
      ys.push({ at: innerHeight / 2, centre: true });
      for (const r of snapTargets(el)) {
        xs.push({ at: r.left }, { at: r.left + r.width / 2 }, { at: r.right });
        ys.push({ at: r.top }, { at: r.top + r.height / 2 }, { at: r.bottom });
      }
    }
    const g = snapGridSize();
    const sx = snapAxis(x, w, xs, g), sy = snapAxis(y, h, ys, g);
    for (const [hit, axis] of [[sx.line, 'v'], [sy.line, 'h']]) {
      if (!hit) continue;
      const line = document.createElement('div');
      line.className = `snap-guide ${axis}` + (hit.centre ? ' centre' : '');
      line.style[axis === 'v' ? 'left' : 'top'] = Math.round(hit.at) + 'px';
      o.appendChild(line);
    }
    return { x: sx.pos, y: sy.pos };
  }
  // is a w×h box at (x, y) centred on the page? (stored so it stays centred on resize)
  function centreFlags(x, y, w, h) {
    return {
      cx: Math.abs(x + w / 2 - innerWidth / 2) < 1.5,
      cy: Math.abs(y + h / 2 - innerHeight / 2) < 1.5,
    };
  }

  /* position lock: once things are where you want them, Settings → Widgets
     (or the right-click menu) locks pinned widgets and the alert stack so a
     stray drag or double-click can't move them. Pin/unpin buttons still work
     — those are deliberate. */
  function positionsLocked() { return loadStored('home:lockPos') === '1'; }
  function applyPositionLock() {
    const on = positionsLocked();
    document.body.classList.toggle('pos-locked', on);
    alertDock.title = on ? 'Positions are locked (Settings → Widgets)' : 'Drag to move · double-click to reset';
    const cb = document.getElementById('lock-pos');
    if (cb) cb.checked = on;
  }
  function setPositionLock(on) {
    store('home:lockPos', on ? '1' : '0');
    applyPositionLock();
  }

  alertDock.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.target.closest('.mod-alert') || positionsLocked()) return;
    const r = alertDock.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    let moved = false;
    const move = ev => {
      if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 5) return;
      if (!moved) snapBegin();
      moved = true;
      alertDock.classList.add('moved', 'dragging');
      const w = alertDock.offsetWidth, h = alertDock.offsetHeight;
      const s = snapPoint(alertDock, ev.clientX - dx, ev.clientY - dy, w, h, ev.altKey);
      alertDock.style.left = Math.max(8, Math.min(innerWidth - w - 8, s.x)) + 'px';
      alertDock.style.top = Math.max(8, Math.min(innerHeight - h - 8, s.y)) + 'px';
    };
    const up = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      alertDock.classList.remove('dragging');
      if (!moved) return;
      snapEnd();
      const x = parseFloat(alertDock.style.left), y = parseFloat(alertDock.style.top);
      const c = centreFlags(x, y, alertDock.offsetWidth, alertDock.offsetHeight);
      store('home:alertPos', JSON.stringify({ fx: x / innerWidth, fy: y / innerHeight, cx: c.cx, cy: c.cy }));
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
  });
  alertDock.addEventListener('dblclick', e => {
    if (!e.target.closest('.mod-alert') || positionsLocked()) return;
    try { localStorage.removeItem('home:alertPos'); } catch (err) { }
    placeAlertDock();
  });
  addEventListener('resize', placeAlertDock);
  // the dock is often empty when first placed; once alerts show up (and it
  // grows) re-clamp a moved dock so it never spills past the screen edge
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      if (alertDock.classList.contains('moved') && !alertDock.classList.contains('dragging')) placeAlertDock();
    }).observe(alertDock);
  }
  placeAlertDock();
  applyPositionLock();

  // personal local mods: a gitignored mods.js registers extra widgets here
  // (missing file is normal — the script tag silently removes itself)
  window.HOME_MODS = {
    // where a widget should put its alert element (see .mod-alert)
    alertHost: alertDock,
    register(id, def) {
      if (!id || !def || typeof def.mount !== 'function' || WIDGETS[id]) return;
      WIDGETS[id] = { name: def.name || id, blurb: def.blurb || '', mount: def.mount };
      const mounted = [...document.querySelectorAll('.mod-card')].map(c => c.dataset.type);
      loadWidgets().forEach(t => {
        if (t === id && !mounted.includes(id)) addWidget(id, true);
      });
      renderAddMenu();
      renderEmptyHint();
      renderWidgetList();
    },
  };
  const modsScript = document.createElement('script');
  modsScript.src = 'mods.js';
  modsScript.addEventListener('error', () => modsScript.remove());
  document.head.appendChild(modsScript);

  /* ================= search ================= */

  // bangs: "!yt cats" (or "cats !yt") searches another site without touching
  // the default engine. g / d / p mirror the provider dropdown.
  const BANGS = [
    { key: 'g',   name: 'Google',         url: 'https://www.google.com/search?q=', color: '#1a66d2' },
    { key: 'd',   name: 'DuckDuckGo',     url: 'https://duckduckgo.com/?q=', alias: ['ddg'], suggest: 'ddg', color: '#c2410c' },
    { key: 'p',   name: 'Perplexity',     url: 'https://www.perplexity.ai/search?q=', color: '#1a7480' },
    { key: 'b',   name: 'Bing',           url: 'https://www.bing.com/search?q=', color: '#0b6a75' },
    { key: 'yt',  name: 'YouTube',        url: 'https://www.youtube.com/results?search_query=', color: '#e00023' },
    { key: 'w',   name: 'Wikipedia',      url: 'https://en.wikipedia.org/w/index.php?search=', color: '#54595d' },
    { key: 'gh',  name: 'GitHub',         url: 'https://github.com/search?q=', color: '#24292f' },
    { key: 'r',   name: 'Reddit',         url: 'https://www.reddit.com/search/?q=', color: '#cf3a00' },
    { key: 'm',   name: 'Maps',           url: 'https://www.google.com/maps/search/', color: '#137a3c' },
    { key: 'i',   name: 'Images',         url: 'https://www.google.com/search?tbm=isch&q=', color: '#1a66d2' },
    { key: 'so',  name: 'Stack Overflow', url: 'https://stackoverflow.com/search?q=', color: '#b85a06' },
    { key: 'mdn', name: 'MDN',            url: 'https://developer.mozilla.org/en-US/search?q=', color: '#3b4fd8' },
    { key: 'npm', name: 'npm',            url: 'https://www.npmjs.com/search?q=', color: '#c12127' },
    { key: 'a',   name: 'Amazon',         url: 'https://www.amazon.com/s?k=', color: '#a35200' },
    { key: 'tr',  name: 'Translate',      url: 'https://translate.google.com/?sl=auto&tl=en&text=', color: '#1a66d2' },
    { key: 'x',   name: 'X',              url: 'https://x.com/search?q=', alias: ['twitter'], color: '#0f1419' },
    { key: 'sp',  name: 'Spotify',        url: 'https://open.spotify.com/search/', color: '#127a37' },
  ];
  // site search: Tab turns "yout" into a YouTube pill in the box, and what you
  // type next searches there. It's a bang underneath: fullQuery() puts the
  // "!yt " back, so history, suggestions and Enter treat both the same.
  let site = null;
  const fullQuery = (raw = input.value) => (site ? `!${site.key} ${raw.trim()}` : raw).trim();
  // what a full query looks like next to the pill
  const besidePill = q => (site && q.startsWith(`!${site.key} `) ? q.slice(site.key.length + 2) : q);
  const PROVIDER_BANG = { google: 'g', ddg: 'd', perplexity: 'p' };

  const bangLetter = b => b.letter || b.name[0].toUpperCase();

  // your own bangs (Settings → Search): [{ key, name, url }], url with {q}.
  // They come first, so one of yours can replace a built-in with the same key.
  const BANGS_KEY = 'home:bangs';
  const BANGS_MAX = 40;
  let customBangs = null; // parsed once, dropped whenever the stored list changes
  // null unless it's a usable http(s) template; "https://" may be left out
  function bangTemplate(raw) {
    const url = normalizeUrl(raw);
    // {q} is a search term, never part of the host
    if (/\s/.test(url) || /^https?:\/\/[^/?#]*\{q\}/i.test(url)) return null;
    try { return new URL(url).hostname ? url : null; } catch (e) { return null; }
  }
  const validBangKey = k => /^[^\s!]{1,16}$/.test(k);
  function loadBangs() {
    if (customBangs) return customBangs;
    let v = null;
    try { v = JSON.parse(loadStored(BANGS_KEY)); } catch (e) { }
    customBangs = (Array.isArray(v) ? v : [])
      .filter(b => b && typeof b.key === 'string' && validBangKey(b.key) && typeof b.url === 'string' && bangTemplate(b.url))
      // no autocomplete: it may be a private site, so terms aren't sent to Google
      .map(b => ({ key: b.key.toLowerCase(), name: String(b.name || b.key).slice(0, 24), url: bangTemplate(b.url), suggest: 'none', custom: true }));
    return customBangs;
  }
  function saveBangs(list) {
    store(BANGS_KEY, JSON.stringify(list.slice(0, BANGS_MAX).map(({ key, name, url }) => ({ key, name, url }))));
    customBangs = null;
  }
  function allBangs() {
    const own = loadBangs();
    return [...own, ...BANGS.filter(b => !own.some(o => o.key === b.key))];
  }
  const findBang = k => {
    const list = allBangs();
    return list.find(b => b.key === k) || list.find(b => (b.alias || []).includes(k));
  };

  function parseBang(q) {
    let m = q.match(/^!(\S+)(?:\s+([\s\S]*))?$/);
    if (m) { const b = findBang(m[1].toLowerCase()); if (b) return { b, q: (m[2] || '').trim() }; }
    m = q.match(/^([\s\S]*\S)\s+!(\S+)$/);
    if (m) { const b = findBang(m[2].toLowerCase()); if (b) return { b, q: m[1].trim() }; }
    return null;
  }
  // "!yt" alone opens the site itself
  const bangUrl = (b, q) => (q ? fillTemplate(b.url, q) : new URL(b.url).origin + '/');

  /* ---------- search prefs (settings → Search) ---------- */

  const openPref = () => (loadStored('home:open') === 'new' ? 'new' : 'same');
  const suggestOn = () => loadStored('home:suggest') !== 'off';
  const historyOn = () => loadStored('home:history') !== 'off';

  // generic one-of-N option row bound to a localStorage key
  function bindOpts(el, attr, key, def, after) {
    const cur = () => loadStored(key) || def;
    const render = () => {
      for (const b of el.querySelectorAll(`button[data-${attr}]`)) markOn(b, b.dataset[attr] === cur());
    };
    el.addEventListener('click', e => {
      const b = e.target.closest(`button[data-${attr}]`);
      if (!b) return;
      store(key, b.dataset[attr]);
      render();
      if (after) after();
    });
    render();
  }
  bindOpts(document.getElementById('open-opts'), 'open', 'home:open', 'same');
  bindSwitch('suggest-on', 'home:suggest', on => { if (!on) closeSuggestions(); });
  bindSwitch('history-on', 'home:history', () => {});

  /* ---------- recent searches (local only) ---------- */

  const HISTORY_KEY = 'home:searches';
  const HISTORY_MAX = 60;

  function loadHistory() {
    try {
      const v = JSON.parse(loadStored(HISTORY_KEY));
      return Array.isArray(v) ? v.filter(x => x && typeof x.q === 'string') : [];
    } catch (e) { return []; }
  }
  function saveHistory(list) { store(HISTORY_KEY, JSON.stringify(list.slice(0, HISTORY_MAX))); }
  function remember(q) {
    if (!historyOn() || !q) return;
    const low = q.toLowerCase();
    const list = loadHistory().filter(x => x.q.toLowerCase() !== low);
    list.unshift({ q, ts: Date.now() });
    saveHistory(list);
  }
  function forget(q) { saveHistory(loadHistory().filter(x => x.q !== q)); }
  function historyMatches(q, n, prefix = '') {
    if (!historyOn()) return [];
    const low = q.toLowerCase();
    const list = loadHistory().map(x => x.q).filter(s => s.toLowerCase() !== low && s.startsWith(prefix));
    const pre = list.filter(s => s.toLowerCase().startsWith(low));
    const mid = list.filter(s => !s.toLowerCase().startsWith(low) && s.toLowerCase().includes(low));
    return [...pre, ...mid].slice(0, n);
  }

  const historyClear = document.getElementById('history-clear');
  historyClear.addEventListener('click', () => {
    saveHistory([]);
    closeSuggestions();
    historyClear.textContent = 'Cleared ✓';
    historyClear.classList.add('flashed');
    say('Recent searches cleared');
    setTimeout(() => { historyClear.textContent = 'Clear'; historyClear.classList.remove('flashed'); }, 1400);
  });

  // bang cheat sheet in the Search tab
  function renderBangSheet() {
    const el = document.getElementById('set-bangs');
    el.textContent = '';
    const title = document.createElement('div');
    title.className = 'bang-title';
    title.textContent = 'Bangs — start (or end) a search with one to jump to another site:';
    el.appendChild(title);
    for (const b of allBangs()) {
      const row = document.createElement('div');
      row.className = 'bang-row';
      const code = document.createElement('code');
      code.textContent = '!' + b.key;
      const name = document.createElement('span');
      name.textContent = b.name;
      row.append(code, name);
      el.appendChild(row);
    }
  }
  renderBangSheet();

  // add / edit / remove your own bangs
  (function wireBangs() {
    const keyIn = document.getElementById('bang-key');
    const nameIn = document.getElementById('bang-name');
    const urlIn = document.getElementById('bang-url');
    const msg = document.getElementById('bang-msg');
    const listEl = document.getElementById('bang-list');

    function button(label, title, fn) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'wall-btn';
      b.textContent = label;
      b.title = title;
      b.setAttribute('aria-label', title);
      b.addEventListener('click', fn);
      return b;
    }
    function render() {
      listEl.textContent = '';
      for (const b of loadBangs()) {
        const row = document.createElement('div');
        row.className = 'preset-row';
        const code = document.createElement('code');
        code.textContent = '!' + b.key;
        const nm = document.createElement('span');
        nm.className = 'p-name';
        nm.textContent = b.name;
        nm.title = b.url;
        row.append(code, nm,
          button('Edit', `Edit !${b.key}`, () => {
            keyIn.value = b.key; nameIn.value = b.name; urlIn.value = b.url;
            msg.textContent = '';
            urlIn.focus();
          }),
          button('×', `Remove !${b.key}`, () => {
            saveBangs(loadBangs().filter(x => x.key !== b.key));
            msg.textContent = `Removed !${b.key}.`;
            refresh();
          }));
        listEl.appendChild(row);
      }
    }
    function refresh() {
      if (site) { // edited or removed while its pill is in the box
        const b = findBang(site.key);
        if (b) setSite(b, input.value); else clearSite();
      }
      render(); renderBangSheet(); renderProvider();
    }
    function add() {
      const key = keyIn.value.trim().replace(/^!/, '').toLowerCase();
      const url = urlIn.value.trim() && bangTemplate(urlIn.value);
      if (!validBangKey(key)) { msg.textContent = 'Give it a short key without spaces, like “jira”.'; keyIn.focus(); return; }
      if (!url) { msg.textContent = 'That address doesn’t work. Try something like https://example.com/search?q={q}'; urlIn.focus(); return; }
      const list = loadBangs().slice();
      const i = list.findIndex(b => b.key === key);
      if (i < 0 && list.length >= BANGS_MAX) { msg.textContent = `You can save up to ${BANGS_MAX} bangs.`; return; }
      const bang = { key, name: nameIn.value.trim() || new URL(url).hostname.replace(/^www\./, ''), url };
      if (i < 0) list.push(bang); else list[i] = bang;
      saveBangs(list);
      msg.textContent = i >= 0 ? `Updated !${key}.`
        : BANGS.some(b => b.key === key) ? `Saved. !${key} now replaces the built-in one.`
          : `Saved. Try !${key} in the search box.`;
      keyIn.value = nameIn.value = urlIn.value = '';
      refresh();
    }
    document.getElementById('bang-add').addEventListener('click', add);
    for (const el of [keyIn, nameIn, urlIn]) el.addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
    addEventListener('storage', e => {
      if (e.key === BANGS_KEY || e.key === null) { customBangs = null; refresh(); }
    });
    render();
  })();

  /* ---------- provider dropdown + engine row ---------- */

  const engineOpts = document.getElementById('engine-opts');
  function renderEngineOpts() {
    engineOpts.innerHTML = '';
    for (const p of allProviders()) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.engine = p.id;
      b.textContent = p.name;
      engineOpts.appendChild(b);
    }
    renderProvider();
  }
  renderEngineOpts();
  engineOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-engine]');
    if (b) setProvider(allProviders().find(p => p.id === b.dataset.engine), false);
  });

  function renderProvider() {
    // a bang typed in the box temporarily takes over the chip
    const q = fullQuery();
    const cmd = isCmd(q);
    const bang = cmd ? null : parseBang(q);
    btn.classList.toggle('bang-on', cmd || !!bang);
    ico.textContent = cmd ? '>' : bang ? bangLetter(bang.b) : provider.letter;
    nameEl.textContent = cmd ? 'Command' : bang ? bang.b.name : provider.name;
    for (const li of menu.children) {
      li.setAttribute('aria-selected', li.dataset.id === provider.id ? 'true' : 'false');
    }
    for (const b of engineOpts.children) markOn(b, b.dataset.engine === provider.id);
  }

  function setProvider(p, refocus = true) {
    if (!p) return;
    provider = p;
    store('home:provider', p.id);
    renderProvider();
    close();
    if (refocus) {
      clearSite(); // picking an engine means searching with it
      input.focus();
      if (input.value.trim()) onInput(); // re-ask the new engine for suggestions
    }
  }

  const CHECK = '<svg class="check" viewBox="0 0 24 24" fill="none"><path d="M5 12l5 5 9-10" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function renderProviderMenu() {
    menu.innerHTML = '';
    for (const p of allProviders()) {
      const li = document.createElement('li');
      li.dataset.id = p.id;
      li.setAttribute('role', 'option');
      // the custom engine's name is user text: escape it before it hits innerHTML
      const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      li.innerHTML = `<span class="provider-ico">${esc(p.letter)}</span><span>${esc(p.name)}</span><span class="menu-bang">${PROVIDER_BANG[p.id] ? '!' + PROVIDER_BANG[p.id] : ''}</span>${CHECK}`;
      li.addEventListener('click', () => setProvider(p));
      menu.appendChild(li);
    }
  }
  renderProviderMenu();

  let menuIdx = -1;
  function renderMenuActive() {
    [...menu.children].forEach((li, i) => {
      li.id = `engine-${i}`;
      li.classList.toggle('active', i === menuIdx);
    });
    // focus stays on the button; this tells screen readers which row is current
    if (isOpen() && menu.children[menuIdx]) btn.setAttribute('aria-activedescendant', `engine-${menuIdx}`);
    else btn.removeAttribute('aria-activedescendant');
  }
  function open() {
    wrap.classList.add('open');
    btn.setAttribute('aria-expanded', 'true');
    // by id: the custom provider is rebuilt from storage, so it's never === provider
    menuIdx = allProviders().findIndex(p => p.id === provider.id);
    renderMenuActive();
  }
  function close() {
    wrap.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
    btn.removeAttribute('aria-activedescendant');
  }
  const isOpen = () => wrap.classList.contains('open');

  btn.addEventListener('click', e => { e.stopPropagation(); isOpen() ? close() : open(); });
  btn.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen()) { open(); return; }
      const n = allProviders().length;
      menuIdx = (menuIdx + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
      renderMenuActive();
    } else if ((e.key === 'Enter' || e.key === ' ') && isOpen() && menuIdx >= 0) {
      e.preventDefault();
      const p = allProviders()[menuIdx];
      if (p) setProvider(p);
    } else if (e.key === 'Escape' && isOpen()) {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') close();
  });
  document.addEventListener('click', e => { if (!wrap.contains(e.target)) close(); });
  btn.title = 'Search engine — Alt+↑/↓ in the box switches it';
  renderProvider();

  /* ---------- navigation ---------- */

  // mode: 'same' (this tab), 'new' (foreground tab), 'bg' (background tab);
  // undefined follows the Open setting
  function navigate(url, mode) {
    closeSuggestions();
    if (!mode) mode = openPref();
    if (mode === 'same') { location.href = url; return; }
    const api = tabsApi();
    if (api && api.tabs.create) api.tabs.create({ url, active: mode !== 'bg' });
    else window.open(url, '_blank', 'noopener');
    input.value = '';
    clearSite();
    updatePhVisibility();
    renderProvider();
  }

  // Ctrl/Cmd/middle click → background tab, Shift click → new tab
  const mouseMode = e => (e.ctrlKey || e.metaKey || e.button === 1 ? 'bg' : e.shiftKey ? 'new' : undefined);
  // Ctrl/Cmd/Alt+Enter → new tab (like the omnibox), Shift+Enter → background
  const keyMode = e => (e.ctrlKey || e.metaKey || e.altKey ? 'new' : e.shiftKey ? 'bg' : undefined);

  // the one place a typed query turns into a destination
  function go(text, mode) {
    const q = text.trim();
    if (!q) return;
    remember(q);
    const bang = parseBang(q);
    if (bang) return navigate(bangUrl(bang.b, bang.q), mode);
    if (looksLikeUrl(q)) return navigate(normalizeUrl(q), mode);
    navigate(engineUrl(q), mode);
  }

  // a picked suggestion always searches (even if it looks like a domain),
  // through the bang that was active when it was offered
  function searchTerm(s, bang, mode) {
    remember(bang ? `!${bang.key} ${s}` : s);
    navigate(bang ? bangUrl(bang, s) : engineUrl(s), mode);
  }

  function submit(mode) {
    const q = fullQuery();
    if (!q) { input.focus(); return; }
    if (isCmd(q)) {
      // reopen the list if it was dismissed; run only what's highlighted
      if (suggestOpenState() && active >= 0) rows[active].run(mode);
      else { input.focus(); onInput(); }
      return;
    }
    const calc = parseBang(q) ? null : tryCalc(q) || tryConvert(q);
    if (calc && !looksLikeUrl(q)) {
      // a pure math expression shows its result card, copied for you
      baseQuery = input.value;
      show(compose(q, extrasFor(q)));
      copyCalc(calc);
      return;
    }
    go(q, mode);
  }

  document.getElementById('submit').addEventListener('click', e => submit(mouseMode(e)));

  /* ---------- vanishing placeholder ---------- */

  const PLACEHOLDERS = [
    'Search the web…',
    "Type 'youtube' and press Tab to search there",
    "Try '!yt lofi beats'",
    "Type '>' to run a command",
    'Paste a link — Enter opens it',
    "Type 'sqrt(2) * pi' for instant math",
    "Convert things: '50 usd in eur'",
    "Try '3pm est in cet'",
    'Ctrl+Enter opens results in a new tab',
    "End with '!w' to search Wikipedia",
    'Alt+↑/↓ switches the search engine',
  ];
  const phEl = document.getElementById('vanish-ph');
  let phIdx = 0, phBusy = false;

  function phApply() {
    phEl.textContent = site ? 'Enter search terms' : PLACEHOLDERS[phIdx];
  }

  function updatePhVisibility() {
    const empty = input.value === '';
    if (empty) phApply();
    else if (phBusy) {
      // a hint mid-swap would animate back over the typed text
      phEl.getAnimations().forEach(a => a.cancel());
      phBusy = false;
    }
    phEl.style.opacity = empty ? '1' : '0';
  }

  function phNext() {
    if (phBusy) return;
    phBusy = true;
    const out = phEl.animate(
      [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-10px)' }],
      { duration: 240, easing: 'ease-in' }
    );
    out.onfinish = () => {
      phIdx = (phIdx + 1) % PLACEHOLDERS.length;
      phApply();
      const inn = phEl.animate(
        [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
        { duration: 260, easing: 'ease-out' }
      );
      inn.onfinish = () => { phBusy = false; };
    };
  }

  function phTick() {
    if (input.value === '' && !site && !phBusy && !stillness.on) phNext();
    setTimeout(phTick, 3500);
  }

  // the animated overlay takes over from the static placeholder attribute
  input.placeholder = '';
  phApply();
  phEl.style.opacity = '1';
  setTimeout(phTick, 3500);

  /* ---------- calculator ---------- */

  // A tiny recursive-descent evaluator — no eval/Function. Supports + - * / ^,
  // implicit multiplication (2pi, 3(4+1)), "x" as times between numbers,
  // postfix % (percent), "15% of 80", constants pi/e/tau and common functions.
  const CALC_FUNCS = {
    sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil,
    ln: Math.log, log: Math.log10, log2: Math.log2, exp: Math.exp,
    sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
  };
  const CALC_CONSTS = { pi: Math.PI, e: Math.E, tau: Math.PI * 2 };

  function tryCalc(q) {
    const shown = q.trim().replace(/=\s*$/, '').trim().replace(/\s+/g, ' ');
    let s = shown.replace(/[×✕]/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/,/g, '');
    if (!s || s.length > 80) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return null; // an ISO date, not a subtraction
    s = s.replace(/(\d+(?:\.\d+)?)\s*%\s*of\s+/gi, '($1/100)*');

    const toks = [];
    for (let i = 0; i < s.length;) {
      const rest = s.slice(i);
      if (/^\s/.test(rest)) { i++; continue; }
      let m;
      if ((m = /^(\d+\.?\d*|\.\d+)/.exec(rest))) { toks.push({ t: 'n', v: parseFloat(m[0]) }); i += m[0].length; continue; }
      if ((m = /^(?:log2|[a-z]+)/i.exec(rest))) {
        const id = m[0].toLowerCase();
        const prev = toks[toks.length - 1];
        if (id === 'x' && prev && (prev.t === 'n' || prev.v === ')')) toks.push({ t: 'op', v: '*' });
        else if (id in CALC_FUNCS || id in CALC_CONSTS) toks.push({ t: 'id', v: id });
        else return null;
        i += m[0].length;
        continue;
      }
      if (rest.startsWith('**')) { toks.push({ t: 'op', v: '^' }); i += 2; continue; }
      if ('+-*/^%()'.includes(rest[0])) { toks.push({ t: 'op', v: rest[0] }); i++; continue; }
      return null;
    }

    let pos = 0, work = false;
    const peek = () => toks[pos];
    const isOp = (v) => peek() && peek().t === 'op' && peek().v === v;
    const fail = () => { throw new Error('calc'); };

    function expr() {
      let v = term();
      while (isOp('+') || isOp('-')) { const o = toks[pos++].v; work = true; const r = term(); v = o === '+' ? v + r : v - r; }
      return v;
    }
    function term() {
      let v = unary();
      for (;;) {
        if (isOp('*') || isOp('/')) { const o = toks[pos++].v; work = true; const r = unary(); v = o === '*' ? v * r : v / r; }
        else if (peek() && (peek().t === 'id' || peek().t === 'n' || isOp('('))) { work = true; v *= unary(); } // implicit ×
        else return v;
      }
    }
    function unary() {
      if (isOp('-')) { pos++; return -unary(); }
      if (isOp('+')) { pos++; return unary(); }
      return power();
    }
    function power() {
      const b = postfix();
      if (isOp('^')) { pos++; work = true; return b ** unary(); }
      return b;
    }
    function postfix() {
      let v = primary();
      while (isOp('%')) { pos++; work = true; v /= 100; }
      return v;
    }
    function primary() {
      const tk = toks[pos++];
      if (!tk) fail();
      if (tk.t === 'n') return tk.v;
      if (tk.t === 'op' && tk.v === '(') {
        const v = expr();
        if (!isOp(')')) fail();
        pos++;
        return v;
      }
      if (tk.t === 'id') {
        if (tk.v in CALC_CONSTS) return CALC_CONSTS[tk.v];
        work = true;
        return CALC_FUNCS[tk.v](isOp('(') ? primary() : unary());
      }
      return fail();
    }

    try {
      const v = expr();
      if (pos !== toks.length || !work || typeof v !== 'number' || !isFinite(v)) return null;
      return { expr: shown, value: Math.round(v * 1e10) / 1e10 };
    } catch (e) { return null; }
  }

  /* ---------- conversions: units, currency, time zones (see lib.js) ---------- */

  // Exchange rates per euro, from frankfurter.dev (no key). The whole table is
  // fetched the first time a currency question is typed, so amounts stay here.
  const FX_KEY = 'home:fx';
  const FX_STALE_MS = 12 * 3600 * 1000;
  let fxBusy = null, fxFailed = 0;
  function fxCache() {
    try { const v = JSON.parse(loadStored(FX_KEY)); return v && v.rates && v.ts ? v : null; } catch (e) { return null; }
  }
  function fxLoad() {
    if (fxBusy) return fxBusy;
    fxBusy = (async () => {
      try {
        const res = await fetch('https://api.frankfurter.dev/v2/rates?base=EUR', { signal: AbortSignal.timeout(6000) });
        const list = await res.json();
        const rates = { EUR: 1 };
        let date = '';
        for (const x of list) if (x && x.quote && x.rate > 0) { rates[x.quote] = x.rate; if (x.date > date) date = x.date; }
        if (!rates.USD) throw new Error('no rates');
        store(FX_KEY, JSON.stringify({ ts: Date.now(), date, rates }));
        return true;
      } catch (e) { fxFailed = Date.now(); return false; } finally { fxBusy = null; }
    })();
    return fxBusy;
  }

  // { expr, value, note } like tryCalc, or null
  function tryConvert(q) {
    const hit = HomeLib.convertTime(q, { h12: loadStored('home:clock') === '12' }) || HomeLib.convertUnits(q);
    if (hit) return hit;
    const c = HomeLib.currencyQuery(q);
    if (!c) return null;
    const fx = fxCache();
    if ((!fx || Date.now() - fx.ts > FX_STALE_MS) && Date.now() - fxFailed > 30000) {
      fxLoad().then(ok => {
        const now = input.value.trim();
        if (ok && now === q && baseQuery.trim() === q) show(compose(q, extrasFor(q)));
      });
    }
    const out = fx && HomeLib.convertCurrency(c, fx.rates);
    if (!out) return null;
    const day = new Date(fx.date + 'T12:00');
    return { ...out, note: isNaN(day) ? '' : 'rate of ' + day.toLocaleDateString([], { month: 'short', day: 'numeric' }) };
  }

  /* ---------- omnibox helpers ---------- */

  const SUGGEST_MAX = 8;
  const MAG = '<span class="mag"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"/><path d="M20 20l-4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span>';
  const GLOBE = '<span class="mag"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2"/><ellipse cx="12" cy="12" rx="4" ry="9" stroke="currentColor" stroke-width="2"/><path d="M3 12h18" stroke="currentColor" stroke-width="2"/></svg></span>';
  const CLOCK = '<span class="mag"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="2"/><path d="M12 7.5V12l3 2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';

  function looksLikeUrl(t) {
    if (!t || /\s/.test(t)) return false;
    const s = t.replace(/^https?:\/\//i, '');
    // host with a dot (or localhost / IP), optional port, optional path
    return /^(localhost|\d{1,3}(?:\.\d{1,3}){3}|[a-z0-9-]+(?:\.[a-z0-9-]+)+)(:\d+)?(?:[\/?#].*)?$/i.test(s)
      && !/^\d+(\.\d+)+$/.test(s); // "3.14" / "1.5.2" are numbers, not hosts
  }

  function normalizeUrl(t) {
    const s = t.trim();
    return /^https?:\/\//i.test(s) ? s : 'https://' + s;
  }

  /* ---------- suggestions ---------- */

  // rows: { type, text, fill (echoed into the box on ↑/↓), run(mode), ... }
  //   head (label, not selectable) · calc · bang · bangpick · url · tab ·
  //   site (Tab to search there) · mark (bookmark) · history · sug (remote suggestion) · cmd (palette)
  let rows = [], active = -1, baseQuery = '', reqId = 0, suggestTimer = 0;
  let extras = { q: '', remote: [], tabs: [], marks: [] };
  const suggestCache = new Map();

  const suggestOpenState = () => searchEl.classList.contains('suggest-open');

  function closeSuggestions() {
    clearTimeout(suggestTimer);
    searchEl.classList.remove('suggest-open');
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    suggestEl.innerHTML = '';
    rows = [];
    active = -1;
  }

  function show(list) {
    rows = list;
    active = rows.findIndex(r => r.pre); // -1 unless a row asks to be preselected
    if (rows.some(r => r.type !== 'head' || r.keep)) {
      searchEl.classList.add('suggest-open');
      input.setAttribute('aria-expanded', 'true');
      renderSuggestions();
    } else {
      closeSuggestions();
    }
  }

  /* ---------- site search: the pill in the search box ---------- */

  const pill = document.getElementById('site-pill');

  // `term` is what stays in the box next to the pill
  function setSite(b, term = '') {
    site = b;
    pill.textContent = b.name;
    pill.setAttribute('aria-label', `Stop searching ${b.name}`);
    pill.hidden = false;
    // your own bangs have no brand color: they follow the theme's accent
    if (b.color) searchEl.style.setProperty('--site', b.color);
    else searchEl.style.removeProperty('--site');
    searchEl.classList.toggle('site-own', !b.color);
    searchEl.classList.add('has-site');
    searchEl.style.setProperty('--site-w', pill.offsetWidth + 'px');
    input.setAttribute('aria-label', `Search ${b.name}`);
    input.value = term;
    extras = { q: '', remote: [], tabs: [], marks: [] }; // those were for the text before
    updatePhVisibility();
    renderProvider();
  }
  function clearSite() {
    if (!site) return;
    site = null;
    reqId++; // suggestions still on their way were for that site
    extras = { q: '', remote: [], tabs: [], marks: [] };
    pill.hidden = true;
    searchEl.classList.remove('has-site', 'site-own');
    input.setAttribute('aria-label', 'Search the web');
    updatePhVisibility();
    renderProvider();
  }
  function enterSite(b) {
    setSite(b);
    say(`Searching ${b.name}`);
    input.focus();
    onInput();
  }
  function leaveSite() {
    clearSite();
    say('Searching the web');
    input.focus();
    onInput();
  }
  // a bang typed by hand becomes the pill at the space after it: "!yt " or
  // "cats !yt ". Not before the space: "!w" may still grow into "!wikipedia"
  function pillFromText() {
    const raw = input.value;
    if (isCmd(raw.trim())) return;
    let m = raw.match(/^\s*!(\S+)\s+/);
    let b = m && findBang(m[1].toLowerCase());
    let term = b ? raw.slice(m[0].length) : '';
    // typed in front of existing text, the caret stays in front of it
    let caret = b ? Math.max(0, input.selectionStart - m[0].length) : 0;
    if (!b) {
      m = raw.match(/^([\s\S]*\S)\s+!(\S+)\s+$/);
      b = m && findBang(m[2].toLowerCase());
      if (!b) return;
      term = m[1];
      caret = term.length;
    }
    setSite(b, term);
    input.setSelectionRange(caret, caret);
    say(`Searching ${b.name}`);
  }
  pill.addEventListener('mousedown', e => e.preventDefault()); // keep input focus
  pill.addEventListener('click', leaveSite);

  /* ---------- command palette: ">" in the search box ---------- */

  function isCmd(q) { return q.startsWith('>'); } // hoisted: the first renderProvider() needs it

  // switch a widget on (and bring it into view) so a command can act on it
  function ensureWidget(type, reveal) {
    if (!document.querySelector(`.mod-card[data-type="${type}"]`)) addWidget(type);
    if (!reveal) return;
    const show = loadShow();
    if (!show.widgets) { show.widgets = true; store('home:show', JSON.stringify(show)); applyShow(show); renderShowOpts(); }
    if (!loadWidgetPos()[type]) setLayer(true);
  }

  function addNoteLine(line) {
    const cur = loadStored('home:notes') || '';
    const next = cur + (cur && !cur.endsWith('\n') ? '\n' : '') + line;
    store('home:notes', next);
    const ok = loadStored('home:notes') === next; // storage can be full or blocked
    ensureWidget('notes');
    document.dispatchEvent(new Event('home:notes-changed'));
    cmdNote(ok ? 'Added to Notes ✓' : 'Could not save: browser storage is full');
  }

  // a short confirmation where the results were
  function cmdNote(text) {
    baseQuery = '';
    show([{ type: 'head', text, keep: true }]);
    say(text);
    const mine = rows;
    setTimeout(() => { if (rows === mine) closeSuggestions(); }, 1600);
  }

  function fillCmd(text) {
    clearSite();
    input.value = text;
    input.focus();
    onInput();
  }

  // option rows in Settings double as commands, so new options (custom themes,
  // your own engine) show up here without being listed twice
  const CMD_OPTS = [
    ['Theme', 'theme-opts', 'button[data-theme]'],
    ['Style', 'style-opts'],
    ['Frame', 'frame-opts'],
    ['Phase', 'phase-opts', undefined, 'time of day'],
    ['Engine', 'engine-opts', undefined, 'search'],
    ['Quick bar', 'tabs-opts', undefined, 'links tabs'],
    ['Clock', 'clock-size-opts'],
    ['Clock', 'clock-opts', undefined, 'hour format'],
    ['Behind the windows', 'ov-back-opts', undefined, 'overload wallpaper'],
    ['Overload ending', 'ov-end-opts', undefined, 'continuous endless loop'],
    ['Ruins picture', 'ruins-pic-opts', undefined, 'dots wallpaper'],
    ['Bay colour', 'bay-ink-opts', undefined, 'lighthouse theme'],
    ['Blood colour', 'blood-ink-opts', undefined, 'liquid fluid theme'],
    ['Underpass picture', 'under-pic-opts', undefined, 'dither wallpaper photo own image'],
    ['Underpass colour', 'under-ink-opts', undefined, 'dither red teal bridge theme'],
    ['Print picture', 'print-pic-opts', undefined, 'courbes gravure aquarelle wallpaper photo own image'],
    ['Print colour', 'print-ink-opts', undefined, 'courbes gravure aquarelle ink paper theme'],
    ['Weather', 'wx-sky-opts', undefined, 'sky'],
    ['Weather', 'wx-units-opts', undefined, 'units temperature'],
  ];

  // the switches in Settings: [label, input id, extra search terms]
  const CMD_SWITCHES = [
    ['Background animation', 'anim-on', 'motion pause stop still animate'],
    ['Pointer glow', 'motion-on', 'motion effects'],
    ['Weather and light on panels', 'touch-on', 'rain snow shadow react'],
    ['Move to the music', 'music-on', 'sound audio spotify beat react visualizer equalizer'],
    ['Overload: glitches', 'ov-glitch-on', 'effects flashing hanging windows'],
    ['Overload: bursts of Hell', 'ov-burst-on', 'effects flashing glitch'],
    ['Overload Hell: effects', 'ov-hell-on', 'glitch flashing cuts'],
    ['Weather in the info bar', 'wx-on', ''],
    ['Search suggestions', 'suggest-on', 'autocomplete'],
    ['Recent searches', 'history-on', 'history remember'],
  ];

  // { group, label, words (extra search terms), tag, run }
  function commands() {
    const out = [];
    const add = (group, label, run, tag = '', words = '') => out.push({ group, label, run, tag, words });

    add('', 'Add a to-do…', () => fillCmd('>todo '), '', 'todo task notes');
    add('', 'Add a note…', () => fillCmd('>note '), '', 'notes');
    const pomo = loadPomoState();
    const running = !!(pomo && pomo.running);
    const pomoCmd = what => () => {
      ensureWidget('pomo', true);
      document.dispatchEvent(new CustomEvent('home:pomo-cmd', { detail: what }));
    };
    add('', running ? 'Pause pomodoro' : 'Start pomodoro', pomoCmd('toggle'), '', 'timer focus');
    if (running) add('', 'Skip pomodoro session', pomoCmd('skip'), '', 'timer');
    add('', 'Focus mode (pomodoro)', pomoCmd('focus'), pomo && pomo.focus ? 'on' : 'off', 'timer');
    add('', 'Toggle widget panel', () => setLayer(!modLayer.classList.contains('open')), keysOn() ? 'W' : '');
    add('', positionsLocked() ? 'Unlock widget positions' : 'Lock widget positions', () => setPositionLock(!positionsLocked()));
    if (walls.length > 1) add('', 'Next wallpaper', () => pickWall((wallShown + 1) % walls.length));
    add('', 'Wallpapers…', () => setWallModal(true), '', 'image photo video background');
    if (document.querySelector('.mod-card[data-type="quotes"]')) {
      add('', 'Next quote', () => document.dispatchEvent(new Event('home:next-quote')));
    }
    add('', 'Help', () => toggleHelp(true), keysOn() ? '?' : '', 'shortcuts keys');

    for (const [group, id, sel = 'button', words = ''] of CMD_OPTS) {
      for (const b of document.getElementById(id).querySelectorAll(sel)) {
        add(group, b.textContent.trim(), () => b.click(), b.classList.contains('active') ? 'current' : '', words);
      }
    }
    for (const [label, id, words] of CMD_SWITCHES) {
      const cb = document.getElementById(id);
      add('Switch', label, () => cb.click(), cb.checked ? 'on' : 'off', words + ' toggle turn');
    }
    for (const o of bgSelect.options) {
      add('Background', o.textContent.trim(), () => {
        setBg(o.value);
        if ((o.value === 'photo' || o.value === 'aquarelle') && !hasWallpaper) setWallModal(true); // nothing to show yet
      }, o.value === currentBg() ? 'current' : '');
    }
    for (const b of showOpts.querySelectorAll('button')) {
      if (b.dataset.show === 'input') continue; // would hide the box you're typing in
      add('Show', b.textContent.trim(), () => b.click(), b.classList.contains('active') ? 'on' : 'off', 'hide toggle');
    }
    const on = loadWidgets();
    for (const [type, def] of Object.entries(WIDGETS)) {
      add('Widget', def.name, () => {
        const card = document.querySelector(`.mod-card[data-type="${type}"]`);
        if (card) removeWidget(+card.dataset.idx, type);
        else ensureWidget(type, true);
      }, on.includes(type) ? 'on' : 'off', 'toggle');
    }
    for (const b of setTabs.children) {
      add('Settings', b.textContent.trim(), () => { setSettings(true); showSetTab(b.dataset.tab); });
    }
    return out;
  }

  function composeCmd(q) {
    const text = q.slice(1).trim();
    const row = (label, run, tag, fill, pre) => ({
      type: 'cmd', text: label, tag, fill, pre,
      run: () => {
        closeSuggestions();
        input.value = '';
        updatePhVisibility();
        renderProvider();
        run();
      },
    });

    const m = text.match(/^(todo|note)\s+(.+)$/i);
    if (m) {
      const todo = m[1].toLowerCase() === 'todo';
      return [row(`Add ${todo ? 'to-do' : 'note'} “${m[2]}”`, () => addNoteLine((todo ? '- [ ] ' : '') + m[2]), 'notes', q, true)];
    }

    const all = commands();
    const toRow = (c, pre) => row(c.group ? `${c.group}: ${c.label}` : c.label, c.run, c.tag, `>${c.group ? c.group + ' ' : ''}${c.label}`, pre);
    const groups = [...new Set(all.map(c => c.group).filter(Boolean))];
    if (!text) {
      return [
        { type: 'head', text: 'Commands' },
        ...all.filter(c => !c.group).map(c => toRow(c)),
        ...groups.map(g => row(`${g}…`, () => fillCmd(`>${g.toLowerCase()} `), '', `>${g.toLowerCase()}`)),
      ];
    }

    // every typed word has to appear; names that start with the text go first
    const low = text.toLowerCase();
    const words = low.split(/\s+/);
    const rank = c => {
      const label = c.label.toLowerCase(), full = `${c.group} ${label}`.trim().toLowerCase();
      if (label.startsWith(low) || full.startsWith(low)) return 0;
      // plain actions beat option rows: ">pomodoro" starts it, not hides the widget
      return words.every(w => full.split(/\s+/).some(p => p.startsWith(w))) ? (c.group ? 1 : 0) : 2;
    };
    const hits = all
      .filter(c => { const hay = `${c.group} ${c.label} ${c.words}`.toLowerCase(); return words.every(w => hay.includes(w)); })
      .map(c => ({ c, r: rank(c) }))
      .sort((a, b) => a.r - b.r)
      .map(x => x.c);
    if (!hits.length) {
      return [
        { type: 'head', text: 'No matching command' },
        { type: 'sug', text: `Search for “${q}”`, fill: q, run: mode => go(q, mode) },
      ];
    }
    // the best match is preselected for Enter, except when only a group is
    // named: ">theme" should list themes, not switch to the first one
    const groupOnly = groups.some(g => g.toLowerCase().startsWith(low));
    return hits.map((c, i) => toRow(c, i === 0 && !groupOnly));
  }

  // assemble every row kind for a query; network results arrive via `ex`
  function compose(q, ex = {}) {
    if (isCmd(q)) return composeCmd(q);
    const out = [];
    if (!q) {
      const hist = historyOn() ? loadHistory().slice(0, 6) : [];
      if (hist.length) {
        out.push({ type: 'head', text: 'Recent searches' });
        for (const h of hist) out.push({ type: 'history', text: h.q, fill: h.q, run: m => go(h.q, m) });
      }
      return out;
    }

    // "!" + a partial key → pick a bang
    const bm = !site && q.match(/^!(\S*)$/);
    if (bm) {
      const k = bm[1].toLowerCase();
      const list = allBangs().filter(b => b.key.startsWith(k) || (b.alias || []).some(a => a.startsWith(k)) || b.name.toLowerCase().startsWith(k));
      for (const b of list.slice(0, 8)) {
        out.push({
          type: 'bangpick', b, text: b.name, fill: `!${b.key} `,
          run: () => enterSite(b),
        });
      }
      if (out.length) return out;
    }

    const bang = parseBang(q);
    const term = bang ? bang.q : q;
    const calc = bang ? null : tryCalc(q) || tryConvert(q);
    if (calc) out.push({ type: 'calc', calc, text: `${calc.expr} = ${calc.value}`, fill: `${calc.expr} = ${calc.value}`, run: () => copyCalc(calc) });
    if (bang) out.push({ type: 'bang', b: bang.b, text: term, fill: q, pre: !!site, run: m => go(q, m) });
    else if (looksLikeUrl(q)) out.push({ type: 'url', text: normalizeUrl(q), fill: q, run: m => go(q, m) });

    const near = bang ? null : HomeLib.matchSite(q, allBangs());
    if (near) out.push({ type: 'site', b: near, text: `Search ${near.name}`, fill: q, run: () => enterSite(near) });

    const seenUrls = new Set();
    for (const t of ex.tabs || []) {
      seenUrls.add(t.url);
      out.push({ type: 'tab', text: t.title || hostOf(t.url), meta: hostOf(t.url), fav: t.fav, fill: t.url, run: () => openStripItem(t) });
    }
    for (const b of ex.marks || []) {
      if (seenUrls.has(b.url)) continue;
      out.push({ type: 'mark', text: b.title || hostOf(b.url), meta: hostOf(b.url), fav: b.fav, fill: b.url, run: m => navigate(b.url, m) });
    }

    const seen = new Set();
    // next to a pill: only what was searched on that site
    for (const h of historyMatches(site ? q + (term ? '' : ' ') : q, 3, site ? `!${site.key} ` : '')) {
      seen.add(h.toLowerCase());
      out.push({ type: 'history', text: h, fill: h, run: m => go(h, m) });
    }
    let n = 0;
    for (const s of ex.remote || []) {
      const low = s.toLowerCase();
      const full = bang ? `!${bang.b.key} ${s}`.toLowerCase() : low;
      if (seen.has(full)) continue;
      seen.add(full);
      if (++n > SUGGEST_MAX) break;
      out.push({ type: 'sug', text: s, hl: term, fill: bang ? `!${bang.b.key} ${s}` : s, run: m => searchTerm(s, bang && bang.b, m) });
    }
    return out;
  }

  // network-free stand-in while a fetch is in flight: last results that still
  // match, so the list narrows smoothly instead of blinking empty
  function extrasFor(q) {
    if (extras.q === q) return extras;
    const bang = parseBang(q);
    const term = (bang ? bang.q : q).toLowerCase();
    const kind = bang ? (bang.b.suggest || 'google') : (provider.suggest || 'google');
    const cached = suggestCache.get(kind + '|' + term);
    const low = q.toLowerCase();
    const hit = x => (x.title || '').toLowerCase().includes(low) || x.url.toLowerCase().includes(low);
    return {
      q: null,
      remote: !term ? [] : cached || extras.remote.filter(s => s.toLowerCase().startsWith(term)),
      tabs: bang ? [] : extras.tabs.filter(hit),
      marks: bang ? [] : extras.marks.filter(hit),
    };
  }

  function onInput(e) {
    if (!(e && e.isComposing)) pillFromText();
    updatePhVisibility();
    renderProvider();
    clearTimeout(suggestTimer);
    baseQuery = input.value;
    const q = fullQuery();
    if (!q) { closeSuggestions(); return; }
    show(compose(q, isCmd(q) ? {} : extrasFor(q)));
    if (isCmd(q)) { reqId++; return; } // commands never leave the page
    if (q.length >= 2 || q.startsWith('!')) suggestTimer = setTimeout(() => fetchExtras(q), 130);
  }

  async function fetchExtras(q) {
    const id = ++reqId;
    const bang = parseBang(q);
    const term = bang ? bang.q : q;
    const picking = !site && /^!\S*$/.test(q);
    const [remote, tabs, marks] = await Promise.all([
      suggestOn() && !picking && term.length >= 2 ? remoteSuggestions(term, bang ? (bang.b.suggest || 'google') : (provider.suggest || 'google')) : [],
      bang || picking ? [] : matchTabs(q),
      bang || picking ? [] : matchBookmarks(q),
    ]);
    if (id !== reqId || fullQuery() !== q) return; // superseded
    extras = { q, remote, tabs, marks };
    show(compose(q, extras));
  }

  function parseSuggestions(data) {
    // google "client=chrome": ["q", ["s1", "s2"]] — ddg "type=list": same shape
    if (Array.isArray(data) && Array.isArray(data[1])) {
      return data[1].map(s => (Array.isArray(s) ? s[0] : s)).filter(s => typeof s === 'string');
    }
    // ddg default: [{ phrase: "s1" }, ...]
    if (Array.isArray(data) && typeof data[0] === 'object') {
      return data.map(x => x && x.phrase).filter(s => typeof s === 'string');
    }
    return [];
  }

  async function remoteSuggestions(q, kind) {
    if (kind === 'none') return [];
    const key = kind + '|' + q.toLowerCase();
    if (suggestCache.has(key)) return suggestCache.get(key);
    let items = [];
    try {
      items = await fetchSuggestions(q, kind);
    } catch (err) {
      // fetch can be CORS-blocked outside the extension (file://, http preview) —
      // fall back to Google's JSONP suggest endpoint, which works from any origin
      try { items = parseSuggestions(await jsonpSuggestions(q)).slice(0, SUGGEST_MAX); } catch (err2) { items = []; }
    }
    if (suggestCache.size > 150) suggestCache.clear();
    suggestCache.set(key, items);
    return items;
  }

  async function fetchSuggestions(q, kind) {
    const enc = encodeURIComponent(q);
    const url = kind === 'ddg'
      ? 'https://ac.duckduckgo.com/ac/?type=list&q=' + enc
      : 'https://suggestqueries.google.com/complete/search?client=chrome&q=' + enc;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      return parseSuggestions(await res.json()).slice(0, SUGGEST_MAX);
    } finally {
      clearTimeout(timer);
    }
  }

  function jsonpSuggestions(q) {
    return new Promise((resolve, reject) => {
      const cb = '__sg' + Math.random().toString(36).slice(2);
      const s = document.createElement('script');
      const done = data => {
        clearTimeout(timer);
        delete window[cb];
        s.remove();
        data === undefined ? reject(new Error('suggest unavailable')) : resolve(data);
      };
      const timer = setTimeout(() => done(undefined), 2500);
      window[cb] = data => done(data);
      s.onerror = () => done(undefined);
      s.src = 'https://suggestqueries.google.com/complete/search?client=chrome&q=' + encodeURIComponent(q) + '&callback=' + cb;
      document.head.appendChild(s);
    });
  }

  // open tabs whose title/URL match — "switch to tab", like the omnibox
  async function matchTabs(q) {
    const api = tabsApi();
    if (!api || q.length < 2) return [];
    try {
      const low = q.toLowerCase();
      const selfPrefix = location.origin + '/';
      const tabs = await api.tabs.query({});
      return tabs
        .filter(t => t.url && !t.url.startsWith(selfPrefix) && !/^chrome:\/\/newtab\/?$/.test(t.url)
          && ((t.title || '').toLowerCase().includes(low) || t.url.toLowerCase().includes(low)))
        .sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))
        .slice(0, 2)
        .map(t => ({ title: t.title, url: t.url, fav: t.favIconUrl || faviconFor(t.url), tabId: t.id, windowId: t.windowId }));
    } catch (e) { return []; }
  }

  async function matchBookmarks(q) {
    const api = tabsApi();
    if (!api || !api.bookmarks || !api.bookmarks.search || q.length < 2) return [];
    try {
      const hits = await api.bookmarks.search(q);
      return hits
        .filter(b => b.url && /^https?:/.test(b.url))
        .slice(0, 3)
        .map(b => ({ title: b.title, url: b.url, fav: faviconFor(b.url) }));
    } catch (e) { return []; }
  }

  function tagEl(text, extra) {
    const tag = document.createElement('span');
    tag.className = 'open-tag' + (extra ? ' ' + extra : '');
    tag.textContent = text;
    return tag;
  }

  function textEl(text, hl) {
    const wrapEl = document.createElement('span');
    wrapEl.className = 's-text';
    const low = text.toLowerCase();
    const q = (hl || '').toLowerCase();
    const matched = q && low.startsWith(q);
    if (matched) {
      const typed = document.createElement('span');
      typed.className = 'typed';
      typed.textContent = text.slice(0, q.length);
      wrapEl.appendChild(typed);
    }
    const done = document.createElement('span');
    done.className = 'done';
    done.textContent = matched ? text.slice(q.length) : text;
    wrapEl.appendChild(done);
    return wrapEl;
  }

  function favEl(fav, label) {
    const f = document.createElement('span');
    f.className = 's-fav';
    f.textContent = (label[0] || '·').toUpperCase();
    if (fav && /^(https?:|chrome-extension:|data:)/.test(fav)) {
      const img = document.createElement('img');
      img.src = fav;
      img.alt = '';
      img.addEventListener('error', () => img.remove());
      f.appendChild(img);
    }
    return f;
  }

  function renderSuggestions() {
    suggestEl.innerHTML = '';
    const typed = baseQuery.trim();
    rows.forEach((row, i) => {
      if (row.type === 'head') {
        const h = document.createElement('div');
        h.className = 'suggest-head';
        h.setAttribute('role', 'presentation');
        h.textContent = row.text;
        suggestEl.appendChild(h);
        return;
      }
      const item = document.createElement('div');
      item.className = 'suggest-item ' + row.type + '-row';
      item.setAttribute('role', 'option');
      item.id = `suggest-${i}`;
      item.dataset.i = i;

      if (row.type === 'calc') {
        item.innerHTML = '<span class="mag calc-sym">=</span>';
        const t = document.createElement('span');
        t.className = 'done';
        t.textContent = row.text;
        item.append(t);
        if (row.calc.note) {
          const meta = document.createElement('span');
          meta.className = 's-meta';
          meta.textContent = row.calc.note;
          item.append(meta);
        }
        item.append(tagEl('copy', 'copy-tag'));
      } else if (row.type === 'url') {
        item.innerHTML = GLOBE;
        const t = document.createElement('span');
        t.className = 'done';
        t.textContent = row.text;
        item.append(t, tagEl('open link'));
      } else if (row.type === 'bang' || row.type === 'bangpick') {
        const chip = document.createElement('span');
        chip.className = 'provider-ico';
        chip.textContent = bangLetter(row.b);
        if (row.b.color) { chip.style.background = row.b.color; chip.style.color = '#fff'; }
        const t = document.createElement('span');
        t.className = 's-text';
        if (row.type === 'bangpick') {
          t.innerHTML = '<span class="done"></span>';
          t.firstChild.textContent = row.b.name;
        } else {
          const d = document.createElement('span');
          d.className = 'done';
          d.textContent = row.text ? `Search ${row.b.name} for “${row.text}”` : `Open ${row.b.name}`;
          t.appendChild(d);
        }
        item.append(chip, t, tagEl('!' + row.b.key));
      } else if (row.type === 'site') {
        const chip = document.createElement('span');
        chip.className = 'provider-ico';
        chip.textContent = bangLetter(row.b);
        if (row.b.color) { chip.style.background = row.b.color; chip.style.color = '#fff'; }
        item.append(chip, textEl(row.text), tagEl('Tab'));
      } else if (row.type === 'tab' || row.type === 'mark') {
        const t = document.createElement('span');
        t.className = 's-text';
        t.innerHTML = '<span class="done"></span>';
        t.firstChild.textContent = row.text;
        const meta = document.createElement('span');
        meta.className = 's-meta';
        meta.textContent = row.meta;
        item.append(favEl(row.fav, row.text), t, meta, tagEl(row.type === 'tab' ? 'switch to tab' : 'bookmark'));
      } else if (row.type === 'cmd') {
        item.innerHTML = '<span class="mag cmd-sym">&gt;</span>';
        item.appendChild(textEl(row.text));
        if (row.tag) item.appendChild(tagEl(row.tag));
      } else if (row.type === 'history') {
        item.innerHTML = CLOCK;
        item.appendChild(textEl(besidePill(row.text), typed));
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 's-del';
        del.title = 'Remove from history (Shift+Del)';
        del.setAttribute('aria-label', 'Remove from history');
        del.textContent = '×';
        del.addEventListener('mousedown', e => e.preventDefault());
        del.addEventListener('click', e => { e.stopPropagation(); removeHistoryRow(i); });
        item.appendChild(del);
      } else {
        item.innerHTML = MAG;
        item.appendChild(textEl(row.text, row.hl));
      }

      item.addEventListener('mousedown', e => e.preventDefault()); // keep input focus
      item.addEventListener('mouseenter', () => { active = i; renderActive(); });
      item.addEventListener('click', e => row.run(mouseMode(e)));
      item.addEventListener('auxclick', e => { if (e.button === 1) { e.preventDefault(); row.run('bg'); } });
      suggestEl.appendChild(item);
    });
    // never run past the bottom of short windows — scroll inside instead
    suggestEl.style.maxHeight = Math.max(160, innerHeight - searchEl.getBoundingClientRect().bottom - 22) + 'px';
    renderActive();
  }

  function removeHistoryRow(i) {
    const row = rows[i];
    if (!row || row.type !== 'history') return;
    forget(row.text);
    const q = fullQuery(baseQuery);
    show(compose(q, extrasFor(q)));
    input.value = baseQuery;
  }

  function renderActive() {
    for (const el of suggestEl.querySelectorAll('.suggest-item')) {
      const on = +el.dataset.i === active;
      el.classList.toggle('active', on);
      el.setAttribute('aria-selected', on ? 'true' : 'false');
    }
    if (active >= 0) input.setAttribute('aria-activedescendant', `suggest-${active}`);
    else input.removeAttribute('aria-activedescendant');
  }

  function moveActive(dir) {
    const sel = rows.map((r, i) => (r.type === 'head' ? -1 : i)).filter(i => i >= 0);
    if (!sel.length) return;
    let p = sel.indexOf(active);
    if (dir > 0) p = p >= sel.length - 1 ? -1 : p + 1;
    else p = p <= -1 ? sel.length - 1 : p - 1;
    active = p < 0 ? -1 : sel[p];
    input.value = active < 0 ? baseQuery : besidePill(rows[active].fill);
    const el = suggestEl.querySelector(`[data-i="${active}"]`);
    if (el) el.scrollIntoView({ block: 'nearest' });
    const len = input.value.length;
    input.setSelectionRange(len, len);
    updatePhVisibility();
    renderActive();
  }

  function copyCalc(calc) {
    copyText(String(calc.value), () => {
      const tag = suggestEl.querySelector('.calc-row .copy-tag');
      if (!tag) return;
      tag.textContent = 'copied ✓';
      say(`Copied ${calc.value}`);
      tag.classList.add('flashed');
      setTimeout(() => {
        tag.textContent = 'copy';
        tag.classList.remove('flashed');
      }, 1400);
    });
  }

  function copyText(text, onDone) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onDone, onDone);
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { }
    ta.remove();
    onDone();
  }

  input.addEventListener('input', onInput);

  // recent searches appear when you click into (or ↓ in) an empty box — not
  // on the automatic focus of a fresh tab, which would be noisy
  input.addEventListener('mousedown', () => {
    if (input.value === '' && !suggestOpenState()) setTimeout(() => { baseQuery = ''; show(compose(fullQuery(''))); }, 0);
  });
  input.addEventListener('focus', () => bgApi.setFocus(true));
  input.addEventListener('blur', () => bgApi.setFocus(false));

  document.addEventListener('mousedown', e => {
    if (!searchEl.contains(e.target)) closeSuggestions();
  });

  input.addEventListener('keydown', e => {
    // Alt+↑/↓ cycles the default engine without leaving the box
    if (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const list = allProviders();
      const i = Math.max(0, list.findIndex(p => p.id === provider.id));
      setProvider(list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]);
      return;
    }
    // Backspace at the start of the box takes the pill away, the text stays
    if (site && e.key === 'Backspace' && !input.selectionStart && !input.selectionEnd) {
      e.preventDefault();
      leaveSite();
      return;
    }
    if (!suggestOpenState() && e.key === 'ArrowDown') {
      e.preventDefault();
      baseQuery = input.value;
      const q = fullQuery();
      show(compose(q, q ? extrasFor(q) : {}));
      return;
    }
    if (suggestOpenState()) {
      if (e.key === 'ArrowDown') { e.preventDefault(); moveActive(1); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); moveActive(-1); return; }
      if (e.key === 'Delete' && e.shiftKey && active >= 0 && rows[active].type === 'history') {
        e.preventDefault();
        removeHistoryRow(active);
        return;
      }
      if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
        // Tab goes into the site on offer; with a different row picked it's a normal Tab
        const typedKey = input.value.trim().slice(1).toLowerCase();
        const row = active >= 0 ? rows[active]
          : rows.find(r => r.type === 'bangpick' && r.b.key === typedKey) || rows.find(r => r.type === 'site' || r.type === 'bangpick');
        if (row && (row.type === 'site' || row.type === 'bangpick')) {
          e.preventDefault();
          row.run();
          return;
        }
      }
      if (e.key === 'Enter' && active >= 0) {
        e.preventDefault();
        rows[active].run(keyMode(e));
        return;
      }
      if (e.key === 'Escape') {
        if (active >= 0) input.value = baseQuery;
        closeSuggestions();
        return;
      }
    }
    if (e.key === 'Enter') { e.preventDefault(); submit(keyMode(e)); }
    if (e.key === 'Escape') {
      if (isOpen()) close();
      else if (input.value || site) { input.value = ''; clearSite(); closeSuggestions(); updatePhVisibility(); renderProvider(); }
      else input.blur();
    }
  });

  // global shortcuts: "/" or Ctrl/Cmd+K focuses the box (not while typing
  // elsewhere, and not when the input is hidden in settings)
  document.addEventListener('keydown', e => {
    const inField = isTypingTarget(document.activeElement);
    const inputHidden = document.body.classList.contains('no-input');
    if (modalOpen()) return; // the box is behind it
    if (e.key === '/' && keysOn() && document.activeElement !== input && !inField && !inputHidden) {
      e.preventDefault();
      input.focus();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !inputHidden) {
      e.preventDefault();
      input.focus();
      input.select();
    } else if (e.key === '>' && keysOn() && !inField && !inputHidden && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      fillCmd('>');
    }
  });

  input.focus({ preventScroll: true });

  /* ---------- clock: small (in the info bar) or big (above the search) ---------- */

  // settings: home:clockSize small|big · home:clockFace digital|analog (big only)
  // · home:clock 24|12 · home:clockSec 1 · home:tz an IANA zone ('' = this computer's)
  const clock = document.getElementById('clock');
  const date = document.getElementById('date');
  const clockOpts = document.getElementById('clock-opts');
  const bigClock = document.getElementById('big-clock');
  const bigDigits = document.getElementById('big-digits');
  const analogCv = document.getElementById('analog-clock');
  const clockCfg = () => {
    const legacy = loadStored('home:clock'); // older builds: 24 | 12 | sec | analog
    const size = loadStored('home:clockSize') || (legacy === 'analog' ? 'big' : 'small');
    return {
      size: size === 'big' ? 'big' : 'small',
      face: (loadStored('home:clockFace') || (legacy === 'analog' ? 'analog' : 'digital')) === 'analog' ? 'analog' : 'digital',
      h12: legacy === '12',
      sec: loadStored('home:clockSec') === '1' || legacy === 'sec',
      tz: validZone(loadStored('home:tz') || ''),
    };
  };
  function validZone(z) {
    if (!z) return '';
    try { new Intl.DateTimeFormat([], { timeZone: z }); return z; } catch (e) { return ''; }
  }
  // h/m/s as seen in the chosen zone (for the analog hands)
  function zoneParts(now, tz) {
    if (!tz) return { h: now.getHours(), m: now.getMinutes(), s: now.getSeconds() };
    const p = {};
    for (const x of new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(now)) p[x.type] = +x.value;
    return { h: p.hour % 24, m: p.minute, s: p.second };
  }
  const zoneLabel = tz => tz ? tz.split('/').pop().replace(/_/g, ' ') : '';
  // Desktop style only: the clock's shape in the taskbar
  const TRAY_CLOCKS = ['dmy', 'mdy', 'ymd', 'one'];
  function trayClock() {
    const v = loadStored('home:trayClock');
    return TRAY_CLOCKS.includes(v) ? v : 'dmy';
  }
  function tick() {
    const now = new Date();
    const c = clockCfg();
    const show = loadShow();
    const big = c.size === 'big' && show.clock;
    const tzOpt = c.tz ? { timeZone: c.tz } : {};
    const opts = c.h12
      ? { hour: 'numeric', minute: '2-digit', hour12: true, ...tzOpt }
      : { hour: '2-digit', minute: '2-digit', hour12: false, ...tzOpt };
    document.body.classList.toggle('clock-big', c.size === 'big');
    bigClock.hidden = !big;
    if (big) {
      const analog = c.face === 'analog';
      analogCv.hidden = !analog;
      bigDigits.hidden = analog;
      if (analog) drawAnalogClock(zoneParts(now, c.tz), c.sec);
      else {
        // big digits: hh:mm, with seconds / am-pm as small trailing marks
        const parts = new Intl.DateTimeFormat([], { ...opts, ...(c.sec ? { second: '2-digit' } : {}) }).formatToParts(now);
        let main = '', sec = '', ampm = '';
        let seenMin = false;
        for (const p of parts) {
          if (p.type === 'dayPeriod') ampm = p.value;
          else if (p.type === 'second') sec = p.value;
          else if (p.type === 'minute') { main += p.value; seenMin = true; }
          else if (!seenMin) main += p.value;
        }
        bigDigits.innerHTML = '';
        // hours and minutes in their own spans, so a style can two-tone them
        const hm = /^(\D*\d+)(\D+)(\d+)(.*)$/.exec(main.trim());
        if (hm) {
          for (const [cls, txt] of [['bd-h', hm[1]], ['bd-sep', hm[2]], ['bd-m', hm[3]]]) {
            const sp = document.createElement('span'); sp.className = cls; sp.textContent = txt; bigDigits.append(sp);
          }
          if (hm[4]) bigDigits.append(hm[4]);
        } else bigDigits.append(main.trim());
        if (sec) { const s = document.createElement('span'); s.className = 'sec'; s.textContent = sec; bigDigits.append(s); }
        if (ampm) { const s = document.createElement('span'); s.className = 'ampm'; s.textContent = ampm; bigDigits.append(s); }
      }
      bigClock.title = c.tz ? `Time in ${zoneLabel(c.tz)}` : '';
    } else {
      clock.textContent = now.toLocaleTimeString([], { ...opts, ...(c.sec ? { second: '2-digit' } : {}) })
        + (c.tz ? ' ' + zoneLabel(c.tz) : '');
    }
    const tray = document.body.dataset.style === 'desktop' ? trayClock() : 'one';
    document.body.dataset.tray = tray;
    if (tray === 'one') date.textContent = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', ...tzOpt });
    else {
      // Windows-style: time over a numeric date, in the order picked in
      // settings (the browser's language often disagrees with the system's)
      const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', ...tzOpt })
        .formatToParts(now).map(x => [x.type, x.value]));
      date.textContent = tray === 'ymd' ? `${p.year}-${p.month}-${p.day}`
        : tray === 'mdy' ? `${p.month}/${p.day}/${p.year}` : `${p.day}/${p.month}/${p.year}`;
      clock.textContent = clock.textContent.replace(/\b[AP]M\b/, m => m.toLowerCase());
    }
    renderTabTitle();
  }
  function renderClockOpts() {
    const c = clockCfg();
    document.getElementById('tray-clock').value = trayClock();
    for (const b of clockOpts.children) markOn(b, (b.dataset.clock === '12') === c.h12);
    for (const b of document.getElementById('clock-size-opts').children) markOn(b, b.dataset.csize === c.size);
    for (const b of document.getElementById('clock-face-opts').children) markOn(b, b.dataset.cface === c.face);
    // the analog face only exists as the big clock; a 12/24h format means nothing on it
    document.getElementById('clock-face-row').hidden = c.size !== 'big';
    document.getElementById('clock-scale-row').hidden = c.size !== 'big';
    document.getElementById('clock-fmt-row').querySelector('.phase-opts').hidden = c.size === 'big' && c.face === 'analog';
    document.getElementById('clock-sec').checked = c.sec;
    const tzOn = document.getElementById('tz-on');
    tzOn.checked = !!c.tz || tzOn.dataset.pending === '1';
    document.getElementById('tz-row').hidden = !tzOn.checked;
  }
  // a click sets one knob; the legacy combined key is normalized to 24|12
  function setClock(key, val) {
    const c = clockCfg();
    store('home:clockSize', c.size);
    store('home:clockFace', c.face);
    store('home:clockSec', c.sec ? '1' : '0');
    store('home:clock', c.h12 ? '12' : '24');
    store(key, val);
    renderClockOpts();
    tick();
  }
  clockOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-clock]');
    if (b) setClock('home:clock', b.dataset.clock);
  });
  document.getElementById('clock-size-opts').addEventListener('click', e => {
    const b = e.target.closest('button[data-csize]');
    if (!b) return;
    setClock('home:clockSize', b.dataset.csize);
    // picking a clock is a clear wish to see it
    const show = loadShow();
    if (!show.clock) { show.clock = true; store('home:show', JSON.stringify(show)); applyShow(show); renderShowOpts(); }
  });
  document.getElementById('clock-face-opts').addEventListener('click', e => {
    const b = e.target.closest('button[data-cface]');
    if (b) setClock('home:clockFace', b.dataset.cface);
  });
  document.getElementById('tray-clock').addEventListener('change', e => { store('home:trayClock', e.target.value); tick(); });
  document.getElementById('clock-sec').addEventListener('change', e => setClock('home:clockSec', e.target.checked ? '1' : '0'));
  (function wireZone() {
    const on = document.getElementById('tz-on');
    const sel = document.getElementById('tz-select');
    let zones = [];
    try { zones = Intl.supportedValuesOf('timeZone'); } catch (e) { }
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (!zones.length) zones = [here, 'UTC', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Los_Angeles', 'Asia/Tokyo'].filter(Boolean);
    const now = new Date();
    const offset = z => {
      try {
        return new Intl.DateTimeFormat('en-US', { timeZone: z, timeZoneName: 'shortOffset' })
          .formatToParts(now).find(p => p.type === 'timeZoneName').value.replace('GMT', 'UTC');
      } catch (e) { return ''; }
    };
    // grouped by region, each labeled "City (UTC+9)"
    const groups = {};
    for (const z of zones) (groups[z.includes('/') ? z.split('/')[0] : 'Other'] ||= []).push(z);
    for (const [g, list] of Object.entries(groups)) {
      const og = document.createElement('optgroup');
      og.label = g;
      for (const z of list) {
        const o = document.createElement('option');
        o.value = z;
        o.textContent = `${z.split('/').slice(1).join(' / ').replace(/_/g, ' ') || z} (${offset(z)})`;
        og.appendChild(o);
      }
      sel.appendChild(og);
    }
    sel.value = validZone(loadStored('home:tz') || '') || here;
    on.addEventListener('change', () => {
      if (on.checked) { on.dataset.pending = '1'; store('home:tz', sel.value); }
      else { on.dataset.pending = ''; store('home:tz', ''); }
      renderClockOpts();
      tick();
    });
    sel.addEventListener('change', () => { store('home:tz', sel.value); tick(); });
    onKeyChange(['home:clock', 'home:clockSize', 'home:clockFace', 'home:clockSec', 'home:trayClock', 'home:tz'], () => {
      on.dataset.pending = '';
      sel.value = validZone(loadStored('home:tz') || '') || here;
      renderClockOpts();
      tick();
    });
  })();
  var clockReady = true; // eslint-disable-line no-var — read by applyShow before this block runs
  renderClockOpts();
  tick();
  setInterval(tick, 1000);

  /* ---------- weather pill (open-meteo, keyless) ---------- */

  // current conditions next to the clock: auto location (browser GPS, then
  // IP city) or a hand-picked city, °C/°F — restyled in every theme by the
  // pill variables, the icon is a pixel bitmap drawn in currentColor
  const wxSeg = document.getElementById('wx');
  const wxDot = document.getElementById('wx-dot');
  const wxSwitch = document.getElementById('wx-on');
  const wxLocRow = document.getElementById('wx-loc-row');
  const wxLocOpts = document.getElementById('wx-loc-opts');
  const wxPickBtn = document.getElementById('wx-pick-btn');
  const wxCityRow = document.getElementById('wx-city-row');
  const wxCityInput = document.getElementById('wx-city-input');
  const wxCityResults = document.getElementById('wx-city-results');
  const wxUnitsRow = document.getElementById('wx-units-row');
  const wxUnitsOpts = document.getElementById('wx-units-opts');
  const wxSkyRow = document.getElementById('wx-sky-row');
  const wxSkyOpts = document.getElementById('wx-sky-opts');
  const wxTempRow = document.getElementById('wx-temp-row');
  const wxTempInput = document.getElementById('wx-temp-input');

  const WX_STALE_MS = 10 * 60 * 1000;           // refetch readings older than 10 min
  const WX_COORDS_TTL_MS = 24 * 60 * 60 * 1000; // re-resolve auto coords daily
  let wxBusy = false;
  let wxQueued = null; // a refresh swallowed while busy is rerun when it frees

  const WX_ICONS = {
    sun: [
      '.....#.....',
      '.#...#...#.',
      '....###....',
      '...#####...',
      '#..#####..#',
      '#.#######.#',
      '#..#####..#',
      '...#####...',
      '....###....',
      '.#...#...#.',
      '.....#.....',
    ],
    moon: [
      '....###....',
      '..#####....',
      '..###......',
      '.###.......',
      '.###.......',
      '.###.......',
      '.###.......',
      '.###.......',
      '..###......',
      '..#####....',
      '....###....',
    ],
    cloudsun: [
      '......###..',
      '.....#####.',
      '......###..',
      '...........',
      '...####....',
      '.#######...',
      '#########..',
      '#########..',
      '#########..',
      '...........',
      '...........',
    ],
    cloudmoon: [
      '......###..',
      '.....##....',
      '.....#.....',
      '...........',
      '...####....',
      '.#######...',
      '#########..',
      '#########..',
      '#########..',
      '...........',
      '...........',
    ],
    cloud: [
      '...........',
      '...........',
      '....####...',
      '..#######..',
      '.#########.',
      '###########',
      '###########',
      '...........',
      '...........',
      '...........',
      '...........',
    ],
    fog: [
      '....####...',
      '..#######..',
      '.#########.',
      '###########',
      '...........',
      '..#######..',
      '...........',
      '....####...',
      '...........',
      '...........',
      '...........',
    ],
    drizzle: [
      '....####...',
      '..#######..',
      '.#########.',
      '###########',
      '...........',
      '..#..#..#..',
      '...........',
      '...#..#..#.',
      '...........',
      '..#..#..#..',
      '...........',
    ],
    rain: [
      '....####...',
      '..#######..',
      '.#########.',
      '###########',
      '...........',
      '.#..#..#...',
      '.#..#..#...',
      '...........',
      '.#..#..#...',
      '.#..#..#...',
      '...........',
    ],
    snow: [
      '....####...',
      '..#######..',
      '.#########.',
      '###########',
      '...........',
      '.#...#...#.',
      '...........',
      '...#...#...',
      '...........',
      '.#...#...#.',
      '...........',
    ],
    thunder: [
      '....####...',
      '..#######..',
      '.#########.',
      '###########',
      '....#......',
      '...##......',
      '..######...',
      '.....##....',
      '....##.....',
      '...##......',
      '...........',
    ],
  };

  // WMO weather codes → label + icon (is_day picks the sun/moon variant)
  function wxDescribe(code, isDay) {
    if (code === 0) return { icon: isDay ? 'sun' : 'moon', label: 'Clear sky' };
    if (code === 1) return { icon: isDay ? 'sun' : 'moon', label: 'Mainly clear' };
    if (code === 2) return { icon: isDay ? 'cloudsun' : 'cloudmoon', label: 'Partly cloudy' };
    if (code === 3) return { icon: 'cloud', label: 'Overcast' };
    if (code === 45 || code === 48) return { icon: 'fog', label: 'Fog' };
    if (code >= 51 && code <= 57) return { icon: 'drizzle', label: 'Drizzle' };
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
      return { icon: 'rain', label: code >= 80 ? 'Rain showers' : 'Rain' };
    }
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { icon: 'snow', label: 'Snow' };
    if (code >= 95) return { icon: 'thunder', label: 'Thunderstorm' };
    return { icon: 'cloud', label: 'Cloudy' };
  }

  // pinned conditions — the display analog of freezing the time of day
  const WX_MANUAL = {
    clear:  { icon: 'sun', night: 'moon', label: 'Clear' },
    clouds: { icon: 'cloudsun', night: 'cloudmoon', label: 'Partly cloudy' },
    rain:   { icon: 'rain', label: 'Rain' },
    snow:   { icon: 'snow', label: 'Snow' },
    storm:  { icon: 'thunder', label: 'Thunderstorm' },
    fog:    { icon: 'fog', label: 'Fog' },
  };

  function wxCondKey() {
    const c = loadStored('home:wxCond');
    return WX_MANUAL[c] ? c : 'auto';
  }

  function wxManualTempC() {
    const v = parseFloat(loadStored('home:wxTemp'));
    return isFinite(v) ? v : null;
  }

  // live WMO code → background effect key (pinned keys already match)
  function wxEffectFromCode(code) {
    if (code === 0 || code === 1) return 'clear';
    if (code === 2 || code === 3) return 'clouds';
    if (code === 45 || code === 48) return 'fog';
    if (code >= 51 && code <= 57) return 'drizzle';
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
    if (code >= 95) return 'storm';
    return 'clear';
  }

  function wxEffect() {
    if (!wxOn()) return 'none';
    const cond = wxCondKey();
    if (cond !== 'auto') return cond; // clear/clouds/rain/snow/storm/fog are the fx keys
    const c = wxCache();
    return c ? wxEffectFromCode(c.code) : 'none';
  }

  const wxOn = () => loadStored('home:wxMode') !== 'off';
  const wxUnits = () => (loadStored('home:wxUnits') === 'f' ? 'f' : 'c');

  function wxManual() {
    try {
      const v = JSON.parse(loadStored('home:wxLoc'));
      return v && isFinite(v.lat) && isFinite(v.lon) ? v : null;
    } catch (e) { return null; }
  }
  function wxCache() {
    try {
      const v = JSON.parse(loadStored('home:wx'));
      return v && typeof v === 'object' ? v : null;
    } catch (e) { return null; }
  }
  function wxSaveCache(c) { store('home:wx', JSON.stringify(c)); }

  function wxTemp(c) { return wxUnits() === 'f' ? Math.round(c * 9 / 5 + 32) : Math.round(c); }

  // one paint path for live and pinned weather alike: icon bitmap + temp
  function wxPaint(icon, tempC, title) {
    let path = '';
    for (const [y, row] of WX_ICONS[icon].entries()) {
      for (let x = 0; x < row.length; x++) if (row[x] === '#') path += `M${x} ${y}h1v1h-1z`;
    }
    const temp = tempC === null ? '' : ` ${wxTemp(tempC)}°`;
    wxSeg.innerHTML =
      `<svg width="11" height="11" viewBox="0 0 11 11" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true"><path d="${path}"/></svg>` +
      temp;
    wxSeg.title = title + ' · click for details';
    wxSeg.hidden = false;
    wxDot.hidden = false;
  }

  function wxRender(c) {
    const d = wxDescribe(c.code, c.isDay);
    const updated = new Date(c.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    wxPaint(d.icon, c.tempC,
      `${d.label} · feels ${wxTemp(c.feelsC)}° · wind ${Math.round(c.wind)} km/h · ${c.place || 'your location'} · updated ${updated}`);
  }

  function wxRenderManual(cond) {
    const m = WX_MANUAL[cond];
    // sun/moon variant follows the page phase — a frozen Night phase pins the
    // moon icon, matching how the celestial body behaves
    const phase = DayCycle.current(new Date(), forcedPhase()).name;
    const icon = m.night && (phase === 'evening' || phase === 'night') ? m.night : m.icon;
    wxPaint(icon, wxManualTempC(), `${m.label} · pinned — set in Settings (Sky)`);
  }

  // the weather in the scenery, unless the popover is showing another hour
  function wxSky(fx, code) {
    if (previewHour === null) bgApi.setWeather(fx, code === 3 ? Bay.weather('overcast') : null);
  }

  // the single decision point for what the pill shows right now
  function wxPaintCurrent() {
    if (!wxOn()) { wxHide(); wxSky('none'); return; }
    const cond = wxCondKey();
    if (cond !== 'auto') { wxRenderManual(cond); wxSky(cond); return; }
    const c = wxCache();
    if (c) { wxRender(c); wxSky(wxEffectFromCode(c.code), c.code); }
    else { wxHide(); wxSky('none'); }
  }

  function wxHide() {
    wxSeg.hidden = true;
    wxDot.hidden = true;
  }

  async function wxGeo() {
    if (!navigator.geolocation) throw new Error('geolocation unavailable');
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        p => resolve({ lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3), place: null }),
        reject,
        { timeout: 8000, maximumAge: 10 * 60 * 1000 }
      );
    });
  }

  async function wxIp() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const res = await fetch('https://ipwho.is/', { signal: ctrl.signal });
      const j = await res.json();
      if (!j || j.success === false || !isFinite(j.latitude) || !isFinite(j.longitude)) throw new Error('ip locate failed');
      return { lat: +Number(j.latitude).toFixed(3), lon: +Number(j.longitude).toFixed(3), place: j.city || null };
    } finally { clearTimeout(timer); }
  }

  async function wxLocate() {
    const manual = wxManual();
    if (manual) return { ...manual, place: manual.name, manual: true };
    // reuse the coords stored with the last auto reading for a day — a fresh
    // GPS/IP fix on every new tab would be wasteful
    const c = wxCache();
    if (c && c.auto && Date.now() - c.ts < WX_COORDS_TTL_MS && isFinite(c.lat)) {
      return { lat: c.lat, lon: c.lon, place: c.place };
    }
    try { return { ...(await wxGeo()), auto: true }; }
    catch (e) {
      try { return { ...(await wxIp()), auto: true }; }
      catch (e2) { return null; }
    }
  }

  async function wxFetch(loc) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + loc.lat + '&longitude=' + loc.lon +
        '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day' +
        '&hourly=temperature_2m,weather_code&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max&forecast_days=7&timezone=auto';
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) return null;
      const j = await res.json();
      const cur = j && j.current;
      if (!cur || !isFinite(cur.temperature_2m)) return null;
      const prev = wxCache();
      // times are in the place's own time (timezone=auto)
      const hourly = (j.hourly && j.hourly.time && j.hourly.temperature_2m)
        ? j.hourly.time.map((t, i) => ({ t, tempC: j.hourly.temperature_2m[i], code: j.hourly.weather_code[i] }))
        : [];
      const daily = j.daily || {};
      return {
        ts: Date.now(),
        utc: j.utc_offset_seconds || 0,
        hours: hourly.slice(0, 49), // today and tomorrow, for the bars in the popover
        tempC: cur.temperature_2m,
        feelsC: isFinite(cur.apparent_temperature) ? cur.apparent_temperature : cur.temperature_2m,
        humidity: isFinite(cur.relative_humidity_2m) ? cur.relative_humidity_2m : null,
        wind: isFinite(cur.wind_speed_10m) ? cur.wind_speed_10m : 0,
        code: cur.weather_code || 0,
        isDay: !!cur.is_day,
        sunrise: (daily.sunrise && daily.sunrise[0]) || null,
        sunset: (daily.sunset && daily.sunset[0]) || null,
        tMax: (daily.temperature_2m_max && daily.temperature_2m_max[0]) ?? null,
        tMin: (daily.temperature_2m_min && daily.temperature_2m_min[0]) ?? null,
        days: (daily.time || []).map((date, i) => ({
          date,
          code: daily.weather_code?.[i] ?? 0,
          max: daily.temperature_2m_max?.[i] ?? null,
          min: daily.temperature_2m_min?.[i] ?? null,
          rain: daily.precipitation_probability_max?.[i] ?? null,
        })),
        lat: loc.lat,
        lon: loc.lon,
        auto: !loc.manual,
        place: loc.place || (prev && prev.place) || null,
      };
    } catch (e) { return null; }
    finally { clearTimeout(timer); }
  }

  async function wxRefresh(force) {
    // pinned weather never hits the network
    if (!wxOn() || wxCondKey() !== 'auto') return;
    if (wxBusy) { wxQueued = wxQueued || force; return; }
    const cached = wxCache();
    if (!force && cached && cached.hours && Date.now() - cached.ts < WX_STALE_MS) { wxRender(cached); return; }
    wxBusy = true;
    try {
      const loc = await wxLocate();
      const fresh = loc ? await wxFetch(loc) : null;
      if (fresh) { wxSaveCache(fresh); wxRender(fresh); wxSky(wxEffectFromCode(fresh.code), fresh.code); }
      else if (cached) { wxRender(cached); wxSky(wxEffectFromCode(cached.code), cached.code); } // keep the last reading on failure
      else { wxHide(); wxSky('none'); }
    } finally {
      wxBusy = false;
      if (wxQueued !== null) { const f = wxQueued; wxQueued = null; wxRefresh(f); }
    }
  }

  // paint instantly (pinned weather or the last reading, any age), then refresh if stale
  wxPaintCurrent();
  wxRefresh(false);
  setInterval(() => { if (!document.hidden) wxRefresh(false); }, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wxRefresh(false); });

  // settings: on/off, auto/manual location, °C/°F — same button-row pattern
  // as phase/theme/show
  function wxRenderOpts() {
    const on = wxOn();
    wxSwitch.checked = on;
    wxLocRow.hidden = !on;
    wxUnitsRow.hidden = !on;
    wxSkyRow.hidden = !on;
    if (!on) { wxCityRow.hidden = true; wxCityResults.hidden = true; }
    const manual = wxManual();
    wxPickBtn.textContent = manual ? manual.name : 'Pick…';
    for (const b of wxLocOpts.children) {
      markOn(b, manual ? b.dataset.wxloc === 'pick' : b.dataset.wxloc === 'auto');
    }
    const cond = wxCondKey();
    for (const b of wxSkyOpts.children) markOn(b, b.dataset.wxsky === cond);
    wxTempRow.hidden = !on || cond === 'auto';
    if (cond !== 'auto' && document.activeElement !== wxTempInput) {
      const t = wxManualTempC() ?? (wxCache() ? wxCache().tempC : 10);
      wxTempInput.value = Math.round(wxUnits() === 'f' ? t * 9 / 5 + 32 : t);
    }
    const u = wxUnits();
    for (const b of wxUnitsOpts.children) markOn(b, b.dataset.units === u);
  }

  wxSwitch.addEventListener('change', () => {
    store('home:wxMode', wxSwitch.checked ? 'on' : 'off');
    wxRenderOpts();
    wxPaintCurrent();
    if (wxOn()) wxRefresh(true);
  });

  wxLocOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-wxloc]');
    if (!b) return;
    if (b.dataset.wxloc === 'auto') {
      store('home:wxLoc', 'auto');
      wxCityRow.hidden = true;
      wxCityResults.hidden = true;
      wxRenderOpts();
      wxRefresh(true);
    } else {
      wxCityRow.hidden = false;
      wxCityInput.focus();
      wxRenderOpts();
    }
  });

  let wxSearchId = 0;
  let wxDebounce = 0;
  wxCityInput.addEventListener('input', () => {
    clearTimeout(wxDebounce);
    const q = wxCityInput.value.trim();
    if (q.length < 2) { wxCityResults.hidden = true; wxCityResults.innerHTML = ''; return; }
    wxDebounce = setTimeout(() => wxSearchCities(q), 300);
  });
  wxCityInput.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      wxCityRow.hidden = true;
      wxCityResults.hidden = true;
      wxCityInput.value = '';
    }
  });

  // Open-Meteo matches only the place name, so "Lo West Flanders" or
  // "Lo, Belgium" finds nothing. Try the whole query first; failing that,
  // treat the leading word(s) as the name and the rest as a region /
  // country filter (the comma, if any, marks the split).
  async function wxGeocode(name, count, signal) {
    const url = 'https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(name) + '&count=' + count + '&language=en&format=json';
    const res = await fetch(url, { signal });
    return (await res.json()).results || [];
  }
  function wxRegionMatch(r, qual) {
    const hay = [r.admin1, r.admin2, r.admin3, r.admin4, r.country, r.country_code]
      .filter(Boolean).join(' ').toLowerCase();
    return qual.toLowerCase().split(/[\s,]+/).filter(Boolean).every(t => hay.includes(t));
  }
  async function wxFindCities(q, signal) {
    const comma = q.indexOf(',');
    if (comma > 0) {
      const name = q.slice(0, comma).trim(), qual = q.slice(comma + 1).trim();
      if (!qual) return wxGeocode(name, 5, signal);
      return (await wxGeocode(name, 100, signal)).filter(r => wxRegionMatch(r, qual)).slice(0, 5);
    }
    const direct = await wxGeocode(q, 5, signal);
    const words = q.split(/\s+/);
    if (direct.length || words.length < 2) return direct;
    for (let i = words.length - 1; i >= 1; i--) {
      const name = words.slice(0, i).join(' '), qual = words.slice(i).join(' ');
      const hits = (await wxGeocode(name, 100, signal)).filter(r => wxRegionMatch(r, qual));
      if (hits.length) return hits.slice(0, 5);
    }
    return [];
  }

  async function wxSearchCities(q) {
    const id = ++wxSearchId;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const results = await wxFindCities(q, ctrl.signal);
      if (id !== wxSearchId) return; // a newer keystroke superseded this search
      wxCityResults.innerHTML = '';
      for (const r of results) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = [r.name, r.admin2, r.admin1, r.country].filter(Boolean).join(' · ');
        b.addEventListener('click', () => {
          store('home:wxLoc', JSON.stringify({
            name: r.name,
            lat: +Number(r.latitude).toFixed(3),
            lon: +Number(r.longitude).toFixed(3),
          }));
          wxCityInput.value = '';
          wxCityRow.hidden = true;
          wxCityResults.hidden = true;
          wxRenderOpts();
          wxRefresh(true);
        });
        wxCityResults.appendChild(b);
      }
      wxCityResults.hidden = !wxCityResults.children.length;
    } catch (e) {
      if (id === wxSearchId) wxCityResults.hidden = true;
    } finally { clearTimeout(timer); }
  }

  wxSkyOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-wxsky]');
    if (!b) return;
    store('home:wxCond', b.dataset.wxsky);
    // seed the pinned temp from the last reading so the pill is complete at once
    if (b.dataset.wxsky !== 'auto' && wxManualTempC() === null) {
      const c = wxCache();
      store('home:wxTemp', String(c ? c.tempC : 10));
    }
    wxRenderOpts();
    wxPaintCurrent();
    if (b.dataset.wxsky === 'auto') wxRefresh(false);
  });

  wxTempInput.addEventListener('input', () => {
    const v = parseFloat(wxTempInput.value);
    if (!isFinite(v)) return;
    store('home:wxTemp', String(wxUnits() === 'f' ? (v - 32) * 5 / 9 : v));
    wxPaintCurrent();
  });

  wxUnitsOpts.addEventListener('click', e => {
    const b = e.target.closest('button[data-units]');
    if (!b) return;
    store('home:wxUnits', b.dataset.units);
    wxRenderOpts();
    wxPaintCurrent(); // converting needs no refetch
  });

  wxRenderOpts();

  /* =====================================================================
     Bonjourr-inspired additions, part of the ui() closure: greeting by
     name, quotes/notes/pomodoro widgets, free widget placement, custom
     quick links, page context menu, help overlay, analog + world clocks,
     tab title / emoji favicon, custom font / CSS / search engine,
     settings export-import + presets, weather details, solid / blur.
     ===================================================================== */

  const escHtml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- greeting (phase word + your name) ---------- */

  // no outer consts here: applyDayCycle calls this before the appended
  // section has run, so everything it needs lives inside the function
  function renderGreeting() {
    const el = document.getElementById('greeting');
    if (!el) return;
    const words = { morning: 'Good morning', day: 'Good afternoon', evening: 'Good evening', night: 'Good night' };
    const name = (loadStored('home:greet') || '').trim();
    // always the real time of day: a forced Phase only changes the sky,
    // it shouldn't make the page say "Good night" at noon
    const phase = DayCycle.current(new Date()).name;
    const word = words[phase] || 'Hello';
    el.textContent = name ? `${word}, ${name}` : word;
    el.hidden = !loadShow().greeting; // Layout → Show → Greeting
  }
  (function wireGreet() {
    const inp = document.getElementById('set-greet');
    inp.value = loadStored('home:greet') || '';
    inp.addEventListener('input', () => {
      store('home:greet', inp.value.trim());
      // typing a name is a clear wish to see the greeting
      const show = loadShow();
      if (inp.value.trim() && !show.greeting) {
        show.greeting = true;
        store('home:show', JSON.stringify(show));
        applyShow(show);
        renderShowOpts();
      }
      renderGreeting();
    });
    onKeyChange('home:greet', () => { refill(inp, loadStored('home:greet') || ''); renderGreeting(); });
  })();

  /* ---------- big clock + greeting: size and ink ---------- */

  // stored as percent; a function (not a const table) because the clock
  // block calls it before this part of the file has run
  function displayScale(key) {
    const lim = key === 'home:greetScale' ? [80, 260] : [60, 220];
    const v = parseInt(loadStored(key), 10);
    return (isFinite(v) ? Math.max(lim[0], Math.min(lim[1], v)) : 100) / 100;
  }
  function applyDisplayScales() {
    const root = document.documentElement.style;
    root.setProperty('--clock-scale', String(displayScale('home:clockScale')));
    root.setProperty('--greet-scale', String(displayScale('home:greetScale')));
  }
  (function wireScales() {
    for (const [id, key] of [['clock-scale', 'home:clockScale'], ['greet-scale', 'home:greetScale']]) {
      const sl = document.getElementById(id);
      const val = document.getElementById(id + '-val');
      const render = () => {
        sl.value = String(Math.round(displayScale(key) * 100));
        val.textContent = sl.value + '%';
      };
      const apply = () => {
        render();
        applyDisplayScales();
        tick(); // redraw the analog face at its new size
        sampleInk();
      };
      render();
      sl.addEventListener('input', () => { store(key, sl.value); apply(); });
      onKeyChange(key, apply);
    }
    applyDisplayScales();
  })();

  // ink: 'auto' samples the background right behind the clock/greeting and
  // picks light or dark text; light/dark/accent force one; 'theme' keeps the
  // theme's panel text color (the old look)
  const INKS = ['auto', 'light', 'dark', 'accent', 'theme'];
  const inkMode = () => { const v = loadStored('home:ink'); return INKS.includes(v) ? v : 'auto'; };
  const inkProbe = document.createElement('canvas');
  inkProbe.width = 24; inkProbe.height = 8;
  let inkAuto = 'light';
  function setInkClass(name) {
    for (const n of ['light', 'dark', 'accent']) document.body.classList.toggle('ink-' + n, n === name);
  }
  function sampleInk() {
    const mode = inkMode();
    if (mode !== 'auto') { setInkClass(mode === 'theme' ? null : mode); return; }
    // Overload Hell cuts between light and dark all the time: hold still, on a dark halo (style.css)
    const hell = loadStored('home:bg') === 'overload-hell';
    document.body.classList.toggle('on-hell', hell);
    if (hell) { setInkClass('light'); return; }
    if (bgApi.broken()) return;
    const stack = document.querySelector('.top-stack');
    const bg = document.getElementById('bg');
    const r = stack && stack.getBoundingClientRect();
    if (r && r.width && r.height && bg && bg.width) {
      // the area actually covered by text, a little padded
      const items = [...stack.children].filter(el => !el.hidden).map(el => el.getBoundingClientRect()).filter(b => b.width);
      if (items.length) {
        const x0 = Math.min(...items.map(b => b.left)) - 16, x1 = Math.max(...items.map(b => b.right)) + 16;
        const y0 = Math.min(...items.map(b => b.top)) - 8, y1 = Math.max(...items.map(b => b.bottom)) + 8;
        const sx = bg.width / innerWidth, sy = bg.height / innerHeight;
        try {
          const g = inkProbe.getContext('2d', { willReadFrequently: true });
          g.clearRect(0, 0, 24, 8);
          g.drawImage(bg, Math.max(0, x0 * sx), Math.max(0, y0 * sy), Math.max(1, (x1 - x0) * sx), Math.max(1, (y1 - y0) * sy), 0, 0, 24, 8);
          const d = g.getImageData(0, 0, 24, 8).data;
          let lum = 0, n = 0;
          for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] < 16) continue;
            lum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
            n++;
          }
          if (n) {
            const L = lum / n;
            // hysteresis so a drifting photo doesn't flip the ink back and forth
            if (L > 0.54) inkAuto = 'dark';
            else if (L < 0.46) inkAuto = 'light';
          }
        } catch (e) { /* tainted canvas (cross-origin wallpaper): keep the last pick */ }
      }
    }
    setInkClass(inkAuto);
  }
  (function wireInk() {
    const opts = document.getElementById('ink-opts');
    const render = () => { for (const b of opts.children) markOn(b, b.dataset.ink === inkMode()); };
    opts.addEventListener('click', e => {
      const b = e.target.closest('button[data-ink]');
      if (!b) return;
      store('home:ink', b.dataset.ink);
      render();
      sampleInk();
    });
    render();
    onKeyChange('home:ink', () => { render(); sampleInk(); });
    sampleInk(); // a sensible class right away (light until the first sample)
    // the background drifts, crossfades and changes phase: re-check now and then
    setTimeout(sampleInk, 300);
    setTimeout(sampleInk, 1500);
    addEventListener('bgchange', sampleInk);
    setInterval(() => { if (!document.hidden) sampleInk(); }, 4000);
  })();

  /* ---------- page font ---------- */

  // stored as a family name ('' = the default Inter + Silkscreen pair). Named
  // fonts come from Google Fonts (same host the page already loads Inter from);
  // anything else is treated as an installed font, with a Google fallback try.
  // heavy display faces, each pinned to the weight it looks best at; the page
  // renders all text in that weight while one of these is the font (single-
  // weight faces are heavy by design and stay at 400 so nothing gets faux-bolded)
  const BOLD_FONTS = {
    'Archivo Black': 400,
    'Unbounded': 700,
    'Bricolage Grotesque': 800,
    'Syne': 800,
    'Epilogue': 800,
    'Big Shoulders Display': 800,
    'Anton': 400,
    'Dela Gothic One': 400,
    'Martian Mono': 700,
    'Abril Fatface': 400,
  };
  const FONT_GROUPS = {
    'Bold': Object.keys(BOLD_FONTS),
    'Pixel': ['Silkscreen', 'Pixelify Sans', 'Press Start 2P', 'VT323', 'Tiny5', 'Jersey 10'],
    'Sans': ['Inter', 'Space Grotesk', 'Outfit', 'Nunito', 'Rubik', 'Manrope'],
    'Mono': ['JetBrains Mono', 'IBM Plex Mono', 'Space Mono', 'Fira Code'],
    'Serif': ['Lora', 'Fraunces', 'Playfair Display', 'Merriweather'],
    'Handwritten': ['Caveat', 'Patrick Hand'],
  };
  const LEGACY_FONTS = { pixel: 'Silkscreen', mono: 'JetBrains Mono', serif: 'Lora', system: 'system-ui' };
  const SYSTEM_FONTS = ['system-ui'];
  const isListedFont = f => SYSTEM_FONTS.includes(f) || Object.values(FONT_GROUPS).some(g => g.includes(f));
  function currentFont() {
    const f = (loadStored('home:font') || '').trim();
    return LEGACY_FONTS[f] || f;
  }
  function loadGoogleFont(family) {
    if (!family || SYSTEM_FONTS.includes(family) || family === 'Inter' || family === 'Silkscreen') return;
    const id = 'gf-' + family.replace(/\W+/g, '-').toLowerCase();
    if (document.getElementById(id)) return;
    const l = document.createElement('link');
    l.id = id;
    l.rel = 'stylesheet';
    const w = BOLD_FONTS[family];
    l.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(family).replace(/%20/g, '+') +
      (w === 400 ? '' : w ? ':wght@' + w : ':wght@400;500;600') + '&display=swap';
    // fonts that only ship one weight reject the weight axis — retry plain
    l.onerror = () => { l.onerror = null; l.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(family).replace(/%20/g, '+') + '&display=swap'; };
    document.head.appendChild(l);
  }
  /* wide faces (Syne, Unbounded, Dela Gothic…) set at the page's px sizes
     run out of room and get cut. Measure the chosen face against Inter at its
     own weight, and when it is wider, register a "<name> Fit" copy of it with
     @font-face size-adjust so it takes about Inter's width everywhere — every
     rule keeps its size, the glyphs just come out smaller. */
  const FIT_SAMPLE = 'Wednesday 12:45 — Search the web, Bus tracker 0123456789';
  const fitCache = new Map();
  function fitFont(family) {
    if (!family || family === 'Inter' || SYSTEM_FONTS.includes(family)) return Promise.resolve({ fit: null, wide: false });
    if (fitCache.has(family)) return fitCache.get(family);
    const job = (async () => {
      const w = BOLD_FONTS[family] || 500;
      const id = family.replace(/\W+/g, '-').toLowerCase();
      const link = document.getElementById('gf-' + id);
      // fonts.load() resolves empty until the Google stylesheet has declared
      // the face, and check() is true for unknown faces — wait for the sheet
      if (link && !link.sheet) {
        await new Promise(r => { link.addEventListener('load', r, { once: true }); link.addEventListener('error', r, { once: true }); setTimeout(r, 8000); });
      }
      const [faces] = await Promise.all([document.fonts.load(`${w} 100px "${family}"`), document.fonts.load('500 100px Inter')]);
      if (!faces.length) return { fit: null, wide: false };
      const m = document.createElement('canvas').getContext('2d');
      m.font = `${w} 100px "${family}"`;
      const fw = m.measureText(FIT_SAMPLE).width;
      m.font = '500 100px Inter';
      const iw = m.measureText(FIT_SAMPLE).width;
      const k = (iw * 1.06) / fw;
      if (!(k < 0.97)) return { fit: null, wide: false }; // narrow enough as it is
      // meet halfway: shrinking all the way to Inter's width makes the
      // letters tiny, so take most of it and let the layout absorb the rest
      const pct = (Math.max(0.8, Math.pow(k, 0.55)) * 100).toFixed(1);
      const fit = family + ' Fit';
      const safe = family.replace(/["\\]/g, '');
      let css = null;
      if (link) {
        try {
          const text = await (await fetch(link.href)).text();
          if (/@font-face/.test(text)) {
            css = text
              .replace(/font-family:\s*['"][^'"]+['"]/g, `font-family: "${fit}"`)
              .replace(/src:/g, `size-adjust: ${pct}%; src:`);
          }
        } catch (e) { /* offline: fall back to the installed copy, if any */ }
      }
      if (!css) css = `@font-face { font-family: "${fit}"; src: local("${safe}"); size-adjust: ${pct}%; }`;
      const st = document.createElement('style');
      st.id = 'fit-' + id;
      st.textContent = css;
      document.head.appendChild(st);
      await document.fonts.load(`${w} 16px "${fit}"`);
      // still wider than Inter after the fit → the layout loosens up too
      const wide = fw * (pct / 100) > iw * 1.12;
      return { fit: document.fonts.check(`${w} 16px "${fit}"`) ? fit : null, wide };
    })().catch(() => ({ fit: null, wide: false }));
    fitCache.set(family, job);
    return job;
  }

  function applyFont() {
    const f = currentFont();
    const root = document.documentElement.style;
    // a Bold-group font sets every text weight to its own best weight
    const heavy = BOLD_FONTS[f];
    document.body.classList.toggle('heavy-font', !!heavy);
    document.body.classList.remove('wide-font'); // fitFont() re-adds it if needed
    if (heavy) root.setProperty('--font-w', heavy); else root.removeProperty('--font-w');
    if (!f) {
      root.removeProperty('--font-text');
      root.removeProperty('--font-pixel');
    } else {
      loadGoogleFont(f);
      const stack = f === 'system-ui'
        ? 'system-ui, -apple-system, "Segoe UI", sans-serif'
        : `"${f.replace(/["\\]/g, '')}", system-ui, sans-serif`;
      const setStack = st => {
        root.setProperty('--font-text', st);
        // small labels follow too, unless asked to keep the pixel look
        if (loadStored('home:fontPixel') === '1') root.removeProperty('--font-pixel');
        else root.setProperty('--font-pixel', st);
      };
      setStack(stack);
      // swap in the width-fitted copy once it is measured (still the same font)
      fitFont(f).then(({ fit, wide }) => {
        if (currentFont() !== f) return;
        if (fit) setStack(`"${fit}", ${stack}`);
        document.body.classList.toggle('wide-font', wide);
      });
    }
    const sel = document.getElementById('set-font');
    const custom = document.getElementById('set-font-custom');
    const isCustom = !!f && !isListedFont(f);
    sel.value = isCustom || sel.dataset.custom === '1' ? '__custom' : f;
    document.getElementById('font-custom-row').hidden = sel.value !== '__custom';
    if (isCustom && document.activeElement !== custom) custom.value = f;
    document.getElementById('set-font-pixel').checked = loadStored('home:fontPixel') === '1';
    document.getElementById('set-font-pixel').disabled = !f;
  }
  (function wireFont() {
    const sel = document.getElementById('set-font');
    const add = (parent, value, label) => {
      const o = document.createElement('option');
      o.value = value;
      o.textContent = label;
      parent.appendChild(o);
    };
    add(sel, '', 'Default — the style’s own fonts');
    add(sel, 'system-ui', 'System font');
    for (const [g, list] of Object.entries(FONT_GROUPS)) {
      const og = document.createElement('optgroup');
      og.label = g;
      for (const f of list) add(og, f, f);
      sel.appendChild(og);
    }
    add(sel, '__custom', 'Custom / installed font…');
    const custom = document.getElementById('set-font-custom');
    sel.addEventListener('change', () => {
      if (sel.value === '__custom') {
        sel.dataset.custom = '1';
        document.getElementById('font-custom-row').hidden = false;
        custom.focus();
        return;
      }
      sel.dataset.custom = '';
      store('home:font', sel.value);
      applyFont();
    });
    let deb = 0;
    custom.addEventListener('input', () => {
      clearTimeout(deb);
      deb = setTimeout(() => { store('home:font', custom.value.trim()); applyFont(); }, 400);
    });
    const boldIn = document.getElementById('set-font-bold');
    boldIn.checked = loadStored('home:fontBold') === '1';
    boldIn.addEventListener('change', () => {
      store('home:fontBold', boldIn.checked ? '1' : '0');
      document.body.classList.toggle('bold-text', boldIn.checked);
    });
    onKeyChange(['home:font', 'home:fontPixel', 'home:fontBold'], () => {
      if (document.activeElement !== custom) sel.dataset.custom = '';
      boldIn.checked = loadStored('home:fontBold') === '1';
      document.body.classList.toggle('bold-text', boldIn.checked);
      applyFont();
    });
    document.getElementById('set-font-pixel').addEventListener('change', e => {
      store('home:fontPixel', e.target.checked ? '1' : '0');
      applyFont();
    });
    // Chrome's Local Font Access: list what's installed (asks permission once)
    const localBtn = document.getElementById('font-local');
    if ('queryLocalFonts' in window) {
      localBtn.hidden = false;
      localBtn.addEventListener('click', async () => {
        try {
          const fonts = await window.queryLocalFonts();
          const list = document.getElementById('font-list');
          list.innerHTML = '';
          for (const fam of [...new Set(fonts.map(f => f.family))].sort()) {
            const o = document.createElement('option');
            o.value = fam;
            list.appendChild(o);
          }
          localBtn.textContent = `${list.children.length} fonts`;
          custom.focus();
          custom.showPicker?.();
        } catch (e) { localBtn.textContent = 'Not allowed'; }
      });
    }
  })();

  function applyUserCss() {
    let st = document.getElementById('user-css');
    if (!st) { st = document.createElement('style'); st.id = 'user-css'; document.head.appendChild(st); }
    st.textContent = loadStored('home:css') || '';
  }
  (function wireCss() {
    const ta = document.getElementById('set-css');
    ta.value = loadStored('home:css') || '';
    let deb = 0;
    ta.addEventListener('input', () => {
      clearTimeout(deb);
      deb = setTimeout(() => { store('home:css', ta.value); applyUserCss(); }, 300);
    });
    onKeyChange('home:css', () => { refill(ta, loadStored('home:css') || ''); applyUserCss(); });
  })();

  /* ---------- tab title + emoji favicon ---------- */

  function loadPomoState() {
    try { const v = JSON.parse(loadStored('home:pomo')); return v && typeof v === 'object' ? v : null; } catch (e) { return null; }
  }
  function loadPomoCfg() {
    try { return { work: 25, short: 5, long: 15, ...((JSON.parse(loadStored('home:pomoCfg'))) || {}) }; }
    catch (e) { return { work: 25, short: 5, long: 15 }; }
  }
  function renderTabTitle() {
    const pomo = loadPomoState();
    const tpl = (loadStored('home:tabTitle') || '').trim();
    const hhmm = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    let t = tpl ? tpl.split('{time}').join(hhmm) : (window.__origTitle || document.title);
    if (pomo && pomo.running && pomo.endsAt > Date.now()) {
      const s = Math.max(0, Math.ceil((pomo.endsAt - Date.now()) / 1000));
      t = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · ` + t;
    }
    if (document.title !== t) document.title = t;
  }
  function renderFavicon() {
    const link = document.querySelector('link[rel="icon"]');
    if (!link) return;
    const emoji = (loadStored('home:favicon') || '').trim();
    if (emoji) {
      link.href = 'data:image/svg+xml,' + encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">${escHtml(emoji)}</text></svg>`);
    } else if (window.__origFav) {
      link.href = window.__origFav;
    }
  }
  (function wireTitleFav() {
    const t = document.getElementById('set-tabtitle');
    const f = document.getElementById('set-favicon');
    t.value = loadStored('home:tabTitle') || '';
    f.value = loadStored('home:favicon') || '';
    t.addEventListener('input', () => { store('home:tabTitle', t.value); renderTabTitle(); });
    f.addEventListener('input', () => { store('home:favicon', f.value); renderFavicon(); });
    onKeyChange(['home:tabTitle', 'home:favicon'], () => {
      refill(t, loadStored('home:tabTitle') || '');
      refill(f, loadStored('home:favicon') || '');
      renderTabTitle();
      renderFavicon();
    });
  })();

  /* ---------- analog clock face (big clock) ---------- */

  // t = { h, m, s } in the chosen time zone; showSec draws the seconds hand
  function drawAnalogClock(t, showSec) {
    const cv = document.getElementById('analog-clock');
    if (!cv || !cv.getContext) return;
    // back the face with device pixels so it stays crisp on HiDPI screens;
    // it's drawn in a 132-unit space and scaled to the Layout → Scale size
    const S = 132, C = S / 2;
    const k = displayScale('home:clockScale');
    const dpr = Math.min(devicePixelRatio || 1, 3) * k;
    if (cv.width !== Math.round(S * dpr)) {
      cv.width = cv.height = Math.round(S * dpr);
      cv.style.width = cv.style.height = Math.round(S * k) + 'px';
    }
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cs = getComputedStyle(document.body);
    const panel = cs.getPropertyValue('--panel').trim() || 'rgba(9,16,36,0.82)';
    const border = cs.getPropertyValue('--border-strong').trim() || '#6c8cff';
    const text = cs.getPropertyValue('--text').trim() || '#d7e0fb';
    const accent = cs.getPropertyValue('--accent').trim() || '#6c8cff';
    c.clearRect(0, 0, S, S);
    c.beginPath(); c.arc(C, C, C - 4, 0, Math.PI * 2);
    c.fillStyle = panel; c.fill();
    c.lineWidth = 3; c.strokeStyle = border; c.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      const r1 = C - 13, r0 = i % 3 === 0 ? C - 24 : C - 18;
      c.strokeStyle = i % 3 === 0 ? accent : border;
      c.lineWidth = i % 3 === 0 ? 4 : 2.5;
      c.beginPath();
      c.moveTo(C + Math.sin(a) * r0, C - Math.cos(a) * r0);
      c.lineTo(C + Math.sin(a) * r1, C - Math.cos(a) * r1);
      c.stroke();
    }
    const hand = (frac, len, w, color) => {
      const a = frac * Math.PI * 2;
      c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round';
      c.beginPath(); c.moveTo(C, C);
      c.lineTo(C + Math.sin(a) * len, C - Math.cos(a) * len);
      c.stroke();
    };
    hand((t.h % 12) / 12 + t.m / 720, C * 0.45, 7, text);
    hand(t.m / 60 + t.s / 3600, C * 0.68, 5, text);
    if (showSec) hand(t.s / 60, C * 0.78, 2, accent);
    c.beginPath(); c.arc(C, C, 5, 0, Math.PI * 2);
    c.fillStyle = accent; c.fill();
  }

  /* ---------- Look pane knobs: solid colors, blur, brightness ---------- */

  (function wireBgKnobs() {
    const a = document.getElementById('solid-a');
    const b = document.getElementById('solid-b');
    const readSolid = () => {
      a.value = loadStored('home:solidA') || '#101a3a';
      b.value = loadStored('home:solidB') || '#3a2a6a';
      bgApi.setSolid(a.value, b.value);
    };
    readSolid();
    onKeyChange(['home:solidA', 'home:solidB'], readSolid);
    const applySolid = () => {
      store('home:solidA', a.value);
      store('home:solidB', b.value);
      bgApi.setSolid(a.value, b.value);
    };
    a.addEventListener('input', applySolid);
    b.addEventListener('input', applySolid);

    const blur = document.getElementById('bg-blur');
    const blurVal = document.getElementById('bg-blur-val');
    const bright = document.getElementById('bg-bright');
    const brightVal = document.getElementById('bg-bright-val');
    const readFilters = () => {
      const sb = Math.max(0, Math.min(24, +(loadStored('home:bgBlur') || 0)));
      const br = Math.max(50, Math.min(150, +(loadStored('home:bgBright') || 100)));
      blur.value = String(sb); blurVal.textContent = String(sb);
      bright.value = String(br); brightVal.textContent = br + '%';
      bgApi.setFilters(sb, br / 100);
    };
    readFilters();
    onKeyChange(['home:bgBlur', 'home:bgBright'], readFilters);
    blur.addEventListener('input', () => {
      blurVal.textContent = blur.value;
      store('home:bgBlur', blur.value);
      bgApi.setFilters(+blur.value, +bright.value / 100);
    });
    bright.addEventListener('input', () => {
      brightVal.textContent = bright.value + '%';
      store('home:bgBright', bright.value);
      bgApi.setFilters(+blur.value, +bright.value / 100);
    });
  })();

  /* ---------- custom search engine ---------- */

  function customProvider() {
    try {
      const v = JSON.parse(loadStored('home:cengine'));
      if (v && v.name && v.url && /^https?:\/\//.test(v.url)) {
        return { id: 'custom', name: String(v.name).slice(0, 20), letter: (String(v.name)[0] || '?').toUpperCase(), url: String(v.url) };
      }
    } catch (e) { }
    return null;
  }
  function allProviders() {
    const c = customProvider();
    return c ? [...PROVIDERS, c] : [...PROVIDERS];
  }
  // {q} in the template is the query; without it the query is appended
  function fillTemplate(url, q) {
    const enc = encodeURIComponent(q);
    return url.includes('{q}') ? url.split('{q}').join(enc) : url + enc;
  }
  function engineUrl(q) { return fillTemplate(provider.url, q); }
  (function wireCustomEngine() {
    const nameIn = document.getElementById('set-cengine-name');
    const urlIn = document.getElementById('set-cengine-url');
    let v = null;
    try { v = JSON.parse(loadStored('home:cengine')); } catch (e) { }
    nameIn.value = (v && v.name) || '';
    urlIn.value = (v && v.url) || '';
    let deb = 0;
    const apply = () => {
      clearTimeout(deb);
      deb = setTimeout(() => {
        const name = nameIn.value.trim(), url = urlIn.value.trim();
        if (name && url) store('home:cengine', JSON.stringify({ name, url }));
        else try { localStorage.removeItem('home:cengine'); } catch (e) { }
        if (provider.id === 'custom') {
          // pick up the edited name/URL, or fall back when the engine was removed
          const c = customProvider();
          if (c) provider = c; else setProvider(PROVIDERS[0], false);
        }
        renderEngineOpts();
        renderProviderMenu();
        renderProvider();
      }, 200);
    };
    nameIn.addEventListener('input', apply);
    urlIn.addEventListener('input', apply);
  })();

  /* ---------- Widgets tab: on/off + pin per widget, their settings ---------- */

  // one card per registered widget: switch it on/off, pin it to the page, and
  // (for quotes / pomodoro) its own settings right underneath
  function renderWidgetList() {
    const host = document.getElementById('widget-list');
    if (!host) return;
    const on = new Set(loadWidgets());
    const pinned = loadWidgetPos();
    // per-widget settings blocks live in the markup; keep them across re-renders
    const sets = {};
    document.querySelectorAll('.wl-set[data-for]').forEach(s => { sets[s.dataset.for] = s; });
    host.textContent = '';
    for (const [type, def] of Object.entries(WIDGETS)) {
      const item = document.createElement('div');
      item.className = 'wl-item' + (on.has(type) ? ' on' : '');
      const head = document.createElement('div');
      head.className = 'wl-head';
      const text = document.createElement('div');
      text.className = 'wl-text';
      const nm = document.createElement('div');
      nm.className = 'wl-name';
      nm.textContent = def.name;
      const bl = document.createElement('div');
      bl.className = 'wl-blurb';
      bl.textContent = bl.title = def.blurb || '';
      text.append(nm, bl);
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'wl-pin' + (pinned[type] ? ' active' : '');
      pin.textContent = pinned[type] ? 'Pinned' : 'Pin';
      pin.title = pinned[type] ? 'Back into the side panel' : 'Put it on the page';
      pin.dataset.pin = type;
      pin.setAttribute('aria-label', `${pin.textContent}: ${def.name}`);
      pin.disabled = !on.has(type);
      pin.addEventListener('click', () => togglePin(type));
      const sw = document.createElement('label');
      sw.className = 'set-check';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = on.has(type);
      cb.setAttribute('aria-label', `Show ${def.name}`);
      cb.addEventListener('change', () => {
        if (cb.checked) {
          addWidget(type);
          // a freshly enabled widget should be visible right away
          if (!modLayer.classList.contains('open') && !loadWidgetPos()[type]) setLayer(true);
        } else {
          const card = document.querySelector(`.mod-card[data-type="${type}"]`);
          if (card) removeWidget(+card.dataset.idx, type);
        }
      });
      sw.appendChild(cb);
      head.append(text, pin, sw);
      item.appendChild(head);
      if (sets[type]) { sets[type].hidden = !on.has(type); item.appendChild(sets[type]); }
      host.appendChild(item);
    }
    for (const [t, s] of Object.entries(sets)) if (!WIDGETS[t]) s.hidden = true;
  }

  (function wireWidgetSettings() {
    const q = document.getElementById('set-quotes');
    q.value = loadStored('home:quotesCustom') || '';
    q.addEventListener('input', () => store('home:quotesCustom', q.value));
    const cfg = loadPomoCfg();
    const w = document.getElementById('pomo-work');
    const s = document.getElementById('pomo-short');
    const l = document.getElementById('pomo-long');
    w.value = cfg.work; s.value = cfg.short; l.value = cfg.long;
    const applyCfg = () => store('home:pomoCfg', JSON.stringify({
      work: Math.max(1, Math.min(180, +w.value || 25)),
      short: Math.max(1, Math.min(60, +s.value || 5)),
      long: Math.max(1, Math.min(120, +l.value || 15)),
    }));
    w.addEventListener('input', applyCfg);
    s.addEventListener('input', applyCfg);
    l.addEventListener('input', applyCfg);
    const nt = document.getElementById('pomo-notify');
    nt.closest('label').hidden = !(ext && ext.notifications); // needs the extension
    nt.checked = pomoNotifyOn();
    nt.addEventListener('change', () => { store('home:pomoNotify', nt.checked ? 'on' : 'off'); pomoAlarm(loadPomoState()); });
    document.getElementById('widget-reset').addEventListener('click', () => {
      document.querySelectorAll('.mod-card.mod-float').forEach(card => dockCard(card, card.dataset.type));
      saveWidgetPos({});
      renderWidgetList();
    });
    document.getElementById('lock-pos').addEventListener('change', e => setPositionLock(e.target.checked));
    // alerts: the same places as a button, for when dragging isn't an option
    // (the dock clamps itself once an alert gives it a size)
    document.getElementById('alert-place').addEventListener('click', e => {
      e.stopPropagation();
      openMenuAt(e.currentTarget, PLACES.filter(([, x, y]) => y < 1 || x === 0.5).map(([name, x, y]) => [name, () => {
        if (y === 1) { try { localStorage.removeItem('home:alertPos'); } catch (err) { } } // the default spot
        else store('home:alertPos', JSON.stringify({ fx: x, fy: y || 72 / innerHeight, cx: x === 0.5, cy: y === 0.5 }));
        placeAlertDock();
      }]), 'Place alerts');
    });
    const snapOpts = document.getElementById('snap-opts');
    const markSnap = () => snapOpts.querySelectorAll('button').forEach(b =>
      markOn(b, +b.dataset.snap === snapGridSize()));
    snapOpts.addEventListener('click', e => {
      const b = e.target.closest('button[data-snap]');
      if (!b) return;
      store('home:snapGrid', b.dataset.snap);
      markSnap();
    });
    markSnap();
    const guides = document.getElementById('snap-guides');
    guides.checked = snapGuidesOn();
    guides.addEventListener('change', () => store('home:snapGuides', guides.checked ? '1' : '0'));
    document.getElementById('alert-reset').addEventListener('click', e => {
      try { localStorage.removeItem('home:alertPos'); } catch (err) { }
      placeAlertDock(); // back to bottom center
      const b = e.currentTarget, label = b.textContent;
      b.textContent = 'Reset ✓';
      setTimeout(() => { b.textContent = label; }, 1200);
    });
    renderWidgetList();
  })();

  /* ---------- pinned widgets: placed anywhere on the page ---------- */

  // positions are stored as fractions of the viewport ({fx, fy}) so a pinned
  // widget keeps its place relative to the screen when the window resizes;
  // older builds stored pixels ({x, y}) and still load
  function loadWidgetPos() {
    try { const v = JSON.parse(loadStored('home:widgetPos')); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; }
  }
  function saveWidgetPos(p) { store('home:widgetPos', JSON.stringify(p)); }
  function posToPx(p) {
    if (!p) return null;
    if (isFinite(p.fx) && isFinite(p.fy)) return { x: p.fx * innerWidth, y: p.fy * innerHeight };
    if (isFinite(p.x) && isFinite(p.y)) return { x: p.x, y: p.y };
    return null;
  }
  // keep a card on screen; snapping to the grid / guides happens while dragging
  // (snapPoint), so restored and resized spots aren't nudged off their alignment
  function clampPos(card, x, y) {
    const w = card.offsetWidth || 250, h = card.offsetHeight || 120;
    return {
      x: Math.max(8, Math.min(innerWidth - w - 8, x)),
      y: Math.max(8, Math.min(innerHeight - Math.min(h, 120) - 8, y)),
    };
  }
  // a card saved centred on the page stays centred whatever the window size
  function placeStored(card, p) {
    const px = posToPx(p);
    if (!px) return;
    if (p.cx) px.x = (innerWidth - card.offsetWidth) / 2;
    if (p.cy) px.y = (innerHeight - card.offsetHeight) / 2;
    const q = clampPos(card, px.x, px.y);
    card.style.left = q.x + 'px';
    card.style.top = q.y + 'px';
  }
  function savePinned(card, type) {
    const p = loadWidgetPos();
    const x = parseFloat(card.style.left) || 0, y = parseFloat(card.style.top) || 0;
    const c = centreFlags(x, y, card.offsetWidth, card.offsetHeight);
    p[type] = { fx: x / innerWidth, fy: y / innerHeight };
    if (c.cx) p[type].cx = true;
    if (c.cy) p[type].cy = true;
    saveWidgetPos(p);
  }
  function syncPinBtn(card) {
    const b = card.querySelector('.mod-pin');
    if (!b) return;
    const on = card.classList.contains('mod-float');
    markOn(b, on);
    b.title = on ? 'Unpin — back into the side panel' : 'Pin to the page';
  }
  function pinCard(card, x, y) {
    card.classList.add('mod-float');
    document.body.appendChild(card);
    const p = clampPos(card, x, y);
    card.style.left = p.x + 'px';
    card.style.top = p.y + 'px';
    syncPinBtn(card);
  }
  function dockCard(card, type) {
    card.classList.remove('mod-float');
    card.style.left = '';
    card.style.top = '';
    modBody.appendChild(card);
    const p = loadWidgetPos();
    delete p[type];
    saveWidgetPos(p);
    syncPinBtn(card);
    renderEmptyHint();
  }
  // first free spot for a newly pinned card: down the left edge, then the right
  function freeSpot(card) {
    const w = card.offsetWidth || 250, h = card.offsetHeight || 140;
    const taken = [...document.querySelectorAll('.mod-card.mod-float')]
      .filter(c => c !== card).map(c => c.getBoundingClientRect());
    const hit = (x, y) => taken.some(r => x < r.right + 12 && x + w + 12 > r.left && y < r.bottom + 12 && y + h + 12 > r.top);
    for (const x of [24, innerWidth - w - 24]) {
      for (let y = 72; y + h < innerHeight - 24; y += 16) if (!hit(x, y)) return { x, y };
    }
    return { x: 24, y: 72 };
  }
  // places a widget or the alerts can go without dragging: [name, x, y], 0–1
  const PLACES = [
    ['Top left', 0, 0], ['Top', 0.5, 0], ['Top right', 1, 0],
    ['Left', 0, 0.5], ['Center', 0.5, 0.5], ['Right', 1, 0.5],
    ['Bottom left', 0, 1], ['Bottom', 0.5, 1], ['Bottom right', 1, 1],
  ];
  // the button on a pinned widget: a menu of places, and arrow keys to nudge it
  function bindMoveButton(btn, card, type) {
    const put = (x, y) => {
      const p = clampPos(card, x, y);
      card.style.left = p.x + 'px';
      card.style.top = p.y + 'px';
      savePinned(card, type);
    };
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const w = innerWidth - card.offsetWidth, h = innerHeight - card.offsetHeight;
      const spot = (room, f, edge) => (f === 0.5 ? room / 2 : f ? room - edge : edge);
      openMenuAt(btn, PLACES.map(([name, fx, fy]) => [name, () => put(spot(w, fx, 24), spot(h, fy, 72))]), 'Move widget');
    });
    btn.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d || e.ctrlKey || e.altKey || e.metaKey) return;
      e.preventDefault();
      const step = e.shiftKey ? 1 : snapGridSize() || 1;
      put(parseFloat(card.style.left) + d[0] * step, parseFloat(card.style.top) + d[1] * step);
    });
  }
  function togglePin(type) {
    const card = document.querySelector(`.mod-card[data-type="${type}"]`);
    if (!card) return;
    // the card moves in the page and the list is redrawn: both drop the focus
    const was = document.activeElement;
    const again = card.contains(was) ? () => card.querySelector('.mod-pin')
      : was && was.matches('.wl-pin') ? () => document.querySelector(`.wl-pin[data-pin="${type}"]`) : null;
    if (card.classList.contains('mod-float')) dockCard(card, type);
    else {
      const s = freeSpot(card);
      pinCard(card, s.x, s.y);
      savePinned(card, type);
      renderEmptyHint();
      // make sure it's actually visible
      const show = loadShow();
      if (!show.widgets) { show.widgets = true; store('home:show', JSON.stringify(show)); applyShow(show); renderShowOpts(); }
    }
    renderWidgetList();
    if (again) again()?.focus({ preventScroll: true });
  }
  // keep pinned cards on screen (and in proportion) when the window resizes
  addEventListener('resize', () => {
    const pos = loadWidgetPos();
    document.querySelectorAll('.mod-card.mod-float').forEach(card => placeStored(card, pos[card.dataset.type]));
  });
  function bindCardDrag(card, type) {
    const head = card.querySelector('.mod-card-head');
    if (!head) return;
    head.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('.mod-remove, .mod-pin, .mod-move')) return;
      if (positionsLocked()) return; // locked: no dragging, in or out of the panel
      const sx = e.clientX, sy = e.clientY;
      const rect = card.getBoundingClientRect();
      let moved = false;
      const move = ev => {
        if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 7) return;
        if (!moved) {
          moved = true;
          if (card.parentElement === modBody) pinCard(card, rect.left, rect.top);
          card.classList.add('dragging');
          snapBegin();
        }
        const s = snapPoint(card, rect.left + ev.clientX - sx, rect.top + ev.clientY - sy,
          card.offsetWidth, card.offsetHeight, ev.altKey);
        const p = clampPos(card, s.x, s.y);
        card.style.left = p.x + 'px';
        card.style.top = p.y + 'px';
      };
      const up = ev => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        card.classList.remove('dragging');
        if (!moved) return;
        snapEnd();
        const r = modLayer.getBoundingClientRect();
        if (modLayer.classList.contains('open') &&
            ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) {
          dockCard(card, type);
        } else {
          savePinned(card, type);
          renderEmptyHint();
        }
        renderWidgetList();
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
    });
    head.addEventListener('dblclick', e => {
      if (e.target.closest('.mod-remove, .mod-pin, .mod-move') || positionsLocked()) return;
      if (card.classList.contains('mod-float')) { dockCard(card, type); renderWidgetList(); }
    });
  }

  /* ---------- custom quick links (Settings → Links) ---------- */

  function removeCustomLink(url) {
    saveLinks(loadLinks().filter(l => !(l.kind !== 'folder' && l.url === url)));
    refreshTabStrip(true);
    renderLinkList();
  }
  function renderLinkList() {
    const list = document.getElementById('link-list');
    if (!list) return;
    const links = loadLinks();
    list.innerHTML = '';
    if (!links.length) {
      const p = document.createElement('p');
      p.className = 'set-note';
      p.textContent = 'No links yet — add one above, or right-click the page and pick “Add / manage links”.';
      list.appendChild(p);
      return;
    }
    links.forEach((l, i) => list.appendChild(linkRow(l, i, -1)));
  }
  // path ([i] or [folder, child]) of the row being dragged in Settings → Links
  let linkDragPath = null;
  // move the link/folder at path `from` relative to the row at path `to`:
  // zone 'before'/'after' reorders, 'into' groups into (or creates) a folder
  function moveLink(from, to, zone) {
    if (from.join('.') === to.join('.')) return;
    const links = loadLinks();
    const at = p => p.length === 1 ? links[p[0]] : (links[p[0]] && (links[p[0]].children || [])[p[1]]);
    const dragged = at(from), target = at(to);
    if (!dragged || !target) return;
    // folders only live at the top level, and never inside themselves
    if (dragged.kind === 'folder' && (to.length > 1 || zone === 'into')) return;
    if (to.length > 1 && to[0] === from[0] && from.length === 1) return;
    // detach the dragged item
    const srcList = from.length === 1 ? links : links[from[0]].children;
    srcList.splice(srcList.indexOf(dragged), 1);
    if (zone === 'into') {
      if (target.kind === 'folder') {
        target.children = [...(target.children || []), dragged];
      } else {
        const list = to.length === 1 ? links : links[to[0]].children;
        list.splice(list.indexOf(target), 1,
          { kind: 'folder', label: 'Folder', children: [target, dragged] });
      }
    } else {
      const list = to.length === 1 ? links : links[to[0]].children;
      const idx = list.indexOf(target);
      if (idx < 0) return;
      list.splice(zone === 'after' ? idx + 1 : idx, 0, dragged);
    }
    // a folder emptied by the move disappears
    const kept = links.filter(x => x.kind !== 'folder' || (x.children && x.children.length));
    saveLinks(kept);
    renderLinkList();
    refreshTabStrip(true);
    // where it ended up
    for (let i = 0; i < kept.length; i++) {
      if (kept[i] === dragged) return [i];
      const c = (kept[i].children || []).indexOf(dragged);
      if (c >= 0) return [i, c];
    }
  }
  // the same moves without dragging: the row's handle opens a menu of them
  function linkMoves(path) {
    const links = loadLinks();
    const [i, c] = path, inFolder = path.length > 1;
    const list = inFolder ? links[i].children : links, k = inFolder ? c : i;
    const at = n => (inFolder ? [i, n] : [n]);
    const nameOf = l => l.label || (l.url ? hostOf(l.url) : 'Folder');
    const go = (to, zone) => () => {
      const now = moveLink(path, to, zone);
      if (now) document.querySelector(`#link-list [data-path="${now.join('.')}"] > .drag-h`)?.focus();
    };
    const up = k > 0 ? go(at(k - 1), 'before') : null;
    const down = k < list.length - 1 ? go(at(k + 1), 'after') : null;
    const items = [];
    if (up) items.push(['Move up', up]);
    if (down) items.push(['Move down', down]);
    if (inFolder) items.push([`Take out of “${nameOf(links[i])}”`, go([i], 'after')]);
    else if (links[i].kind !== 'folder') {
      links.forEach((l, n) => { if (l.kind === 'folder') items.push([`Put in “${nameOf(l)}”`, go([n], 'into')]); });
      const near = [i - 1, i + 1].find(n => links[n] && links[n].kind !== 'folder');
      if (near !== undefined) items.push([`New folder with “${nameOf(links[near])}”`, go([near], 'into')]);
    }
    return { items, up, down };
  }
  // one row for a link or a folder (folder children are nested rows)
  function linkRow(l, i, parent) {
    const row = document.createElement('div');
    row.className = 'link-row' + (l.kind === 'folder' ? ' folder' : '') + (parent >= 0 ? ' sub' : '');
    row.draggable = true;
    const grip = document.createElement('button');
    grip.type = 'button';
    grip.className = 'drag-h';
    grip.textContent = '⠿';
    grip.title = l.kind === 'folder'
      ? 'Drag to reorder · drop links onto this folder to add them · click or press ↑ ↓ to move it'
      : 'Drag to reorder (drop on a row edge) · drop onto the middle of a row to group into a folder · click or press ↑ ↓ to move it';
    row.appendChild(grip);
    const label = document.createElement('input');
    label.className = 'set-input';
    label.value = l.label || '';
    label.maxLength = 32;
    label.placeholder = 'Label';
    const url = document.createElement('input');
    url.className = 'set-input';
    url.value = l.url || '';
    url.maxLength = 300;
    url.placeholder = 'https://…';
    const icon = document.createElement('input');
    icon.className = 'set-input link-icon-in';
    icon.value = l.icon || '';
    icon.maxLength = 4;
    icon.placeholder = '🌤';
    const what = l.label || l.url || (l.kind === 'folder' ? 'folder' : `link ${i + 1}`);
    label.setAttribute('aria-label', l.kind === 'folder' ? 'Folder name' : `Label of ${what}`);
    url.setAttribute('aria-label', `URL of ${what}`);
    icon.setAttribute('aria-label', `Icon of ${what}: emoji or letter`);
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'mod-icon-btn';
    del.textContent = '×';
    del.title = 'Remove';
    del.setAttribute('aria-label', `Remove ${what}`);
    row.append(label, url, icon, del);
    if (l.kind === 'folder') {
      url.remove(); icon.remove();
      const badge = document.createElement('span');
      badge.className = 'wg-badge';
      badge.textContent = String((l.children || []).length);
      row.appendChild(badge);
    }
    const commit = () => {
      const links = loadLinks();
      if (parent >= 0) {
        const f = links[parent];
        if (f && f.kind === 'folder' && f.children[i]) {
          f.children[i].label = label.value.trim();
          f.children[i].url = url.value.trim();
          f.children[i].icon = icon.value.trim();
        }
      } else if (links[i]) {
        if (links[i].kind === 'folder') links[i].label = label.value.trim() || 'Folder';
        else {
          links[i].label = label.value.trim();
          links[i].url = url.value.trim();
          links[i].icon = icon.value.trim();
        }
      }
      saveLinks(links);
      refreshTabStrip(true);
    };
    [label, url, icon].forEach(el => el.addEventListener('input', commit));
    del.addEventListener('click', () => {
      const links = loadLinks();
      if (parent >= 0) {
        const f = links[parent];
        if (f && f.kind === 'folder') f.children.splice(i, 1);
      } else links.splice(i, 1);
      saveLinks(links);
      renderLinkList();
      refreshTabStrip(true);
    });
    // drag & drop: the top/bottom edge of a row reorders (before/after), the
    // middle of a link folds both into a new folder, the middle of a folder's
    // header drops the link into it; children can be reordered or dragged out
    const path = parent >= 0 ? [parent, i] : [i];
    row.dataset.path = path.join('.');
    const all = loadLinks(), count = (parent >= 0 ? all[parent].children : all).length;
    grip.setAttribute('aria-label', `Move ${l.label || l.url || 'folder'}, ${i + 1} of ${count}`);
    grip.setAttribute('aria-haspopup', 'menu');
    grip.addEventListener('click', e => {
      e.stopPropagation(); // or the click would close the menu again
      const { items } = linkMoves(path);
      if (items.length) openMenuAt(grip, items, 'Move link');
    });
    grip.addEventListener('keydown', e => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      const m = linkMoves(path), run = e.key === 'ArrowUp' ? m.up : m.down;
      if (run) run();
    });
    const zoneOf = e => {
      const r = (l.kind === 'folder' ? label : row).getBoundingClientRect();
      const y = (e.clientY - r.top) / r.height;
      if (y < 0.3) return 'before';
      if (l.kind === 'folder' || parent < 0) return y > 0.7 && l.kind !== 'folder' ? 'after' : 'into';
      return y < 0.5 ? 'before' : 'after'; // inside a folder: reorder only
    };
    const clearMarks = () => row.classList.remove('drag-over', 'drag-before', 'drag-after');
    row.addEventListener('dragstart', e => {
      e.stopPropagation();
      linkDragPath = path;
      e.dataTransfer.setData('text/plain', row.dataset.path);
      e.dataTransfer.effectAllowed = 'move';
    });
    row.addEventListener('dragend', () => { linkDragPath = null; });
    row.addEventListener('dragover', e => {
      if (!linkDragPath) return;
      e.preventDefault();
      e.stopPropagation();
      clearMarks();
      const z = zoneOf(e);
      row.classList.add(z === 'into' ? 'drag-over' : 'drag-' + z);
    });
    row.addEventListener('dragleave', e => { if (!row.contains(e.relatedTarget)) clearMarks(); });
    row.addEventListener('drop', e => {
      e.preventDefault();
      e.stopPropagation();
      clearMarks();
      const from = linkDragPath;
      linkDragPath = null;
      if (from) moveLink(from, path, zoneOf(e));
    });
    if (l.kind === 'folder') {
      (l.children || []).forEach((child, ci) => {
        row.appendChild(linkRow(child, ci, i));
      });
    }
    return row;
  }
  (function wireLinkAdd() {
    const label = document.getElementById('link-label');
    const url = document.getElementById('link-url');
    const icon = document.getElementById('link-icon');
    const add = document.getElementById('link-add');
    const doAdd = () => {
      let u = url.value.trim();
      if (!u) return;
      if (!/^(https?:|chrome:\/\/|edge:\/\/|about:)/i.test(u)) u = 'https://' + u;
      try { new URL(u); } catch (e) { url.focus(); return; }
      const links = loadLinks();
      links.push({ kind: 'link', label: label.value.trim() || hostOf(u), url: u, icon: icon.value.trim() });
      saveLinks(links);
      label.value = ''; url.value = ''; icon.value = '';
      renderLinkList();
      refreshTabStrip(true);
    };
    add.addEventListener('click', doAdd);
    url.addEventListener('keydown', e => { if (e.key === 'Enter') doAdd(); });
    label.addEventListener('keydown', e => { if (e.key === 'Enter') url.focus(); });
    renderLinkList();
  })();

  /* ---------- settings sync (optional, extension only) ----------
     Mirrors home:* keys into chrome.storage.sync, which Chrome carries to your
     other computers. Off until switched on under More.

     Each key is stored as a head { d: device, t: time, n: parts, h: hash } plus
     n text parts, because one item may hold only 8 KB. home:syncMeta remembers
     the hash both sides last agreed on, which tells "changed here" (push) from
     "changed there" (pull). If both changed, notes are joined and for anything
     else this computer's version wins. */

  const SYNC_STATE = new Set(['home:syncOn', 'home:syncMeta', 'home:syncDevice']);
  (function wireSync() {
    const area = ext && ext.storage && ext.storage.sync;
    if (!area) return;
    document.getElementById('sync-sec').hidden = false;
    const cb = document.getElementById('sync-on');
    const status = document.getElementById('sync-status');
    const choice = document.getElementById('sync-choice');
    const wipe = document.getElementById('sync-wipe');

    // tied to this computer: caches, running state, wallpapers, history, the
    // private calendar link
    const LOCAL = new Set([...SYNC_STATE, 'home:searches', 'home:pomo', 'home:tabCounts', 'home:setTab', 'home:layerOpen',
      'home:wx', 'home:fx', 'home:ics', 'home:icsCache', 'home:imgtheme', 'home:imgthemeKey',
      'home:wallLast', 'home:wallRules', 'home:wallRotate']);
    // things you made: joining a synced setup keeps them when it has none
    const CONTENT = new Set(['home:notes', 'home:links', 'home:quotesCustom', 'home:presets', 'home:customThemes', 'home:bangs',
      'home:countdowns', 'home:clocks', 'home:habits']);
    // widgets and lists that pick up a change without a reload
    const LIVE = new Set(['home:notes', 'home:bangs', 'home:countdowns', 'home:clocks', 'home:habits', 'home:quotesCustom']);
    const GONE = '-';
    const syncable = k => k.startsWith('home:') && !LOCAL.has(k);
    const isOn = () => loadStored('home:syncOn') === '1';
    const localKeys = () => { try { return Object.keys(localStorage).filter(syncable); } catch (e) { return []; } };
    const loadMeta = () => { try { return JSON.parse(loadStored('home:syncMeta')) || {}; } catch (e) { return {}; } };
    const saveMeta = m => store('home:syncMeta', JSON.stringify(m));
    function device() {
      let d = loadStored('home:syncDevice');
      if (!d) store('home:syncDevice', d = newId());
      return d;
    }
    function hash(v) {
      if (v === null) return GONE;
      let a = 0xdeadbeef, b = 0x41c6ce57;
      for (let i = 0; i < v.length; i++) {
        const c = v.charCodeAt(i);
        a = Math.imul(a ^ c, 2654435761);
        b = Math.imul(b ^ c, 1597334677);
      }
      return v.length.toString(36) + '.' + (a >>> 0).toString(36) + (b >>> 0).toString(36);
    }

    const headKey = k => 'k|' + k, partKey = (k, i) => `p|${k}|${i}`;
    // Chrome counts the JSON form in bytes, and escapes "<" to six of them
    function split(v) {
      const parts = [];
      let cur = '', size = 0;
      for (const ch of v) {
        const c = ch.codePointAt(0);
        const w = c < 32 || ch === '<' || (c >= 0xd800 && c <= 0xdfff) || c === 0x2028 || c === 0x2029 ? 6 : ch === '"' || ch === '\\' ? 2 : c < 128 ? 1 : c < 65536 ? 3 : 4;
        if (size + w > 7600) { parts.push(cur); cur = ''; size = 0; }
        cur += ch;
        size += w;
      }
      parts.push(cur);
      return parts;
    }
    // { key: { value, d, h } }, leaving out keys that arrived only in part
    function decode(all) {
      const out = {};
      for (const [sk, head] of Object.entries(all)) {
        if (!sk.startsWith('k|') || !head || typeof head.h !== 'string') continue;
        const key = sk.slice(2);
        if (!syncable(key)) continue;
        let value = null;
        if (head.n > 0) {
          value = '';
          for (let i = 0; i < head.n; i++) value += all[partKey(key, i)] ?? '';
        }
        if (hash(value) === head.h) out[key] = { value, d: head.d, h: head.h };
      }
      return out;
    }

    // bring in what other computers changed; returns the keys that changed here
    async function pull(join) {
      const remote = decode(await area.get(null));
      const meta = loadMeta(), me = device(), changed = [];
      const put = (key, value) => {
        try {
          if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
        } catch (e) { return false; }
        changed.push(key);
        return true;
      };
      for (const [key, r] of Object.entries(remote)) {
        const cur = loadStored(key), h = hash(cur);
        if (h === r.h) { meta[key] = r.h; continue; }
        if (!join) {
          if (r.d === me || meta[key] === r.h) continue; // ours, or already seen: the local edit is newer
          if (h !== (meta[key] ?? GONE)) {
            // changed on both sides since they last agreed
            if (key === 'home:notes' && r.value && cur) {
              if (put(key, joinNotes(r.value, cur))) meta[key] = r.h;
            } else meta[key] = r.h; // keep ours; push() sends it
            continue;
          }
        }
        const value = join && key === 'home:notes' && r.value && cur ? joinNotes(r.value, cur) : r.value;
        if (join && value === null && CONTENT.has(key) && cur !== null) { meta[key] = r.h; continue; }
        if (put(key, value)) meta[key] = r.h;
      }
      if (join) for (const key of localKeys()) if (!remote[key] && !CONTENT.has(key)) put(key, null);
      saveMeta(meta);
      return changed;
    }
    // keep every line of both, without repeating what they share
    function joinNotes(theirs, ours) {
      const have = new Set(theirs.split('\n').map(l => l.trim()));
      const extra = ours.split('\n').filter(l => l.trim() && !have.has(l.trim()));
      return extra.length ? theirs.replace(/\n*$/, '\n') + extra.join('\n') : theirs;
    }

    const rejected = new Map(); // key → hash that didn't fit; retried once it changes
    async function push() {
      const meta = loadMeta(), me = device();
      const jobs = [];
      for (const key of new Set([...localKeys(), ...Object.keys(meta)])) {
        if (!syncable(key)) continue;
        const v = loadStored(key), h = hash(v);
        if (h === (meta[key] ?? GONE)) { rejected.delete(key); continue; }
        if (rejected.get(key) === h) continue;
        const parts = v === null ? [] : split(v);
        const items = { [headKey(key)]: { d: me, t: Date.now(), n: parts.length, h } };
        parts.forEach((p, i) => { items[partKey(key, i)] = p; });
        jobs.push({ key, h, n: parts.length, items });
      }
      if (!jobs.length) return;
      let sent = jobs;
      try { await area.set(Object.assign({}, ...jobs.map(j => j.items))); }
      catch (e) {
        if (!/quota/i.test(e.message) || /per_(minute|hour)|MAX_WRITE/i.test(e.message)) throw e;
        // too much in total: send what fits, small things first
        sent = [];
        jobs.sort((a, b) => a.n - b.n);
        for (const j of jobs) {
          try { await area.set(j.items); sent.push(j); }
          catch (err) { if (/per_(minute|hour)|MAX_WRITE/i.test(err.message)) throw err; rejected.set(j.key, j.h); }
        }
      }
      // parts left over from a longer earlier value
      const all = await area.get(null);
      const stale = Object.keys(all).filter(sk => {
        const m = /^p\|(.+)\|(\d+)$/.exec(sk);
        return m && +m[2] >= (all[headKey(m[1])]?.n ?? 0);
      });
      if (stale.length) await area.remove(stale);
      const fresh = loadMeta();
      for (const j of sent) fresh[j.key] = j.h;
      saveMeta(fresh);
    }

    // one operation at a time in this tab
    let chain = Promise.resolve();
    const run = fn => (chain = chain.then(fn).then(ok, fail));
    function ok() {
      if (!isOn()) return;
      status.textContent = rejected.size
        ? `Too big to sync (Chrome allows about 100 KB): ${[...rejected.keys()].map(k => k.slice(5)).join(', ')}. The rest is up to date.`
        : 'Up to date.';
    }
    function fail(e) { status.textContent = 'Sync failed, trying again soon. ' + (e && e.message || ''); }

    // settings are read once at startup, so most changes need a reload; wait
    // until that can't interrupt anything
    let reloadDue = false;
    function maybeReload() {
      if (!reloadDue) return;
      const a = document.activeElement;
      const calm = input.value === '' && !site && (a === input || !isTypingTarget(a))
        && !settingsEl.classList.contains('open') && !wallModal.classList.contains('open')
        && document.getElementById('help-overlay').hidden && !document.querySelector('.wg-form:not([hidden]) input:focus');
      if (calm) location.reload();
    }
    function applied(keys) {
      for (const key of keys) {
        if (LIVE.has(key)) dispatchEvent(new StorageEvent('storage', { key }));
        else reloadDue = true;
      }
      maybeReload();
    }
    const cycle = () => run(async () => {
      if (!isOn()) return;
      const keys = await pull(false);
      await push();
      applied(keys);
    });
    const quickPush = () => { if (isOn()) run(() => (isOn() ? push() : null)); };

    ext.storage.onChanged.addListener((changes, name) => {
      if (name !== 'sync' || !isOn()) return;
      const me = device();
      const heads = Object.entries(changes).filter(([k]) => k.startsWith('k|'));
      if (heads.some(([, c]) => c.newValue && c.newValue.d !== me)) cycle();
      // every head gone at once: the synced copy was deleted on another computer
      else if (heads.length && heads.every(([, c]) => !c.newValue)) {
        turnOff();
        status.textContent = 'The synced copy was deleted, so sync is off. Everything here is unchanged.';
      }
    });
    setInterval(() => { if (!document.hidden) { quickPush(); maybeReload(); } }, 4000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) quickPush(); });
    addEventListener('pagehide', quickPush);

    function render() {
      cb.checked = isOn();
      wipe.hidden = !isOn();
      choice.hidden = true;
      if (!isOn()) status.textContent = '';
    }
    function turnOff() {
      try { localStorage.removeItem('home:syncOn'); localStorage.removeItem('home:syncMeta'); } catch (e) { }
      rejected.clear();
      reloadDue = false;
      render();
    }
    function turnOn(meta) {
      saveMeta(meta);
      store('home:syncOn', '1');
      render();
    }
    cb.addEventListener('change', async () => {
      if (!cb.checked) { choice.hidden ? turnOff() : render(); return; }
      status.textContent = 'Checking for a synced setup…';
      try {
        const remote = decode(await area.get(null));
        if (Object.values(remote).some(r => r.value !== null)) {
          status.textContent = 'You already have a synced setup from another computer.';
          choice.hidden = false;
          return;
        }
        turnOn({});
        run(push);
      } catch (e) { cb.checked = false; fail(e); }
    });
    document.getElementById('sync-use').addEventListener('click', async () => {
      if (!await ask('Use the synced setup here?', { text: 'It replaces this computer’s settings. Notes from both are kept.', yes: 'Use synced' })) return;
      turnOn({});
      run(async () => { await pull(true); await push(); location.reload(); });
    });
    document.getElementById('sync-replace').addEventListener('click', async () => {
      if (!await ask('Replace the synced setup with this computer’s?', { text: 'Your other computers will switch to it.', yes: 'Replace', danger: true })) return;
      run(async () => {
        // start from what is up there, so push() also clears keys unused here
        const remote = decode(await area.get(null));
        turnOn(Object.fromEntries(Object.entries(remote).map(([k, r]) => [k, r.h])));
        await push();
      });
    });
    wipe.addEventListener('click', async () => {
      if (!await ask('Delete the synced copy and turn sync off?', { text: 'Settings on your computers stay as they are.', yes: 'Delete', danger: true })) return;
      turnOff();
      run(async () => { await area.clear(); status.textContent = 'Synced copy deleted.'; });
    });

    render();
    if (isOn()) cycle();
  })();

  /* ---------- More tab: presets, backup (export / import) ---------- */

  (function wireData() {
    const imTa = document.getElementById('data-import-ta');
    const exportObj = () => {
      const obj = {};
      try {
        // sync bookkeeping belongs to this computer, not to a backup
        for (const k of Object.keys(localStorage)) if (k.startsWith('home:') && !SYNC_STATE.has(k)) obj[k] = localStorage.getItem(k);
      } catch (e) { }
      return obj;
    };
    const exportJson = () => JSON.stringify(exportObj(), null, 2);

    // backup
    const flash = (btn, label) => {
      say(label);
      const prev = btn.textContent;
      btn.textContent = label;
      setTimeout(() => { btn.textContent = prev; }, 1400);
    };
    document.getElementById('data-copy').addEventListener('click', async e => {
      try { await navigator.clipboard.writeText(exportJson()); flash(e.currentTarget, 'Copied ✓'); }
      catch (err) { flash(e.currentTarget, 'Copy failed'); }
    });
    document.getElementById('data-download').addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([exportJson()], { type: 'application/json' }));
      a.download = `home-settings-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    });
    async function importText(text) {
      let obj;
      try { obj = JSON.parse(text); } catch (e) { ask('Can’t import this', { text: 'That is not valid JSON.', no: null }); return; }
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) { ask('Can’t import this', { text: 'Expected a JSON object of home:* keys.', no: null }); return; }
      if (!await ask('Import these settings?', { text: 'Your current settings are overwritten.', yes: 'Import', danger: true })) return;
      for (const [k, v] of Object.entries(obj)) {
        if (!k.startsWith('home:') || SYNC_STATE.has(k)) continue;
        try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { }
      }
      location.reload();
    }
    document.getElementById('data-import').addEventListener('click', () => importText(imTa.value));
    const fileIn = document.getElementById('data-import-input');
    document.getElementById('data-import-file').addEventListener('click', () => fileIn.click());
    fileIn.addEventListener('change', async () => {
      const f = fileIn.files && fileIn.files[0];
      fileIn.value = '';
      if (f) importText(await f.text());
    });

    // presets: named snapshots of how the page looks & behaves. Your content
    // (notes, links, quotes), running state and caches are left out, so
    // switching presets never loses a to-do or a link.
    const PRESET_SKIP = new Set([
      'home:presets', 'home:notes', 'home:links', 'home:quotesCustom', 'home:pomo', 'home:searches',
      'home:tabCounts', 'home:wallLast', 'home:wx', 'home:imgtheme', 'home:setTab', 'home:layerOpen',
      'home:bangs', 'home:countdowns', 'home:clocks', 'home:habits', 'home:ics', 'home:icsCache', 'home:fx', ...SYNC_STATE,
      'home:anim', 'home:keys', // how you need the page to work, not how it looks
      'home:customThemes', // your own themes are content: a preset never deletes them
    ]);
    const loadPresets = () => {
      try { const v = JSON.parse(loadStored('home:presets')); return Array.isArray(v) ? v.filter(p => p && p.name && p.data) : []; }
      catch (e) { return []; }
    };
    const savePresets = list => store('home:presets', JSON.stringify(list.slice(0, 20)));
    const snapshot = () => {
      const o = exportObj();
      for (const k of Object.keys(o)) if (PRESET_SKIP.has(k)) delete o[k];
      return o;
    };
    function applyPreset(data, merge) {
      try {
        // a saved preset replaces the whole setup; a starter only nudges a few keys
        if (!merge) {
          for (const k of Object.keys(localStorage)) {
            if (k.startsWith('home:') && !PRESET_SKIP.has(k)) localStorage.removeItem(k);
          }
        }
        for (const [k, v] of Object.entries(data)) if (k.startsWith('home:') && !PRESET_SKIP.has(k)) localStorage.setItem(k, v);
      } catch (e) { }
      location.reload();
    }
    const nameIn = document.getElementById('preset-name');
    const listEl = document.getElementById('preset-list');
    function renderPresets() {
      const list = loadPresets();
      listEl.textContent = '';
      if (!list.length) {
        const p = document.createElement('p');
        p.className = 'set-note';
        p.style.margin = '0';
        p.textContent = 'No saved presets yet — set things up the way you like, name it and press “Save current”.';
        listEl.appendChild(p);
        return;
      }
      list.forEach((p, i) => {
        const row = document.createElement('div');
        row.className = 'preset-row';
        const nm = document.createElement('span');
        nm.className = 'p-name';
        nm.textContent = p.name;
        const dt = document.createElement('span');
        dt.className = 'p-date';
        dt.textContent = p.ts ? new Date(p.ts).toLocaleDateString([], { month: 'short', day: 'numeric' }) : '';
        const btn = (label, title, fn) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'wall-btn';
          b.textContent = label;
          b.title = title;
          b.addEventListener('click', fn);
          return b;
        };
        row.append(nm, dt,
          btn('Apply', 'Switch to this preset', async () => {
            if (await ask(`Switch to “${p.name}”?`, { text: 'Unsaved changes to your current setup are lost.', yes: 'Switch' })) applyPreset(p.data, false);
          }),
          btn('Update', 'Overwrite it with the current setup', e => {
            const l = loadPresets();
            if (!l[i]) return;
            l[i] = { ...l[i], data: snapshot(), ts: Date.now() };
            savePresets(l);
            flash(e.currentTarget, 'Saved ✓');
          }),
          btn('×', 'Delete this preset', async () => {
            if (!await ask(`Delete the preset “${p.name}”?`, { yes: 'Delete', danger: true })) return;
            const l = loadPresets();
            l.splice(i, 1);
            savePresets(l);
            renderPresets();
          }));
        listEl.appendChild(row);
      });
    }
    async function saveCurrent() {
      const name = nameIn.value.trim() || `Preset ${loadPresets().length + 1}`;
      const list = loadPresets();
      const i = list.findIndex(p => p.name.toLowerCase() === name.toLowerCase());
      const entry = { name, data: snapshot(), ts: Date.now() };
      if (i >= 0) {
        if (!await ask(`Replace the preset “${list[i].name}”?`, { yes: 'Replace', danger: true })) return;
        list[i] = entry;
      } else list.unshift(entry);
      savePresets(list);
      nameIn.value = '';
      renderPresets();
    }
    document.getElementById('preset-save').addEventListener('click', saveCurrent);
    nameIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveCurrent(); } });
    renderPresets();

    const STARTERS = {
      midnight: { 'home:theme': 'dark', 'home:phase': 'night', 'home:bg': 'scene', 'home:motion': 'on' },
      sunrise: { 'home:theme': 'amber', 'home:phase': 'morning', 'home:bg': 'grain', 'home:motion': 'on' },
      paper: {
        'home:theme': 'bright', 'home:phase': 'day', 'home:bg': 'grid', 'home:motion': 'off',
        'home:show': JSON.stringify({ ...DEFAULT_SHOW, pulse: false }),
      },
      overload: {
        'home:style': 'desktop', 'home:styleV': '2', 'home:theme': 'dusk', 'home:phase': 'evening',
        'home:bg': 'overload', 'home:bgLook': 'auto', 'home:frame': 'auto',
      },
      'overload-hell': {
        'home:style': 'desktop', 'home:styleV': '2', 'home:theme': 'dusk', 'home:phase': 'evening',
        'home:bg': 'overload-hell', 'home:bgLook': 'auto', 'home:frame': 'auto',
      },
      ruins: {
        'home:theme': 'red', 'home:phase': 'night', 'home:bg': 'ruins', 'home:ruinsPic': 'ruins', 'home:bgLook': 'auto',
      },
      bay: { 'home:theme': 'classic', 'home:phase': 'auto', 'home:bg': 'bay', 'home:bayInk': 'day', 'home:bgLook': 'auto' },
      blood: {
        'home:style': 'blood', 'home:styleV': '2', 'home:theme': 'blood', 'home:phase': 'auto',
        'home:bg': 'blood', 'home:bloodInk': 'blood', 'home:bgLook': 'auto', 'home:frame': 'auto',
      },
      underpass: {
        'home:theme': 'red', 'home:phase': 'auto', 'home:bg': 'underpass', 'home:underInk': 'own', 'home:underPic': 'place', 'home:bgLook': 'auto',
      },
      logon: {
        'home:style': 'desktop', 'home:styleV': '2', 'home:theme': 'dusk', 'home:phase': 'evening',
        'home:bg': 'dusk', 'home:bgLook': 'auto', 'home:frame': 'auto',
      },
    };
    for (const [bg, theme] of [['courbes', 'amethyst'], ['gravure', 'jasper'], ['aquarelle', 'turquoise']]) STARTERS[bg] = {
      'home:style': 'plate', 'home:styleV': '2', 'home:theme': theme, 'home:phase': 'auto',
      'home:bg': bg, 'home:printInk': 'own', 'home:printPic': 'form', 'home:bgLook': 'auto', 'home:frame': 'auto',
    };
    document.getElementById('profile-opts').addEventListener('click', async e => {
      const b = e.target.closest('button[data-profile]');
      if (!b || !STARTERS[b.dataset.profile]) return;
      if (!await ask(`Apply the “${b.textContent}” starter?`, {
        text: `It changes your ${STARTERS[b.dataset.profile]['home:style'] ? 'style, ' : ''}theme, phase and background.`, yes: 'Apply',
      })) return;
      applyPreset(STARTERS[b.dataset.profile], true);
    });
  })();

  (function wireKeysSetting() {
    const cb = document.getElementById('keys-on');
    const show = () => { cb.checked = keysOn(); document.body.classList.toggle('no-keys', !keysOn()); };
    cb.addEventListener('change', () => { store('home:keys', cb.checked ? 'on' : 'off'); show(); });
    show();
  })();

  /* ---------- help overlay ---------- */

  function toggleHelp(force) {
    const ov = document.getElementById('help-overlay');
    ov.hidden = force !== undefined ? !force : !ov.hidden;
    if (ov.hidden) modalClosed(ov);
    else modalOpened(ov, document.getElementById('help-close'));
  }
  document.getElementById('help-close').addEventListener('click', () => toggleHelp(false));
  document.getElementById('help-overlay').addEventListener('click', e => { if (e.target.id === 'help-overlay') toggleHelp(false); });

  /* ---------- page context menu (Bonjourr-style) ---------- */

  const ctxEl = document.getElementById('ctx-menu');
  let ctxFrom = null; // what had focus when the menu opened
  function closeCtx() {
    const inside = ctxEl.contains(document.activeElement);
    ctxEl.hidden = true;
    ctxEl.innerHTML = '';
    if (inside && ctxFrom && ctxFrom !== document.body && ctxFrom.isConnected) ctxFrom.focus({ preventScroll: true });
  }
  function openCtx(x, y, items, label = 'Page menu') {
    if (!ctxEl.contains(document.activeElement)) ctxFrom = document.activeElement;
    ctxEl.innerHTML = '';
    ctxEl.setAttribute('aria-label', label);
    for (const [label, fn] of items) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ctx-item';
      b.setAttribute('role', 'menuitem');
      b.tabIndex = -1;
      b.textContent = label;
      b.addEventListener('click', () => { closeCtx(); fn(); });
      ctxEl.appendChild(b);
    }
    ctxEl.hidden = false;
    const r = ctxEl.getBoundingClientRect();
    ctxEl.style.left = Math.max(4, Math.min(x, innerWidth - r.width - 8)) + 'px';
    ctxEl.style.top = Math.max(4, Math.min(y, innerHeight - r.height - 8)) + 'px';
    ctxEl.firstChild.focus({ preventScroll: true });
  }
  // the same menu, opened under a button
  function openMenuAt(btn, items, label) {
    const r = btn.getBoundingClientRect();
    openCtx(r.left, r.bottom + 4, items, label);
  }
  ctxEl.addEventListener('keydown', e => {
    const all = [...ctxEl.children], i = all.indexOf(document.activeElement);
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to !== undefined) all[(to + all.length) % all.length].focus();
    else if (e.key === 'Escape' || e.key === 'Tab') closeCtx();
    else return;
    e.preventDefault();
    e.stopPropagation(); // Esc closes the menu only, not the panel under it
  });
  document.addEventListener('contextmenu', e => {
    if (isTypingTarget(e.target)) return; // fields keep the native menu
    const chip = e.target.closest('.tab-chip');
    const own = chip && chip._item && chip._item.custom && chip._item.kind !== 'folder';
    // real links and bookmark/recent chips keep the browser's menu
    // ("Open in new tab", "Copy link address", …); only *your* links get ours
    if (!own && (chip || e.target.closest('a[href]'))) return;
    e.preventDefault();
    if (own) {
      openCtx(e.clientX, e.clientY, [
        ['Edit / manage links', () => { setSettings(true); showSetTab('links'); }],
        ['Remove this link', () => removeCustomLink(chip._item.url)],
      ]);
      return;
    }
    const items = [
      ['Add / manage links', () => {
        if (currentTabMode() !== 'custom') { store('home:tabs', 'custom'); renderTabOpts(); applyTabStrip(); }
        setSettings(true);
        showSetTab('links');
      }],
    ];
    if (walls.length > 1) items.push(['Next wallpaper', () => pickWall((wallShown + 1) % walls.length)]);
    if (document.querySelector('.mod-card[data-type="quotes"]')) {
      items.push(['Next quote', () => document.dispatchEvent(new Event('home:next-quote'))]);
    }
    items.push([keysOn() ? 'Toggle widgets  (W)' : 'Toggle widgets', () => setLayer(!modLayer.classList.contains('open'))]);
    if (document.querySelector('.mod-card.mod-float, #mod-alerts .mod-alert')) {
      const locked = positionsLocked();
      items.push([locked ? 'Unlock widget positions' : 'Lock widget positions', () => setPositionLock(!locked)]);
    }
    items.push(['Settings', () => setSettings(true)]);
    items.push([keysOn() ? 'Help  (?)' : 'Help', () => toggleHelp(true)]);
    openCtx(e.clientX, e.clientY, items);
  });
  document.addEventListener('click', e => { if (!ctxEl.hidden && !ctxEl.contains(e.target)) closeCtx(); });

  /* ---------- page-wide keys: help, ctx, Alt+1..9 ---------- */

  document.addEventListener('keydown', e => {
    const inField = isTypingTarget(document.activeElement);
    // "?" alone (as the footer hint says) or Ctrl/Cmd+Shift+?
    if (e.key === '?' && (keysOn() || e.ctrlKey || e.metaKey) && !inField && !e.altKey) {
      e.preventDefault();
      toggleHelp();
      return;
    }
    if (e.key === 'Escape') {
      if (!ctxEl.hidden) { closeCtx(); return; }
      const ov = document.getElementById('help-overlay');
      if (ov && !ov.hidden) { toggleHelp(false); return; }
    }
    // Alt+1..9 opens the first links of the quick bar
    if (e.altKey && !e.ctrlKey && !e.metaKey && !inField && /^[1-9]$/.test(e.key)) {
      const flat = lastStripItems.filter(it => it.kind !== 'folder' && it.url);
      const it = flat[+e.key - 1];
      if (!it) return;
      e.preventDefault();
      openStripItem(it, undefined);
    }
  });

  /* ---------- weather details popover ---------- */

  function wxIconSvg(icon, size) {
    let path = '';
    const rows = WX_ICONS[icon] || WX_ICONS.cloud;
    for (const [y, row] of rows.entries()) {
      for (let x = 0; x < row.length; x++) if (row[x] === '#') path += `M${x} ${y}h1v1h-1z`;
    }
    return `<svg width="${size}" height="${size}" viewBox="0 0 11 11" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true"><path d="${path}"/></svg>`;
  }

  // Today, hour by hour. Drag the bars, or the background itself while the
  // popover is open, and the whole page moves to that hour: sky, light, weather.
  // Closing the popover, or "now", brings it back.
  const wxDay = (() => {
    const pad = n => String(n).padStart(2, '0');
    let day = null, el = null, raf = 0, last = 0, applied = 0;
    let at = 0, to = 0, live = true; // hour on screen, hour wanted, on "now"
    let grab = null, dragged = false; // the background, held

    // the place's own clock, whatever the time zone of this computer
    const placeNow = c => {
      if (c && isFinite(c.utc)) return new Date(Date.now() + c.utc * 1000).toISOString();
      const d = new Date();
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };
    // the hour the page itself is at, which may be frozen in Settings
    const pageHour = () => DayCycle.palette(new Date(), forcedPhase()).hour;

    // the 24 hours of today, or null when there is nothing to show
    function read() {
      const c = wxCache(), now = placeNow(c), date = now.slice(0, 10), pin = wxCondKey();
      const light = i => i >= (c && c.sunrise ? +c.sunrise.slice(11, 13) : 6) && i <= (c && c.sunset ? +c.sunset.slice(11, 13) : 20);
      let hours = ((c && c.hours) || []).filter(h => h.t.slice(0, 10) === date);
      if (hours.length !== 24) hours = null;
      if (pin !== 'auto') { // pinned in Settings: that sky all day, like the pill
        const t = wxManualTempC(), m = WX_MANUAL[pin];
        hours = Array.from({ length: 24 }, (_, i) => ({
          tempC: t ?? (hours ? hours[i].tempC : null), fx: pin, label: m.label, icon: (!light(i) && m.night) || m.icon,
        }));
      } else if (hours) {
        hours = hours.map((h, i) => ({ tempC: h.tempC, fx: wxEffectFromCode(h.code), sky: h.code === 3 ? 'overcast' : null, ...wxDescribe(h.code, light(i)) }));
      }
      return hours && { hours, now: +now.slice(11, 13), pinned: pin !== 'auto', place: (c && c.place) || 'your location' };
    }

    function html() {
      day = read();
      if (!day) return '';
      const temps = day.hours.map(h => h.tempC).filter(v => v !== null && isFinite(v));
      const lo = Math.min(...temps), span = Math.max(4, Math.max(...temps) - lo);
      return '<div class="wx-pop-head"></div><div class="wx-pop-place"></div>' +
        '<div class="wx-bars" role="slider" tabindex="0" aria-label="Hour of the day" aria-valuemin="0" aria-valuemax="23" title="Drag these or the background to see the day">' +
        day.hours.map(h => `<i style="--h:${temps.length ? Math.round(22 + 78 * (h.tempC - lo) / span) : 40}%"></i>`).join('') + '</div>' +
        '<div class="wx-ticks"><span>00</span><span>06</span><span>12</span><span>18</span><button type="button" class="wx-now">now</button></div>';
    }

    const shown = () => (live ? day.now : Math.min(23, Math.round(to)));

    // words, bars and the slider's value follow the wanted hour at once
    function label() {
      const i = shown(), h = day.hours[i];
      const temp = h.tempC === null || !isFinite(h.tempC) ? '' : `${wxTemp(h.tempC)}°`;
      el.querySelector('.wx-pop-head').innerHTML = `${wxIconSvg(h.icon, 16)} ${temp ? `<strong>${temp}</strong> ` : ''}${escHtml(h.label)}`;
      el.querySelector('.wx-pop-place').textContent = `${day.place} · ${live ? 'now' : pad(i) + ':00'}${day.pinned ? ' · pinned' : ''}`;
      const bars = el.querySelector('.wx-bars');
      [...bars.children].forEach((b, n) => { b.className = n === i ? 'on' : n === day.now ? 'now' : ''; });
      bars.setAttribute('aria-valuenow', i);
      bars.setAttribute('aria-valuetext', `${pad(i)}:00, ${temp ? temp + (wxUnits() === 'f' ? 'F' : 'C') + ', ' : ''}${h.label}`);
      el.querySelector('.wx-now').disabled = live;
    }

    // move the page to hour `at`; the bay blends from one hour's sky to the next
    function apply() {
      const i = Math.floor(at), a = day.hours[i], b = day.hours[Math.min(23, i + 1)], near = at - i < 0.5 ? a : b;
      previewHour = at;
      bgApi.setWeather(near.fx, Bay.weather(a.sky || a.fx, b.sky || b.fx, at - i));
      applyDayCycle();
    }
    function release() {
      cancelAnimationFrame(raf);
      raf = 0;
      if (previewHour === null) return;
      previewHour = null;
      wxPaintCurrent();
      applyDayCycle();
    }

    function frame(now) {
      const dt = Math.max(0, now - last);
      last = now;
      at += (to - at) * (1 - Math.exp(-dt / 130));
      const there = Math.abs(to - at) < 0.01;
      if (there) at = to;
      if (there && live) return release();
      if (there || now - applied > 60) { applied = now; apply(); }
      raf = there ? 0 : requestAnimationFrame(frame);
    }
    function travel() {
      if (stillness.on) { at = to; if (live) release(); else apply(); return; }
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
    function go(h) {
      if (previewHour === null && !raf) at = pageHour();
      live = false;
      to = Math.max(0, Math.min(23, h));
      label();
      travel();
    }
    function backToNow() {
      live = true;
      to = pageHour();
      label();
      if (previewHour !== null || raf) travel();
    }
    const settle = () => { if (!live) go(Math.round(to)); };

    function open(pop) {
      el = pop;
      live = true;
      document.body.classList.toggle('wx-open', !!day);
      if (!day) return;
      const bars = el.querySelector('.wx-bars');
      const pick = e => { const b = bars.getBoundingClientRect(); go((e.clientX - b.left) / b.width * 24 - 0.5); };
      bars.addEventListener('pointerdown', e => {
        if (e.button) return;
        bars.setPointerCapture(e.pointerId);
        pick(e);
      });
      bars.addEventListener('pointermove', e => { if (bars.hasPointerCapture(e.pointerId)) pick(e); });
      bars.addEventListener('lostpointercapture', settle);
      bars.addEventListener('keydown', e => {
        const i = shown();
        const h = { ArrowLeft: i - 1, ArrowDown: i - 1, ArrowRight: i + 1, ArrowUp: i + 1, PageDown: i - 3, PageUp: i + 3, Home: 0, End: 23 }[e.key];
        if (h === undefined || e.ctrlKey || e.altKey || e.metaKey) return;
        e.preventDefault();
        e.stopPropagation();
        go(h);
      });
      el.querySelector('.wx-now').addEventListener('click', () => { backToNow(); bars.focus({ preventScroll: true }); });
      label();
    }
    function close() {
      document.body.classList.remove('wx-open', 'wx-drag');
      grab = null;
      if (day) backToNow();
    }

    // the background: anything that is not a panel or a control
    const PANELS = 'button, a, input, textarea, select, dialog, .wx-pop, .search, .pill, .hint, .settings, .tab-strip, .mod-layer, .mod-card, .mod-alerts, .ctx-menu, .help-overlay';
    addEventListener('pointerdown', e => {
      dragged = false;
      if (e.button || !document.body.classList.contains('wx-open') || !(e.target instanceof Element) || e.target.closest(PANELS)) return;
      grab = { x: e.clientX, h: live ? day.now : to, id: e.pointerId };
    });
    addEventListener('pointermove', e => {
      if (!grab || e.pointerId !== grab.id) return;
      if (!dragged && Math.abs(e.clientX - grab.x) < 5) return;
      dragged = true;
      document.body.classList.add('wx-drag');
      go(grab.h + (e.clientX - grab.x) / innerWidth * 24);
    });
    for (const ev of ['pointerup', 'pointercancel', 'blur']) addEventListener(ev, () => {
      if (!grab) return;
      grab = null;
      document.body.classList.remove('wx-drag');
      if (dragged) settle();
    });

    return { html, open, close, dragged: () => dragged };
  })();

  function renderWxPop() {
    const pop = document.getElementById('wx-pop');
    if (!pop) return;
    const c = wxCache();
    const bars = wxDay.html();
    if (!c) {
      pop.innerHTML = bars || '<div class="wx-pop-empty">no reading yet — weather refreshes every 10 minutes</div>';
      return;
    }
    const d = wxDescribe(c.code, c.isDay);
    const fmtT = v => v === null || v === undefined || !isFinite(v) ? '—' : `${wxTemp(v)}°`;
    const hm = iso => { try { return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }); } catch (e) { return '—'; } };
    const rows = [
      ['Feels like', fmtT(c.feelsC)],
      ['Humidity', c.humidity != null ? Math.round(c.humidity) + '%' : '—'],
      ['Wind', isFinite(c.wind) ? Math.round(c.wind) + ' km/h' : '—'],
      ['Sunrise', c.sunrise ? hm(c.sunrise) : '—'],
      ['Sunset', c.sunset ? hm(c.sunset) : '—'],
      ['Today', c.tMin != null && c.tMax != null ? `${fmtT(c.tMin)} – ${fmtT(c.tMax)}` : '—'],
    ];
    // a reading from yesterday may still be on screen while offline
    const pad = n => String(n).padStart(2, '0');
    const now = new Date();
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const days = (c.days || []).filter(x => x.date >= today).map(x => {
      const dd = wxDescribe(x.code, true);
      const name = x.date === today ? 'Today' : new Date(x.date + 'T12:00').toLocaleDateString([], { weekday: 'short' });
      const rain = x.rain != null ? `${Math.round(x.rain)}%` : '';
      return `<div class="wx-d" title="${escHtml(dd.label)}${rain ? ` · ${rain} chance of rain` : ''}"><span>${escHtml(name)}</span>${wxIconSvg(dd.icon, 14)}<b>${fmtT(x.max)}</b><span>${fmtT(x.min)}</span><i>${rain}</i></div>`;
    }).join('');
    const place = c.place || (isFinite(c.lat) ? `${c.lat}, ${c.lon}` : '');
    const detail = 'https://wttr.in/' + encodeURIComponent(place || '');
    pop.innerHTML =
      (bars || `<div class="wx-pop-head">${wxIconSvg(d.icon, 16)} <strong>${fmtT(c.tempC)}</strong> ${escHtml(d.label)}</div>` +
      `<div class="wx-pop-place">${escHtml(place || 'your location')} · updated ${hm(new Date(c.ts).toISOString())}</div>`) +
      `<div class="wx-grid">${rows.map(r => `<span>${r[0]}</span><b>${r[1]}</b>`).join('')}</div>` +
      (days ? `<div class="wx-days">${days}</div>` : '') +
      `<div class="wx-foot"><a class="wx-link" href="${detail}" target="_blank" rel="noopener">detailed forecast ↗</a>` +
      (bars ? `<span>updated ${hm(new Date(c.ts).toISOString())}</span>` : '') + '</div>';
  }
  (function wireWxPop() {
    const pop = document.getElementById('wx-pop');
    if (!pop) return;
    wxSeg.addEventListener('click', e => {
      e.stopPropagation();
      if (!pop.hidden) return close();
      pop.hidden = false;
      wxSeg.setAttribute('aria-expanded', 'true');
      renderWxPop();
      wxDay.open(pop);
      fit();
    });
    const close = () => {
      if (pop.contains(document.activeElement)) wxSeg.focus({ preventScroll: true });
      pop.hidden = true;
      wxSeg.setAttribute('aria-expanded', 'false');
      wxDay.close();
    };
    // on short windows slide it up over the search box instead of off the page
    function fit() {
      pop.style.marginTop = '';
      const r = pop.getBoundingClientRect();
      const up = Math.min(r.bottom - innerHeight + 12, r.top - 12);
      if (up > 0) pop.style.marginTop = -up + 'px';
    }
    addEventListener('resize', () => { if (!pop.hidden) fit(); });
    document.addEventListener('click', e => {
      if (wxDay.dragged()) return; // the background was dragged, not clicked
      if (!pop.hidden && !pop.contains(e.target) && !wxSeg.contains(e.target)) close();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) close(); });
  })();

  /* ---------- first paint ---------- */

  renderGreeting();
  applyFont();
  applyUserCss();
  renderFavicon();
  renderTabTitle();
})();
