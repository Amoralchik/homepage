'use strict';
// run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const Prints = require('../prints.js');
const TERRAIN = require('../terrain.js');
const land = Prints.unpack(TERRAIN);

test('a picture becomes heights over the full range, and a smooth copy', () => {
  const w = 60, h = 40, rgba = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rgba.fill(x < w / 2 ? 90 : 160, (y * w + x) * 4, (y * w + x) * 4 + 3);
  const d = Prints.heights(rgba, w, h), at = (x, y, c) => d[(y * w + x) * 2 + c];
  assert.equal(d.length, w * h * 2);
  assert.ok(at(2, 20, 0) > 0.95 && at(57, 20, 0) < 0.05); // dark is high
  assert.ok(Math.abs(at(30, 20, 1) - 0.5) < 0.25 && at(2, 20, 1) > 0.95 && at(57, 20, 1) < 0.05);
  assert.ok(d.every(v => v >= -1e-4 && v <= 1.0001));
});

test('a plain picture stays plain, and any size works', () => {
  const d = Prints.heights(new Uint8ClampedArray(400).fill(128), 10, 10);
  assert.ok(Math.max(...d) - Math.min(...d) < 1e-4);
  for (const [w, h] of [[1, 1], [40, 3], [2, 90]]) assert.ok(Prints.heights(new Uint8ClampedArray(w * h * 4), w, h).every(Number.isFinite));
});

test('the land has valleys, high summits, smooth slopes, and sides that meet', async () => {
  const { height, w: n } = await land;
  let low = 0, top = 0, inside = 0, seam = 0, bend = 0;
  for (let i = 0; i < n * n; i++) { if (height[i] < 0.004) low++; top = Math.max(top, height[i]); }
  for (let i = 0; i < n; i++) {
    inside = Math.max(inside, Math.abs(height[i * n + 300] - height[i * n + 301]), Math.abs(height[300 * n + i] - height[301 * n + i]));
    for (let x = 1; x < n - 1; x++) bend += Math.abs(height[i * n + x - 1] - 2 * height[i * n + x] + height[i * n + x + 1]) / n / n;
    seam = Math.max(seam, Math.abs(height[i * n] - height[i * n + n - 1]), Math.abs(height[i] - height[(n - 1) * n + i]));
  }
  assert.equal(top, 1);
  assert.ok(low / n / n > 0.01 && low / n / n < 0.3, `valley floor ${low / n / n}`);
  assert.ok(bend < 0.0012, `crumpled: ${bend}`);
  assert.ok(seam < inside * 2, `${seam} against ${inside}`);
});

test('every written height is true, upright and has room', async () => {
  const map = await land, { labels, min, max } = map;
  const peaks = labels.filter(l => l.peak), rest = labels.filter(l => !l.peak);
  assert.ok(peaks.length > 8 && rest.length > 20, `${peaks.length} summits, ${rest.length} lines`);
  for (const l of labels) {
    assert.ok(Math.abs(min + Prints.heightAt(map, l.x, l.y) * (max - min) - l.m) < 25, `${l.m}`);
    assert.ok(Math.abs(l.angle) <= Math.PI / 2 + 1e-9);
    for (const o of labels) if (o !== l) assert.ok(Math.hypot(o.x - l.x, o.y - l.y) > 0.07);
  }
  assert.ok(rest.every(l => l.m % (Prints.STEP * 5) === 0));
});

test('heights repeat past the sides of the land', async () => {
  const map = await land;
  for (const [x, y] of [[0.1, 0.2], [0.999, 0.5], [0.3, 0.9995]]) assert.ok(Math.abs(Prints.heightAt(map, x, y) - Prints.heightAt(map, x - 3, y + 2)) < 1e-4);
});
