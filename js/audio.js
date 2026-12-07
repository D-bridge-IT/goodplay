// Audio v5: layered procedural SFX engine ("rich and alive") + public-domain classical music (js/music.js).
// Snd.sfx(name, opts|number) · Snd.music(themeId) · Snd.setMusic(on) · Snd.setVolume(v) · Snd.duck(on) · Snd.preload()
// Snd.demo([names]) · Snd.render(name, opts, sec) → Promise<AudioBuffer> (OfflineAudioContext) · Snd.events · Snd.key()
//
// Every event is synthesized with Web Audio: FM and additive voices, filtered noise, pitch envelopes, sub thumps,
// sparkles, stereo pan, a reverb send and per-event variation. Melodic events are tuned to a pentatonic scale in the
// key of the music that is playing. A voice limiter and a compressor keep the mix clean. A few good Kenney CC0
// samples (footsteps, impacts) are layered in where a recording beats synthesis.
(function () {
  'use strict';
  const BASE = 'assets/';
  let ctx = null, master, comp, live = null;
  let unlocked = false, pendingTheme = null, lastTheme = null, ducked = false;
  const S = () => window.State ? State.data : { sound: true, music: true, volume: 0.7 };
  const vol = () => { const v = S().volume; return typeof v === 'number' ? v : 0.7; };

  /* ---------- music key: the pentatonic tonic (pitch class) of each piece ---------- */
  // Minor pieces use the relative major pentatonic (same notes as the minor pentatonic).
  const PIECE_KEY = { bach: 0, mozart: 0, satie: 2, canon: 2, elise: 0, traumerei: 5, chopin: 7, clair: 1 };
  let tonic = 2; // satie (hub) by default
  const PENTA = [0, 2, 4, 7, 9];
  const norm = pc => (pc > 6 ? pc - 12 : pc); // keep the register centred around C
  // Pentatonic degree → frequency. deg 0 = tonic in octave 5 (≈ C5), oct shifts by octaves.
  function P(deg, oct) {
    deg = Math.round(deg); const o = Math.floor(deg / 5) + (oct || 0); const d = ((deg % 5) + 5) % 5;
    const midi = 72 + norm(tonic) + PENTA[d] + 12 * o;
    return 440 * Math.pow(2, (midi - 69) / 12);
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const cents = c => Math.pow(2, c / 1200);

  /* ---------- samples worth keeping (Kenney CC0 impact pack) ---------- */
  const SAMPLES = {
    step: ['im_footstep_concrete_000', 'im_footstep_wood_000', 'im_footstep_grass_000'],
    grass: ['im_footstep_grass_000', 'im_footstep_grass_001', 'im_footstep_grass_002'],
    punch: ['im_impact_punch_medium_000', 'im_impact_punch_medium_001'],
    punchHeavy: ['im_impact_punch_heavy_000'],
    plank: ['im_impact_plank_medium_000', 'im_impact_plank_medium_001'],
    mining: ['im_impact_mining_000'],
    plate: ['im_impact_plate_heavy_000'],
    glassL: ['im_impact_glass_light_000', 'im_impact_glass_light_001'],
    glassH: ['im_impact_glass_heavy_000'],
    metal: ['im_impact_metal_light_000', 'im_impact_generic_light_000']
  };
  const buffers = {}, loading = {};
  function load(name) {
    if (buffers[name] || loading[name] || !ctx) return;
    loading[name] = fetch(`${BASE}sfx/${name}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
      .then(ab => ctx.decodeAudioData(ab)).then(b => { buffers[name] = b; }).catch(() => { }).finally(() => { delete loading[name]; });
  }
  function preload() { if (!ensure()) return; Object.values(SAMPLES).forEach(l => l.forEach(load)); }

  function impulse(ac, sec, decay) {
    const len = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) { const x = i / len; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - x, decay) * (i < 90 ? i / 90 : 1); }
    }
    return b;
  }

  /* =====================================================================================
     Engine: one per AudioContext (live or offline). Voices → pan → dry bus + reverb send
     → compressor → output trim. fire(name, opts, t) schedules an event.
     ===================================================================================== */
  function makeEngine(ac) {
    const out = ac.createGain(); out.gain.value = 1;
    const pre = ac.createGain(); pre.gain.value = 1.3; // make-up gain into the soft clipper
    const cmp = ac.createDynamicsCompressor();
    cmp.threshold.value = -16; cmp.knee.value = 10; cmp.ratio.value = 10; cmp.attack.value = 0.002; cmp.release.value = 0.16;
    const shaper = ac.createWaveShaper(); // soft clip as the very last safety net
    // tanh soft clip scaled so the output can never exceed CEIL (the tests require peak < 0.9)
    const CEIL = 0.88, curve = new Float32Array(2048); for (let i = 0; i < 2048; i++) { const x = (i / 1023.5 - 1) * 2; curve[i] = CEIL * Math.tanh(x * 0.9) / Math.tanh(1.8); }
    shaper.curve = curve;
    const bus = ac.createGain(); bus.gain.value = 0.9;
    const verbIn = ac.createGain(); verbIn.gain.value = 1;
    const verb = ac.createConvolver(); verb.normalize = true; verb.buffer = impulse(ac, 1.9, 3.4);
    const verbHP = ac.createBiquadFilter(); verbHP.type = 'highpass'; verbHP.frequency.value = 260;
    const verbOut = ac.createGain(); verbOut.gain.value = 0.42;
    bus.connect(cmp); verbIn.connect(verbHP); verbHP.connect(verb); verb.connect(verbOut); verbOut.connect(cmp);
    cmp.connect(pre); pre.connect(shaper); shaper.connect(out);

    let nb = null;
    const noiseBuf = () => { if (nb) return nb; const len = ac.sampleRate * 2, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; return (nb = b); };

    /* --- voice limiting: main voices (MAX) and minor voices (sparkles, coin pings: MAX_MINOR) are limited
       separately; when a pool is full its oldest voice is faded out, so ornaments never kill a fanfare --- */
    const MAX = 14, MAX_MINOR = 24, voices = [], minors = [], lastFire = {};
    function voice(t, o) {
      const g = ac.createGain(); g.gain.value = o.gain == null ? 1 : o.gain;
      let node = g;
      if (o.pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); g.connect(p); node = p; }
      node.connect(bus);
      const send = o.send == null ? 0.25 : o.send;
      if (send > 0) { const s = ac.createGain(); s.gain.value = send; node.connect(s); s.connect(verbIn); }
      const now = ac.currentTime, pool = o.minor ? minors : voices, cap = o.minor ? MAX_MINOR : MAX;
      for (let i = pool.length - 1; i >= 0; i--) if (pool[i].end < now) pool.splice(i, 1);
      while (pool.length >= cap) { const v = pool.shift(); try { const at = Math.max(now, v.t); v.g.gain.cancelScheduledValues(at); v.g.gain.setTargetAtTime(0, at, 0.015); } catch (e) { } }
      pool.push({ g, t, end: t + (o.len || 1.5) });
      return g;
    }

    /* --- primitives (all take a destination node and a start time) --- */
    function envGain(dst, t, a, peak, d, hold) {
      const e = ac.createGain(); const g = e.gain;
      g.setValueAtTime(0.0001, t); g.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
      if (hold) g.setValueAtTime(peak, t + a + hold);
      g.exponentialRampToValueAtTime(0.0001, t + a + (hold || 0) + d);
      e.connect(dst); return e;
    }
    // Plain oscillator with pitch envelope.
    function tone(dst, t, o) {
      const a = o.a == null ? 0.004 : o.a, d = o.d == null ? 0.2 : o.d, hold = o.hold || 0;
      const os = ac.createOscillator(); os.type = o.type || 'sine';
      os.frequency.setValueAtTime(Math.min(o.f, 16000), t);
      if (o.f2) os.frequency.exponentialRampToValueAtTime(Math.min(16000, Math.max(20, o.f2)), t + (o.glide || (a + d)));
      if (o.detune) os.detune.value = o.detune;
      let src = os;
      if (o.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(Math.min(o.lp, 16000), t); if (o.lp2) f.frequency.exponentialRampToValueAtTime(Math.min(o.lp2, 16000), t + a + hold + d); f.Q.value = o.q || 0.8; os.connect(f); src = f; }
      if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o.vib; lg.gain.value = o.vibDepth || 6; l.connect(lg); lg.connect(os.detune); l.start(t); l.stop(t + a + hold + d + 0.05); }
      src.connect(envGain(dst, t, a, o.g == null ? 0.3 : o.g, d, hold));
      os.start(t); os.stop(t + a + hold + d + 0.05);
      return os;
    }
    // Two-operator FM (bells, glass, coins, plucks). index decays to give the metallic attack.
    function fm(dst, t, o) {
      const a = o.a == null ? 0.002 : o.a, d = o.d == null ? 0.5 : o.d, f = o.f, ratio = o.ratio || 2;
      const car = ac.createOscillator(), mod = ac.createOscillator(), mg = ac.createGain();
      car.frequency.setValueAtTime(Math.min(f, 16000), t); mod.frequency.setValueAtTime(Math.min(f * ratio, 16000), t);
      if (o.f2) { car.frequency.exponentialRampToValueAtTime(Math.min(o.f2, 16000), t + (o.glide || d)); mod.frequency.exponentialRampToValueAtTime(Math.min(o.f2 * ratio, 16000), t + (o.glide || d)); }
      const idx = (o.index == null ? 2 : o.index) * f * ratio;
      mg.gain.setValueAtTime(idx, t); mg.gain.exponentialRampToValueAtTime(Math.max(1, idx * (o.indexEnd == null ? 0.05 : o.indexEnd)), t + (o.idecay || d * 0.6));
      mod.connect(mg); mg.connect(car.frequency);
      car.connect(envGain(dst, t, a, o.g == null ? 0.25 : o.g, d));
      car.start(t); mod.start(t); car.stop(t + a + d + 0.05); mod.stop(t + a + d + 0.05);
    }
    // Additive partials: [[ratio, amp], …]
    function add(dst, t, o) {
      const a = o.a == null ? 0.004 : o.a, d = o.d == null ? 0.6 : o.d;
      const e = envGain(dst, t, a, o.g == null ? 0.2 : o.g, d, o.hold);
      (o.partials || [[1, 1], [2, .5], [3, .25], [4.2, .12]]).forEach(([r, amp], i) => {
        const os = ac.createOscillator(), pg = ac.createGain(); os.frequency.value = Math.min(o.f * r, 16000); os.detune.value = (i % 2 ? 1 : -1) * (o.spread || 4);
        pg.gain.setValueAtTime(amp, t); pg.gain.exponentialRampToValueAtTime(Math.max(0.0001, amp * 0.02), t + a + (o.hold || 0) + d * (1 - i * 0.12 > 0.3 ? 1 - i * 0.12 : 0.3));
        os.connect(pg); pg.connect(e); os.start(t); os.stop(t + a + (o.hold || 0) + d + 0.05);
      });
    }
    // Filtered noise with optional filter sweep.
    function noise(dst, t, o) {
      const a = o.a == null ? 0.002 : o.a, d = o.d == null ? 0.2 : o.d, hold = o.hold || 0;
      const src = ac.createBufferSource(); src.buffer = noiseBuf(); src.loop = true;
      src.playbackRate.value = o.rate || 1;
      const f = ac.createBiquadFilter(); f.type = o.type || 'bandpass'; f.Q.value = o.q == null ? 1 : o.q;
      f.frequency.setValueAtTime(Math.min(o.f || 1200, 16000), t);
      if (o.f2) f.frequency.exponentialRampToValueAtTime(Math.min(o.f2, 16000), t + (o.glide || (a + hold + d)));
      src.connect(f); f.connect(envGain(dst, t, a, o.g == null ? 0.3 : o.g, d, hold));
      src.start(t, Math.random() * 1.5); src.stop(t + a + hold + d + 0.05);
      return f;
    }
    // Sub thump: sine with a fast downward pitch envelope plus a click transient.
    function sub(dst, t, o) {
      o = o || {};
      tone(dst, t, { f: o.f || 130, f2: o.f2 || 40, glide: (o.d || 0.3) * 0.6, a: 0.003, d: o.d || 0.3, g: o.g == null ? 0.6 : o.g });
      if (o.click !== false) noise(dst, t, { type: 'lowpass', f: 2600, d: 0.02, g: (o.g || 0.6) * 0.35 });
    }
    // Sparkles: tiny high FM pings scattered in time and stereo.
    function sparkle(t, o) {
      o = o || {}; const n = o.n || 6, spread = o.spread || 0.35, base = o.deg == null ? 7 : o.deg;
      for (let i = 0; i < n; i++) {
        const tt = t + Math.random() * spread;
        const v = voice(tt, { pan: rnd(-0.8, 0.8), send: 0.55, gain: (o.g || 0.07) * rnd(0.6, 1), len: 0.5, minor: true });
        fm(v, tt, { f: P(base + Math.floor(rnd(0, 6)), 1), ratio: 3.01, index: 1.2, d: rnd(0.12, 0.3), g: 1 });
      }
    }
    function samp(dst, t, list, o) {
      o = o || {}; const name = pick(list), buf = buffers[name];
      if (!buf) return false;
      const s = ac.createBufferSource(); s.buffer = buf; s.playbackRate.value = (o.rate || 1) * rnd(0.94, 1.06);
      const g = ac.createGain(); g.gain.value = o.g == null ? 0.8 : o.g; s.connect(g); g.connect(dst); s.start(t);
      return true;
    }
    const V = (t, o) => voice(t, o || {});

    /* =============================== event designs =============================== */
    const n1 = o => (o && (o.combo || o.step || o.n || o.i || o.level)) || 1;
    const E = {};

    /* ---- UI ---- */
    E.ui_tap = (t, o) => { const v = V(t, { pan: o.pan, send: 0.12, gain: 0.55, len: 0.2 });
      fm(v, t, { f: P(pick([3, 4]), 1) * cents(rnd(-12, 12)), ratio: 2, index: 0.9, d: 0.07, g: 0.35 });
      noise(v, t, { type: 'highpass', f: 4200, d: 0.012, g: 0.18 }); };
    E.ui_open = (t, o) => { const v = V(t, { pan: o.pan, send: 0.3, gain: 0.5, len: 0.6 });
      noise(v, t, { f: 500, f2: 2600, q: 1.4, a: 0.05, d: 0.18, g: 0.16 });
      fm(v, t + 0.03, { f: P(0), ratio: 2, index: 0.8, d: 0.18, g: 0.28 }); fm(v, t + 0.1, { f: P(2), ratio: 2, index: 0.8, d: 0.3, g: 0.3 }); };
    E.ui_close = (t, o) => { const v = V(t, { pan: o.pan, send: 0.25, gain: 0.5, len: 0.5 });
      noise(v, t, { f: 2400, f2: 500, q: 1.4, a: 0.02, d: 0.16, g: 0.14 });
      fm(v, t + 0.02, { f: P(2), ratio: 2, index: 0.7, d: 0.12, g: 0.26 }); fm(v, t + 0.09, { f: P(0), ratio: 2, index: 0.7, d: 0.22, g: 0.24 }); };
    E.ui_toggle = (t, o) => { const v = V(t, { pan: o.pan, send: 0.1, gain: 0.5, len: 0.2 });
      noise(v, t, { f: 3000, q: 4, d: 0.018, g: 0.3 }); tone(v, t + 0.012, { type: 'triangle', f: P(3, 1), d: 0.06, g: 0.22 }); };
    E.ui_error = (t, o) => { const v = V(t, { pan: o.pan, send: 0.15, gain: 0.5, len: 0.5 });
      [0, 0.13].forEach((dt, i) => { tone(v, t + dt, { type: 'sawtooth', f: 220 / (i ? 1.06 : 1), f2: 200 / (i ? 1.06 : 1), d: 0.12, g: 0.18, lp: 900, lp2: 400 }); tone(v, t + dt, { type: 'sine', f: 110 / (i ? 1.06 : 1), d: 0.12, g: 0.25 }); }); };
    E.ui_back = (t, o) => { const v = V(t, { pan: o.pan, send: 0.18, gain: 0.5, len: 0.3 });
      tone(v, t, { f: P(3), f2: P(0, -1), glide: 0.12, d: 0.14, g: 0.25, type: 'triangle' }); noise(v, t, { f: 1600, f2: 600, d: 0.1, g: 0.08 }); };
    E.ok = (t, o) => { const v = V(t, { pan: o.pan, send: 0.3, gain: 0.5, len: 0.6 });
      fm(v, t, { f: P(2), ratio: 3, index: 1, d: 0.2, g: 0.28 }); fm(v, t + 0.08, { f: P(4), ratio: 3, index: 1, d: 0.35, g: 0.3 }); };
    E.question = (t, o) => { const v = V(t, { pan: o.pan, send: 0.3, gain: 0.5, len: 0.6 });
      tone(v, t, { type: 'triangle', f: P(1), d: 0.1, g: 0.25 }); tone(v, t + 0.12, { type: 'triangle', f: P(3), f2: P(4), glide: 0.15, d: 0.25, g: 0.25 }); };

    /* ---- pieces ---- */
    E.swap = (t, o) => { const v = V(t, { pan: o.pan, send: 0.2, gain: 0.55, len: 0.4 });
      noise(v, t, { f: 600 * rnd(0.9, 1.1), f2: 2200, q: 1.2, a: 0.03, d: 0.1, g: 0.2 });
      tone(v, t, { f: P(1) * 0.5, f2: P(3) * 0.5, glide: 0.1, d: 0.1, g: 0.18, type: 'triangle' }); };
    E.swap_fail = (t, o) => { const v = V(t, { pan: o.pan, send: 0.15, gain: 0.55, len: 0.5 });
      const os = tone(v, t, { type: 'triangle', f: 330, d: 0.28, g: 0.24 });
      os.frequency.setValueAtTime(330, t); os.frequency.linearRampToValueAtTime(400, t + 0.07); os.frequency.linearRampToValueAtTime(300, t + 0.16); os.frequency.linearRampToValueAtTime(330, t + 0.26);
      tone(v, t + 0.02, { f: 120, f2: 90, d: 0.15, g: 0.2 }); };
    E.land = (t, o) => { const v = V(t, { pan: o.pan, send: 0.1, gain: 0.55 * (o.g || 1), len: 0.3 });
      sub(v, t, { f: 170 * rnd(0.9, 1.1), f2: 60, d: 0.12, g: 0.5 }); noise(v, t, { type: 'lowpass', f: 900, d: 0.05, g: 0.2 }); };
    E.select = (t, o) => { const v = V(t, { pan: o.pan, send: 0.3, gain: 0.5, len: 0.4 });
      fm(v, t, { f: P(3, 1) * cents(rnd(-8, 8)), ratio: 3.01, index: 1.4, d: 0.18, g: 0.28 }); tone(v, t, { f: P(3), d: 0.08, g: 0.12, type: 'triangle' }); };
    E.deselect = (t, o) => { const v = V(t, { pan: o.pan, send: 0.2, gain: 0.45, len: 0.3 });
      fm(v, t, { f: P(1), ratio: 2, index: 0.8, d: 0.12, g: 0.24 }); };
    E.pickup = (t, o) => { const v = V(t, { pan: o.pan, send: 0.2, gain: 0.5, len: 0.3 });
      tone(v, t, { f: P(0), f2: P(2, 1), glide: 0.08, d: 0.1, g: 0.22, type: 'triangle' }); noise(v, t, { type: 'highpass', f: 3000, d: 0.015, g: 0.12 }); };
    E.drop = (t, o) => { const v = V(t, { pan: o.pan, send: 0.15, gain: 0.55, len: 0.4 });
      tone(v, t, { f: P(2), f2: P(0, -1), glide: 0.08, d: 0.1, g: 0.2, type: 'triangle' }); sub(v, t + 0.06, { f: 150, f2: 55, d: 0.12, g: 0.4 }); };

    /* ---- matches ---- */
    // match: opts.combo 1..10 walks up the pentatonic scale; from combo 3 on a quick rising arpeggio is added.
    E.match = (t, o) => { const c = clamp(n1(o), 1, 10); const v = V(t, { pan: o.pan == null ? rnd(-0.2, 0.2) : o.pan, send: 0.25 + c * 0.03, gain: 0.5, len: 1 });
      const d0 = c - 1;
      fm(v, t, { f: P(d0), ratio: 3.5, index: 1.6, d: 0.38, g: 0.26 });
      fm(v, t + 0.012, { f: P(d0 + 2), ratio: 2, index: 0.8, d: 0.3, g: 0.16 });
      tone(v, t, { f: P(d0, -1), d: 0.18, g: 0.16, type: 'triangle' });
      noise(v, t, { type: 'highpass', f: 6000, d: 0.08, g: 0.06 });
      if (c >= 3) for (let i = 0; i < Math.min(c, 6); i++) fm(v, t + 0.05 + i * 0.045, { f: P(d0 + 3 + i, 0), ratio: 3.01, index: 1, d: 0.16, g: 0.11 + i * 0.008 });
      if (c >= 5) sparkle(t + 0.1, { n: c, deg: d0 + 5, g: 0.05 }); };
    E.cascade = (t, o) => { const s = clamp(n1(o), 1, 12); const v = V(t, { pan: rnd(-0.4, 0.4), send: 0.35, gain: 0.45, len: 0.8 });
      [0, 2, 4].forEach((k, i) => fm(v, t + i * 0.04, { f: P(s + k), ratio: 3.01, index: 1.2, d: 0.22, g: 0.18 - i * 0.03 }));
      tone(v, t, { f: P(s, -1), d: 0.12, g: 0.1, type: 'triangle' }); };
    E.clear_line = (t, o) => { const v = V(t, { pan: 0, send: 0.4, gain: 0.5, len: 1 });
      noise(v, t, { type: 'highpass', f: 700, f2: 7000, q: 0.7, a: 0.05, d: 0.35, g: 0.16 });
      for (let i = 0; i < 6; i++) { const vv = V(t + i * 0.04, { pan: -0.7 + i * 0.28, send: 0.4, gain: 0.45, len: 0.5 }); fm(vv, t + i * 0.04, { f: P(i + 2), ratio: 3.01, index: 1.1, d: 0.2, g: 0.2 }); }
      sub(v, t, { f: 120, f2: 50, d: 0.2, g: 0.3 }); };

    /* ---- specials ---- */
    E.special_create = (t, o) => { const v = V(t, { pan: o.pan, send: 0.6, gain: 0.5, len: 1.4 });
      // shimmering pad: three pentatonic voices with tremolo + a rising airy swell + sparkles
      const trem = ac.createOscillator(), tg = ac.createGain(), pad = ac.createGain(); trem.frequency.value = 11; tg.gain.value = 0.35; pad.gain.value = 0.65;
      trem.connect(tg); tg.connect(pad.gain); pad.connect(v); trem.start(t); trem.stop(t + 1);
      [0, 2, 4].forEach((k, i) => add(pad, t + i * 0.03, { f: P(k, 1), a: 0.08, d: 0.75, g: 0.13, partials: [[1, 1], [2, .35], [3, .15]], spread: 7 }));
      noise(v, t, { type: 'bandpass', f: 1500, f2: 9000, q: 2.5, a: 0.25, d: 0.3, g: 0.12 });
      tone(v, t, { f: P(0, -1), f2: P(0), glide: 0.3, d: 0.35, g: 0.12, type: 'triangle' });
      sparkle(t + 0.12, { n: 9, deg: 5, spread: 0.55, g: 0.06 }); };
    E.special_blast = (t, o) => { const v = V(t, { pan: o.pan, send: 0.4, gain: 0.6, len: 1.2 });
      sub(v, t, { f: 140, f2: 38, d: 0.45, g: 0.6 });
      noise(v, t, { type: 'bandpass', f: 2200, f2: 300, q: 0.7, d: 0.45, g: 0.3 });
      fm(v, t, { f: P(4, 1), f2: P(0, -1), glide: 0.25, ratio: 1.5, index: 3, d: 0.3, g: 0.14 });
      sparkle(t + 0.08, { n: 5, deg: 5, g: 0.05 }); };
    // bomb: deep boom + glass shards
    E.bomb = (t, o) => { const v = V(t, { pan: o.pan, send: 0.5, gain: 0.75, len: 2.2 });
      sub(v, t, { f: 95, f2: 28, d: 1.0, g: 0.85 });
      tone(v, t, { f: 60, f2: 35, d: 0.7, g: 0.35, type: 'triangle' });
      noise(v, t, { type: 'lowpass', f: 1800, f2: 70, q: 0.6, a: 0.004, d: 1.1, g: 0.5 });
      noise(v, t, { type: 'bandpass', f: 900, f2: 200, q: 0.9, d: 0.3, g: 0.25 });
      // glass: inharmonic FM shards, scattered
      for (let i = 0; i < 9; i++) { const tt = t + 0.04 + Math.random() * 0.32; const vv = V(tt, { pan: rnd(-0.9, 0.9), send: 0.6, gain: 0.5, len: 0.6, minor: true });
        fm(vv, tt, { f: rnd(2400, 5200), ratio: pick([2.76, 3.13, 5.4]), index: 1.4, d: rnd(0.08, 0.3), g: rnd(0.04, 0.09) }); }
      noise(v, t + 0.03, { type: 'highpass', f: 5000, d: 0.35, g: 0.1 });
      samp(v, t + 0.02, SAMPLES.glassH, { g: 0.25, rate: 0.9 }); };
    E.rainbow = (t, o) => { for (let i = 0; i < 10; i++) { const tt = t + i * 0.055, vv = V(tt, { pan: -0.9 + i * 0.2, send: 0.55, gain: 0.5, len: 0.7 });
        fm(vv, tt, { f: P(i), ratio: 3.01, index: 1.3, d: 0.4, g: 0.17 }); }
      const v = V(t, { send: 0.6, gain: 0.5, len: 1.6 });
      [0, 2, 4].forEach(k => add(v, t + 0.45, { f: P(k, 1), a: 0.05, d: 0.9, g: 0.09, partials: [[1, 1], [2, .4], [4, .1]] }));
      noise(v, t, { type: 'bandpass', f: 1000, f2: 8000, q: 3, a: 0.4, d: 0.4, g: 0.08 });
      sparkle(t + 0.5, { n: 10, deg: 7, spread: 0.6, g: 0.05 }); };
    E.lightning = (t, o) => { const v = V(t, { pan: o.pan, send: 0.45, gain: 0.6, len: 1.6 });
      const f = noise(v, t, { type: 'highpass', f: 2500, q: 0.7, d: 0.45, g: 0.35 });
      // crackle: chop the noise with random gain steps
      const chop = ac.createGain(); f.disconnect(); f.connect(chop); chop.connect(envGain(v, t, 0.002, 0.5, 0.45));
      for (let k = 0, tt = t; k < 26; k++) { chop.gain.setValueAtTime(Math.random() < 0.55 ? rnd(0.4, 1) : 0, tt); tt += rnd(0.008, 0.025); }
      tone(v, t, { type: 'sawtooth', f: 2400, f2: 90, glide: 0.25, d: 0.3, g: 0.12, lp: 5000, lp2: 600 });
      noise(v, t + 0.08, { type: 'lowpass', f: 400, f2: 60, d: 1.0, g: 0.35 });
      sub(v, t + 0.06, { f: 80, f2: 30, d: 0.6, g: 0.4, click: false }); };
    E.shock = (t, o) => { const v = V(t, { pan: o.pan, send: 0.4, gain: 0.6, len: 1 });
      fm(v, t, { f: 90, ratio: 1.41, index: 9, idecay: 0.12, d: 0.45, g: 0.35 });
      noise(v, t, { type: 'lowpass', f: 3000, f2: 150, q: 1.5, d: 0.5, g: 0.35 });
      sub(v, t, { f: 110, f2: 35, d: 0.4, g: 0.45 }); };

    /* ---- rewards ---- */
    E.coin = (t, o) => { const s = o && (o.step || o.n) ? clamp(n1(o), 1, 12) - 1 : 0; const v = V(t, { pan: o.pan, send: 0.3, gain: 0.48 * (o.g || 1), len: 0.6 });
      const a = P(3 + s, 1) * cents(rnd(-6, 6)), b = P(5 + s, 1) * cents(rnd(-6, 6));
      fm(v, t, { f: a, ratio: 2, index: 0.7, d: 0.07, g: 0.22 });
      fm(v, t + 0.065, { f: b, ratio: 3.01, index: 1.2, d: 0.32, g: 0.26 });
      tone(v, t + 0.065, { type: 'square', f: b, d: 0.08, g: 0.04, lp: 6000 }); };
    // coins: a shower of coin pings rising and spreading
    E.coins = (t, o) => { const n = clamp(o && o.n ? o.n : 12, 4, 20);
      for (let i = 0; i < n; i++) { const tt = t + i * rnd(0.035, 0.06), vv = V(tt, { pan: rnd(-0.85, 0.85), send: 0.35, gain: 0.42 * (1 - i / (n * 1.6)), len: 0.4, minor: true });
        const f = P(3 + Math.floor(i / 3) + pick([0, 2]), 1) * cents(rnd(-10, 10));
        fm(vv, tt, { f, ratio: 3.01, index: 1.1, d: rnd(0.12, 0.24), g: 0.22 }); }
      sparkle(t + 0.2, { n: 6, deg: 8, spread: 0.5, g: 0.05 }); };
    // star: opts.i 1..3 — three ascending chimes
    E.star = (t, o) => { const i = clamp(o && o.i ? o.i : 1, 1, 3); const v = V(t, { pan: (i - 2) * 0.35, send: 0.55, gain: 0.55, len: 1.4 });
      const deg = [0, 2, 4][i - 1];
      fm(v, t, { f: P(deg, 1), ratio: 3.5, index: 1.8, d: 0.9, g: 0.24 });
      fm(v, t, { f: P(deg), ratio: 2, index: 0.6, d: 0.6, g: 0.14 });
      add(v, t, { f: P(deg, 1), a: 0.003, d: 0.7, g: 0.08, partials: [[1, 1], [2.76, .4], [5.4, .2]] });
      sub(v, t, { f: 180, f2: 70, d: 0.14, g: 0.2 });
      sparkle(t + 0.05, { n: 3 + i * 2, deg: deg + 5, g: 0.05 });
      if (i === 3) [0, 2, 4].forEach(k => add(v, t + 0.12, { f: P(k, 1), a: 0.05, d: 0.9, g: 0.06, partials: [[1, 1], [2, .3]] })); };
    E.gem = (t, o) => { const v = V(t, { pan: o.pan, send: 0.55, gain: 0.5, len: 1 });
      const f = P(pick([2, 3, 4]), 1) * cents(rnd(-5, 5));
      fm(v, t, { f, ratio: 3.01, index: 2.2, d: 0.55, g: 0.2 }); fm(v, t, { f: f * 1.5, ratio: 4.01, index: 1, d: 0.4, g: 0.1 });
      add(v, t, { f: f * 2, d: 0.35, g: 0.05, partials: [[1, 1], [2.32, .5], [4.25, .3]] }); sparkle(t + 0.04, { n: 4, g: 0.05 }); };
    E.levelup = (t, o) => { for (let i = 0; i < 6; i++) { const tt = t + i * 0.07, vv = V(tt, { pan: -0.5 + i * 0.2, send: 0.45, gain: 0.5, len: 0.6 });
        fm(vv, tt, { f: P(i), ratio: 2, index: 1.1, d: 0.25, g: 0.2 }); tone(vv, tt, { type: 'triangle', f: P(i, -1), d: 0.12, g: 0.1 }); }
      const v = V(t + 0.42, { send: 0.55, gain: 0.5, len: 1.6 });
      [0, 2, 4, 5].forEach(k => add(v, t + 0.42, { f: P(k, k > 4 ? 0 : 0), a: 0.02, d: 1.0, g: 0.07, partials: [[1, 1], [2, .4], [3, .2]], spread: 6 }));
      sparkle(t + 0.45, { n: 8, deg: 6, spread: 0.6, g: 0.05 }); };
    E.unlock = (t, o) => { const v = V(t, { pan: o.pan, send: 0.4, gain: 0.5, len: 1 });
      noise(v, t, { f: 2500, q: 5, d: 0.02, g: 0.3 }); noise(v, t + 0.07, { f: 1800, q: 5, d: 0.025, g: 0.3 });
      tone(v, t + 0.07, { f: 300, f2: 180, d: 0.06, g: 0.2 });
      fm(v, t + 0.14, { f: P(2), ratio: 3, index: 1, d: 0.3, g: 0.22 }); fm(v, t + 0.22, { f: P(5), ratio: 3, index: 1.2, d: 0.5, g: 0.24 });
      sparkle(t + 0.25, { n: 4, g: 0.05 }); };

    /* ---- moments ---- */
    // combo_voice: a cheerful synthesized "whoa" — saw chord through two moving vowel formants (o → a).
    E.combo_voice = (t, o) => { const lv = clamp(n1(o), 1, 4); const dur = 0.55 + lv * 0.12;
      const v = V(t, { send: 0.45, gain: 0.4, len: dur + 0.8 });
      const vox = ac.createGain(); vox.gain.setValueAtTime(0.0001, t); vox.gain.exponentialRampToValueAtTime(0.5, t + 0.12); vox.gain.setValueAtTime(0.5, t + dur * 0.6); vox.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);
      const F = [[450, 760, 8, 1], [820, 1250, 9, 0.7], [2500, 2650, 12, 0.25]].map(([a, b, q, gn]) => {
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + dur * 0.55);
        const g = ac.createGain(); g.gain.value = gn * 2.2; f.connect(g); g.connect(vox); return f; });
      vox.connect(v);
      const root = P(lv - 1, -1) / 2; // chord in the low-mid register
      const notes = [root, root * Math.pow(2, 4 / 12), root * Math.pow(2, 7 / 12)].concat(lv >= 3 ? [root * 2] : []);
      const vib = ac.createOscillator(), vg = ac.createGain(); vib.frequency.value = 5.6; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(14, t + dur); vib.connect(vg); vib.start(t); vib.stop(t + dur + 0.3);
      notes.forEach((f, i) => { const os = ac.createOscillator(); os.type = 'sawtooth';
        os.frequency.setValueAtTime(f * 0.89, t); os.frequency.exponentialRampToValueAtTime(f, t + 0.16); os.frequency.setValueAtTime(f, t + dur * 0.7); os.frequency.exponentialRampToValueAtTime(f * 1.03, t + dur + 0.2);
        os.detune.value = (i - 1) * 7; vg.connect(os.detune); F.forEach(fl => os.connect(fl)); os.start(t); os.stop(t + dur + 0.3); });
      if (lv >= 2) sparkle(t + 0.15, { n: lv * 3, deg: 5 + lv, spread: dur, g: 0.05 });
      if (lv >= 4) E.coins(t + 0.2, { n: 8 }); };
    function brass(dst, t, f, d, g) { // filtered saw stack with a "bwah" filter envelope
      [-6, 0, 6].forEach(dt => tone(dst, t, { type: 'sawtooth', f, detune: dt, a: 0.03, d, g: g / 3, lp: 600, lp2: 2400, q: 1.5 }));
      tone(dst, t, { type: 'triangle', f: f / 2, a: 0.02, d, g: g * 0.5 });
    }
    E.win = (t, o) => { const v = V(t, { send: 0.45, gain: 0.55, len: 2.4 });
      [[0, 0, 0.12], [0.13, 2, 0.12], [0.26, 4, 0.12]].forEach(([dt, k, d]) => { brass(v, t + dt, P(k, -1), d, 0.22); fm(v, t + dt, { f: P(k), ratio: 3, index: 0.8, d: 0.2, g: 0.12 }); });
      [0, 2, 4, 5].forEach(k => brass(v, t + 0.42, P(k, -1), 0.9, 0.14));
      fm(v, t + 0.42, { f: P(5), ratio: 3.5, index: 1.6, d: 1.0, g: 0.16 });
      sub(v, t + 0.42, { f: 120, f2: 45, d: 0.4, g: 0.35 });
      noise(v, t + 0.38, { type: 'highpass', f: 6000, a: 0.06, d: 0.9, g: 0.06 });
      sparkle(t + 0.45, { n: 8, deg: 6, spread: 0.7, g: 0.05 }); };
    E.win_big = (t, o) => { const v = V(t, { send: 0.5, gain: 0.55, len: 3.4 });
      // drum roll into a three-chord fanfare, cymbal swell, coin shower and sparkles
      for (let i = 0; i < 10; i++) noise(v, t + i * 0.035, { type: 'bandpass', f: 1800, q: 0.8, d: 0.05, g: 0.06 + i * 0.012 });
      const seq = [[0.38, [0, 2, 4], 0.18], [0.6, [1, 3, 5], 0.18], [0.82, [2, 4, 7], 1.3]];
      seq.forEach(([dt, ks, d]) => { ks.forEach(k => brass(v, t + dt, P(k, -1), d, 0.13)); sub(v, t + dt, { f: 110, f2: 42, d: 0.35, g: 0.35 }); fm(v, t + dt, { f: P(ks[2]), ratio: 3.5, index: 1.4, d: d + 0.3, g: 0.12 }); });
      noise(v, t + 0.5, { type: 'highpass', f: 4500, a: 0.32, d: 1.2, g: 0.09 });
      E.coins(t + 0.9, { n: 14 });
      sparkle(t + 0.85, { n: 14, deg: 7, spread: 1.1, g: 0.05 }); };
    E.lose = (t, o) => { const v = V(t, { send: 0.4, gain: 0.5, len: 2 });
      [[0, 3], [0.22, 2], [0.44, 1]].forEach(([dt, k]) => tone(v, t + dt, { type: 'triangle', f: P(k), f2: P(k) * 0.97, d: 0.22, g: 0.22, lp: 2200, lp2: 600, vib: 5, vibDepth: 10 }));
      tone(v, t + 0.66, { type: 'triangle', f: P(0), f2: P(0) * 0.94, a: 0.02, d: 0.8, g: 0.24, vib: 4.5, vibDepth: 18, lp: 1800, lp2: 300 });
      tone(v, t + 0.66, { f: P(0, -2), d: 0.7, g: 0.2 }); };
    E.countdown_tick = (t, o) => { const v = V(t, { pan: o.pan, send: 0.15, gain: 0.5, len: 0.2 });
      tone(v, t, { f: 1250, d: 0.04, g: 0.25 }); noise(v, t, { f: 2600, q: 9, d: 0.03, g: 0.3 }); };
    E.warning = (t, o) => { const v = V(t, { pan: o.pan, send: 0.2, gain: 0.45, len: 0.8 });
      [0, 0.18].forEach(dt => { tone(v, t + dt, { type: 'square', f: P(3), d: 0.08, g: 0.1, lp: 2000 }); tone(v, t + dt + 0.09, { type: 'square', f: P(1), d: 0.08, g: 0.1, lp: 2000 }); }); };

    /* ---- world ---- */
    E.step = (t, o) => { const v = V(t, { pan: o.pan, send: 0.08, gain: 0.5, len: 0.3 });
      if (!samp(v, t, SAMPLES.step, { g: 0.6 })) noise(v, t, { type: 'lowpass', f: rnd(500, 800), d: 0.06, g: 0.35 }); };
    E.jump = (t, o) => { const v = V(t, { pan: o.pan, send: 0.15, gain: 0.5, len: 0.4 }); const k = rnd(0.94, 1.06);
      tone(v, t, { f: 240 * k, f2: 640 * k, glide: 0.14, d: 0.16, g: 0.24, type: 'triangle' }); noise(v, t, { f: 900, f2: 2200, d: 0.08, g: 0.06 }); };
    E.djump = (t, o) => { const v = V(t, { pan: o.pan, send: 0.25, gain: 0.5, len: 0.4 });
      tone(v, t, { f: 420, f2: 1100, glide: 0.12, d: 0.15, g: 0.2, type: 'triangle' }); sparkle(t + 0.04, { n: 3, g: 0.04 }); };
    E.bounce = (t, o) => { const v = V(t, { pan: o.pan, send: 0.2, gain: 0.5, len: 0.5 });
      tone(v, t, { f: 180, f2: 520, glide: 0.16, d: 0.28, g: 0.24, vib: 14, vibDepth: 40 }); };
    E.splash = (t, o) => { const v = V(t, { pan: o.pan, send: 0.35, gain: 0.55, len: 1 });
      noise(v, t, { f: 1200, f2: 300, q: 0.8, d: 0.5, g: 0.3 }); noise(v, t, { type: 'highpass', f: 3500, d: 0.25, g: 0.1 });
      for (let i = 0; i < 5; i++) { const tt = t + 0.05 + Math.random() * 0.3; tone(v, tt, { f: rnd(500, 900), f2: rnd(1200, 1800), glide: 0.04, d: 0.05, g: 0.06 }); } };
    E.whoosh = (t, o) => { const pan = o.pan || 0; const v = V(t, { pan, send: 0.3, gain: 0.5, len: 0.6 });
      const f = noise(v, t, { f: 300, q: 1.6, a: 0.12, d: 0.24, g: 0.28 });
      f.frequency.setValueAtTime(300 * rnd(0.9, 1.1), t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.14); f.frequency.exponentialRampToValueAtTime(600, t + 0.36); };
    E.pop = (t, o) => { const v = V(t, { pan: o.pan == null ? rnd(-0.3, 0.3) : o.pan, send: 0.2, gain: 0.5, len: 0.25 }); const k = rnd(0.9, 1.15);
      tone(v, t, { f: 950 * k, f2: 320 * k, glide: 0.05, d: 0.06, g: 0.3 }); noise(v, t, { f: 2000, q: 2, d: 0.015, g: 0.2 }); };
    E.bubble_pop = (t, o) => { const v = V(t, { pan: o.pan == null ? rnd(-0.4, 0.4) : o.pan, send: 0.3, gain: 0.5, len: 0.3 }); const k = rnd(0.85, 1.2);
      tone(v, t, { f: 420 * k, f2: 1500 * k, glide: 0.05, d: 0.07, g: 0.26 }); noise(v, t, { f: 3000, q: 3, d: 0.02, g: 0.14 });
      fm(v, t + 0.02, { f: P(pick([2, 3, 4]), 1), ratio: 2, index: 0.5, d: 0.1, g: 0.08 }); };
    E.dice_roll = (t, o) => { const v = V(t, { pan: o.pan, send: 0.15, gain: 0.55, len: 0.9 });
      let tt = t; for (let i = 0; i < 9; i++) { noise(v, tt, { f: rnd(1800, 4200), q: 3, d: 0.02, g: rnd(0.12, 0.28) }); if (i % 2) tone(v, tt, { f: rnd(380, 620), d: 0.03, g: 0.12, type: 'triangle' }); tt += rnd(0.035, 0.08); } };
    E.dice_land = (t, o) => { const v = V(t, { pan: o.pan, send: 0.15, gain: 0.6, len: 0.5 });
      [[0, 1], [0.09, 0.5], [0.15, 0.25]].forEach(([dt, g]) => { tone(v, t + dt, { f: 190, f2: 140, d: 0.07, g: 0.3 * g }); tone(v, t + dt, { f: 470, d: 0.04, g: 0.14 * g, type: 'triangle' }); noise(v, t + dt, { f: 2500, q: 2, d: 0.015, g: 0.2 * g }); }); };
    E.card_flip = (t, o) => { const v = V(t, { pan: o.pan, send: 0.12, gain: 0.5, len: 0.25 });
      noise(v, t, { type: 'highpass', f: 2500, f2: 5000, a: 0.02, d: 0.06, g: 0.22 }); noise(v, t + 0.07, { f: 1600, q: 3, d: 0.015, g: 0.22 }); };
    E.tile_click = (t, o) => { const v = V(t, { pan: o.pan, send: 0.18, gain: 0.5, len: 0.25 }); const k = rnd(0.95, 1.05);
      fm(v, t, { f: 1900 * k, ratio: 1.5, index: 1.2, d: 0.04, g: 0.2 }); tone(v, t, { f: 320 * k, d: 0.05, g: 0.18, type: 'triangle' }); noise(v, t, { f: 4000, q: 2, d: 0.01, g: 0.15 }); };
    E.tile_match = (t, o) => { const v = V(t, { pan: o.pan, send: 0.4, gain: 0.5, len: 0.8 });
      fm(v, t, { f: P(2, 1), ratio: 3.01, index: 1.3, d: 0.25, g: 0.22 }); fm(v, t + 0.07, { f: P(4, 1), ratio: 3.01, index: 1.3, d: 0.4, g: 0.24 });
      sparkle(t + 0.08, { n: 4, g: 0.05 }); };
    E.write = (t, o) => { const v = V(t, { pan: o.pan, send: 0.08, gain: 0.5, len: 0.4 });
      const f = noise(v, t, { f: 3200, q: 2, a: 0.01, d: 0.18, g: 0.2 }); const ch = ac.createGain(); f.disconnect(); f.connect(ch); ch.connect(envGain(v, t, 0.01, 0.3, 0.2));
      for (let k = 0, tt = t; k < 10; k++) { ch.gain.setValueAtTime(rnd(0.2, 1), tt); tt += 0.02; } };
    E.eat = (t, o) => { const v = V(t, { pan: o.pan, send: 0.12, gain: 0.55, len: 0.4 });
      [0, 0.05, 0.1].forEach(dt => noise(v, t + dt, { f: rnd(1200, 2200), q: 1.5, d: 0.03, g: 0.25 }));
      tone(v, t, { f: P(2) * 0.5, f2: P(0) * 0.5, glide: 0.12, d: 0.14, g: 0.2, type: 'triangle' }); };
    E.boost = (t, o) => { const v = V(t, { pan: o.pan, send: 0.35, gain: 0.5, len: 0.9 });
      tone(v, t, { type: 'sawtooth', f: 150, f2: 900, glide: 0.4, a: 0.05, d: 0.4, g: 0.12, lp: 500, lp2: 5000, q: 4 });
      noise(v, t, { f: 600, f2: 6000, q: 1.2, a: 0.25, d: 0.25, g: 0.14 }); sparkle(t + 0.3, { n: 4, g: 0.04 }); };
    E.hit = (t, o) => { const v = V(t, { pan: o.pan, send: 0.12, gain: 0.6, len: 0.5 });
      if (!samp(v, t, SAMPLES.punchHeavy, { g: 0.55 })) noise(v, t, { type: 'lowpass', f: 1600, d: 0.1, g: 0.4 });
      sub(v, t, { f: 120, f2: 45, d: 0.18, g: 0.45 }); };

    /* ---- legacy names (v4 BANK), mapped onto the new designs or kept samples ---- */
    const A = (name, extra) => (t, o) => E[name](t, Object.assign({}, o, extra || {}));
    Object.assign(E, {
      click: A('ui_tap'), tap: (t, o) => E.ui_tap(t, o),
      back: A('ui_back'), open: A('ui_open'), close: A('ui_close'), toggle: A('ui_toggle'), bad: A('ui_error'),
      buy: (t, o) => { E.coins(t, { n: 8 }); E.unlock(t + 0.05, o); },
      fanfare: A('win'), checkpoint: A('unlock'), hint: (t, o) => { const v = V(t, { send: 0.5, gain: 0.5, len: 1 }); [2, 4, 7].forEach((k, i) => fm(v, t + i * 0.06, { f: P(k, 1), ratio: 3.01, index: 1, d: 0.3, g: 0.16 })); sparkle(t + 0.1, { n: 5, g: 0.05 }); },
      tick: A('countdown_tick'), alarm: A('warning'), adstart: A('ui_open'),
      speed: A('boost'), oof: (t, o) => { const v = V(t, { pan: o.pan, send: 0.1, gain: 0.55, len: 0.5 }); if (!samp(v, t, SAMPLES.punch, { g: 0.6 })) noise(v, t, { type: 'lowpass', f: 1200, d: 0.08, g: 0.35 }); tone(v, t, { f: 260, f2: 140, d: 0.18, g: 0.18, type: 'triangle' }); },
      fail: (t, o) => { const v = V(t, { send: 0.3, gain: 0.5, len: 1 }); [3, 1].forEach((k, i) => tone(v, t + i * 0.16, { type: 'triangle', f: P(k), f2: P(k) * 0.96, d: 0.2, g: 0.22, lp: 2000, lp2: 600 })); },
      gameover: A('lose'),
      place: (t, o) => { const v = V(t, { pan: o.pan, send: 0.12, gain: 0.55, len: 0.4 }); if (!samp(v, t, SAMPLES.plank, { g: 0.5 })) tone(v, t, { f: 200, f2: 120, d: 0.08, g: 0.3 }); tone(v, t, { f: 520 * rnd(0.95, 1.05), d: 0.04, g: 0.1, type: 'triangle' }); },
      brick: (t, o) => { const v = V(t, { pan: o.pan, send: 0.12, gain: 0.55, len: 0.5 }); if (!samp(v, t, SAMPLES.mining, { g: 0.6 })) noise(v, t, { f: 900, q: 1, d: 0.12, g: 0.35 }); sub(v, t, { f: 130, f2: 50, d: 0.14, g: 0.3 }); },
      crash: (t, o) => { const v = V(t, { pan: o.pan, send: 0.3, gain: 0.6, len: 1 }); samp(v, t, SAMPLES.plate, { g: 0.55 }); sub(v, t, { f: 100, f2: 35, d: 0.5, g: 0.5 }); noise(v, t, { type: 'lowpass', f: 2000, f2: 200, d: 0.5, g: 0.3 }); },
      glass: A('gem'),
      shatter: (t, o) => { const v = V(t, { pan: o.pan, send: 0.45, gain: 0.55, len: 1 }); samp(v, t, SAMPLES.glassH, { g: 0.4 }); noise(v, t, { type: 'highpass', f: 4000, d: 0.3, g: 0.14 });
        for (let i = 0; i < 7; i++) { const tt = t + Math.random() * 0.25; fm(v, tt, { f: rnd(2600, 5600), ratio: pick([2.76, 5.4]), index: 1.4, d: rnd(0.06, 0.22), g: 0.06 }); } },
      bell: (t, o) => { const v = V(t, { pan: o.pan, send: 0.5, gain: 0.5, len: 2 }); fm(v, t, { f: P(0), ratio: 3.5, index: 2.4, idecay: 0.5, d: 1.6, g: 0.24 }); fm(v, t, { f: P(0, -1), ratio: 2.01, index: 1, d: 1.2, g: 0.12 }); },
      bong: (t, o) => { const v = V(t, { pan: o.pan, send: 0.5, gain: 0.5, len: 1.6 }); fm(v, t, { f: P(0, -1), ratio: 1.4, index: 2, d: 1.2, g: 0.26 }); },
      leaf: (t, o) => { const v = V(t, { pan: o.pan, send: 0.15, gain: 0.5, len: 0.4 }); if (!samp(v, t, SAMPLES.grass, { g: 0.45, rate: 1.25 })) noise(v, t, { type: 'highpass', f: 2500, d: 0.12, g: 0.15 }); },
      plant: (t, o) => { const v = V(t, { pan: o.pan, send: 0.3, gain: 0.5, len: 0.8 }); sub(v, t, { f: 160, f2: 60, d: 0.12, g: 0.3 }); noise(v, t, { type: 'lowpass', f: 800, d: 0.08, g: 0.2 }); fm(v, t + 0.1, { f: P(2), ratio: 2, index: 0.8, d: 0.2, g: 0.18 }); fm(v, t + 0.18, { f: P(4), ratio: 2, index: 0.8, d: 0.35, g: 0.2 }); },
      harvest: (t, o) => { E.coin(t, o); E.tile_match(t + 0.02, {}); },
      hatch: (t, o) => { E.crack(t, o); E.special_create(t + 0.12, o); },
      crack: (t, o) => { const v = V(t, { pan: o.pan, send: 0.15, gain: 0.55, len: 0.4 }); noise(v, t, { f: rnd(1500, 2600), q: 2, d: 0.03, g: 0.4 }); noise(v, t + 0.035, { f: rnd(1000, 1800), q: 2, d: 0.04, g: 0.25 }); samp(v, t, SAMPLES.metal, { g: 0.25, rate: 1.2 }); },
      rare: (t, o) => { E.special_create(t, o); E.gem(t + 0.25, o); },
      pet: (t, o) => { const v = V(t, { pan: o.pan, send: 0.25, gain: 0.5, len: 0.5 }); const f = P(pick([2, 3, 4]), 1); tone(v, t, { f, f2: f * 1.3, glide: 0.06, d: 0.08, g: 0.16, vib: 30, vibDepth: 60 }); tone(v, t + 0.1, { f: f * 1.2, f2: f * 1.5, glide: 0.06, d: 0.1, g: 0.14, vib: 30, vibDepth: 60 }); },
      zap: (t, o) => { const v = V(t, { pan: o.pan, send: 0.3, gain: 0.5, len: 0.5 }); tone(v, t, { type: 'sawtooth', f: 1800, f2: 160, glide: 0.18, d: 0.2, g: 0.12, lp: 4000, lp2: 800 }); fm(v, t, { f: 600, f2: 120, ratio: 1.5, index: 4, d: 0.2, g: 0.1 }); },
      rumble: (t, o) => { const v = V(t, { pan: o.pan, send: 0.3, gain: 0.6, len: 1.4 }); noise(v, t, { type: 'lowpass', f: 300, f2: 90, a: 0.1, d: 1.0, g: 0.5 }); sub(v, t, { f: 70, f2: 35, d: 0.9, g: 0.45, click: false }); },
      wind: (t, o) => { const v = V(t, { pan: o.pan, send: 0.4, gain: 0.5, len: 1.6 }); const f = noise(v, t, { f: 400, q: 3, a: 0.4, d: 0.9, g: 0.22 }); f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(1100, t + 0.6); f.frequency.linearRampToValueAtTime(500, t + 1.3); },
      scroll: (t, o) => { const v = V(t, { pan: o.pan, send: 0.05, gain: 0.6, len: 0.2 }); noise(v, t, { f: 3500, q: 4, d: 0.02, g: 0.5 }); tone(v, t, { f: 2200, d: 0.015, g: 0.08 }); }
    });

    function fire(name, o, t) {
      const fn = E[name] || E.ui_tap;
      o = o || {};
      // de-duplicate bursts: the same event within 25 ms is played once (louder events in a frame don't stack)
      const now = ac.currentTime;
      if (lastFire[name] && now - lastFire[name] < 0.025 && !o.force) return false;
      lastFire[name] = now;
      try { fn(t == null ? now + 0.005 : t, o); return true; } catch (e) { return false; }
    }
    return { out, fire, events: E };
  }

  /* ---------- live context ---------- */
  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (e2) { return null; } }
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    master = ctx.createGain(); master.gain.value = vol();
    live = makeEngine(ctx); live.out.connect(master);
    master.connect(comp); comp.connect(ctx.destination);
    return ctx;
  }

  const EVENT_NAMES = ['ui_tap', 'ui_open', 'ui_close', 'ui_toggle', 'ui_error', 'ui_back', 'swap', 'swap_fail', 'land', 'select', 'deselect', 'pickup', 'drop',
    'match', 'cascade', 'clear_line', 'special_create', 'special_blast', 'bomb', 'rainbow', 'lightning', 'shock', 'coin', 'coins', 'star', 'gem', 'levelup', 'unlock',
    'combo_voice', 'win_big', 'win', 'lose', 'countdown_tick', 'warning', 'step', 'jump', 'splash', 'whoosh', 'pop', 'bubble_pop', 'dice_roll', 'dice_land',
    'card_flip', 'tile_click', 'tile_match', 'write', 'eat', 'boost', 'hit'];
  const LEGACY_NAMES = ['click', 'tap', 'pop', 'back', 'open', 'close', 'toggle', 'bad', 'ok', 'coin', 'buy', 'star', 'levelup', 'fanfare', 'win', 'checkpoint', 'hint', 'tick',
    'alarm', 'adstart', 'jump', 'djump', 'bounce', 'land', 'step', 'speed', 'whoosh', 'oof', 'hit', 'fail', 'gameover', 'place', 'brick', 'crash', 'glass', 'shatter', 'bell',
    'leaf', 'plant', 'harvest', 'match', 'cascade', 'hatch', 'crack', 'rare', 'pet', 'zap', 'rumble', 'splash', 'wind', 'question', 'drop', 'scroll', 'bong'];
  // Old numeric argument (combo step) → opts object understood by every design.
  const toOpts = a => (a == null ? {} : typeof a === 'number' ? { combo: a, step: a, n: a, i: a, level: a } : typeof a === 'object' ? a : {});

  function sfx(name, arg) {
    if (!S().sound) return;
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => { });
    if (!unlocked) preload();
    live.fire(name, toOpts(arg));
  }

  /* ---------- offline rendering (tests, WAV export) ---------- */
  function render(name, opts, sec) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OAC) return Promise.reject(new Error('no OfflineAudioContext'));
    const sr = 44100, oac = new OAC(2, Math.ceil(sr * (sec || 3)), sr);
    const eng = makeEngine(oac); eng.out.connect(oac.destination);
    eng.fire(name, toOpts(opts), 0.02);
    return oac.startRendering();
  }
  function peakOf(buf) { let p = 0; for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > p) p = a; } } return p; }
  function wav(buf) {
    const ch = buf.numberOfChannels, len = buf.length, sr = buf.sampleRate, out = new DataView(new ArrayBuffer(44 + len * ch * 2));
    const W = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
    W(0, 'RIFF'); out.setUint32(4, 36 + len * ch * 2, true); W(8, 'WAVE'); W(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
    out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); W(36, 'data'); out.setUint32(40, len * ch * 2, true);
    const data = []; for (let c = 0; c < ch; c++) data.push(buf.getChannelData(c));
    let o = 44; for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) { const s = Math.max(-1, Math.min(1, data[c][i])); out.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
    return new Blob([out], { type: 'audio/wav' });
  }

  // Showcase: plays a curated tour of the engine on the live context.
  const DEMO = [['ui_tap'], ['ui_open'], ['swap'], ['match', { combo: 1 }], ['match', { combo: 3 }], ['match', { combo: 6 }], ['cascade', { step: 2 }], ['special_create'],
    ['special_blast'], ['bomb'], ['rainbow'], ['lightning'], ['coin'], ['coins'], ['star', { i: 1 }], ['star', { i: 2 }], ['star', { i: 3 }], ['gem'], ['combo_voice', { level: 2 }],
    ['combo_voice', { level: 4 }], ['dice_roll'], ['dice_land'], ['tile_click'], ['tile_match'], ['bubble_pop'], ['eat'], ['levelup'], ['win'], ['win_big'], ['lose']];
  let demoTimers = [];
  function demo(list) {
    demoTimers.forEach(clearTimeout); demoTimers = [];
    const items = (list || DEMO).map(x => Array.isArray(x) ? x : [x]);
    let at = 0;
    items.forEach(([n, o]) => {
      demoTimers.push(setTimeout(() => sfx(n, o), at));
      at += ({ bomb: 1500, rainbow: 1300, win: 1700, win_big: 2800, lose: 1600, combo_voice: 1300, coins: 1100, levelup: 1400, special_create: 1100, lightning: 1300 })[n] || 650;
    });
    return items.map(x => x[0]);
  }

  /* ---------- music: public-domain classical pieces synthesized live by js/music.js (window.Music) ---------- */
  const PIECE = {
    hub: 'satie',
    chess: 'bach', sudoku: 'satie', solitaire: 'mozart', wordle: 'traumerei', nonogram: 'clair',
    checkers: 'canon', connect4: 'elise', mines: 'chopin', g2048: 'canon', blocks: 'elise',
    platformer: 'mozart', explorer: 'canon', deepsea: 'clair',
    match3: 'elise', bubbles: 'satie', merge: 'canon', diceboard: 'mozart', mahjong: 'clair', wordsearch: 'traumerei', snake: 'bach',
    obby: 'mozart', tower: 'mozart', garden: 'satie', pets: 'elise', island: 'canon',
    pfoten: 'traumerei', projekt: 'bach', doktorquiz: 'bach', kleinstadt: 'mozart', wortbruecke: 'traumerei', waldklicker: 'canon'
  };
  const DEFAULT_PIECE = 'satie';
  let cur = null, attached = false;
  function M() {
    const m = window.Music; if (!m || !ensure()) return null;
    if (!attached) { m.attach(ctx, comp); m.setVolume(vol()); m.duck(ducked); attached = true; }
    return m;
  }
  function start(id) {
    const piece = PIECE[id] || DEFAULT_PIECE, m = M();
    if (!m) return;
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => { });
    if (cur && cur.piece === piece && m.current() === piece) { cur.id = id; return; }
    cur = { id, piece };
    m.play(piece);
  }
  function stop() { cur = null; if (attached && window.Music) Music.stop(0.8); }
  function music(id) {
    lastTheme = id;
    const pc = PIECE_KEY[PIECE[id] || DEFAULT_PIECE]; if (pc != null) tonic = pc; // SFX follow the key of the game's music
    if (!S().music) { stop(); return; }
    if (!unlocked) { pendingTheme = id; return; }
    start(id);
  }
  function duck(on) { ducked = on; if (attached && window.Music) Music.duck(on); }
  function setVolume(v) { if (window.State) { State.data.volume = v; State.save(); } if (master && ctx) { const t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(v, t + 0.15); } if (attached && window.Music) Music.setVolume(v); }
  function setMusic(on) { if (window.State) { State.data.music = on; State.save(); } if (on) { if (lastTheme) music(lastTheme); } else stop(); }

  function unlock() {
    if (unlocked) return; unlocked = true;
    if (!ensure()) return;
    ctx.resume().catch(() => { }); preload();
    if (pendingTheme && S().music) { const p = pendingTheme; pendingTheme = null; music(p); }
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, unlock, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (ctx) ctx.suspend().catch(() => { }); } // pauses sound effects and music together
    else if (ctx && unlocked) ctx.resume().catch(() => { });
  });

  // bank: every accepted event name (new + legacy) → true. Kept for code that checks Snd.bank[name].
  const BANK = {}; EVENT_NAMES.concat(LEGACY_NAMES).forEach(n => { BANK[n] = true; });
  window.Snd = {
    sfx, music, stop, duck, setVolume, setMusic, preload, demo, render, peakOf, wav,
    events: EVENT_NAMES, legacy: LEGACY_NAMES, bank: BANK,
    key: () => tonic, setKey: pc => { tonic = ((pc % 12) + 12) % 12; },
    themes: Object.keys(PIECE), playing: () => cur ? cur.id : null, pieceOf: id => PIECE[id] || DEFAULT_PIECE,
    _nodes: () => ({ ctx, master }), _samples: () => Object.keys(buffers)
  };
})();
