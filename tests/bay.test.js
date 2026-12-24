'use strict';
// run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const Bay = require('../bay.js');

const COLS = 186, ROWS = 110;
function paint(opts) {
  const px = new Uint32Array(COLS * ROWS);
  Bay.create().paint(px, COLS, ROWS, { hour: 12, wx: Bay.weather('clear'), ...opts });
  return px;
}

test('a picture never uses more than its five colours, and leaves no holes', () => {
  for (const wx of ['clear', 'clouds', 'overcast', 'fog', 'drizzle', 'rain', 'snow', 'storm']) {
    for (const hour of [0, 6, 12, 20, 23.99]) {
      const px = paint({ hour, wx: Bay.weather(wx), t: 12345 });
      assert.ok(new Set(px).size <= 5, `${wx} at ${hour}`);
      assert.ok(px.every(c => c >>> 24 === 255), `${wx} at ${hour}`);
    }
  }
});

test('a still picture is the same every time', () => {
  const at = t => paint({ hour: 22, wx: Bay.weather('storm'), still: true, t });
  assert.deepEqual(at(0), at(0));
});

test('day and night follow the clock', () => {
  assert.equal(Bay.sky(12).day, 1);
  assert.equal(Bay.sky(1).day, 0);
  assert.ok(Bay.sky(12).sun);
  assert.equal(Bay.sky(12).moon, null);
  assert.ok(Bay.sky(1).moon);
  for (let h = 0; h < 24; h += 0.25) assert.ok(Bay.sky(h).ramp.flat().every(Number.isFinite), `at ${h}`);
});

test('weather blends from one hour to the next', () => {
  assert.equal(Bay.weather('clear', 'rain', 0).rain, 0);
  assert.equal(Bay.weather('clear', 'rain', 1).rain, Bay.weather('rain').rain);
  assert.deepEqual(Bay.weather('nonsense'), Bay.weather('none'));
});
