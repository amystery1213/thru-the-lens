/* ==========================================================================
   THRU THE LENS — synthesized room tone + mechanical SFX (Web Audio, zero assets)
   room tone: low rumble · mains hum · tape hiss · rare structural creaks
   one-shots: mechanical ticks · mount clacks · iris shutter · exposure flash · stamp · glitch
   ========================================================================== */
(function () {
  'use strict';
  const TTL = (window.TTL = window.TTL || {});
  const AC = window.AudioContext || window.webkitAudioContext;

  let ctx = null;
  let master = null;
  let on = false;
  let ambient = null;
  let creakTimer = 0;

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

  /* cached one-shot noise beds so short bursts never allocate per call */
  const noiseCache = {};
  function noiseOnce(brown) {
    const key = brown ? 'b' : 'w';
    if (!noiseCache[key]) noiseCache[key] = noiseBuffer(0.8, !!brown);
    return noiseCache[key];
  }

  /* ------------------------------- ROOM TONE ------------------------------ */
  /* flat, unmodulated bed: sub rumble, faint mains hum, tape hiss. No swell,
     no wind. Occasional high-Q creaks keep it from feeling like a dead loop. */
  function startAmbient() {
    if (!ctx || ambient) return;
    const t = ctx.currentTime;
    const nodes = [];

    /* 1 · low room rumble */
    const rumble = ctx.createBufferSource();
    rumble.buffer = noiseBuffer(7, true);
    rumble.loop = true;
    const rumbleLp = ctx.createBiquadFilter();
    rumbleLp.type = 'lowpass';
    rumbleLp.frequency.value = 105;
    rumbleLp.Q.value = 0.4;
    const rumbleG = ctx.createGain();
    rumbleG.gain.setValueAtTime(0.0001, t);
    rumbleG.gain.linearRampToValueAtTime(0.085, t + 2.6);
    rumble.connect(rumbleLp);
    rumbleLp.connect(rumbleG);
    rumbleG.connect(master);
    rumble.start(t);
    nodes.push(rumble);

    /* 2 · mains hum: 60 Hz with its harmonics, steady */
    const humG = ctx.createGain();
    humG.gain.setValueAtTime(0.0001, t);
    humG.gain.linearRampToValueAtTime(0.05, t + 2.2);
    const humLp = ctx.createBiquadFilter();
    humLp.type = 'lowpass';
    humLp.frequency.value = 420;
    [60, 120, 180].forEach(function (hz, i) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = hz;
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.5 : (i === 1 ? 0.34 : 0.10);
      o.connect(g);
      g.connect(humLp);
      o.start(t);
      nodes.push(o);
    });
    humLp.connect(humG);
    humG.connect(master);

    /* 3 · tape hiss, high and quiet */
    const hiss = ctx.createBufferSource();
    hiss.buffer = noiseBuffer(4, false);
    hiss.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5600;
    const hissG = ctx.createGain();
    hissG.gain.setValueAtTime(0.0001, t);
    hissG.gain.linearRampToValueAtTime(0.012, t + 1.8);
    hiss.connect(hp);
    hp.connect(hissG);
    hissG.connect(master);
    hiss.start(t);
    nodes.push(hiss);

    /* 4 · room air: fixed broadband whisper, no movement */
    const air = ctx.createBufferSource();
    air.buffer = noiseBuffer(5, false);
    air.loop = true;
    const airBp = ctx.createBiquadFilter();
    airBp.type = 'bandpass';
    airBp.frequency.value = 1400;
    airBp.Q.value = 0.35;
    const airG = ctx.createGain();
    airG.gain.setValueAtTime(0.0001, t);
    airG.gain.linearRampToValueAtTime(0.012, t + 2.6);
    air.connect(airBp);
    airBp.connect(airG);
    airG.connect(master);
    air.start(t);
    nodes.push(air);

    ambient = { nodes: nodes };
    scheduleCreak();
  }

  function stopAmbient(delay) {
    const cur = ambient;
    ambient = null;
    clearTimeout(creakTimer);
    if (!cur || !ctx) return;
    setTimeout(function () {
      cur.nodes.forEach(function (n) {
        try { n.stop(); } catch (e) {}
        try { n.disconnect(); } catch (e) {}
      });
    }, delay || 0);
  }

  /* rare structural creak: 18–40 s apart, narrow band, falls in pitch */
  function scheduleCreak() {
    clearTimeout(creakTimer);
    if (!on || !ctx) return;
    const wait = 18000 + Math.random() * 22000;
    creakTimer = setTimeout(function () {
      if (on && ctx) {
        const t = ctx.currentTime;
        const base = 300 + Math.random() * 520;
        const src = ctx.createBufferSource();
        src.buffer = noiseOnce(true);
        src.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.Q.value = 16 + Math.random() * 16;
        const dur = 0.3 + Math.random() * 0.22;
        f.frequency.setValueAtTime(base, t);
        f.frequency.exponentialRampToValueAtTime(base * (0.55 + Math.random() * 0.25), t + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.03 + Math.random() * 0.025, t + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f);
        f.connect(g);
        g.connect(master);
        src.start(t, Math.random() * 0.3);
        src.stop(t + dur + 0.08);
      }
      scheduleCreak();
    }, wait);
  }

  function enable() {
    const c = ensureCtx();
    if (!c) { on = false; return false; }
    if (c.state === 'suspended') { try { c.resume(); } catch (e) {} }
    on = true;
    const t = c.currentTime;
    master.gain.cancelScheduledValues(t);
    /* master is at level the moment the gate click lands, so the opening
       lever tick of the iris is not faded in from silence; the room tone
       nodes still swell in slowly on their own in startAmbient */
    master.gain.setValueAtTime(0.6, t);
    startAmbient();
    return true;
  }

  function disable() {
    on = false;
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), t);
    master.gain.linearRampToValueAtTime(0.0001, t + 0.25);
    stopAmbient(260);
  }

  function toggle() {
    if (on) disable();
    else enable();
    return on;
  }

  /* ------------------------------- ONE-SHOTS ------------------------------- */
  function beep(freq, at, dur, type, vol, slideTo) {
    const o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, at);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g);
    g.connect(master);
    o.start(at);
    o.stop(at + dur + 0.02);
  }

  /* short filtered noise tick; offset randomises within the cached bed */
  function burst(at, dur, freq, q, vol, brown) {
    const src = ctx.createBufferSource();
    src.buffer = noiseOnce(!!brown);
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(freq, at);
    f.Q.value = q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(at, Math.random() * 0.45);
    src.stop(at + dur + 0.03);
  }

  /* mechanical switch tick: contact noise + tiny pitched resonance + body
     thump. frequency jitter keeps repeat clicks from sounding machine-gunned */
  function tick(at, weight, pitch) {
    const j = 0.9 + Math.random() * 0.2;
    const p = pitch * j;
    burst(at, 0.014 + weight * 0.008, 4200 / p, 4.6, 0.16 + weight * 0.1);
    burst(at + 0.011, 0.012, 6200 / p, 6.0, 0.06 + weight * 0.04);
    beep(1720 * p, at, 0.026 + weight * 0.01, 'triangle', 0.05, 840 * p);
    beep(340 * p, at, 0.04 + weight * 0.02, 'sine', 0.075, 205 * p);
  }

  const sfx = {
    /* light switch tick, fires on every button, tab, chip, arrow */
    click: function () {
      if (!ctx || !on) return;
      tick(ctx.currentTime, 0.35, 1);
    },
    /* heavier two-stage clack: gear going onto the mount */
    equip: function () {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      burst(t, 0.055, 820, 1.1, 0.24);
      beep(185, t, 0.085, 'sine', 0.22, 82);
      beep(330, t + 0.015, 0.07, 'triangle', 0.035, 470);
      burst(t + 0.1, 0.024, 3100, 5.0, 0.18);
      beep(1480, t + 0.1, 0.028, 'triangle', 0.045, 860);
      beep(260, t + 0.1, 0.05, 'sine', 0.07, 170);
    },
    recStart: function () {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      tick(t, 0.7, 0.78);
      beep(880, t + 0.07, 0.06, 'sine', 0.055);
      beep(1320, t + 0.14, 0.075, 'sine', 0.045);
    },
    recStop: function () {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      beep(1320, t, 0.055, 'sine', 0.045, 880);
      beep(660, t + 0.07, 0.09, 'sine', 0.05, 440);
      tick(t + 0.16, 0.7, 0.7);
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
      burst(t, 0.11, 2600, 0.6, 0.09);
      beep(420, t, 0.11, 'triangle', 0.04, 760);
    },
    /* six-leaf iris close: lever click, five ratchet ticks climbing as the
       leaves swing inward, the aperture clacking shut, a small spring
       rebound, then the seat tick as the blades lock at 0.4s */
    shutter: function () {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      tick(t, 0.38, 1.06);
      for (let i = 0; i < 6; i++) {
        const dt = 0.03 + i * 0.042;
        const p = 0.84 + i * 0.075;
        burst(t + dt, 0.014, 3300 * p, 5.4, 0.12 + i * 0.014);
        beep(1460 * p, t + dt, 0.02, 'triangle', 0.026, 790 * p);
        burst(t + dt + 0.009, 0.011, 1900 * p, 3.6, 0.06, true);
      }
      burst(t + 0.305, 0.065, 360, 0.8, 0.26, true);
      beep(152, t + 0.305, 0.15, 'sine', 0.3, 54);
      burst(t + 0.31, 0.032, 2550, 3.6, 0.17);
      beep(1060, t + 0.312, 0.03, 'square', 0.032, 580);
      burst(t + 0.365, 0.026, 1750, 4.4, 0.09);
      beep(208, t + 0.365, 0.055, 'sine', 0.075, 100);
      burst(t + 0.42, 0.024, 1300, 3.4, 0.075);
      beep(124, t + 0.42, 0.055, 'sine', 0.1, 62);
    },
    /* exposure flash: hard high crack, bright ping, low body thump and a
       short afterglow hiss as the burst decays */
    flash: function () {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      burst(t, 0.035, 5200, 1.3, 0.32);
      burst(t + 0.002, 0.018, 8800, 1.1, 0.16);
      beep(3300, t, 0.05, 'triangle', 0.07, 1500);
      burst(t + 0.004, 0.11, 250, 0.7, 0.24, true);
      beep(96, t + 0.004, 0.24, 'sine', 0.3, 46);
      burst(t + 0.05, 0.26, 6200, 0.7, 0.028);
    },
    /* light switch on: heavy click, relay clunk, filament whine climbing, settle tick */
    lightOn: function () {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      tick(t, 0.85, 0.72);
      burst(t + 0.012, 0.05, 520, 0.9, 0.2, true);
      beep(72, t + 0.012, 0.09, 'sine', 0.2, 46);
      beep(240, t + 0.06, 0.3, 'triangle', 0.035, 1280);
      beep(480, t + 0.06, 0.26, 'sine', 0.02, 2560);
      burst(t + 0.09, 0.22, 5200, 1.2, 0.028);
      tick(t + 0.34, 0.45, 1.06);
      beep(96, t + 0.3, 0.42, 'sine', 0.045, 104);
    },
    /* light switch off: click, whine falling, relay drop */
    lightOff: function () {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      tick(t, 0.78, 0.76);
      beep(1180, t + 0.01, 0.24, 'triangle', 0.034, 210);
      beep(590, t + 0.01, 0.2, 'sine', 0.018, 110);
      burst(t + 0.24, 0.05, 380, 0.8, 0.16, true);
      beep(64, t + 0.24, 0.1, 'sine', 0.16, 40);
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
