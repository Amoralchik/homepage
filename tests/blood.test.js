'use strict';
// run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const Blood = require('../blood.js');

const COLS = 320, ROWS = 200;
const paint = (art, opts) => {
  const px = new Uint32Array(COLS * ROWS);
  art.paint(px, COLS, ROWS, { ink: Blood.INK, dust: false, ...opts });
  return px;
};
const liquid = px => px.reduce((n, c) => n + (c !== 0), 0);

test('the liquid is three tones on a see-through sheet', () => {
  for (const light of [false, true]) {
    const px = paint(Blood.create(), { still: true, light });
    assert.equal(new Set(px).size, 4); // three tones and nothing
    assert.ok(px.every(c => c === 0 || c >>> 24 === 255));
    const share = liquid(px) / px.length;
    assert.ok(share > 0.05 && share < 0.35, `covers ${share}`);
  }
});

test('a still picture is the same every time', () => {
  const at = t => paint(Blood.create(), { still: true, t });
  assert.deepEqual(at(0), at(99999));
});

test('it holds together after many splashes and a long pause', () => {
  const art = Blood.create();
  let t = 0;
  paint(art, { t });
  for (let i = 0; i < 40; i++) {
    const at = art.core();
    art.splash(at.x * COLS, at.y * ROWS);
    paint(art, { t: t += 33, pull: { x: COLS / 2, y: ROWS / 2, k: 1 } });
  }
  t += 3600e3; // the tab slept for an hour
  for (let i = 0; i < 300; i++) paint(art, { t: t += 33 });
  const share = liquid(paint(art, { t: t += 33 })) / (COLS * ROWS);
  assert.ok(share > 0.05 && share < 0.35, `covers ${share}`);
});

test('it leaves the middle of the page to the clock and the search box', () => {
  const art = Blood.create();
  for (let t = 0; t < 600e3; t += 7e3) {
    const { x, y } = (paint(art, { t }), art.core());
    assert.ok(Math.abs(x - 0.5) > 0.3 || Math.abs(y - 0.5) > 0.25, `at ${t / 1000} s`);
  }
});

test('any window size works', () => {
  for (const [w, h] of [[1, 1], [40, 300], [900, 30]]) {
    Blood.create().paint(new Uint32Array(w * h), w, h, { ink: [1, 2, 3], still: true });
  }
});
