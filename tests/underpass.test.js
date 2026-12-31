'use strict';
// run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const Underpass = require('../underpass.js');

const W = 200, H = 112;
function paint(opts, w = W, h = H) {
  const px = new Uint32Array(w * h);
  Underpass.create().paint(px, w, h, opts);
  return px;
}
const pack = ([r, g, b]) => (255 << 24 | b << 16 | g << 8 | r) >>> 0;
const light = px => px.reduce((sum, c) => sum + Underpass.RAMP.findIndex(r => pack(r) === c), 0) / px.length;

test('a picture uses exactly its four colours, at any shape', () => {
  for (const [w, h] of [[W, H], [60, 130], [300, 60], [1, 1]]) {
    const all = Underpass.RAMP.map(pack), px = paint({ t: 5000 }, w, h);
    assert.ok(px.every(c => all.includes(c)), `${w} x ${h}`);
    if (w > 50) assert.equal(new Set(px).size, 4, `${w} x ${h}`);
  }
});

test('the floor is lighter than the roof, and day than night', () => {
  const px = paint({ still: true });
  assert.ok(light(px.slice(-W * 25)) > light(px.slice(0, W * 25)) + 0.5);
  assert.ok(light(px) > light(paint({ still: true, day: 0 })) + 0.2);
});

test('a still picture is the same every time', () => {
  assert.deepEqual(paint({ still: true, t: 1 }), paint({ still: true, t: 99999, torch: { x: 90, y: 50, k: 1 } }));
});

test('the torch lights what is near it and nothing else', () => {
  const a = paint({ t: 0 }), b = paint({ t: 0, torch: { x: 100, y: 40, k: 1 } });
  assert.ok(light(b) > light(a));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - 100, y - 40) > H * 0.35) assert.equal(a[y * W + x], b[y * W + x]);
});

test('a picture already in the four colours keeps them, and any picture works', () => {
  const rgba = new Uint8ClampedArray(W * H * 4).fill(255), band = x => Math.floor(x / W * 4);
  for (let i = 0; i < W * H; i++) rgba.set(Underpass.RAMP[band(i % W)], i * 4);
  const px = paint({ still: true, photo: Underpass.tones(rgba) });
  for (let b = 0; b < 4; b++) {
    const part = px.filter((_, i) => band(i % W) === b);
    assert.ok(part.filter(c => c === pack(Underpass.RAMP[b])).length > part.length * 0.6, `colour ${b}`);
  }
  for (const v of [0, 128, 255]) assert.ok(Underpass.tones(new Uint8ClampedArray(400).fill(v)).every(t => t >= 0 && t <= 1));
});

test('the bridge comes back after a picture', () => {
  const art = Underpass.create(), px = new Uint32Array(W * H);
  art.paint(px, W, H, { still: true, photo: new Float32Array(W * H).fill(0.5) });
  art.paint(px, W, H, { still: true });
  assert.deepEqual(px, paint({ still: true }));
});
