'use strict';
// run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const Hell = require('../hell.js');
const ROUNDS = Array.from({ length: 300 }, (_, i) => Hell.edit(i));
const GOING = Array.from({ length: 300 }, (_, i) => Hell.edit(i, true)); // rounds of the endless mode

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
  for (const shots of [...ROUNDS, ...GOING]) {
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

test('endless rounds never go clean, and join without a flash', () => {
  for (const shots of GOING) {
    assert.ok(shots.every(s => s.act !== 0));
    assert.ok(Hell.LENGTH - shots.at(-1).at >= Hell.BEAT); // the seam: a whole beat on either side
    assert.ok(shots[1].at >= Hell.BEAT);
  }
});

test('a burst is about a second of hard cuts', () => {
  for (let seed = 0; seed < 500; seed++) {
    const hits = Hell.burst(seed), end = hits.at(-1).at + hits.at(-1).ms;
    assert.ok(end > 900 && end < 1200);
    assert.ok(hits.length <= 4); // with the way in and out, five changes: under three flashes
    assert.equal(new Set(hits.map(h => h.act)).size, hits.length);
    assert.ok(hits.every(h => h.act > 0 && h.other > 0 && Hell.bright(h.other) === Hell.bright(h.act) && !h.area));
    assert.ok(Hell.during(hits, end).plain);
  }
});

test('cutting to music obeys the same limits, whatever it hears', () => {
  const songs = {
    noise: () => ({ kick: Math.random() < 0.5, bass: Math.random(), treble: Math.random() }),
    fast: t => ({ kick: t % 360 < 16, bass: 0.8, treble: t % 90 < 45 ? 0.9 : 0.1 }),
    drop: t => ({ kick: t % 9000 > 4000 && t % 470 < 16, bass: t % 9000 > 4000 ? 0.9 : 0.05, treble: 0.3 }),
    stops: t => (t % 3000 < 1500 ? { kick: t % 400 < 16, bass: 0.9, treble: 0.5 } : { kick: false, bass: 0, treble: 0 }),
  };
  for (const [name, song] of Object.entries(songs)) for (const mild of [false, true]) for (let from = 0; from < Hell.ACTS.length; from++) {
    const show = Hell.live(from, mild);
    let was = null, cutAt = 0, cuts = 0;
    for (let t = 16; t < 60000; t += 16) {
      const s = show.step(16, song(t));
      assert.equal(Hell.bright(s.other), Hell.bright(s.act));
      if (!was) assert.equal(s.act, from); // it takes over without a cut
      else if (s.seed !== was.seed) {
        cuts++;
        assert.ok(t - cutAt >= Hell.CUT_GAP, `${name}: cut after ${t - cutAt}`);
        cutAt = t;
      } else assert.deepEqual([s.act, s.other, s.rip, s.zoom, s.held], [was.act, was.other, was.rip, was.zoom, true]); // a jolt keeps the look
      was = s;
    }
    assert.ok(cuts > 15, `${name}: only ${cuts} cuts`);
  }
});

test('music that stops leaves the picture whole', () => {
  const show = Hell.live(3);
  for (let t = 0; t < 5000; t += 16) show.step(16, { kick: t % 400 < 16, bass: 0.9, treble: 0.5 });
  let s;
  for (let t = 0; t < 1500; t += 16) s = show.step(16, { kick: false, bass: 0, treble: 0 });
  assert.equal(s.act, 0);
  assert.equal(s.rip, 0);
});
