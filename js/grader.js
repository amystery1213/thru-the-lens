/* ==========================================================================
   THRU THE LENS — interactive viewfinder grader
   Aim the reticle. Hold click or Space to roll. L for torch. Real weights:
   framing 20 · stability 15 · light 15 · novelty 20 · moment 20 · length 10
   ========================================================================== */
(function () {
  'use strict';
  const TTL = (window.TTL = window.TTL || {});
  const $ = function (id) { return document.getElementById(id); };

  const SHOTS = [
    { scene: 'waterpark', lens: 'Wide', label: 'Slide tower', sx: 55, sy: 44, sw: 27 },
    { scene: 'mall', lens: 'Wide', label: 'The carousel', sx: 58, sy: 52, sw: 25 },
    { scene: 'hospital', lens: 'Tele', label: 'End of the hall', sx: 50, sy: 50, sw: 22 },
    { scene: 'subway', lens: 'Wide', label: 'The platform', sx: 46, sy: 55, sw: 28 },
    { scene: 'motel', lens: 'Tele', label: 'Room 13 window', sx: 56, sy: 46, sw: 24 },
    { scene: 'quarry', lens: 'Wide', label: 'The shaft mouth', sx: 52, sy: 42, sw: 26 },
    { scene: 'room13', lens: 'Tele', label: 'The television', sx: 52, sy: 50, sw: 24 }
  ];
  const MOMENT_TEXT = [
    'A door eases open behind you',
    'Something shifts in the dark',
    'A torch sweeps through the window',
    'Water moves in the corner',
    'The light above you flickers',
    'Footsteps, upstairs'
  ];
  const ODD_TEXT = [
    'Something moves on its own',
    'There’s nobody there',
    'The room is different now'
  ];
  const BAR_KEY = { framing: 'FRM', stability: 'STB', light: 'LGT', novelty: 'NOV', moment: 'MOM', length: 'LEN' };

  let els = null;
  let ready = false;
  let active = false;
  let inView = false;
  let raf = 0;
  let idx = 0;
  let shot = SHOTS[0];
  let rolling = false;
  let torch = false;
  let reportOpen = false;
  let hovering = false;
  let hasPointer = false;
  let px = 50, py = 48;
  let lastMoveT = 0;
  let speed = 0;
  let lastIdlePaint = 0;
  let roll = null;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function geometry() {
    const r = els.vf.getBoundingClientRect();
    return { w: Math.max(1, r.width), h: Math.max(1, r.height), left: r.left, top: r.top };
  }

  function proxAt(x, y) {
    const g = geometry();
    const dx = (x - shot.sx) / 100 * g.w;
    const dy = (y - shot.sy) / 100 * g.h;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const radius = (shot.sw / 100) * g.w * 0.5;
    return {
      dist: dist,
      radius: radius,
      inside: dist <= radius * 0.92,
      prox: clamp(1 - dist / (radius * 2.4), 0, 1)
    };
  }

  function fmtTC(el) {
    const m = Math.floor(el / 60);
    const s = Math.floor(el % 60);
    const f = Math.floor((el % 1) * 30);
    return pad2(m) + ':' + pad2(s) + ':' + pad2(f);
  }

  function lengthScore(d) {
    if (d <= 0) return 0;
    if (d < 1) return 18 + d * 42;
    if (d < 3) return 60 + (d - 1) * 20;
    if (d <= 9.5) return 100;
    if (d < 12) return 100 - (d - 9.5) * 16;
    return 60;
  }

  function gradeFor(total) {
    if (total >= 90) return 'S';
    if (total >= 75) return 'A';
    if (total >= 55) return 'B';
    return 'C';
  }

  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

  function setPointerVars(x, y) {
    els.vf.style.setProperty('--vx', x.toFixed(2) + '%');
    els.vf.style.setProperty('--vy', y.toFixed(2) + '%');
    els.vf.style.setProperty('--pxn', (x / 50 - 1).toFixed(3));
    els.vf.style.setProperty('--pyn', (y / 50 - 1).toFixed(3));
  }

  function syncChips() {
    if (!els || !els.vfShots) return;
    els.vfShots.querySelectorAll('.vf-shot').forEach(function (b) {
      const on = Number(b.getAttribute('data-shot')) === idx;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function prepShot(i, paint) {
    idx = ((i % SHOTS.length) + SHOTS.length) % SHOTS.length;
    shot = SHOTS[idx];
    if (paint !== false) {
      if (TTL.Scenes.assign) TTL.Scenes.assign(els.vfScene, shot.scene);
      else els.vfScene.style.backgroundImage = TTL.Scenes.dataUrlCss(shot.scene);
    }
    els.vfLens.textContent = 'Lens: ' + shot.lens;
    els.vfSubjectLabel.textContent = shot.label;
    els.vf.style.setProperty('--sx', shot.sx + '%');
    els.vf.style.setProperty('--sy', shot.sy + '%');
    els.vf.style.setProperty('--sw', shot.sw + '%');
    els.vfSubject.classList.remove('in');
    els.vfTime.textContent = '00:00:00';
    syncChips();
  }

  function stepShot(delta) {
    if (!ready || rolling) return;
    if (reportOpen) hideReport();
    prepShot(idx + delta, true);
    idleUpdate();
    if (TTL.Audio && TTL.Audio.sfx.click) TTL.Audio.sfx.click();
    try { els.vf.focus({ preventScroll: true }); } catch (e) {}
  }

  function updateBars(vals) {
    if (!els || !els.barFills) return;
    TTL.axes.forEach(function (ax) {
      const b = els.barFills[ax.id];
      if (b) b.style.width = clamp(vals[ax.id] || 0, 0, 100).toFixed(0) + '%';
    });
  }

  function addEvent(text, kind) {
    const el = document.createElement('div');
    el.className = 'vf-event' + (kind ? ' ' + kind : '');
    el.textContent = text;
    els.vfEvents.appendChild(el);
    while (els.vfEvents.children.length > 3) els.vfEvents.removeChild(els.vfEvents.firstChild);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2900);
  }

  function idleUpdate() {
    if (!ready || rolling || reportOpen || !shot) return;
    const pr = proxAt(px, py);
    els.vfSubject.classList.toggle('in', pr.inside);
    updateBars({
      framing: pr.prox * 100,
      stability: 80,
      light: torch ? 92 : 42 + pr.prox * 12,
      novelty: 48,
      moment: 12,
      length: 0
    });
  }

  function setTorch(v) {
    torch = !!v;
    els.vf.classList.toggle('torch', torch);
    els.vf.style.setProperty('--torch', torch ? '1' : '0');
    els.vfTorch.textContent = 'Torch: ' + (torch ? 'on' : 'off');
    els.vfTorchBtn.classList.toggle('on', torch);
    els.vfTorchBtn.setAttribute('aria-pressed', torch ? 'true' : 'false');
    if (!rolling) idleUpdate();
    if (TTL.Audio) TTL.Audio.sfx.click();
  }

  function startRoll(source) {
    if (!ready || rolling || reportOpen) return;
    const rare = Math.random() < 0.3;
    const plan = [];
    plan.push({ t: 1.0 + Math.random() * 1.4, type: 'moment', text: pick(MOMENT_TEXT), done: false });
    if (rare) plan.push({ t: 3.3 + Math.random() * 1.5, type: 'anomaly', text: pick(ODD_TEXT), done: false });
    if (Math.random() < 0.75) plan.push({ t: 6.1 + Math.random() * 1.9, type: 'moment', text: pick(MOMENT_TEXT), done: false });
    roll = {
      source: source,
      t0: performance.now(),
      plan: plan,
      frames: 0,
      sumFraming: 0,
      sumStab: 0,
      sumLight: 0,
      inFrame: 0,
      momentFired: false,
      momentCaptured: 0,
      anomalySeen: false,
      anomalyCaptured: false,
      longWarned: false
    };
    rolling = true;
    els.vfEvents.innerHTML = '';
    els.vfReport.hidden = true;
    els.vfReport.classList.remove('show');
    els.vf.classList.add('rolling');
    els.vf.classList.remove('report-open');
    lastMoveT = performance.now();
    if (TTL.Audio) TTL.Audio.sfx.recStart();
    addEvent('Rolling. Hold it steady.', 'good');
    if (!raf) { active = true; raf = requestAnimationFrame(loop); }
  }

  function cancelRoll() {
    rolling = false;
    roll = null;
    els.vf.classList.remove('rolling');
    els.vfEvents.innerHTML = '';
    els.vfTime.textContent = '00:00:00';
    idleUpdate();
  }

  function stopRoll() {
    if (!rolling || !roll) return;
    const now = performance.now();
    const dur = (now - roll.t0) / 1000;
    if (dur < 0.18) { cancelRoll(); return; }
    finishRoll(dur);
  }

  function finishRoll(dur) {
    const r = roll;
    const avg = function (sum) { return r.frames ? sum / r.frames : 0; };
    const frac = r.frames ? r.inFrame / r.frames : 0;
    const framing = clamp(avg(r.sumFraming) * 100, 0, 100);
    const stability = clamp(avg(r.sumStab) * 100, 0, 100);
    const light = clamp(avg(r.sumLight) * 100, 0, 100);
    const novelty = clamp(48 + (r.anomalyCaptured ? 34 : 0) + Math.min(14, frac * dur * 2.4), 0, 100);
    let moment;
    if (r.anomalyCaptured) moment = 96;
    else if (r.momentCaptured > 0) moment = clamp(78 + (r.momentCaptured - 1) * 6 + frac * 6, 0, 94);
    else if (r.momentFired) moment = 34;
    else moment = 16 + frac * 20;
    const length = lengthScore(dur);

    const scores = {
      framing: Math.round(framing),
      stability: Math.round(stability),
      light: Math.round(light),
      novelty: Math.round(novelty),
      moment: Math.round(moment),
      length: Math.round(length)
    };
    let total = 0;
    TTL.axes.forEach(function (ax) { total += scores[ax.id] * ax.weight; });
    total = Math.round(total);
    const grade = gradeFor(total);

    roll = null;
    rolling = false;
    els.vf.classList.remove('rolling');
    if (TTL.Audio) TTL.Audio.sfx.recStop();
    updateBars(scores);
    showReport(scores, total, grade, dur);
  }

  function showReport(scores, total, grade, dur) {
    reportOpen = true;
    els.vf.classList.add('report-open');
    els.vfSubject.classList.remove('in');
    els.vfStamp.textContent = grade;
    els.vfStamp.setAttribute('data-grade', grade);
    els.vfReportK.textContent = 'Clip report. ' + dur.toFixed(1) + 's, ' + shot.lens + ' lens';
    els.vfReportLine.textContent = TTL.grades[grade].line;
    els.vfReportTotal.textContent = 'Score ' + String(total).padStart(3, '0');
    els.vfReportBars.innerHTML = TTL.axes.map(function (ax, i) {
      const v = scores[ax.id];
      return '<div class="rb" style="--v:' + v + '%;--d:' + (140 + i * 80) + 'ms"><span>' + ax.label + '</span><i><b></b></i><em>' + v + '</em></div>';
    }).join('');
    els.vfReport.hidden = false;
    void els.vfReport.offsetWidth;
    requestAnimationFrame(function () {
      if (!reportOpen) return;
      els.vfReport.classList.add('show');
      setTimeout(function () {
        if (reportOpen) {
          try { els.vfAgain.focus({ preventScroll: true }); } catch (e) {}
        }
      }, 380);
    });
    if (TTL.Audio) {
      TTL.Audio.sfx.stamp();
      if (grade === 'S' || grade === 'A') {
        setTimeout(function () { TTL.Audio.sfx.declassify(); }, 200);
      }
    }
  }

  function hideReport() {
    reportOpen = false;
    els.vf.classList.remove('report-open');
    els.vfReport.classList.remove('show');
    els.vfReport.hidden = true;
  }

  function loop() {
    raf = 0;
    if (!active && !rolling) return;
    const now = performance.now();

    if (rolling && roll) {
      const el = (now - roll.t0) / 1000;
      if (el >= 12) { stopRoll(); return; }
      if (now - lastMoveT > 130) speed = 0;
      const pr = proxAt(px, py);
      const inside = pr.inside;
      els.vfSubject.classList.toggle('in', inside);
      const stab = clamp(1 - speed / 2.0, 0, 1);
      const lightRaw = torch
        ? (0.9 + (inside ? 0.1 : 0))
        : (0.4 + (inside ? 0.1 : 0) + 0.12 * pr.prox);

      roll.frames++;
      roll.sumFraming += pr.prox;
      roll.sumStab += stab;
      roll.sumLight += clamp(lightRaw, 0, 1);
      if (inside) roll.inFrame++;

      for (let i = 0; i < roll.plan.length; i++) {
        const ev = roll.plan[i];
        if (ev.done || el < ev.t) continue;
        ev.done = true;
        if (ev.type === 'moment') {
          roll.momentFired = true;
          if (inside) {
            roll.momentCaptured++;
            addEvent('Got the moment', 'good');
          } else {
            addEvent('Missed the moment. Out of frame.', 'warn');
          }
        } else {
          roll.anomalySeen = true;
          addEvent(ev.text, 'warn');
          if (inside) {
            roll.anomalyCaptured = true;
            addEvent('Caught it in frame', 'good');
          } else {
            addEvent('Missed it. Out of frame.', 'warn');
          }
        }
      }
      if (!roll.longWarned && el > 10.1) {
        roll.longWarned = true;
        addEvent('Running long. Cut it.', 'warn');
      }

      els.vfTime.textContent = fmtTC(el);

      const fr = roll.frames ? roll.sumFraming / roll.frames : 0;
      const st = roll.frames ? roll.sumStab / roll.frames : 0;
      const li = roll.frames ? roll.sumLight / roll.frames : 0;
      const frac = roll.frames ? roll.inFrame / roll.frames : 0;
      const liveNovelty = 48 + (roll.anomalyCaptured ? 34 : 0) + Math.min(14, frac * el * 2.4);
      let liveMoment;
      if (roll.anomalyCaptured) liveMoment = 96;
      else if (roll.momentCaptured > 0) liveMoment = clamp(78 + (roll.momentCaptured - 1) * 6 + frac * 6, 0, 94);
      else if (roll.momentFired) liveMoment = 34;
      else liveMoment = 16 + frac * 20;
      updateBars({
        framing: fr * 100,
        stability: st * 100,
        light: li * 100,
        novelty: liveNovelty,
        moment: liveMoment,
        length: lengthScore(el)
      });
    } else if (active && !reportOpen) {
      if (now - lastIdlePaint > 90) {
        lastIdlePaint = now;
        idleUpdate();
      }
    }

    if (active || rolling) raf = requestAnimationFrame(loop);
  }

  function onPointerMove(e) {
    const g = geometry();
    const x = clamp((e.clientX - g.left) / g.w * 100, 1, 99);
    const y = clamp((e.clientY - g.top) / g.h * 100, 1, 99);
    const now = performance.now();
    if (hasPointer) {
      const dt = Math.max(1, now - lastMoveT);
      const dx = (x - px) / 100 * g.w;
      const dy = (y - py) / 100 * g.h;
      speed = Math.sqrt(dx * dx + dy * dy) / dt;
      lastMoveT = now;
    }
    px = x;
    py = y;
    hasPointer = true;
    lastMoveT = now;
    setPointerVars(x, y);
    if (!rolling) idleUpdate();
  }

  function onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const g = geometry();
    const x = clamp((e.clientX - g.left) / g.w * 100, 1, 99);
    const y = clamp((e.clientY - g.top) / g.h * 100, 1, 99);
    px = x;
    py = y;
    hasPointer = true;
    speed = 0;
    lastMoveT = performance.now();
    setPointerVars(x, y);
    if (reportOpen) return;
    e.preventDefault();
    startRoll('pointer');
  }

  function onKeyDown(e) {
    if (e.defaultPrevented) return;
    if (e.code === 'Space' || e.key === ' ') {
      if (reportOpen || e.repeat) return;
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      if (tag === 'BUTTON' || tag === 'A' || tag === 'INPUT') {
        if (document.activeElement !== els.vf) return;
      }
      if (hovering || document.activeElement === els.vf) {
        e.preventDefault();
        startRoll('key');
      }
    } else if (e.key === 'l' || e.key === 'L') {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (inView) setTorch(!torch);
    } else if (e.key === 'n' || e.key === 'N' || e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!(hovering || document.activeElement === els.vf)) return;
      if (rolling) return;
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (document.activeElement && document.activeElement.isContentEditable)) return;
      e.preventDefault();
      const back = e.key === 'ArrowLeft';
      stepShot(back ? -1 : 1);
    }
  }

  function onKeyUp(e) {
    if (e.code === 'Space' && rolling && roll && roll.source === 'key') {
      e.preventDefault();
      stopRoll();
    }
  }

  function init() {
    els = {
      vf: $('vf'),
      vfScene: $('vfScene'),
      vfTime: $('vfTime'),
      vfLens: $('vfLens'),
      vfTorch: $('vfTorch'),
      vfSubject: $('vfSubject'),
      vfSubjectLabel: $('vfSubjectLabel'),
      vfEvents: $('vfEvents'),
      vfBars: $('vfBars'),
      vfReport: $('vfReport'),
      vfStamp: $('vfStamp'),
      vfReportK: $('vfReportK'),
      vfReportLine: $('vfReportLine'),
      vfReportBars: $('vfReportBars'),
      vfReportTotal: $('vfReportTotal'),
      vfAgain: $('vfAgain'),
      vfTorchBtn: $('vfTorchBtn'),
      vfNextBtn: $('vfNextBtn'),
      vfShots: $('vfShots')
    };
    if (!els.vf) return;
    ready = true;

    els.vfBars.innerHTML = TTL.axes.map(function (ax) {
      return '<span class="vf-bar" data-axis="' + ax.id + '" data-k="' + BAR_KEY[ax.id] + '">' + BAR_KEY[ax.id] + '<i><b></b></i></span>';
    }).join('');
    els.barFills = {};
    TTL.axes.forEach(function (ax) {
      els.barFills[ax.id] = els.vfBars.querySelector('[data-axis="' + ax.id + '"] b');
    });

    if (els.vfShots) {
      els.vfShots.innerHTML = SHOTS.map(function (s, i) {
        return '<button class="vf-shot" type="button" data-shot="' + i + '" aria-pressed="false">' +
          '<i>' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</i>' +
          '<span>' + s.label + '</span>' +
          '<em>' + s.lens + '</em>' +
        '</button>';
      }).join('');
      els.vfShots.addEventListener('click', function (e) {
        const b = e.target.closest ? e.target.closest('.vf-shot') : null;
        if (!b) return;
        const target = Number(b.getAttribute('data-shot'));
        if (!isFinite(target)) return;
        if (rolling) return;
        if (reportOpen) hideReport();
        prepShot(target, true);
        idleUpdate();
        if (TTL.Audio && TTL.Audio.sfx.click) TTL.Audio.sfx.click();
      });
    }

    prepShot(0, true);
    setPointerVars(px, py);

    els.vf.addEventListener('pointermove', onPointerMove);
    els.vf.addEventListener('pointerdown', onPointerDown);
    els.vf.addEventListener('pointerenter', function () { hovering = true; });
    els.vf.addEventListener('pointerleave', function () { hovering = false; });
    els.vfTorchBtn.addEventListener('click', function (e) {
      e.preventDefault();
      setTorch(!torch);
    });
    const again = function (e) {
      e.preventDefault();
      e.stopPropagation();
      stepShot(1);
    };
    if (els.vfAgain) els.vfAgain.addEventListener('click', again);
    if (els.vfNextBtn) els.vfNextBtn.addEventListener('click', again);

    window.addEventListener('pointerup', function () {
      if (rolling && roll && roll.source === 'pointer') stopRoll();
    });
    window.addEventListener('pointercancel', function () {
      if (rolling && roll && roll.source === 'pointer') stopRoll();
    });
    window.addEventListener('blur', function () { if (rolling) stopRoll(); });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          active = en.isIntersecting;
          inView = en.isIntersecting && en.intersectionRatio >= 0.25;
          if (active && !raf) raf = requestAnimationFrame(loop);
        });
      }, { threshold: [0, 0.25, 0.5] }).observe(els.vf);
    } else {
      active = true;
      inView = true;
      raf = requestAnimationFrame(loop);
    }
    idleUpdate();
  }

  function boot() {
    if (!$('vf')) return;
    if (!('IntersectionObserver' in window)) { init(); return; }
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          io.disconnect();
          init();
        }
      });
    }, { rootMargin: '600px 0px' });
    io.observe($('vf'));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
