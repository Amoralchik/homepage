'use strict';
/* Lets the backgrounds move to whatever the computer is playing.

   The sound comes from the browser's screen-sharing dialog ("Also share system
   audio"); the picture that comes with it is dropped at once. Nothing is
   recorded or sent anywhere: the sound is only measured, 32 levels at a time.

   One page holds the sound. In the extension that is music.html, a hidden
   offscreen page, so it outlives the tab it was started from; elsewhere it is
   the tab itself. The others ask it for levels over a BroadcastChannel, once
   per frame they draw, so nothing runs while no tab is showing. */
const Music = (function () {
  const BANDS = 32, LOW = 40, HIGH = 12000; // Hz, spaced evenly by ear
  const clamp = v => Math.max(0, Math.min(1, v));

  /* ---------- measuring (no DOM; tested) ---------- */

  // an analyser's byte spectrum → BANDS levels, 0..255
  function toBands(bins, sampleRate) {
    const out = new Uint8Array(BANDS), hz = sampleRate / 2 / bins.length;
    for (let i = 0; i < BANDS; i++) {
      const from = LOW * (HIGH / LOW) ** (i / BANDS), to = LOW * (HIGH / LOW) ** ((i + 1) / BANDS);
      const a = Math.min(bins.length - 1, Math.round(from / hz));
      const b = Math.min(bins.length, Math.max(a + 1, Math.round(to / hz)));
      let max = 0;
      for (let j = a; j < b; j++) max = Math.max(max, bins[j]);
      out[i] = max;
    }
    return out;
  }

  /* Levels made fit for drawing. They rise fast and fall slowly, so a beat
     swells and fades instead of blinking, and are scaled to the loudest recent
     moment, so quiet music moves things too. `kick` is true for the one step a
     beat lands on, never more than KICK_GAP allows: under three a second. */
  const RISE = 60, FALL = 260, KICK_GAP = 360; // ms
  function createLevels() {
    // the three loudest bands of a range: a kick drum fills only a few of the low ones
    const top3 = (a, b) => { const [x, y, z] = L.bands.slice(a, b).sort().reverse(); return (x + y + z) / 3; };
    let peak = 0.4, usual = 0, since = KICK_GAP;
    const L = {
      bands: new Float32Array(BANDS), bass: 0, high: 0, kick: false,
      step(raw, dt) { // raw: toBands(), or null for silence
        let top = 0;
        if (raw) for (const v of raw) top = Math.max(top, v / 255);
        peak = Math.max(top, 0.4, peak - dt / 20000);
        for (let i = 0; i < BANDS; i++) {
          const to = raw ? clamp(raw[i] / 255 / peak) ** 2 : 0, was = L.bands[i];
          const v = was + (to - was) * (1 - Math.exp(-dt / (to > was ? RISE : FALL)));
          L.bands[i] = v < 0.002 ? 0 : v;
        }
        L.bass = top3(0, 8); L.high = top3(20, BANDS);
        since += dt;
        L.kick = L.bass > 0.2 && L.bass > usual * 1.12 && since >= KICK_GAP;
        if (L.kick) since = 0;
        usual += (L.bass - usual) * (1 - Math.exp(-dt / 500));
        return L;
      },
      // the level at a place across the screen, 0..1: bass in the middle
      at(f) {
        const p = Math.min(1, Math.abs(f * 2 - 1)) * (BANDS - 1), i = Math.floor(p);
        return L.bands[i] + ((L.bands[i + 1] ?? L.bands[i]) - L.bands[i]) * (p - i);
      },
    };
    return L;
  }

  /* ---------- holding the sound ---------- */

  const channel = () => new BroadcastChannel('home:music');

  // tell(state): { on: true } or { on: false, why: '' | 'cancelled' | 'silent' | 'failed' }
  function createHolder(tell) {
    let stream = null, audio = null, analyser = null, bins = null, asking = false;
    function stop(why = '') {
      if (stream) for (const t of stream.getTracks()) t.stop();
      if (audio) audio.close();
      stream = audio = analyser = null;
      tell({ on: false, why });
    }
    return {
      get on() { return !!analyser; },
      stop,
      async start() {
        if (asking) return;
        if (analyser) { tell({ on: true }); return; }
        asking = true;
        try {
          stream = await navigator.mediaDevices.getDisplayMedia({
            video: { displaySurface: 'monitor' }, // sound alone can't be asked for
            audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
            systemAudio: 'include', monitorTypeSurfaces: 'include',
          });
          for (const t of stream.getVideoTracks()) { t.stop(); stream.removeTrack(t); }
          const [track] = stream.getAudioTracks();
          if (!track) { stop('silent'); return; }
          track.addEventListener('ended', () => stop()); // "Stop sharing"
          audio = new AudioContext();
          analyser = audio.createAnalyser(); // goes nowhere: played again it would echo
          analyser.fftSize = 4096;
          analyser.smoothingTimeConstant = 0.3;
          analyser.minDecibels = -85;
          analyser.maxDecibels = -20;
          audio.createMediaStreamSource(stream).connect(analyser);
          bins = new Uint8Array(analyser.frequencyBinCount);
          tell({ on: true });
        } catch (e) {
          stop(e.name === 'NotAllowedError' || e.name === 'AbortError' ? 'cancelled' : 'failed');
        } finally { asking = false; }
      },
      read() {
        if (!analyser) return null;
        analyser.getByteFrequencyData(bins);
        return toBands(bins, audio.sampleRate);
      },
    };
  }

  // answer the other pages
  function serve(holder, chan, data) {
    if (data.ask && holder.on) chan.postMessage({ bands: holder.read() });
    if (data.hello && holder.on) chan.postMessage({ on: true });
    if (data.stop && holder.on) holder.stop();
  }

  // music.html: opened to hold the sound, closes itself when there is none
  function holdOffscreen() {
    const chan = channel();
    const holder = createHolder(state => {
      chan.postMessage(state);
      if (!state.on) window.close();
    });
    chan.onmessage = e => {
      if (e.data.start) holder.start();
      else serve(holder, chan, e.data);
    };
  }

  /* ---------- a page that listens ---------- */

  function connect(onState) {
    const chan = channel(), levels = createLevels();
    const offscreen = typeof chrome !== 'undefined' && chrome.offscreen;
    let on = false, raw = null, unheard = 0; // unheard: ms drawn since the last answer
    const set = state => {
      on = state.on;
      if (!on) raw = null;
      onState(state);
    };
    const holder = createHolder(state => { chan.postMessage(state); set(state); });
    chan.onmessage = ({ data }) => {
      if (data.bands) {
        raw = data.bands; unheard = 0;
        if (!on) set({ on: true });
      } else if ('on' in data) { unheard = 0; set(data); }
      else serve(holder, chan, data);
    };
    addEventListener('pagehide', () => { if (holder.on) holder.stop(); });
    chan.postMessage({ hello: true });
    return {
      levels,
      get on() { return on; },
      async start() {
        if (!offscreen) return holder.start();
        try {
          if (!await offscreen.hasDocument()) {
            await offscreen.createDocument({
              url: 'music.html', reasons: ['DISPLAY_MEDIA'],
              justification: 'Measures the sound the computer plays so the background can move to it',
            });
          }
          chan.postMessage({ start: true });
        } catch (e) { set({ on: false, why: 'failed' }); }
      },
      stop() { if (holder.on) holder.stop(); else chan.postMessage({ stop: true }); },
      // once per drawn frame
      step(dt) {
        if (holder.on) raw = holder.read();
        else if (on) {
          unheard += dt;
          if (unheard > 2000) set({ on: false, why: '' }); // the page that held it is gone
          else chan.postMessage({ ask: true });
        }
        return levels.step(raw, dt);
      },
    };
  }

  return { BANDS, KICK_GAP, toBands, createLevels, holdOffscreen, connect };
})();

if (typeof module !== 'undefined') module.exports = Music;
else if (document.documentElement.dataset.holds === 'music') Music.holdOffscreen();
