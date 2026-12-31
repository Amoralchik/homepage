'use strict';
/* ================= hell ================= */
/* What Overload Hell does to its desktop: the finished picture goes through a
   shader that breaks it, and an editor (edit() below) that cuts between the ways
   of breaking like a fast video: hard cuts on a beat, dropped frames, freezes,
   zoom punches, torn slices and static.

   It is as rough as it can be while staying under the photosensitivity limit of
   three full-screen flashes a second. Two rules in edit() keep it there, and the
   tests hold them: shots are never shorter than half a beat, and going between
   the bright looks and the dark ones takes a whole beat. */

const Hell = (() => {
  const ACTS = ['clean', 'bleed', 'negative', 'split', 'burn', 'weave', 'blue', 'mosh'];
  const BRIGHT = [0, 1, 4]; // white windows; in the others they are dark or gray
  const BEAT = 352;         // ms: 170 bpm
  const LENGTH = BEAT * 112; // the loud part, ~39 s; then the quiet one
  const HEAL = [0.8, 0.55, 0.32, 0.14, 0.05]; // then the holes left in the clean picture, beat by beat

  const bright = act => BRIGHT.includes(act);
  function random(seed) { // mulberry32: a round is random, but the same for its seed
    return () => {
      seed = seed + 0x6d2b79f5 | 0;
      let v = Math.imul(seed ^ seed >>> 15, 1 | seed);
      v = v + Math.imul(v ^ v >>> 7, 61 | v) ^ v;
      return ((v ^ v >>> 14) >>> 0) / 4294967296;
    };
  }

  // One round as a list of shots: { at, act, other, seed, fps, ... }
  // `going`: it carries on from another round, so it neither starts clean nor slow
  function edit(round, going = false) {
    const rnd = random(round * 7919 + 17), pick = a => a[Math.floor(rnd() * a.length)];
    const shots = [];
    let at = 0;
    const cut = (beats, act, o = {}) => {
      // `other` shows through the holes; always as bright as the shot itself
      const kin = ACTS.map((_, i) => i).filter(i => i && i !== act && bright(i) === bright(act));
      shots.push({ at, act, other: pick(kin), seed: Math.floor(rnd() * 1e6), fps: 60, slip: 0, rip: 0, noise: 0.25, zoom: 0, roll: 0, tile: 1, ...o });
      at += beats * BEAT;
    };
    // it starts as a desktop with a loose cable
    if (going) cut(1, 3, { slip: 1, zoom: 0.4, noise: 0.8 });
    else {
      cut(3, 0, { noise: 0, plain: true });
      cut(0.5, 1, { slip: 0.6, noise: 0.6 });
      cut(2.5, 0, { noise: 0, plain: true });
      cut(0.5, 1, { slip: 0.8, noise: 0.8 });
      cut(0.5, 0, { noise: 0.5, fps: 12 });
      cut(1, 1, { slip: 0.8, zoom: 0.3, noise: 0.9 });
    }

    let last = shots.at(-1).act;
    const next = beats => {
      const same = beats < 1 || shots.at(-1).at > at - BEAT; // too soon to change the light
      const pool = [1, 2, 3, 4, 5, 6, 7, 3, 7].filter(a => a !== last && (!same || bright(a) === bright(last)));
      return last = pick(pool);
    };
    // most of the looks are dark ones, so that is where the fast cutting happens
    const goDark = () => {
      if (!bright(last)) return;
      if (shots.at(-1).at > at - BEAT) cut(0.5, next(0.5), mess(1));
      cut(1, last = pick([2, 3, 5, 6, 7]), mess(1));
    };
    const mess = heat => ({
      slip: rnd() < 0.3 + heat * 0.4 ? 0.3 + rnd() * 0.7 : 0,
      rip: rnd() < 0.25 + heat * 0.4 ? 0.12 + rnd() * 0.25 : 0,
      noise: 0.2 + rnd() * 0.3 + heat * rnd() * 0.5,
      zoom: rnd() < 0.45 ? 0.08 + rnd() * 0.4 : 0,
      roll: rnd() < 0.14 ? rnd() : 0,
      tile: rnd() < 0.09 ? pick([2, 2, 3]) : 1,
      fps: pick([60, 60, 60, 24, 12, 12, 8]),
    });
    const end = LENGTH / BEAT;
    while (at / BEAT < end - 4) {
      const left = end - 4 - at / BEAT, heat = going ? 0.5 + at / LENGTH / 2 : at / LENGTH, r = rnd();
      if (r < 0.34 + heat * 0.2 && left > 4) { // burst
        goDark();
        for (let n = Math.min(left * 2 - 3, 4 + Math.floor(rnd() * 7)); n >= 1; n--) cut(0.5, next(0.5), mess(1));
      }
      else if (r < 0.7) for (let n = Math.min(left, 2 + Math.floor(rnd() * 3)); n >= 1; n--) cut(1, next(1), mess(heat));
      else if (r < 0.86) cut(Math.min(left, 3), next(1), { ...mess(heat), rip: 0, tile: 1, fps: pick([60, 24]) }); // long enough to look at
      else { // the player hangs, then catches up
        cut(Math.min(left, 2), next(1), { ...mess(heat), fps: 2.5, zoom: 0, noise: 0.15 });
        if (at / BEAT <= end - 5) cut(1, last, { ...mess(1), fps: 60, slip: 1 });
      }
      if (left < 1) break;
    }
    // and dies as a stuck datamosh; that is what heals
    cut(end - at / BEAT, bright(last) && shots.at(-1).at > at - BEAT ? last : 7, { noise: 0.4, slip: 0.4 });
    return shots;
  }

  // what is on screen at this age of the round
  let made = null;
  function plan(age, round = 0, going = false) {
    if (!made || made.round !== round || made.going !== going) made = { round, going, shots: edit(round, going) };
    const { shots } = made, final = shots.at(-1);
    if (age >= LENGTH) {
      // the pieces snap back into place, a few more on every beat
      const n = Math.floor((age - LENGTH) / BEAT), rip = HEAL[n];
      if (!rip) return { plain: true };
      return { ...final, act: 0, other: final.act, seed: final.seed + n, since: age - LENGTH - n * BEAT, rip, slip: rip, noise: rip * 0.5, zoom: 0, fps: 12 };
    }
    let i = 0;
    while (i < shots.length - 1 && shots[i + 1].at <= age) i++;
    return { ...shots[i], since: age - shots[i].at };
  }
  /* A single glitch, for plain Overload: something hangs, and the picture breaks
     around it. Two or three hits with the whole desktop in between, the second
     one frozen; `reach` is how far each spreads, in window sizes. It snaps in and
     out: faded in slowly, it was a filter and not a fault. */
  function glitch(seed) {
    const rnd = random(seed), pick = a => a[Math.floor(rnd() * a.length)];
    const looks = [1, 3, 5, 6, 7], act = pick(looks), hits = [];
    let at = 0;
    const hit = (ms, gap, reach, o) => {
      hits.push({ at, ms, reach, act: 0, other: act, seed: Math.floor(rnd() * 1e6), fps: 60, rip: 0.75, slip: 0.7, noise: 0.45, zoom: 0, roll: 0, tile: 1, ...o });
      at += ms + gap;
    };
    hit(180 + rnd() * 80, 180 + rnd() * 200, 0.8, {});
    hit(420 + rnd() * 380, 180 + rnd() * 120, 1.25, { fps: 3, rip: 0.9, slip: 1, noise: 0.6, other: pick(looks) });
    if (rnd() < 0.6) hit(180 + rnd() * 60, 0, 0.6, { rip: 0.5 });
    return hits;
  }
  // About a second of Hell over the whole picture, for plain Overload: up to four
  // hard cuts on the same beat, then the desktop is back as if nothing happened
  function burst(seed) {
    const rnd = random(seed), pick = a => a[Math.floor(rnd() * a.length)];
    const looks = ACTS.map((_, i) => i).slice(1), hits = [];
    let at = 0;
    for (const n of pick([[2, 2, 2], [3, 1, 2], [1, 1, 2, 2], [2, 1, 1, 2], [4, 2], [2, 4]])) {
      const act = looks.splice(Math.floor(rnd() * looks.length), 1)[0], ms = n * BEAT / 2;
      hits.push({
        at, ms, act, other: pick(looks.filter(i => bright(i) === bright(act)).concat(bright(act) ? 1 : 3)), seed: Math.floor(rnd() * 1e6),
        fps: n > 2 ? pick([60, 8, 4]) : pick([60, 60, 12]), slip: rnd() < 0.7 ? 0.3 + rnd() * 0.7 : 0, rip: rnd() < 0.5 ? 0.12 + rnd() * 0.2 : 0,
        noise: 0.3 + rnd() * 0.5, zoom: rnd() < 0.5 ? 0.1 + rnd() * 0.3 : 0, roll: rnd() < 0.15 ? rnd() : 0, tile: rnd() < 0.1 ? 2 : 1,
      });
      at += ms;
    }
    return hits;
  }
  /* The same editor with music for a clock: a beat is a cut, a hi-hat only
     a jolt (torn slices jump), a drop the full mess, a calm part nearly whole again. Whatever the
     music does, two looks are at least CUT_GAP apart: with quick cuts in the same
     light, as edit() makes them, it measured over the flash limit. A beat that
     comes too soon jolts as well: that moves the picture, it does not relight it.
     `mild` (plain Overload) is whole more often.
     from: the look on screen when the music took over. */
  const CUT_GAP = 440; // ms
  function live(from = 0, mild = false, rnd = Math.random) {
    const pick = a => a[Math.floor(rnd() * a.length)];
    let clock = 0, jolted = 0, heat = 0, usual = 0, calm = 0, shot = null;
    const cut = (act, o) => {
      const kin = ACTS.map((_, i) => i).filter(i => i && i !== act && bright(i) === bright(act));
      shot = { at: clock, act, other: pick(kin), seed: Math.floor(rnd() * 1e6), fps: 60, slip: 0, rip: 0, noise: 0, zoom: 0, roll: 0, tile: 1, jolt: 0, ...o };
      jolted = clock;
    };
    cut(from);
    return {
      // sound: { kick, bass, treble }, once per frame
      step(dt, { kick, bass, treble }) {
        clock += dt;
        const loud = Math.max(bass, treble), age = clock - shot.at;
        heat += (loud - heat) * (1 - Math.exp(-dt / 1500));
        const hat = treble > 0.15 && treble > usual * 1.3;
        usual += (treble - usual) * (1 - Math.exp(-dt / 300));
        const drop = kick && calm > 2500;
        calm = bass < 0.2 ? calm + dt : kick ? 0 : calm;
        const free = age >= CUT_GAP;
        if (loud < 0.05) { // silence: whole again
          if (shot.act && age >= BEAT * 2) cut(0);
        } else if (free && (kick || age > BEAT * 5)) {
          const hot = drop ? 1 : Math.min(1, heat * 1.4);
          const whole = !drop && rnd() < (mild ? 0.5 : 0.3) * (1 - hot) + (mild ? 0.15 : 0);
          const pool = [1, 2, 3, 4, 5, 6, 7, 3, 7].filter(a => a !== shot.act);
          cut(whole ? 0 : pick(pool), {
            slip: rnd() < 0.35 + hot * 0.45 ? 0.3 + rnd() * 0.7 : 0,
            rip: !whole && rnd() < 0.2 + hot * 0.4 ? 0.12 + rnd() * 0.25 : 0,
            noise: whole ? 0.1 : 0.2 + rnd() * 0.3 + hot * rnd() * 0.4,
            zoom: shot.zoom ? 0 : 0.12 + bass * 0.4 + (drop ? 0.3 : 0), // in on one cut, out on the next
            roll: rnd() < 0.12 ? rnd() : 0, tile: rnd() < (drop ? 0.5 : 0.09) ? pick([2, 2, 3]) : 1,
          });
        } else if ((kick || hat) && clock - jolted >= BEAT / 2) {
          jolted = clock;
          shot.jolt++;
          shot.slip = Math.max(shot.slip, 0.5 + rnd() * 0.5);
        }
        // held: the zoom stays until the next cut and slices only move on a jolt. A
        // punch that eases back is two changes a beat: measured, far over the limit
        return { ...shot, since: clock - shot.at, bass, held: true };
      },
    };
  }

  const during = (hits, since) => {
    const h = hits.find(x => since >= x.at && since < x.at + x.ms);
    return h ? { ...h, since: since - h.at } : { plain: true };
  };

  // one frame for people who asked for no motion
  const STILL = { act: 3, other: 6, seed: 5, since: 1e4, fps: 60, slip: 0.35, rip: 0.1, noise: 0.25, zoom: 0, roll: 0, tile: 1 };

  const VERT = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1), 0, 1); }`;

  const FRAG = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D src, prev;
uniform vec2 res;    // the page in CSS px
uniform float scale; // canvas px per CSS px
uniform float time;  // seconds
uniform int base;    // the look of the whole picture
uniform vec4 area;   // where it is broken: middle and reach; no reach is everywhere
uniform int seed;    // new for every shot, so no two break alike
uniform int beatlet; // counts up inside a shot: the slices jump with it
uniform int frame;   // new for every picture drawn
uniform int other, tile;
uniform float slip, rip, grit, zoom, roll;
uniform float bass, bands[32]; // the music, 0 without any
out vec4 color;
vec2 spot; // this pixel, before anything moved it

float hash(ivec2 p, int s) {
  uint n = uint(p.x) * 1597334677u ^ uint(p.y) * 3812015801u ^ uint(s) * 2912667907u;
  n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; n *= 3266489917u; n ^= n >> 16;
  return float(n >> 8) / 16777215.0;
}
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 at(vec2 c) { return texture(src, c / res).rgb; }
vec3 before(vec2 c) { return texture(prev, vec2(c.x / res.x, 1.0 - c.y / res.y)).rgb; }

// a seed that changes every few seconds, each block at its own moment
int held(ivec2 b, float every) { return seed + int(floor(time / every + hash(b, 91))); }

// a few thin bands of the picture slip sideways
vec2 tear(vec2 c, float amount) {
  ivec2 b = ivec2(0, int(c.y / 13.0));
  int s = held(b, 1.3);
  if (hash(b, s) < 0.07 * amount) c.x += (hash(b, s + 7) - 0.5) * 120.0;
  return c;
}
// red one way, blue the other
vec3 apart(vec2 c, vec2 d) { return vec3(at(c - d).r, at(c).g, at(c + d).b); }

// clusters of single dead pixels, in rows
float specks(vec2 c, float share) {
  ivec2 b = ivec2(c / vec2(72.0, 36.0)), cell = ivec2(c / vec2(9.0, 7.0));
  if (hash(b, held(b, 2.4)) > share) return 0.0;
  vec2 in_ = mod(c, vec2(9.0, 7.0));
  return hash(cell, held(b, 2.4)) < 0.3 && in_.x < 2.5 && in_.y < 2.5 ? 1.0 : 0.0;
}

vec3 clean(vec2 c) { return at(c); }

vec3 bleed(vec2 c) {
  c = tear(c, 1.0);
  ivec2 b = ivec2(c / vec2(72.0, 36.0));
  if (hash(b, held(b, 3.0)) < 0.16) c.x = mix((float(b.x) + 0.5) * 72.0, c.x, 0.12); // dragged sideways
  vec2 d = vec2(13.0 + 5.0 * sin(time * 0.7), 4.0 * sin(time * 0.43)) * (1.0 + 2.5 * bass);
  vec3 col = apart(c, d);
  col += 0.3 * abs(at(c + d * 2.2) - at(c - d * 2.2)) * vec3(1.0, 0.35, 1.0); // the echo of an edge
  float l = luma(col);
  col = l + (col - l) * 1.7;
  return col + specks(c, 0.1 + 0.3 * smoothstep(0.5, 1.0, c.y / res.y));
}

vec3 negative(vec2 c) {
  vec3 col = 1.0 - at(tear(c, 0.5));
  return smoothstep(0.02, 0.95, col);
}

vec3 split(vec2 c) {
  c = tear(c, 1.0);
  ivec2 b = ivec2(c / vec2(120.0, 17.0));
  if (hash(b, held(b, 2.0)) < 0.035) c += (vec2(hash(ivec2(c.x / 9.0, c.y / 2.0), 3), hash(ivec2(c.y / 2.0, 0), 4)) - 0.5) * vec2(40.0, 14.0);
  vec2 d = vec2(17.0 + 5.0 * sin(time * 0.6), 0.0) * (1.0 + 2.5 * bass);
  vec3 col = smoothstep(0.02, 0.95, 1.0 - apart(c, d));
  float dark = 1.0 - smoothstep(0.05, 0.4, luma(col));
  // thin green outlines and columns of coloured light, only in the dark parts
  float e = abs(luma(at(c + vec2(1.2, 0.0)) - at(c - vec2(1.2, 0.0)))) + abs(luma(at(c + vec2(0.0, 1.2)) - at(c - vec2(0.0, 1.2))));
  col.g += e * 0.6 * dark;
  ivec2 s = ivec2(int(c.x / 3.0), int(c.y / 180.0));
  vec3 tint = vec3(hash(s, 1), hash(s, 2), hash(s, 3));
  return col + step(0.72, tint) * vec3(0.16, 0.13, 0.3) * dark * (0.5 + 0.5 * sin(c.y / 60.0 + hash(s, 5) * 6.3));
}

vec3 burn(vec2 c) {
  c = tear(c, 0.6);
  vec2 d = vec2(8.0 + 4.0 * sin(time * 0.5), 0.0) * (1.0 + 2.5 * bass);
  vec3 col = apart(c, d);
  float l = luma(col);
  col = (l + (col - l) * 2.2) * 2.1 + 0.16; // far too much light
  return clamp(col, 0.0, 1.0) * (1.0 - specks(c, 0.42));
}

vec3 weave(vec2 c) {
  vec3 a = at(c);
  float inv = 1.0 - luma(a);
  ivec2 p = ivec2(floor(c / 2.0));
  int zig = abs(p.y % 8 - 4);
  ivec2 b = ivec2(c / 72.0);
  bool on = (hash(b, 12) < 0.4 ? p.x + zig : p.x + p.y) % 2 == 0;
  // the lower part has given up on tones altogether
  float line = res.y * (0.68 + 0.05 * sin(time * 0.35)), n = hash(ivec2(c / 4.0), 8);
  if (c.y + (n - 0.5) * res.y * 0.2 > line) return max(step(0.5, luma(a)) * vec3(0.96), a * step(0.45, max(a.r, max(a.g, a.b)) - min(a.g, a.b)));
  vec3 col = on ? a : mix(vec3(inv), a, 0.35);
  return mix(col, vec3(luma(col)) * vec3(0.9, 1.0, 0.68), 0.45) * 0.88 + 0.04;
}

// every block remembers either its rows or its columns, not both
vec2 crush(vec2 c, float size, int seed) {
  ivec2 b = ivec2(c / size);
  vec2 mid = (vec2(b) + 0.5) * size;
  float r = hash(b, seed);
  if (r < 0.45) return vec2(mix(mid.x, c.x, 0.1), floor(c.y / 4.0) * 4.0 + 2.0);
  if (r < 0.62) return vec2(floor(c.x / 4.0) * 4.0 + 2.0, mix(mid.y, c.y, 0.1));
  return floor(c / 9.0) * 9.0 + 4.5;
}

vec3 blue(vec2 c) {
  vec2 q = crush(c, 72.0, held(ivec2(c / 72.0), 4.0));
  float l = luma(at(q)) * 0.6 + luma(at(q + vec2(9.0, 0.0))) * 0.2 + luma(at(q - vec2(9.0, 0.0))) * 0.2;
  ivec2 p = ivec2(floor(c / 2.0));
  float dots = (p.x % 2 == 0 && p.y % 2 == 0) ? 0.1 : -0.03;
  return mix(vec3(0.36, 0.67, 0.82), vec3(0.13, 0.23, 0.43), smoothstep(0.1, 0.9, l)) + dots;
}

vec3 mosh(vec2 c) {
  ivec2 b = ivec2(c / 72.0);
  int s = held(b, 3.2);
  vec2 q = crush(c, 72.0, s);
  vec3 a = at(q);
  // fine texture left over from blocks that belong somewhere else
  ivec2 p = ivec2(floor(c / 2.0));
  float r = hash(b, s + 5), tex = r < 0.4 ? float(p.y % 2) : r < 0.7 ? float(p.x % 2) : float((p.x + abs(p.y % 6 - 3)) % 2);
  vec3 tint = 0.5 + 0.13 * (vec3(hash(b, s + 1), hash(b, s + 2), hash(b, s + 3)) - 0.5) + vec3(0.07, -0.02, 0.05) * luma(a);
  vec3 col = tint + (a - 0.5) * 0.22 + (tex - 0.5) * (0.12 + 0.14 * hash(b, s + 6));
  vec3 e = at(c + vec2(7.0, 0.0)) - at(c - vec2(7.0, 0.0));
  col += e * vec3(0.6, -0.45, 0.55);
  // most blocks go on moving what was already on screen instead of the new picture
  if (r > 0.3) {
    vec2 mv = (vec2(hash(b, s + 8), hash(b, s + 9)) - 0.5) * vec2(5.0, 2.0) * (1.0 + 6.0 * bass);
    col = mix(col, before(spot - mv), 0.9);
  }
  float low = smoothstep(res.y * 0.9, res.y, c.y);
  if (hash(ivec2(c / 4.0), held(ivec2(c / 24.0), 1.5)) < low) col = vec3(step(0.55, hash(ivec2(c / 4.0), 77)));
  return col;
}

vec3 look(int act, vec2 c) {
  switch (act) {
    case 1: return bleed(c);
    case 2: return negative(c);
    case 3: return split(c);
    case 4: return burn(c);
    case 5: return weave(c);
    case 6: return blue(c);
    case 7: return mosh(c);
  }
  return clean(c);
}

void main() {
  spot = vec2(gl_FragCoord.x, res.y * scale - gl_FragCoord.y) / scale;
  int act = base;
  // ragged, so that the damage has no outline
  float near = area.z > 0.0 ? step(length((spot - area.xy) / area.zw) + (hash(ivec2(spot / vec2(72.0, 18.0)), seed + 3) - 0.5) * 0.9, 0.9) : 1.0;
  float noise = grit * near;

  vec2 c = spot;
  if (tile > 1) c = mod(c * float(tile), res);
  // a punch towards some point near the middle
  vec2 eye = res * (0.5 + 0.4 * (vec2(hash(ivec2(1, 0), seed), hash(ivec2(2, 0), seed)) - 0.5));
  c = (c - eye) / (1.0 + zoom) + eye;
  // the music itself: the picture swells with the bass, and its lines are
  // thrown aside as an equaliser on its side, bass in the middle
  c = (c - res * 0.5) / (1.0 + 0.09 * bass) + res * 0.5;
  float row = floor(spot.y / 5.0) * 5.0;
  c.x += bands[int(min(31.0, abs(row / res.y * 2.0 - 1.0) * 32.0))] * 60.0 * sin(row / 31.0 + time * 1.6);
  c.y = mod(c.y + roll * res.y, res.y); // lost vertical hold
  // slices of uneven height torn sideways, wrapping round the edge
  float h = res.y / (5.0 + 9.0 * hash(ivec2(3, 0), seed));
  ivec2 slice = ivec2(int(c.y / h) * 3 + int(hash(ivec2(int(c.y / h), 0), seed) * 3.0 > mod(c.y, h) / h * 3.0), 7);
  if (hash(slice, seed + beatlet) < slip * 0.55 * near) c.x = mod(c.x + (hash(slice, seed + beatlet + 50) - 0.5) * res.x * 0.45 * slip, res.x);
  // a tape that does not track: every line a little off
  c.x += (hash(ivec2(0, int(c.y / 3.0)), frame) - 0.5) * noise * noise * 14.0;

  // holes, in long flat blocks, through to another way of being broken
  ivec2 hole = ivec2(spot / vec2(144.0, 36.0));
  if (rip > 0.0 && hash(hole / ivec2(1, 1 + int(hash(ivec2(hole.x, 5), seed) * 4.0)), seed + 31) < rip * near) act = other;

  vec3 col = look(act, c);

  // static: grain everywhere, and a few bands where there is nothing else
  col += (hash(ivec2(spot / 1.5), frame) - 0.5) * noise * 0.36;
  ivec2 band = ivec2(9, int(spot.y / (res.y / 34.0)));
  if (hash(band, seed + beatlet * 3) < noise * 0.13) {
    float s = hash(ivec2(spot.x / 4.0, spot.y / 2.0), frame);
    col = mix(col, vec3(s, s * 0.95, s) , 0.8);
  }
  color = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

  // null when the browser has no WebGL 2: the desktop then stays unbroken
  function create() {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true }); // a dropped frame shows the last one again
    if (!gl) return null;
    const prog = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code);
      gl.compileShader(s);
      gl.attachShader(prog, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn('hell:', gl.getShaderInfoLog(s));
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    const u = n => gl.getUniformLocation(prog, n);
    const INTS = ['other', 'tile', 'seed'], FLOATS = ['slip', 'rip', 'roll'];
    const U = Object.fromEntries(['src', 'prev', 'res', 'scale', 'time', 'zoom', 'beatlet', 'frame', 'base', 'grit', 'area', 'bass', 'bands', ...INTS, ...FLOATS].map(n => [n, u(n)]));
    const SILENT = new Float32Array(32);
    let shown = null, frame = 0;
    const tex = [0, 1].map(i => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    });
    gl.uniform1i(U.src, 0);
    gl.uniform1i(U.prev, 1);

    return {
      canvas,
      lost: () => gl.isContextLost(),
      free: () => { tex.forEach(t => gl.deleteTexture(t)); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
      // source: the finished desktop. The result is left in `canvas`
      paint(source, { scale, t, ...shot }) {
        // a slow shot drops frames: the last picture simply stays
        const tick = shot.seed + ':' + shot.act + ':' + Math.floor(shot.since / 1000 * shot.fps);
        if (shot.fps < 60 && tick === shown && source.width === canvas.width && source.height === canvas.height) return;
        shown = tick;
        const w = source.width, h = source.height;
        if (canvas.width !== w || canvas.height !== h || !this.sized) {
          canvas.width = w; canvas.height = h;
          this.sized = true;
          gl.viewport(0, 0, w, h);
          gl.activeTexture(gl.TEXTURE1);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, w, h, 0, gl.RGB, gl.UNSIGNED_BYTE, null);
        }
        gl.activeTexture(gl.TEXTURE0);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.uniform2f(U.res, w / scale, h / scale);
        gl.uniform1f(U.scale, scale);
        gl.uniform1f(U.time, t / 1000 * 2.5 % 3600); // everything small is in a hurry
        for (const n of INTS) gl.uniform1i(U[n], shot[n]);
        for (const n of FLOATS) gl.uniform1f(U[n], shot[n]);
        gl.uniform1i(U.base, shot.act);
        gl.uniform1f(U.grit, shot.noise);
        gl.uniform1f(U.bass, shot.bass || 0);
        gl.uniform1fv(U.bands, shot.bands || SILENT);
        gl.uniform4f(U.area, ...(shot.area || [0, 0, 0, 0]));
        gl.uniform1f(U.zoom, shot.held ? shot.zoom : shot.zoom * Math.exp(-shot.since / 110));
        gl.uniform1i(U.beatlet, shot.held ? shot.jolt : Math.floor(shot.since / (BEAT / 2)));
        gl.uniform1i(U.frame, frame = (frame + 1) % 100000);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        // keep this picture: mosh drags it along in the next one
        gl.activeTexture(gl.TEXTURE1);
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h);
      },
    };
  }

  return { ACTS, BEAT, HEAL, LENGTH, STILL, bright, edit, plan, glitch, burst, during, live, CUT_GAP, create };
})();

if (typeof module !== 'undefined') module.exports = Hell;
