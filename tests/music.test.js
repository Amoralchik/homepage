'use strict';
// run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../music.js');

const RATE = 48000, BINS = 2048;
const tone = hz => {
  const bins = new Uint8Array(BINS);
  bins[Math.round(hz / (RATE / 2 / BINS))] = 200;
  return M.toBands(bins, RATE);
};
const loud = v => new Uint8Array(M.BANDS).fill(v);
const run = (levels, raw, ms, dt = 16) => { for (let t = 0; t < ms; t += dt) levels.step(raw, dt); return levels; };

test('a tone lands in its own part of the spectrum', () => {
  const where = hz => tone(hz).indexOf(200);
  assert.ok(where(60) >= 0 && where(60) < 8, 'bass');
  assert.ok(where(1000) >= 8 && where(1000) < 20, 'mid');
  assert.ok(where(8000) >= 20, 'high');
});

test('silence is flat, and music fades out after it stops', () => {
  const l = M.createLevels();
  run(l, loud(0), 500);
  assert.equal(l.bass, 0);
  run(l, loud(220), 500);
  assert.ok(l.bass > 0.8 && l.bass <= 1);
  l.step(null, 16);
  assert.ok(l.bass > 0.7, 'no sudden drop');
  run(l, null, 4000);
  assert.deepEqual([l.bass, l.at(0.5), l.kick], [0, 0, false]);
});

test('quiet music still moves things', () => {
  assert.ok(run(M.createLevels(), loud(110), 1000).bass > 0.8);
});

test('beats never land three times in a second', () => {
  for (const bpm of [90, 128, 174, 300, 600]) {
    const l = M.createLevels(), kicks = [];
    for (let t = 0; t < 20000; t += 16) {
      l.step(loud(t % (60000 / bpm) < 80 ? 230 : 30), 16);
      if (l.kick) kicks.push(t);
    }
    if (bpm <= 128) assert.ok(kicks.length > 20, `${bpm} bpm is heard: ${kicks.length}`);
    kicks.forEach((t, i) => assert.ok(i < 3 || t - kicks[i - 3] > 1000, `${bpm} bpm at ${t}`));
  }
});

test('the bass is in the middle and both sides match', () => {
  const l = M.createLevels(), raw = loud(0);
  raw.fill(220, 0, 6);
  run(l, raw, 500);
  assert.ok(l.at(0.5) > 0.8);
  assert.equal(l.at(0), 0);
  assert.ok(Math.abs(l.at(0.4) - l.at(0.6)) < 1e-6);
});
