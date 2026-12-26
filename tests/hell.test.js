'use strict';
// run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const Hell = require('../hell.js');
const ROUNDS = Array.from({ length: 300 }, (_, i) => Hell.edit(i));

test('a round starts clean, fills its time and shows every act', () => {
  const seen = new Set();
  for (const shots of ROUNDS) {
    assert.equal(shots[0].act, 0);
    assert.ok(shots.length > 50, `only ${shots.length} shots`);
    for (const s of shots) { seen.add(s.act); assert.ok(s.at >= 0 && s.at < Hell.LENGTH); }
  }
  assert.equal(seen.size, Hell.ACTS.length);
  assert.ok(Hell.plan(Hell.LENGTH + Hell.HEAL.length * Hell.BEAT + 1, 3).plain);
});

test('cuts stay under three flashes a second', () => {
  for (const shots of ROUNDS) {
    let light = 0;
    shots.forEach((s, i) => {
      const end = i + 1 < shots.length ? shots[i + 1].at : Hell.LENGTH;
      assert.ok(end - s.at >= Hell.BEAT / 2 - 0.01, `shot ${i} lasts ${end - s.at}`);
      assert.equal(Hell.bright(s.other), Hell.bright(s.act)); // holes never flash either
      if (i && Hell.bright(s.act) !== Hell.bright(shots[i - 1].act)) {
        assert.ok(s.at - light >= Hell.BEAT - 0.01, `light changes after ${s.at - light}`);
        light = s.at;
      }
    });
  }
  assert.ok(Hell.BEAT / 2 >= 1000 / 6);
});

test('the end snaps back piece by piece', () => {
  const last = Hell.edit(5).at(-1);
  let rip = 1;
  for (let i = 0; i < Hell.HEAL.length; i++) {
    const at = Hell.plan(Hell.LENGTH + i * Hell.BEAT + 1, 5);
    assert.equal(at.act, 0);
    assert.equal(at.other, last.act);
    assert.ok(at.rip < rip);
    rip = at.rip;
  }
});

test('a hang in plain Overload is a few short hits, not a flicker', () => {
  for (let seed = 0; seed < 500; seed++) {
    const hits = Hell.glitch(seed);
    assert.ok(hits.length === 2 || hits.length === 3); // on and off three times at most: three flashes
    hits.forEach((h, i) => {
      assert.ok(h.act === 0 && h.reach > 0); // the desktop stays, broken in one place
      assert.ok(h.ms >= 180);
      if (i) assert.ok(h.at - hits[i - 1].at - hits[i - 1].ms >= 180);
    });
    assert.ok(Hell.during(hits, hits.at(-1).at + hits.at(-1).ms).plain);
    assert.ok(hits.at(-1).at + hits.at(-1).ms < 2200);
  }
});
