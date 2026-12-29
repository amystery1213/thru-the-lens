/* ==========================================================================
   THRU THE LENS — synthesized ambient + SFX (Web Audio, zero assets)
   low drone · filtered wind · tape hiss · distant thumps · UI sounds
   ========================================================================== */
(function () {
  'use strict';
  const TTL = (window.TTL = window.TTL || {});
  const AC = window.AudioContext || window.webkitAudioContext;

  let ctx = null;
  let master = null;
  let on = false;
  let ambient = null;
  let thumpTimer = 0;

  function ensureCtx() {
    if (!AC) return null;
    if (ctx) return ctx;
    try {
      ctx = new AC();
    } catch (e) {
      ctx = null;
      return null;
    }
    master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);
    return ctx;
  }

  function noiseBuffer(seconds, brown) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * white) / 1.02;
        d[i] = last * 3.4;
      } else {
        d[i] = white * 0.6;
      }
    }
    return buf;
  }

  function scheduleThump() {
    clearTimeout(thumpTimer);
    if (!on || !ctx) return;
    const wait = 8000 + Math.random() * 12000;
    thumpTimer = setTimeout(function () {
      if (on && ctx) {
        const t = ctx.currentTime;
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(48 + Math.random() * 16, t);
        o.frequency.exponentialRampToValueAtTime(30, t + 0.5);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.2, t + 0.035);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
        o.connect(g);
        g.connect(master);
        o.start(t);
        o.stop(t + 0.9);
      }
      scheduleThump();
    }, wait);
  }

  function startAmbient() {
    if (!ctx || ambient) return;
    const t = ctx.currentTime;
    const nodes = [];

    // low drone (55 Hz + a detuned fifth-ish partial)
    const drone = ctx.createGain();
    drone.gain.setValueAtTime(0.0001, t);
    drone.gain.linearRampToValueAtTime(0.16, t + 3.2);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 150;
    lp.Q.value = 0.6;
    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.value = 55;
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = 82.6;
    const o2g = ctx.createGain();
    o2g.gain.value = 0.3;
    o1.connect(lp);
    o2.connect(o2g);
    o2g.connect(lp);
    lp.connect(drone);
    drone.connect(master);
    o1.start(t);
    o2.start(t);
    nodes.push(o1, o2);

    // slow swell on the drone
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 0.055;
    lfo.connect(lfoG);
    lfoG.connect(drone.gain);
    lfo.start(t);
    nodes.push(lfo);

    // brown-noise wind through a bandpass, breathing
    const wind = ctx.createBufferSource();
    wind.buffer = noiseBuffer(5, true);
    wind.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 330;
    bp.Q.value = 0.55;
    const windG = ctx.createGain();
    windG.gain.value = 0.1;
    const wlfo = ctx.createOscillator();
    wlfo.frequency.value = 0.045;
    const wlfoG = ctx.createGain();
    wlfoG.gain.value = 0.05;
    wlfo.connect(wlfoG);
    wlfoG.connect(windG.gain);
    wind.connect(bp);
    bp.connect(windG);
    windG.connect(master);
    wind.start(t);
    wlfo.start(t);
    nodes.push(wind, wlfo);

    // tape hiss
    const hiss = ctx.createBufferSource();
    hiss.buffer = noiseBuffer(3, false);
    hiss.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5200;
    const hissG = ctx.createGain();
    hissG.gain.value = 0.011;
    hiss.connect(hp);
    hp.connect(hissG);
    hissG.connect(master);
    hiss.start(t);
    nodes.push(hiss);

    ambient = { nodes: nodes };
    scheduleThump();
  }

  function stopAmbient(delay) {
    const cur = ambient;
    ambient = null;
    clearTimeout(thumpTimer);
    if (!cur || !ctx) return;
    setTimeout(function () {
      cur.nodes.forEach(function (n) {
        try { n.stop(); } catch (e) {}
        try { n.disconnect(); } catch (e) {}
      });
    }, delay || 0);
  }

  function enable() {
    const c = ensureCtx();
    if (!c) { on = false; return false; }
    if (c.state === 'suspended') { try { c.resume(); } catch (e) {} }
    on = true;
    const t = c.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), t);
    master.gain.linearRampToValueAtTime(0.6, t + 1.1);
    startAmbient();
    return true;
  }

  function disable() {
    on = false;
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), t);
    master.gain.linearRampToValueAtTime(0.0001, t + 0.3);
    stopAmbient(320);
  }

  function toggle() {
    if (on) disable();
    else enable();
    return on;
  }

  /* ------------------------------- one-shots ------------------------------ */
  function beep(freq, at, dur, type, vol, slideTo) {
    const o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, at);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g);
    g.connect(master);
    o.start(at);
    o.stop(at + dur + 0.02);
  }

  function burst(at, dur, freq, q, vol, brown) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(Math.max(0.12, dur + 0.05), !!brown);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(freq, at);
    f.Q.value = q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(at);
    src.stop(at + dur + 0.05);
  }

  const sfx = {
    click: function () {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      beep(1200, t, 0.05, 'square', 0.035, 520);
    },
    recStart: function () {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      beep(660, t, 0.07, 'sine', 0.07);
      beep(990, t + 0.09, 0.09, 'sine', 0.07);
    },
    recStop: function () {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      beep(560, t, 0.09, 'sine', 0.065, 420);
      beep(320, t + 0.1, 0.13, 'sine', 0.06);
    },
    glitch: function () {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      burst(t, 0.1, 1800, 2.4, 0.09);
      burst(t + 0.08, 0.07, 640, 1.4, 0.08);
      burst(t + 0.17, 0.16, 2600, 3, 0.05);
      beep(140, t, 0.22, 'sawtooth', 0.03, 60);
    },
    stamp: function () {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      beep(120, t, 0.16, 'sine', 0.16, 44);
      burst(t, 0.06, 900, 0.8, 0.08);
    },
    declassify: function () {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      beep(240, t, 0.18, 'triangle', 0.05, 720);
      beep(1320, t + 0.16, 0.14, 'sine', 0.05);
    },
    /* mechanical camera shutter: curtain tick, mirror slap, curtain close */
    shutter: function () {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      burst(t, 0.045, 3400, 2.2, 0.26);
      beep(1900, t, 0.03, 'square', 0.06, 900);
      burst(t + 0.008, 0.09, 420, 0.7, 0.2, true);
      beep(170, t + 0.012, 0.12, 'sine', 0.32, 58);
      burst(t + 0.13, 0.05, 2500, 2.6, 0.16);
      beep(1250, t + 0.13, 0.035, 'square', 0.04, 640);
      burst(t + 0.15, 0.07, 300, 0.6, 0.1, true);
    }
  };

  TTL.Audio = {
    enable: enable,
    disable: disable,
    toggle: toggle,
    isOn: function () { return on; },
    supported: !!AC,
    sfx: sfx
  };
})();
