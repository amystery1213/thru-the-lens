/* ==========================================================================
   THRU THE LENS — main.js
   gate · chrome HUD · renderers · reveals · modal · scroll transforms · morph
   ========================================================================== */
(function () {
  'use strict';

  const TTL = (window.TTL = window.TTL || {});
  const doc = document;
  const root = doc.documentElement;
  const body = doc.body;
  const $ = (sel, ctx) => (ctx || doc).querySelector(sel);
  const $$ = (sel, ctx) => Array.prototype.slice.call((ctx || doc).querySelectorAll(sel));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const pad2 = (n) => (n < 10 ? '0' + n : '' + n);
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const reduceQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fineQ = window.matchMedia('(hover: hover) and (pointer: fine)');
  let isReduced = reduceQ.matches;
  const sfx = (name) => {
    try { if (TTL.Audio && TTL.Audio.sfx && TTL.Audio.sfx[name]) TTL.Audio.sfx[name](); } catch (e) {}
  };

  /* --------------------------- SMOOTH SCROLL (Lenis) ----------------------- */
  let lenis = null;

  function initLenis() {
    if (lenis || isReduced || typeof window.Lenis !== 'function') return;
    try {
      lenis = new window.Lenis({
        lerp: 0.12,
        wheelMultiplier: 1,
        touchMultiplier: 1.6,
        smoothWheel: true,
        syncTouch: false,
        anchors: false,
        stopInertiaOnNavigate: true,
        prevent: (node) => !!(node && node.closest && node.closest('.loop-rail'))
      });
      if (!entered) lenis.stop();
    } catch (e) { lenis = null; }
  }

  function scrollLenis(immediate) {
    return lenis ? { immediate: !!immediate, force: true } : null;
  }

  function scrollToY(top, immediate) {
    if (lenis) {
      lenis.scrollTo(top, immediate
        ? { immediate: true, force: true }
        : { duration: 1, easing: (t) => 1 - Math.pow(1 - t, 4) });
      return;
    }
    try { window.scrollTo({ top: top, behavior: (immediate || isReduced) ? 'auto' : 'smooth' }); }
    catch (e) { window.scrollTo(0, top); }
  }

  /* ------------------------------- GATE ---------------------------------- */
  const gate = $('#gate');
  const btnPlay = $('#btnPlay');
  const btnMuted = $('#btnMuted');
  const soundBtn = $('#soundBtn');
  let entered = false;

  function syncSound() {
    if (!soundBtn) return;
    const on = !!(TTL.Audio && TTL.Audio.isOn && TTL.Audio.isOn());
    soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    const lab = $('.sound-label', soundBtn);
    if (lab) lab.textContent = on ? 'Sound on' : 'Sound off';
  }

  function enter(withSound) {
    if (entered) return;
    entered = true;
    if (withSound && TTL.Audio) {
      try { TTL.Audio.enable(); } catch (e) {}
      sfx('recStart');
    }
    body.classList.add('entered');
    body.classList.remove('locked');
    /* the logo's clip-path wipe is one-shot: once the wipe lands, drop the
       clip so drop-shadows render unclipped instead of showing box edges */
    setTimeout(() => { body.classList.add('clip-done'); }, isReduced ? 30 : 1700);
    if (gate) {
      gate.classList.add('done');
      gate.setAttribute('aria-hidden', 'true');
      setTimeout(() => { if (gate) gate.hidden = true; }, 950);
    }
    syncSound();
    if (btnPlay) btnPlay.blur();
    if (lenis) lenis.start();
    requestAnimationFrame(() => { layout(); });
  }

  if (btnPlay) btnPlay.addEventListener('click', () => enter(true));
  if (btnMuted) btnMuted.addEventListener('click', () => enter(false));
  if (soundBtn) soundBtn.addEventListener('click', () => {
    if (!TTL.Audio) return;
    TTL.Audio.toggle();
    syncSound();
    if (TTL.Audio.isOn()) sfx('click');
  });
  syncSound();

  /* ------------------------------ SHUTTER --------------------------------- */
  /* six-blade iris: a hexagon hole that closes to black on snap and blooms
     back open on the reloaded page when ?snap=1 lands */
  const flashEl = $('#flash');
  const shutterEl = $('#shutter');
  const shFill = shutterEl ? $('.shutter-fill', shutterEl) : null;
  const shEdge = shutterEl ? $('.shutter-edge', shutterEl) : null;
  const shSeams = shutterEl ? $('.shutter-seams', shutterEl) : null;
  let snapping = false;
  let irisK = 0;
  let irisFrom = 0;
  let irisTarget = 1;
  let irisT0 = 0;
  let irisDur = 0;
  let irisRaf = 0;
  let irisCb = null;

  function paintIris(k) {
    if (!shutterEl || !shFill) return;
    irisK = k;
    const W = window.innerWidth || 1;
    const H = window.innerHeight || 1;
    const cx = W / 2;
    const cy = H / 2;
    const S = Math.hypot(cx, cy) * 1.42;
    const R = Math.max(0, S * (1 - k));
    const rot = (-3.1 + k * 30) * Math.PI / 180;
    const step = Math.PI / 3;
    const px = [];
    const py = [];
    for (let i = 0; i < 6; i++) {
      const a = rot + i * step;
      px.push((cx + Math.cos(a) * R).toFixed(1));
      py.push((cy + Math.sin(a) * R).toFixed(1));
    }
    let hex = 'M' + px[0] + ' ' + py[0];
    for (let i = 1; i < 6; i++) hex += 'L' + px[i] + ' ' + py[i];
    hex += 'Z';
    shFill.setAttribute('d', 'M0 0H' + W + 'V' + H + 'H0Z' + hex);
    if (shEdge) shEdge.setAttribute('d', R > 0.6 ? hex : '');
    if (shSeams) {
      let d = '';
      if (R > 0.6) {
        const rr = S * 1.08;
        for (let i = 0; i < 6; i++) {
          const sa = rot + i * step + 0.42;
          d += 'M' + px[i] + ' ' + py[i] + 'L' + (cx + Math.cos(sa) * rr).toFixed(1) + ' ' + (cy + Math.sin(sa) * rr).toFixed(1);
        }
      }
      shSeams.setAttribute('d', d);
    }
    shutterEl.style.visibility = k <= 0.002 ? 'hidden' : 'visible';
  }

  function irisTo(target, dur, done) {
    if (irisRaf) { cancelAnimationFrame(irisRaf); irisRaf = 0; }
    irisCb = done || null;
    if (!dur || Math.abs(target - irisK) < 0.0005) {
      paintIris(target);
      const cb = irisCb;
      irisCb = null;
      if (cb) cb();
      return;
    }
    irisFrom = irisK;
    irisTarget = target;
    irisT0 = performance.now();
    irisDur = dur;
    const tick = (now) => {
      const t = Math.min(1, (now - irisT0) / irisDur);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      paintIris(irisFrom + (irisTarget - irisFrom) * e);
      if (t < 1) { irisRaf = requestAnimationFrame(tick); return; }
      irisRaf = 0;
      paintIris(irisTarget);
      const cb = irisCb;
      irisCb = null;
      if (cb) cb();
    };
    irisRaf = requestAnimationFrame(tick);
  }

  paintIris(0);

  /* the nav aperture mark is the release: close the blades, flash, reload */
  function snap() {
    if (snapping || !entered) return;
    snapping = true;
    sfx('shutter');
    body.classList.add('is-snapping');
    if (flashEl) {
      flashEl.classList.remove('fire');
      void flashEl.offsetWidth;
      flashEl.classList.add('fire');
    }
    irisTo(1, isReduced ? 0 : 340);
    const go = () => {
      try {
        const u = new URL(location.href);
        u.searchParams.set('nointro', '1');
        u.searchParams.set('snap', '1');
        u.hash = '';
        location.replace(u.toString());
      } catch (e) { location.reload(); }
    };
    setTimeout(go, isReduced ? 80 : 620);
  }

  /* skip the gate for deep links / ?nointro */
  const autoSkip = /[?&]nointro\b/.test(location.search) || (location.hash && location.hash !== '#top');
  const bootSnap = /[?&]snap\b/.test(location.search);
  if (autoSkip) {
    if (bootSnap) {
      body.classList.add('boot-snap');
      if (gate) gate.hidden = true;
      paintIris(1);
    }
    enter(false);
    if (bootSnap) {
      if (flashEl) flashEl.classList.add('boot');
      requestAnimationFrame(() => requestAnimationFrame(() => {
        body.classList.remove('boot-snap');
        irisTo(0, isReduced ? 0 : 720);
      }));
    }
  }

  /* ------------------------------- HUD ----------------------------------- */
  const elTC = $('#tc');
  const elDate = $('#dateStamp');
  const elClock = $('#clock');
  const elScroll = $('#scrollBar');
  const elBatt = $('#battery');
  const elBattText = $('#battText');
  const elStorage = $('#storageText');
  const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  let lastClockSec = -1;

  function tickClock() {
    const d = new Date();
    const s = d.getSeconds();
    if (s === lastClockSec) return;
    lastClockSec = s;
    if (elDate) elDate.textContent = MONTHS[d.getMonth()] + ' ' + d.getDate() + ' ' + d.getFullYear();
    if (elClock) {
      let h = d.getHours();
      const ap = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      elClock.textContent = h + ':' + pad2(d.getMinutes()) + ' ' + ap;
    }
  }

  function tickTC(now) {
    if (!elTC) return;
    const t = now / 1000;
    elTC.textContent = pad2(Math.floor(t / 3600) % 24) + ':' + pad2(Math.floor(t / 60) % 60) + ':' +
      pad2(Math.floor(t) % 60) + ':' + pad2(Math.floor((t % 1) * 24));
  }

  /* --------------------------- RENDER · LOOP ------------------------------ */
  const LOOP_SCENES = ['cta', 'room13', 'motel', 'mall', 'hospital', 'subway', 'waterpark', 'quarry', 'hero'];
  const loopTrack = $('#loopTrack');
  const loopCards = [];
  const loopShots = [];

  function renderLoop() {
    if (!loopTrack || !TTL.loop) return;
    loopTrack.innerHTML = TTL.loop.map((step, i) =>
      '<article class="loop-card" data-i="' + i + '">' +
        '<div class="loop-shot" data-scene="' + (LOOP_SCENES[i] || 'hero') + '">' +
          '<div class="loop-shot-grade"></div>' +
          '<span class="loop-shot-rec"><i></i>REC</span>' +
          '<span class="loop-shot-n">' + esc(step.n) + '</span>' +
          '<div class="loop-tile-copy"><h4>' + esc(step.name) + '</h4><p>' + esc(step.text) + '</p></div>' +
        '</div>' +
      '</article>'
    ).join('');
    $$('.loop-card', loopTrack).forEach((c) => {
      loopCards.push(c);
      loopShots.push($('.loop-shot', c));
    });
    if (loopCards[0]) loopCards[0].classList.add('is-active');
    if (TTL.Scenes && TTL.Scenes.apply) TTL.Scenes.apply(loopTrack);
  }

  /* ------------------------- REDACTION (anomaly copy) --------------------- */
  function redactBars(text) {
    return String(text).split(/\s+/).filter(Boolean).map((w, i) => {
      const letters = w.replace(/[^\p{L}\p{N}]/gu, '').length || w.length;
      const c = clamp(letters, 1, 13);
      const d = Math.min(i * 24, 600);
      const o = (0.84 + ((i * 37) % 11) * 0.016).toFixed(2);
      return '<i style="--c:' + c + ';--d:' + d + 'ms;--o:' + o + '"></i>';
    }).join('');
  }

  function redactBlock(text) {
    return '<span class="redact">' +
      '<span class="redact-text">' + esc(text) + '</span>' +
      '<span class="redact-mask" aria-hidden="true">' + redactBars(text) + '</span>' +
    '</span>';
  }

  /* --------------------------- RENDER · PLACES ---------------------------- */
  const placesTrack = $('#placesTrack');
  const placesRail = $('#placesRail');
  const placesEl = $('#places');
  const placesCards = [];
  const placeMedias = [];

  function renderPlaces() {
    if (!placesTrack || !TTL.locations) return;
    const total = TTL.locations.length;
    placesTrack.innerHTML = TTL.locations.map((loc, i) => {
      const isClear = loc.stamp === 'clear';
      return '<article class="place-panel" data-id="' + esc(loc.id) + '" data-stamp="' + (isClear ? 'clear' : 'lock') + '" data-i="' + i + '">' +
        '<div class="place-bg" data-scene="' + esc(loc.scene) + '" aria-hidden="true"></div>' +
        '<div class="place-shade" aria-hidden="true"></div>' +
        '<div class="place-panel-in wrap">' +
          '<div class="place-top">' +
            '<span class="place-top-n">Site ' + esc(loc.num) + ' of ' + pad2(total) + '</span>' +
            '<span class="place-tier">' + esc(loc.tier) + '</span>' +
            '<div class="place-top-actions">' +
              '<button class="place-look" type="button" data-look="' + i + '" aria-label="Open the full still for ' + esc(loc.name) + '">' +
                '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M1 5V1h4M11 1h4v4M15 11v4h-4M5 15H1v-4"/><circle cx="8" cy="8" r="1.6" fill="currentColor" stroke="none"/></svg>' +
                '<span>View still</span>' +
              '</button>' +
              '<span class="place-stamp">' + (isClear ? 'OPEN' : 'LOCKED') + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="place-copy">' +
            '<span class="place-bignum" aria-hidden="true">' + esc(loc.num) + '</span>' +
            '<div class="place-copy-main">' +
              '<h3 class="place-name">' + esc(loc.name) + '</h3>' +
              '<p class="place-line">' + esc(loc.line) + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="place-foot">' +
            '<div class="place-anomaly">' +
              '<button class="redacted" type="button" aria-expanded="false">' +
                '<span class="redacted-head">' +
                  '<span class="redacted-k"><i aria-hidden="true"></i>Unconfirmed anomaly</span>' +
                  '<span class="redacted-cue">Click to declassify</span>' +
                '</span>' +
                redactBlock(loc.anomaly) +
              '</button>' +
            '</div>' +
            '<dl class="place-meta">' +
              '<div class="pm"><dt>Unlock</dt><dd>' + esc(loc.unlock) + '</dd></div>' +
              '<div class="pm"><dt>Bring</dt><dd>' + esc(loc.tools) + '</dd></div>' +
              '<div class="pm"><dt>Watch</dt><dd>' + esc(loc.hazard) + '</dd></div>' +
            '</dl>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');
    $$('.place-panel', placesTrack).forEach((p) => {
      placesCards.push(p);
      placeMedias.push($('.place-copy', p));
    });
    if (placesRail) {
      placesRail.innerHTML = TTL.locations.map((loc, i) =>
        '<button class="places-rail-btn" type="button" data-i="' + i + '" aria-label="Go to site ' + esc(loc.num) + ', ' + esc(loc.name) + '">' +
          '<span class="rail-n">' + esc(loc.num) + '</span>' +
          '<span class="rail-name">' + esc(loc.name) + '</span>' +
        '</button>'
      ).join('');
      placesRail.addEventListener('click', (e) => {
        const btn = e.target.closest ? e.target.closest('.places-rail-btn') : null;
        if (!btn || !placesEl) return;
        const i = parseInt(btn.getAttribute('data-i'), 10);
        const panel = placesCards[i];
        if (!panel) return;
        const top = Math.round(placesEl.getBoundingClientRect().top + (window.scrollY || 0) + panel.offsetTop);
        sfx('click');
        scrollToY(top);
      });
    }
    if (TTL.Scenes && TTL.Scenes.apply) TTL.Scenes.apply(placesTrack);
  }

  if (placesTrack) {
    placesTrack.addEventListener('click', (e) => {
      const btn = e.target.closest ? e.target.closest('.redacted') : null;
      if (!btn || btn.classList.contains('revealed')) return;
      btn.classList.add('revealed');
      btn.setAttribute('aria-expanded', 'true');
      const cue = $('.redacted-cue', btn);
      if (cue) cue.textContent = 'Declassified';
      sfx('declassify');
    });
  }

  /* ---------------------------- RENDER · ROLES ---------------------------- */
  const ROLE_ICONS = [
    '<svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 9V3h6M25 9V3h-6M3 19v6h6M25 19v6h-6"/><circle cx="14" cy="14" r="4"/></svg>',
    '<svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M14 3l9 11-9 11-9-11z"/><circle cx="14" cy="14" r="2.2"/></svg>',
    '<svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="14" cy="14" r="5"/><path d="M14 2v4M14 22v4M2 14h4M22 14h4M5.5 5.5l2.8 2.8M19.7 19.7l2.8 2.8M22.5 5.5l-2.8 2.8M8.3 19.7l-2.8 2.8"/></svg>',
    '<svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="14" cy="8" r="4"/><path d="M6 25c0-5 3.6-8 8-8s8 3 8 8"/></svg>'
  ];
  const rolesEl = $('#roles');

  function renderRoles() {
    if (!rolesEl || !TTL.roles) return;
    rolesEl.innerHTML = TTL.roles.map((r, i) =>
      '<article class="role reveal" style="--rd:' + (i * 90) + 'ms">' +
        '<div class="role-top"><span>Role ' + pad2(i + 1) + '</span><span>' + (i + 1) + ' of 4</span></div>' +
        '<span class="role-sym" aria-hidden="true">' + (ROLE_ICONS[i] || '') + '</span>' +
        '<h3 class="role-name">' + esc(r.name) + '</h3>' +
        '<p class="role-line">' + esc(r.line) + '</p>' +
      '</article>'
    ).join('');
  }

  /* -------------------------- MODAL · ANOMALIES --------------------------- */
  const modal = $('#anomalyModal');
  const modalList = $('#anomalyList');
  const modalClose = $('#anomalyClose');
  const modalCount = $('#anomalyCount');
  const modalBg = modal ? $('.modal-bg', modal) : null;
  let modalOpen = false;
  let modalPainted = false;
  let revealedCount = 0;
  let lastFocus = null;
  let modalHideTimer = 0;

  function renderAnomalies() {
    if (!modalList || !TTL.anomalies) return;
    modalList.innerHTML = TTL.anomalies.map((a, i) =>
      '<li class="anomaly-row" role="button" tabindex="0" aria-expanded="false">' +
        '<span class="anomaly-site">Site ' + pad2(i + 1) + ', ' + esc(a.site) + '</span>' +
        '<span class="anomaly-flag">Redacted</span>' +
        '<span class="anomaly-body">' + redactBlock(a.text) + '</span>' +
      '</li>'
    ).join('');
  }

  function revealRow(row) {
    if (!row || row.classList.contains('open')) return;
    row.classList.add('open');
    row.setAttribute('aria-expanded', 'true');
    const flag = $('.anomaly-flag', row);
    if (flag) flag.textContent = 'Revealed';
    revealedCount++;
    if (modalCount && TTL.anomalies) modalCount.textContent = revealedCount + ' of ' + TTL.anomalies.length + ' revealed';
    sfx('declassify');
  }

  if (modalList) {
    modalList.addEventListener('click', (e) => {
      const row = e.target.closest ? e.target.closest('.anomaly-row') : null;
      if (row) revealRow(row);
    });
    modalList.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const row = e.target.closest ? e.target.closest('.anomaly-row') : null;
      if (row) { e.preventDefault(); revealRow(row); }
    });
  }

  function openAnomaly() {
    if (!modal || modalOpen) return;
    modalOpen = true;
    if (!modalPainted && modalBg && TTL.Scenes) {
      if (TTL.Scenes.assign) TTL.Scenes.assign(modalBg, 'room13');
      else modalBg.style.backgroundImage = TTL.Scenes.dataUrlCss('room13');
      modalPainted = true;
    }
    lastFocus = doc.activeElement;
    modal.hidden = false;
    void modal.offsetWidth;
    modal.classList.add('show');
    if (lenis) lenis.stop();
    body.classList.add('modal-open');
    if (modalClose) { try { modalClose.focus({ preventScroll: true }); } catch (e) {} }
    sfx('click');
  }

  function closeAnomaly() {
    if (!modal || !modalOpen) return;
    modalOpen = false;
    modal.classList.remove('show');
    body.classList.remove('modal-open');
    if (lenis && entered && !menuOpen) lenis.start();
    clearTimeout(modalHideTimer);
    modalHideTimer = setTimeout(() => { modal.hidden = true; }, 460);
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }

  if (modalClose) modalClose.addEventListener('click', closeAnomaly);
  if (modal) modal.addEventListener('click', (e) => {
    if (e.target === modal || (e.target.classList && e.target.classList.contains('modal-bg'))) closeAnomaly();
  });
  $$('[data-anomaly-open]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); openAnomaly(); }));

  /* ----------------------------- STILL VIEWER ------------------------------ */
  /* full-frame look at any site still. arrows / strip flip through all six,
     Save still downloads the exact 1600x1000 jpeg the site paints */
  const lb = $('#lightbox');
  const lbStill = $('#lbStill');
  const lbFrame = $('#lbFrame');
  const lbTitle = $('#lbTitle');
  const lbTier = $('#lbTier');
  const lbStamp = $('#lbStamp');
  const lbCount = $('#lbCount');
  const lbLine = $('#lbLine');
  const lbShots = $('#lbShots');
  const lbStrip = $('#lbStrip');
  const lbSave = $('#lbSave');
  const lbClose = $('#lbClose');
  const lbPrev = $('#lbPrev');
  const lbNext = $('#lbNext');
  const LB_LOCS = TTL.locations || [];
  let lbOpen = false;
  let lbIdx = 0;
  let lbLastFocus = null;
  let lbHideTimer = 0;
  let lbStripBuilt = false;
  let lbTouchX = 0;
  let lbTouchY = 0;

  function lbSceneUrl(loc) {
    if (!loc || !TTL.Scenes) return '';
    try { return TTL.Scenes.get(loc.scene) || ''; } catch (e) { return ''; }
  }

  function lbBuildStrip() {
    if (lbStripBuilt || !lbStrip) return;
    lbStripBuilt = true;
    lbStrip.innerHTML = LB_LOCS.map((loc, i) =>
      '<button class="lb-thumb" type="button" data-i="' + i + '" aria-label="Site ' + esc(loc.num) + ', ' + esc(loc.name) + '">' +
        '<span class="lb-thumb-n">' + esc(loc.num) + '</span>' +
      '</button>'
    ).join('');
    $$('.lb-thumb', lbStrip).forEach((btn, i) => {
      if (TTL.Scenes && TTL.Scenes.assign) TTL.Scenes.assign(btn, LB_LOCS[i].scene);
      else if (LB_LOCS[i]) { const u = lbSceneUrl(LB_LOCS[i]); if (u) btn.style.backgroundImage = 'url("' + u + '")'; }
    });
  }

  function lbRender(i, cut) {
    const loc = LB_LOCS[i];
    if (!loc) return;
    lbIdx = i;
    const url = lbSceneUrl(loc);
    if (lbStill) lbStill.style.backgroundImage = url ? 'url("' + url + '")' : '';
    if (lbTitle) lbTitle.textContent = loc.name;
    if (lbTier) lbTier.textContent = loc.tier || '';
    if (lbStamp) lbStamp.textContent = loc.stamp === 'clear' ? 'OPEN' : 'LOCKED';
    if (lb) lb.classList.toggle('is-lock', loc.stamp !== 'clear');
    if (lbCount) lbCount.textContent = 'Site ' + loc.num + ' of ' + pad2(LB_LOCS.length) + ' · ' + loc.status;
    if (lbLine) lbLine.textContent = loc.line || '';
    if (lbShots) {
      const shots = loc.shots || [];
      lbShots.innerHTML = shots.length
        ? '<span class="lb-shots-k">Shot list</span>' + shots.map((s, k) =>
            '<span class="lb-shot"><i>' + pad2(k + 1) + '</i>' + esc(s) + '</span>').join('')
        : '';
    }
    if (lbSave) {
      lbSave.setAttribute('href', url || '#');
      lbSave.setAttribute('download', 'ttl-site-' + loc.num + '-' + loc.id + '.jpg');
    }
    if (lbStrip) {
      $$('.lb-thumb', lbStrip).forEach((b, k) => {
        b.classList.toggle('on', k === i);
        b.setAttribute('aria-pressed', k === i ? 'true' : 'false');
      });
    }
    if (cut && lbFrame && !isReduced) {
      lbFrame.classList.remove('cut');
      void lbFrame.offsetWidth;
      lbFrame.classList.add('cut');
    }
    try { history.replaceState(null, '', '#still-' + loc.id); } catch (e) {}
  }

  function openLightbox(i) {
    if (!lb || lbOpen || !LB_LOCS.length) return;
    const idx = ((i % LB_LOCS.length) + LB_LOCS.length) % LB_LOCS.length;
    lbOpen = true;
    lbLastFocus = doc.activeElement;
    lbBuildStrip();
    if (lbFrame) lbFrame.classList.remove('cut');
    lb.hidden = false;
    lb.scrollTop = 0;
    void lb.offsetWidth;
    lb.classList.add('show');
    body.classList.add('modal-open');
    if (lenis) lenis.stop();
    lbRender(idx, false);
    if (lbClose) { try { lbClose.focus({ preventScroll: true }); } catch (e) {} }
    sfx('click');
  }

  function closeLightbox() {
    if (!lb || !lbOpen) return;
    lbOpen = false;
    lb.classList.remove('show');
    body.classList.remove('modal-open');
    if (lenis && entered && !menuOpen && !modalOpen) lenis.start();
    clearTimeout(lbHideTimer);
    lbHideTimer = setTimeout(() => { if (!lbOpen) lb.hidden = true; }, 420);
    if (/^#still-/.test(location.hash || '')) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    }
    if (lbLastFocus && lbLastFocus.focus) { try { lbLastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }

  function lightboxStep(dir) {
    if (!lbOpen || LB_LOCS.length < 2) return;
    lbRender((lbIdx + dir + LB_LOCS.length) % LB_LOCS.length, true);
    sfx('click');
  }

  if (lb) {
    lb.addEventListener('click', (e) => {
      const t = e.target;
      if (t === lb || (t.classList && t.classList.contains('lightbox-bg'))) closeLightbox();
    });
    if (lbClose) lbClose.addEventListener('click', closeLightbox);
    if (lbPrev) lbPrev.addEventListener('click', () => lightboxStep(-1));
    if (lbNext) lbNext.addEventListener('click', () => lightboxStep(1));
    if (lbStrip) lbStrip.addEventListener('click', (e) => {
      const b = e.target.closest ? e.target.closest('.lb-thumb') : null;
      if (!b || !lbOpen) return;
      const i = parseInt(b.getAttribute('data-i'), 10);
      if (i === lbIdx) return;
      lbRender(i, true);
      sfx('click');
    });
    if (lbSave) lbSave.addEventListener('click', () => sfx('shutter'));
    if (lbFrame) {
      /* horizontal swipe on touch flips sites */
      lbFrame.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'touch') return;
        lbTouchX = e.clientX; lbTouchY = e.clientY;
      });
      lbFrame.addEventListener('pointerup', (e) => {
        if (e.pointerType !== 'touch') return;
        const dx = e.clientX - lbTouchX;
        const dy = e.clientY - lbTouchY;
        if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) lightboxStep(dx < 0 ? 1 : -1);
      });
    }
  }
  doc.addEventListener('click', (e) => {
    const b = e.target.closest ? e.target.closest('[data-look]') : null;
    if (!b) return;
    e.preventDefault();
    openLightbox(parseInt(b.getAttribute('data-look'), 10) || 0);
  });

  /* ------------------------------- REWIND --------------------------------- */
  const rewind = $('#rewind');
  const rewindText = $('#rewindText');
  const REW_WORDS = ['REWIND', 'REWINDING', 'R E W I N D', 'REWINDING'];
  let rewTimer = 0;
  let rewScramble = 0;

  function triggerRewind() {
    if (!rewind || rewTimer) return;
    let i = 0;
    rewind.classList.add('on');
    body.classList.add('is-rewinding');
    sfx('glitch');
    rewScramble = setInterval(() => {
      i++;
      if (rewindText) rewindText.textContent = REW_WORDS[i % REW_WORDS.length];
    }, 110);
    /* tape spool: the page itself winds back to the head while the deck rolls */
    const from = window.scrollY || 0;
    if (from > 2) {
      if (lenis) {
        lenis.scrollTo(0, {
          duration: isReduced ? 0 : 0.95,
          easing: (t) => 1 - Math.pow(1 - t, 4),
          force: true,
          lock: true
        });
      } else if (isReduced) {
        window.scrollTo(0, 0);
      } else {
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
      }
    }
    if (loopRail) goLoop(0, true);
    if (rewindText) rewindText.classList.add('spin');
    rewTimer = setTimeout(() => {
      clearInterval(rewScramble);
      rewind.classList.remove('on');
      body.classList.remove('is-rewinding');
      if (rewindText) { rewindText.textContent = 'REWIND'; rewindText.classList.remove('spin'); }
      rewTimer = 0;
    }, isReduced ? 320 : 980);
  }

  /* ------------------------------- KEYS ----------------------------------- */
  let keyBuf = '';
  doc.addEventListener('keydown', (e) => {
    if (e.defaultPrevented) return;
    const t = e.target;
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!entered) return;
    if (e.key === 'Escape') {
      if (lbOpen) closeLightbox();
      else if (modalOpen) closeAnomaly();
      return;
    }
    if (lbOpen) {
      if (e.key === 'ArrowRight') { e.preventDefault(); lightboxStep(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); lightboxStep(-1); }
      return;
    }
    if (e.key.length === 1) {
      keyBuf = (keyBuf + e.key.toLowerCase()).slice(-4);
      if (keyBuf === 'lens') {
        keyBuf = '';
        if (!modalOpen) openAnomaly();
        return;
      }
    }
    if ((e.key === 'r' || e.key === 'R') && !modalOpen) triggerRewind();
    if ((e.key === 'p' || e.key === 'P') && !modalOpen) snap();
  });

  /* --------------------------- HEADINGS · SPLIT --------------------------- */
  function splitKinetic() {
    const punct = /^[.,;:!?…]+$/;
    const pushText = (text, out, state) => {
      text.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { out.push(doc.createTextNode(' ')); return; }
        if (punct.test(part) && state.last) {
          state.last.appendChild(doc.createTextNode(part));
          return;
        }
        const w = doc.createElement('span');
        w.className = 'w';
        w.style.setProperty('--i', state.i++);
        w.textContent = part;
        state.last = w;
        out.push(w);
      });
    };
    $$('.mline > span').forEach((span) => {
      if (span.dataset.split === '1') return;
      span.dataset.split = '1';
      const state = { i: 0, last: null };
      const out = [];
      Array.prototype.forEach.call(span.childNodes, (node) => {
        if (node.nodeType === 3) {
          pushText(node.textContent, out, state);
        } else if (node.nodeType === 1) {
          const clone = node.cloneNode(false);
          const inner = [];
          Array.prototype.forEach.call(node.childNodes, (child) => {
            if (child.nodeType === 3) pushText(child.textContent, inner, state);
            else inner.push(child.cloneNode(true));
          });
          inner.forEach((n) => clone.appendChild(n));
          out.push(clone);
        }
      });
      span.innerHTML = '';
      out.forEach((n) => span.appendChild(n));
      span.classList.add('split');
    });
  }

  /* ------------------------------ REVEALS --------------------------------- */
  function initReveals() {
    $$('.mline').forEach((ml, i, all) => {
      // stagger lines within the same heading block
      const prev = ml.parentElement ? ml.parentElement.querySelectorAll('.mline') : null;
      const idx = prev ? Array.prototype.indexOf.call(prev, ml) : 0;
      ml.style.setProperty('--md', (idx * 95) + 'ms');
    });
    const targets = $$('.reveal, .mline');
    if (!('IntersectionObserver' in window) || isReduced) {
      targets.forEach((t) => t.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
    targets.forEach((t) => io.observe(t));
  }

  /* ------------------------------- NAV ----------------------------------- */
  const nav = $('#nav');
  const navLinks = $$('.nav-links a');
  const navToggle = $('#navToggle');
  const menu = $('#menu');
  let menuOpen = false;
  let menuTimer = 0;

  function setMenu(open) {
    if (!menu || !navToggle || menuOpen === open) return;
    menuOpen = open;
    navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    navToggle.textContent = open ? 'Close' : 'Menu';
    body.classList.toggle('menu-open', open);
    clearTimeout(menuTimer);
    if (open) {
      menu.hidden = false;
      void menu.offsetWidth;
      menu.classList.add('show');
      if (nav) nav.classList.remove('hide');
      if (lenis) lenis.stop();
    } else {
      menu.classList.remove('show');
      menuTimer = setTimeout(() => { menu.hidden = true; }, 420);
      if (lenis && entered && !modalOpen) lenis.start();
    }
  }
  if (navToggle) navToggle.addEventListener('click', () => setMenu(!menuOpen));

  function smoothTo(hash) {
    const id = hash.replace(/^#/, '');
    const target = (id && id !== 'top') ? doc.getElementById(id) : null;
    const top = target ? Math.round(target.getBoundingClientRect().top + (window.scrollY || 0)) : 0;
    scrollToY(top);
  }

  doc.addEventListener('click', (e) => {
    const logo = e.target.closest ? e.target.closest('a.nav-logo') : null;
    if (logo) {
      e.preventDefault();
      if (menuOpen) setMenu(false);
      if (entered) snap();
      return;
    }
    const a = e.target.closest ? e.target.closest('a[data-nav], a[data-scroll]') : null;
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (href.charAt(0) !== '#') return;
    e.preventDefault();
    if (menuOpen) setMenu(false);
    sfx('click');
    smoothTo(href);
  });

  /* ---------------------------- SCENE REFS -------------------------------- */
  const heroEl = $('#top');
  const heroSticky = heroEl ? $('.hero-sticky', heroEl) : null;
  const pitchEl = $('#pitch');
  const scrollxTrack = $('#scrollxTrack');
  const loopWrap = $('#loopWrap');
  const loopRail = $('#loopRail');
  const loopBarEl = $('#loopBar');
  const loopCountEl = $('#loopCount');
  const loopPrev = $('#loopPrev');
  const loopNext = $('#loopNext');
  const cameraEl = $('#camera');
  const vfEl = $('#vf');
  const kitEl = $('#kit');
  const feedEl = $('#feed');
  const phoneEl = feedEl ? ($('.phone', feedEl) || $('#phoneWrap')) : null;
  const crewEl = $('#crew');
  const crewBg = crewEl ? $('.crew-bg', crewEl) : null;
  const placesIndexEl = $('#placesIndex');
  const placesBarEl = $('#placesBar');
  const vp = { w: window.innerWidth, h: window.innerHeight };
  let placesTravel = 0;
  let placesStacked = false;

  /* ------------------------------ LOOP RAIL -------------------------------- */
  let loopCenters = [];
  let loopMax = 0;
  let loopCur = 0;
  let loopDragId = null;
  let loopDragX = 0;
  let loopDragLeft = 0;
  let loopDragV = 0;
  let loopDragT = 0;
  let loopDragLastX = 0;
  let loopSnapTimer = 0;
  let loopTweenRaf = 0;

  function stopLoopTween() {
    if (loopTweenRaf) {
      cancelAnimationFrame(loopTweenRaf);
      loopTweenRaf = 0;
    }
  }

  function measureLoop() {
    if (!loopRail || !loopCards.length) return;
    loopMax = Math.max(1, loopRail.scrollWidth - loopRail.clientWidth);
    loopCenters = loopCards.map((c) => c.offsetLeft + c.offsetWidth / 2);
  }

  function loopIdxAt(left) {
    if (!loopCards.length) return 0;
    const center = left + loopRail.clientWidth / 2;
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < loopCenters.length; i++) {
      const d = Math.abs(loopCenters[i] - center);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  function loopLeftFor(i) {
    if (!loopRail || !loopCenters.length) return 0;
    return clamp(Math.round(loopCenters[i] - loopRail.clientWidth / 2), 0, Math.round(loopMax));
  }

  function goLoop(i, smooth) {
    if (!loopRail || !loopCards.length) return;
    const n = clamp(i, 0, loopCards.length - 1);
    const left = loopLeftFor(n);
    clearTimeout(loopSnapTimer);
    stopLoopTween();
    if (smooth === false || isReduced) { loopRail.scrollLeft = left; return; }
    const from = loopRail.scrollLeft;
    const dist = left - from;
    if (Math.abs(dist) < 1) { loopRail.scrollLeft = left; return; }
    /* one rAF tween for every path (arrows, wheel snap, flick, rewind):
       fast launch, long quartic settle — no second easing layer, no overshoot */
    const dur = clamp(340 + Math.abs(dist) * 0.4, 360, 760);
    const t0 = performance.now();
    const step = (now) => {
      const k = clamp((now - t0) / dur, 0, 1);
      loopRail.scrollLeft = from + dist * (1 - Math.pow(1 - k, 4));
      if (k < 1) loopTweenRaf = requestAnimationFrame(step);
      else { loopTweenRaf = 0; loopRail.scrollLeft = left; }
    };
    loopTweenRaf = requestAnimationFrame(step);
  }

  function armLoopSnap() {
    clearTimeout(loopSnapTimer);
    loopSnapTimer = setTimeout(() => {
      if (!loopRail || loopDragId !== null) return;
      goLoop(loopIdxAt(loopRail.scrollLeft), true);
    }, 160);
  }

  if (loopRail) {
    loopRail.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const unit = e.deltaMode === 1 ? 28 : (e.deltaMode === 2 ? loopRail.clientWidth : 1);
      const dy = e.deltaY * unit;
      if (!dy) return;
      const max = Math.max(0, loopRail.scrollWidth - loopRail.clientWidth);
      const atStart = loopRail.scrollLeft <= 0 && dy < 0;
      const atEnd = loopRail.scrollLeft >= max - 1 && dy > 0;
      if (atStart || atEnd) return;
      e.preventDefault();
      e.stopPropagation();
      stopLoopTween();
      loopRail.scrollLeft += dy;
      armLoopSnap();
    }, { passive: false });

    loopRail.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      loopDragId = e.pointerId;
      loopDragX = e.clientX;
      loopDragLeft = loopRail.scrollLeft;
      loopDragLastX = e.clientX;
      loopDragV = 0;
      loopDragT = performance.now();
      clearTimeout(loopSnapTimer);
      stopLoopTween();
      loopRail.classList.add('is-dragging');
      try { loopRail.setPointerCapture(e.pointerId); } catch (err) {}
    });
    loopRail.addEventListener('pointermove', (e) => {
      if (loopDragId !== e.pointerId) return;
      const now = performance.now();
      const dt = Math.max(1, now - loopDragT);
      loopDragV = loopDragV * 0.6 + ((e.clientX - loopDragLastX) / dt) * 0.4;
      loopDragLastX = e.clientX;
      loopDragT = now;
      loopRail.scrollLeft = loopDragLeft - (e.clientX - loopDragX);
    });
    const endLoopDrag = (e) => {
      if (loopDragId === null || (e && e.pointerId !== loopDragId)) return;
      loopDragId = null;
      loopRail.classList.remove('is-dragging');
      try {
        if (e && loopRail.hasPointerCapture && loopRail.hasPointerCapture(e.pointerId)) loopRail.releasePointerCapture(e.pointerId);
      } catch (err) {}
      /* a flick carries to the next card instead of dead-stopping on the current one */
      const live = performance.now() - loopDragT < 90;
      const projected = clamp(loopRail.scrollLeft - (live ? loopDragV * 190 : 0), 0, loopMax);
      goLoop(loopIdxAt(projected), true);
    };
    loopRail.addEventListener('pointerup', endLoopDrag);
    loopRail.addEventListener('pointercancel', endLoopDrag);
    loopRail.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') armLoopSnap(); }, { passive: true });
  }
  /* arrow clicks target from the last requested card while a smooth scroll is in flight,
     so rapid clicks accumulate and the second press never re-targets the same neighbour */
  let loopPending = -1;
  let loopPendingUntil = 0;
  function loopStep(delta) {
    const base = Date.now() < loopPendingUntil ? loopPending : loopCur;
    const n = clamp(base + delta, 0, loopCards.length - 1);
    loopPending = n;
    loopPendingUntil = Date.now() + 900;
    goLoop(n, true);
  }
  if (loopPrev) loopPrev.addEventListener('click', () => { sfx('click'); loopStep(-1); });
  if (loopNext) loopNext.addEventListener('click', () => { sfx('click'); loopStep(1); });

  /* ----------------------------- HERO FX ---------------------------------- */
  const fx = (function () {
    const cv = $('#heroFx');
    if (!cv) return null;
    const ctx = cv.getContext('2d');
    let W = 0, H = 0, motes = [], nextGlitch = 0, glitchEnd = 0;

    function resize() {
      const host = cv.parentElement;
      if (!host) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = host.clientWidth;
      H = host.clientHeight;
      cv.width = Math.max(1, Math.round(W * dpr));
      cv.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(clamp(W / 24, 28, 70));
      motes = [];
      for (let i = 0; i < count; i++) {
        motes.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: 0.6 + Math.random() * 1.9,
          vx: -0.08 + Math.random() * 0.2,
          vy: -0.03 - Math.random() * 0.16,
          a: 0.06 + Math.random() * 0.22,
          ph: Math.random() * Math.PI * 2,
          tw: 0.0006 + Math.random() * 0.0016,
          warm: Math.random() < 0.55
        });
      }
    }

    function draw(now, visible) {
      if (!W || !H || !visible) return;
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.x += m.vx;
        m.y += m.vy;
        if (m.x < -4) m.x = W + 4; else if (m.x > W + 4) m.x = -4;
        if (m.y < -4) m.y = H + 4; else if (m.y > H + 4) m.y = -4;
        const tw = 0.55 + 0.45 * Math.sin(now * m.tw + m.ph);
        const al = (m.a * tw).toFixed(3);
        ctx.fillStyle = m.warm ? 'rgba(178,236,224,' + al + ')' : 'rgba(207,233,228,' + al + ')';
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, 6.2832);
        ctx.fill();
      }
      if (now > nextGlitch) {
        nextGlitch = now + 2600 + Math.random() * 4200;
        glitchEnd = now + 150 + Math.random() * 130;
      }
      if (now < glitchEnd) {
        for (let k = 0; k < 5; k++) {
          const gy = Math.random() * H;
          const gh = 1 + Math.random() * 3;
          ctx.fillStyle = k % 2 ? 'rgba(159,227,208,0.10)' : 'rgba(207,233,228,0.08)';
          ctx.fillRect(0, gy, W, gh);
        }
        ctx.fillStyle = 'rgba(255,75,62,0.10)';
        ctx.fillRect(0, Math.random() * H, W, 1);
      }
    }

    return { resize: resize, draw: draw };
  })();

  /* ----------------------------- MORPH FRAME ------------------------------ */
  const morph = $('#morphFrame');
  const morphLabel = $('#morphLabel');
  const morphCur = { x: null, y: null, w: null, h: null };
  let morphEl = null;
  let morphSwapT = 0;

  function morphEnabled() { return !isReduced && fineQ.matches && vp.w > 760; }
  function labelClean(s) { return String(s); }

  function setMorphLabel(txt) {
    if (!morph || !morphLabel || morphLabel.textContent === txt) return;
    morph.classList.add('swap');
    clearTimeout(morphSwapT);
    morphSwapT = setTimeout(() => {
      if (morphLabel) morphLabel.textContent = txt;
      if (morph) morph.classList.remove('swap');
    }, 150);
    morph.classList.remove('pulse');
    void morph.offsetWidth;
    morph.classList.add('pulse');
  }

  function pickMorph(r, loopIdx) {
    const mid = vp.h * 0.5;
    const has = (rc) => rc.top <= mid && rc.bottom >= mid;
    if (has(r.hero)) return null;
    if (has(r.loop) && loopIdx >= 0 && loopShots[loopIdx] && TTL.loop && TTL.loop[loopIdx]) {
      const step = TTL.loop[loopIdx];
      return { el: loopShots[loopIdx], label: 'Step ' + step.n + ', ' + labelClean(step.name) };
    }
    if (has(r.places)) return null;
    if (has(r.camera) && vfEl) return { el: vfEl, label: 'Viewfinder. Hold to roll.' };
    if (has(r.feed) && phoneEl) return { el: phoneEl, label: 'The feed, live.' };
    if (has(r.crew) && rolesEl) return { el: rolesEl, label: 'The crew, 1 to 4.' };
    return null;
  }

  function morphStep(target) {
    if (!morph) return;
    if (!morphEnabled() || !target) {
      morph.classList.remove('on');
      morphEl = null;
      morphCur.x = null;
      return;
    }
    const r = target.rect || target.el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) {
      morph.classList.remove('on');
      return;
    }
    if (morphCur.x === null || morphCur.w === null) {
      morphCur.x = r.left;
      morphCur.y = r.top;
      morphCur.w = r.width;
      morphCur.h = r.height;
    } else {
      morphCur.x = lerp(morphCur.x, r.left, 0.2);
      morphCur.y = lerp(morphCur.y, r.top, 0.2);
      morphCur.w = lerp(morphCur.w, r.width, 0.2);
      morphCur.h = lerp(morphCur.h, r.height, 0.2);
    }
    morph.style.transform = 'translate3d(' + morphCur.x.toFixed(1) + 'px,' + morphCur.y.toFixed(1) + 'px,0)';
    morph.style.width = morphCur.w.toFixed(1) + 'px';
    morph.style.height = morphCur.h.toFixed(1) + 'px';
    morph.classList.add('on');
    morph.classList.toggle('flip', morphCur.y < 44);
    if (target.el !== morphEl) {
      morphEl = target.el;
      setMorphLabel(target.label);
    }
  }

  /* ------------------------------- LAYOUT --------------------------------- */
  function layout() {
    vp.w = window.innerWidth;
    vp.h = window.innerHeight;
    isReduced = reduceQ.matches;
    if (shFill) paintIris(irisK);
    if (!placesEl || !placesTrack) return;

    measureLoop();
    if (loopRail && loopCards.length) {
      if (S.loopIdx >= 0 && !isReduced) {
        loopBarEl && (loopBarEl.style.transform = 'scaleX(0)');
      }
    }

    placesStacked = true;
    placesEl.classList.remove('is-stacked');
    placesEl.style.removeProperty('--places-h');
    placesTrack.style.removeProperty('--px');
    placesTravel = 0;

    morphCur.x = null;
    morphCur.y = null;
    morphCur.w = null;
    morphCur.h = null;
    morphEl = null;
    if (fx) fx.resize();
  }

  /* ------------------------------- CURSOR --------------------------------- */
  /* aperture reticle: ring, six blades, hex opening, rec dot. Rides the
     pointer 1:1 in the event itself — no lerp, so it never lags the hand */
  function initCursor() {
    if (!fineQ.matches || doc.getElementById('cursor')) return;
    const spot = doc.createElement('div');
    spot.className = 'cursor-spot';
    spot.id = 'cursorSpot';
    spot.setAttribute('aria-hidden', 'true');
    body.appendChild(spot);
    const cur = doc.createElement('div');
    cur.className = 'cursor';
    cur.id = 'cursor';
    cur.setAttribute('aria-hidden', 'true');
    cur.innerHTML =
      '<svg viewBox="-32 -32 64 64" width="64" height="64" aria-hidden="true" focusable="false">' +
        '<g class="ci">' +
          '<circle class="ci-ring" r="15" fill="none" stroke="#fbf8ec" stroke-width="1.3"/>' +
          '<path class="ci-blades" d="M0 -6.2V-15M5.37 -3.1L12.99 -7.5M5.37 3.1L12.99 7.5M0 6.2V15M-5.37 3.1L-12.99 7.5M-5.37 -3.1L-12.99 -7.5" fill="none" stroke="#fbf8ec" stroke-width="0.9" stroke-opacity="0.68" stroke-linecap="round"/>' +
          '<path class="ci-hex" d="M0 -6.2L5.37 -3.1L5.37 3.1L0 6.2L-5.37 3.1L-5.37 -3.1Z" fill="#fbf8ec"/>' +
        '</g>' +
        '<circle class="ci-rec" cx="13" cy="-13" r="2.2" fill="#ff5a4e"/>' +
      '</svg>';
    body.appendChild(cur);
    root.classList.add('has-cursor');

    let shown = false;
    const HOT = 'a, button, [role="button"], .loop-card, .gear-card, .chip, .redacted, .slot, .places-rail-btn, label';
    const TXT = 'input, textarea, select, [contenteditable="true"]';
    const place = (e) => {
      const tf = 'translate3d(' + e.clientX + 'px,' + e.clientY + 'px,0)';
      cur.style.transform = tf;
      spot.style.transform = tf;
      if (!shown) {
        shown = true;
        cur.classList.add('on');
        spot.classList.add('on');
      }
    };
    const onMove = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      place(e);
    };
    doc.addEventListener('pointermove', onMove, { passive: true });
    doc.addEventListener('pointerover', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      const t = e.target;
      const isText = !!(t && t.closest && t.closest(TXT));
      const isHot = !isText && !!(t && t.closest && t.closest(HOT));
      cur.classList.toggle('text', isText);
      cur.classList.toggle('grow', isHot);
      spot.classList.toggle('grow', isHot);
      spot.classList.toggle('text', isText);
    }, { passive: true });
    doc.addEventListener('pointerdown', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      place(e);
      cur.classList.add('press');
      spot.classList.add('press');
    }, { passive: true });
    const release = () => { cur.classList.remove('press'); spot.classList.remove('press'); };
    doc.addEventListener('pointerup', release, { passive: true });
    doc.addEventListener('pointercancel', release, { passive: true });
    const hide = () => {
      cur.classList.remove('on');
      spot.classList.remove('on');
      shown = false;
    };
    root.addEventListener('mouseleave', hide);
    window.addEventListener('blur', () => { hide(); release(); });
  }

  /* ------------------------------ HERO DEPTH ------------------------------- */
  /* pointer leans the plate one way and pulls the copy the other: +-7px
     and +-4px, lerped at 0.08. Idle rAF stops the moment it settles. */
  function initHeroDepth() {
    if (!heroEl || !fineQ.matches || isReduced) return;
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    const write = () => {
      heroEl.style.setProperty('--hx', x.toFixed(2) + 'px');
      heroEl.style.setProperty('--hy', y.toFixed(2) + 'px');
    };
    const step = () => {
      x += (tx - x) * 0.08;
      y += (ty - y) * 0.08;
      if (Math.abs(tx - x) < 0.05 && Math.abs(ty - y) < 0.05) {
        x = tx; y = ty; raf = 0; write(); return;
      }
      write();
      raf = requestAnimationFrame(step);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(step); };
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      if ((window.scrollY || 0) > (vp.h || window.innerHeight) * 2) return;
      const nx = clamp((e.clientX / (vp.w || window.innerWidth)) * 2 - 1, -1, 1);
      const ny = clamp((e.clientY / (vp.h || window.innerHeight)) * 2 - 1, -1, 1);
      tx = -nx * 7;
      ty = -ny * 4;
      kick();
    }, { passive: true });
    const rest = () => { tx = 0; ty = 0; kick(); };
    root.addEventListener('mouseleave', rest);
    window.addEventListener('blur', rest);
  }

  /* ------------------------------ MAGNETIC -------------------------------- */
  /* direct-follow pull: the button takes its offset in the same pointermove
     that measured it (clamped to 4px), then eases straight home on leave */
  function initMagnetic() {
    if (!fineQ.matches || isReduced) return;
    $$('.magnetic').forEach((el) => {
      let raf = 0, cx = 0, cy = 0;
      const step = () => {
        cx = cx * 0.76;
        cy = cy * 0.76;
        if (Math.abs(cx) < 0.06 && Math.abs(cy) < 0.06) {
          cx = 0; cy = 0; raf = 0;
          el.style.transform = '';
          return;
        }
        el.style.transform = 'translate3d(' + cx.toFixed(2) + 'px,' + cy.toFixed(2) + 'px,0)';
        raf = requestAnimationFrame(step);
      };
      el.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        const r = el.getBoundingClientRect();
        const bx = r.left + r.width / 2 - cx;
        const by = r.top + r.height / 2 - cy;
        cx = clamp((e.clientX - bx) * 0.085, -4, 4);
        cy = clamp((e.clientY - by) * 0.14, -3, 3);
        el.style.transform = 'translate3d(' + cx.toFixed(2) + 'px,' + cy.toFixed(2) + 'px,0)';
      });
      el.addEventListener('pointerleave', () => {
        if (!raf && (cx || cy)) raf = requestAnimationFrame(step);
      });
    });
  }

  /* -------------------------------- FRAME --------------------------------- */
  let lastY = window.scrollY || 0;
  const S = { hp: -1, loopIdx: -1, loopProg: -1, placeIdx: -1, batt: -1, stor: -1, prog: -1, navActive: '', hiddenNav: false, solid: null, hudDim: null };
  const NAV_IDS = ['pitch', 'places', 'camera', 'kit', 'feed', 'crew'];

  function frame(now) {
    requestAnimationFrame(frame);
    if (lenis) lenis.raf(now);
    tickClock();
    tickTC(now);
    if (!entered) return;

    const vw = vp.w, vh = vp.h;
    const y = window.scrollY || 0;
    const docH = Math.max(1, root.scrollHeight - vh);
    const prog = clamp(y / docH, 0, 1);

    /* ---- readings ---- */
    const rHero = heroEl ? heroEl.getBoundingClientRect() : null;
    const rPitch = pitchEl ? pitchEl.getBoundingClientRect() : null;
    const rLoop = loopWrap ? loopWrap.getBoundingClientRect() : null;
    const rPlaces = placesEl ? placesEl.getBoundingClientRect() : null;
    const rCam = cameraEl ? cameraEl.getBoundingClientRect() : null;
    const rKit = kitEl ? kitEl.getBoundingClientRect() : null;
    const rFeed = feedEl ? feedEl.getBoundingClientRect() : null;
    const rCrew = crewEl ? crewEl.getBoundingClientRect() : null;
    const rScrollx = scrollxTrack ? scrollxTrack.parentElement.getBoundingClientRect() : null;

    /* film HUD (REC + timecode) only rides the hero and the site film; reading sections get a quiet HUD */
    const hudY = 90;
    const filmHud = !!((rHero && rHero.top <= hudY && rHero.bottom > hudY) || (rPlaces && rPlaces.top <= hudY && rPlaces.bottom > hudY));
    if (S.hudDim !== !filmHud) {
      S.hudDim = !filmHud;
      document.body.classList.toggle('hud-dim', S.hudDim);
    }

    let heroVisible = false;
    let hp = 0;
    if (rHero && heroEl) {
      heroVisible = rHero.bottom > 0 && rHero.top < vh;
      if (!isReduced) {
        const len = heroEl.offsetHeight - vh;
        hp = len > 0 ? clamp(-rHero.top / len, 0, 1) : 0;
      }
    }

    let sxP = -1;
    if (rScrollx && !isReduced && rScrollx.bottom > -40 && rScrollx.top < vh + 40) {
      sxP = clamp((vh - rScrollx.top) / (vh + rScrollx.height), 0, 1);
    }

    /* the step strip is the source of truth: read where the rail actually sits */
    const loopLeft = loopRail ? loopRail.scrollLeft : 0;
    const loopIdx = (loopRail && loopCards.length) ? loopIdxAt(loopLeft) : 0;
    const loopP = loopMax > 0 ? clamp(loopLeft / loopMax, 0, 1) : 0;

    let placeIdx = S.placeIdx;
    if (rPlaces && placesEl && placesCards.length) {
      const probeY = vh * 0.45;
      let idx = 0;
      for (let i = 0; i < placesCards.length; i++) {
        const rc = placesCards[i].getBoundingClientRect();
        if (rc.top <= probeY) idx = i; else break;
      }
      placeIdx = idx;
    }

    let crewK = -1;
    if (rCrew && !isReduced && rCrew.top < vh && rCrew.bottom > 0) {
      crewK = clamp((vh - rCrew.top) / (vh + rCrew.height), 0, 1);
    }

    /* nav active */
    let activeId = '';
    const probe = vh * 0.42;
    for (let i = 0; i < NAV_IDS.length; i++) {
      const rc = i === 0 ? rPitch : (i === 1 ? rPlaces : (i === 2 ? rCam : (i === 3 ? rKit : (i === 4 ? rFeed : rCrew))));
      if (rc && rc.top <= probe && rc.bottom > probe) { activeId = NAV_IDS[i]; break; }
    }

    /* morph target read — grab its rect here so the write phase never measures */
    let morphTarget = null;
    if (morphEnabled() && rHero && rLoop && rPlaces && rCam && rFeed && rCrew) {
      morphTarget = pickMorph({ hero: rHero, loop: rLoop, places: rPlaces, camera: rCam, feed: rFeed, crew: rCrew }, loopIdx);
      if (morphTarget) morphTarget.rect = morphTarget.el.getBoundingClientRect();
    }

    /* ---- writes ---- */
    const pRound = Math.round(prog * 1000) / 1000;
    if (pRound !== S.prog) {
      S.prog = pRound;
      if (elScroll) elScroll.style.transform = 'scaleX(' + pRound + ')';
    }
    const battVal = Math.round(100 - 79 * prog);
    if (battVal !== S.batt) {
      S.batt = battVal;
      if (elBattText) elBattText.textContent = battVal + '%';
      if (elBatt) {
        elBatt.style.transform = 'scaleX(' + (battVal / 100).toFixed(3) + ')';
        elBatt.classList.toggle('low', battVal < 24);
      }
    }
    const storVal = Math.round(42 - 34 * prog);
    if (storVal !== S.stor) {
      S.stor = storVal;
      if (elStorage) elStorage.textContent = '0:' + pad2(storVal) + ' LEFT';
    }

    if (heroEl && !isReduced) {
      const hv = Math.round(hp * 1000) / 1000;
      if (hv !== S.hp) {
        S.hp = hv;
        heroEl.style.setProperty('--hp', hv);
      }
    }

    if (scrollxTrack && sxP >= 0) {
      const sw = scrollxTrack.scrollWidth;
      const sx = lerp(vw * 0.04, -(sw - vw * 0.3), sxP);
      scrollxTrack.style.setProperty('--sx', sx.toFixed(1) + 'px');
    }

    if (loopRail && loopCards.length) {
      const lp = Math.round(loopP * 1000) / 1000;
      if (lp !== S.loopProg) {
        S.loopProg = lp;
        if (loopBarEl) loopBarEl.style.transform = 'scaleX(' + lp + ')';
      }
      if (loopIdx !== S.loopIdx) {
        S.loopIdx = loopIdx;
        loopCur = loopIdx;
        for (let i = 0; i < loopCards.length; i++) loopCards[i].classList.toggle('is-active', i === loopIdx);
        if (loopCountEl) loopCountEl.textContent = (loopIdx + 1) + ' of ' + loopCards.length;
        if (loopPrev) loopPrev.disabled = loopIdx <= 0;
        if (loopNext) loopNext.disabled = loopIdx >= loopCards.length - 1;
      }
    }

    if (placesEl && placesCards.length) {
      if (rPlaces) {
        const pTotal = placesEl.offsetHeight - vh;
        const pProg = pTotal > 0 ? clamp(-rPlaces.top / pTotal, 0, 1) : 0;
        if (placesBarEl) placesBarEl.style.transform = 'scaleX(' + pProg.toFixed(3) + ')';
      }
      if (placeIdx !== S.placeIdx) {
        S.placeIdx = placeIdx;
        for (let i = 0; i < placesCards.length; i++) placesCards[i].classList.toggle('is-active', i === placeIdx);
        if (placesIndexEl) placesIndexEl.textContent = pad2(placeIdx + 1) + ' of ' + pad2(placesCards.length);
        if (placesRail) {
          $$('.places-rail-btn', placesRail).forEach((b, i) => {
            b.classList.toggle('on', i === placeIdx);
            if (i === placeIdx) b.setAttribute('aria-current', 'true');
            else b.removeAttribute('aria-current');
          });
        }
      }
    }

    if (crewBg && crewK >= 0) {
      crewBg.style.transform = 'translate3d(0,' + ((0.5 - crewK) * 5).toFixed(2) + '%,0) scale(1.06)';
    }

    if (nav) {
      const solid = y > 40;
      if (solid !== S.solid) {
        S.solid = solid;
        nav.classList.toggle('nav-solid', solid);
      }
      let hide;
      if (y > 360 && y > lastY + 5 && !menuOpen && !modalOpen) hide = true;
      else if (y < lastY - 5 || y <= 360) hide = false;
      else hide = S.hiddenNav;
      if (hide !== S.hiddenNav) {
        S.hiddenNav = hide;
        nav.classList.toggle('hide', hide);
      }
    }
    lastY = y;

    if (activeId !== S.navActive) {
      S.navActive = activeId;
      for (let i = 0; i < navLinks.length; i++) {
        navLinks[i].classList.toggle('active', navLinks[i].getAttribute('href') === '#' + activeId);
      }
    }

    if (fx) fx.draw(now, heroVisible);
    morphStep(morphTarget);
  }

  /* -------------------------------- BOOT ---------------------------------- */
  splitKinetic();
  if (TTL.Scenes && TTL.Scenes.apply) TTL.Scenes.apply(doc);
  renderLoop();
  renderPlaces();
  renderRoles();
  renderAnomalies();
  initLenis();
  layout();
  initReveals();
  initCursor();
  initHeroDepth();
  initMagnetic();

  let rszTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rszTimer);
    rszTimer = setTimeout(() => {
      layout();
      if (menuOpen && window.innerWidth > 900) setMenu(false);
    }, 120);
  });
  window.addEventListener('load', () => layout());
  if (doc.fonts && doc.fonts.ready && doc.fonts.ready.then) {
    doc.fonts.ready.then(() => layout()).catch(() => {});
  }
  if (reduceQ.addEventListener) {
    reduceQ.addEventListener('change', () => {
      isReduced = reduceQ.matches;
      if (isReduced) {
        if (lenis) { try { lenis.destroy(); } catch (e) {} lenis = null; }
      } else {
        initLenis();
        if (lenis && entered) lenis.start();
      }
      layout();
    });
  }
  if (autoSkip && location.hash && location.hash.length > 1) {
    setTimeout(() => {
      const t = doc.getElementById(location.hash.slice(1));
      if (t) {
        const top = Math.round(t.getBoundingClientRect().top + (window.scrollY || 0));
        scrollToY(top, true);
      }
    }, 80);
  }
  if (gate && btnPlay && !autoSkip) {
    try { btnPlay.focus({ preventScroll: true }); } catch (e) {}
  }
  /* shareable still links: #still-waterpark opens the viewer straight on that site */
  const lbHash = /^#still-([a-z0-9_-]+)$/i.exec(location.hash || '');
  if (lbHash) {
    const want = lbHash[1].toLowerCase();
    for (let i = 0; i < LB_LOCS.length; i++) {
      if (LB_LOCS[i].id === want) { openLightbox(i); break; }
    }
  }

  requestAnimationFrame(frame);
})();
