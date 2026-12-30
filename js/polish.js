/* ==========================================================================
   THRU THE LENS — polish.js
   tone chapters + section arcs · drifting plates · scroll-linked headings
   Always on. Reads rects once per frame, writes vars after all reads.
   ========================================================================== */
(function () {
  'use strict';
  var doc = document;
  var body = doc.body;
  var clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };

  /* ------------------------------ tone chapters --------------------------- */
  var TINT = {
    top:     'rgba(143, 230, 191, 0.045)',
    pitch:   'rgba(84, 132, 255, 0.105)',
    places:  'rgba(143, 230, 191, 0.085)',
    camera:  'rgba(255, 171, 82, 0.075)',
    kit:     'rgba(255, 184, 94, 0.105)',
    feed:    'rgba(255, 59, 47, 0.080)',
    crew:    'rgba(119, 112, 158, 0.130)',
    footer:  'rgba(143, 230, 191, 0.050)'
  };
  var ARC = {
    pitch:  'rgba(84, 140, 255, 0.20)',
    places: 'rgba(143, 230, 191, 0.17)',
    camera: 'rgba(255, 171, 82, 0.17)',
    kit:    'rgba(255, 184, 94, 0.19)',
    feed:   'rgba(255, 59, 47, 0.17)',
    crew:   'rgba(119, 112, 158, 0.24)',
    footer: 'rgba(143, 230, 191, 0.12)'
  };

  var sections = [];
  var secNodes = doc.querySelectorAll('main > section[id], main > footer[id]');
  Array.prototype.forEach.call(secNodes, function (el, i) {
    var id = el.id;
    var arc = doc.createElement('i');
    arc.className = 'sec-arc';
    arc.setAttribute('aria-hidden', 'true');
    arc.style.setProperty('--arc', ARC[id] || 'rgba(143, 230, 191, 0.14)');
    if (ARC[id]) el.insertBefore(arc, el.firstChild);
    else arc = null;
    sections.push({ el: el, id: id, arc: arc, p: -1, top: 0, bottom: 0 });
  });
  /* static top glow on every chapter that did not take an arc */
  Array.prototype.forEach.call(doc.querySelectorAll('main > section[id], main > footer[id]'), function (el) {
    if (!ARC[el.id]) return;
    el.style.setProperty('--chapter-tint', TINT[el.id] || 'transparent');
  });

  /* ------------------------------ tone veil ------------------------------- */
  var veil = doc.createElement('div');
  veil.id = 'toneVeil';
  veil.setAttribute('aria-hidden', 'true');
  body.appendChild(veil);
  var lastTint = '';
  function setChapter(id) {
    var tint = TINT[id] || TINT.top;
    if (tint === lastTint) return;
    lastTint = tint;
    veil.style.backgroundColor = tint;
    body.setAttribute('data-chapter', id || 'top');
  }
  setChapter('top');

  /* ---------------------------- drifting plates --------------------------- */
  var drift = doc.createElement('div');
  drift.id = 'drift';
  drift.setAttribute('aria-hidden', 'true');
  var MOTES = [
    'rgba(143, 230, 191,', 'rgba(233, 228, 214,', 'rgba(119, 112, 158,',
    'rgba(255, 59, 47,', 'rgba(255, 171, 82,'
  ];
  var seed = 20261229;
  function rnd() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (var i = 0; i < 20; i++) {
    var m = doc.createElement('i');
    m.className = 'mote' + (i % 5 === 3 ? ' ring' : '') + (i % 7 === 2 ? ' dash' : '');
    var s = 3 + rnd() * 9;
    var col = MOTES[i % MOTES.length] + (0.35 + rnd() * 0.45).toFixed(2) + ')';
    m.style.cssText =
      '--x:' + (rnd() * 100).toFixed(2) + '%;' +
      '--s:' + s.toFixed(1) + 'px;' +
      '--dur:' + (17 + rnd() * 21).toFixed(1) + 's;' +
      '--dl:' + (-rnd() * 34).toFixed(1) + 's;' +
      '--o:' + (0.10 + rnd() * 0.26).toFixed(2) + ';' +
      '--c:' + col + ';' +
      '--sx:' + ((rnd() * 2 - 1) * 130).toFixed(0) + 'px;' +
      '--rot:' + ((rnd() * 2 - 1) * 260).toFixed(0) + 'deg;';
    drift.appendChild(m);
  }
  body.appendChild(drift);

  /* --------------------------- scroll-linked type ------------------------- */
  var fxSel = [
    '.pitch .pitch-lines .display',
    '.loop-head .display-2',
    '.places-head .display',
    '.camera-head .display',
    '.kit-head .display',
    '.feed-copy .display',
    '.crew .crew-title',
    '.footer .footer-word'
  ].join(',');
  var fxEls = [];
  Array.prototype.forEach.call(doc.querySelectorAll(fxSel), function (el, i) {
    el.setAttribute('data-scrollfx', '1');
    fxEls.push({ el: el, k: 0, top: 0, h: 0, amp: i === fxEls.length ? 0.05 : 0.058 });
  });

  /* ------------------------------- frame loop ------------------------------ */
  var vh = window.innerHeight || 800;
  var lastY = -1;
  var dirty = true;
  window.addEventListener('resize', function () { vh = window.innerHeight || 800; dirty = true; }, { passive: true });
  if (typeof ResizeObserver !== 'undefined') {
    try { new ResizeObserver(function () { dirty = true; }).observe(body); } catch (e) {}
  }

  function frame() {
    requestAnimationFrame(frame);
    if (doc.hidden) return;
    /* scroll-linked only: re-measure when the page moved or its height changed */
    var y = window.scrollY || 0;
    if (!dirty && y === lastY) return;
    lastY = y;
    dirty = false;
    var s, i;

    /* reads */
    for (i = 0; i < sections.length; i++) {
      s = sections[i];
      var r = s.el.getBoundingClientRect();
      s.top = r.top;
      s.bottom = r.bottom;
    }
    for (i = 0; i < fxEls.length; i++) {
      var f = fxEls[i];
      var fr = f.el.getBoundingClientRect();
      f.top = fr.top;
      f.h = fr.height;
    }

    /* writes: section arcs */
    for (i = 0; i < sections.length; i++) {
      s = sections[i];
      if (!s.arc) continue;
      var rp = clamp((vh - s.top) / (vh * 0.82), 0, 1);
      if (Math.abs(rp - s.p) < 0.004) continue;
      s.p = rp;
      s.arc.style.setProperty('--arcp', rp.toFixed(3));
    }

    /* writes: chapter at viewport centre */
    var probe = vh * 0.5;
    var active = 'top';
    for (i = 0; i < sections.length; i++) {
      s = sections[i];
      if (s.top <= probe && s.bottom > probe) { active = s.id; break; }
    }
    setChapter(active);

    /* writes: heading drift — leaves later, exits sooner */
    for (i = 0; i < fxEls.length; i++) {
      var g = fxEls[i];
      var centre = g.top + g.h * 0.5;
      var k = clamp((centre - vh * 0.5) / vh, -1.35, 1.35);
      var dy = k * vh * g.amp;
      if (Math.abs(dy - g.k) < 0.3) continue;
      g.k = dy;
      g.el.style.setProperty('--dy', dy.toFixed(1) + 'px');
    }
  }
  requestAnimationFrame(frame);
})();
