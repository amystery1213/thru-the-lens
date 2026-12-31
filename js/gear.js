/* ==========================================================================
   THRU THE LENS — gear rig bench (pass 16)
   role tabs -> rendered tile cards -> rig docks + double-buffered body/lens
   crossfade -> loadout list + 6 animated stat bars + delta chips + note
   ========================================================================== */
(function () {
  'use strict';
  const TTL = (window.TTL = window.TTL || {});
  const $ = function (id) { return document.getElementById(id); };
  const STAT_LABEL = {};
  (TTL.gearStats || []).forEach(function (s) { STAT_LABEL[s.id] = s.label; });

  const ASSET = 'assets/gear/';
  const VER = '?v=3';
  function asset(file) { return ASSET + file + VER; }
  const EMPTY_IMG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='34' fill='none' stroke='%23d0e0d8' stroke-opacity='.34' stroke-width='1.5' stroke-dasharray='5 6'/%3E%3Cpath d='M37 50h26' stroke='%23e9e4d6' stroke-opacity='.6' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E";
  const BODIES = ['camcorder', 'dslr', 'cine'];
  const LENSES = ['wide', 'standard', 'tele'];
  const FLARE_RGB = { torch: '255, 196, 120', flood: '205, 232, 255', spot: '255, 232, 190' };

  const state = {
    slot: 'body',
    equipped: Object.assign({}, TTL.gearDefault || {}),
    lit: false
  };
  let els = null;
  const statEls = {};
  const itemCache = {};
  let preloaded = false;
  const kept = [];

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function sfxClick() {
    if (TTL.Audio && TTL.Audio.sfx && TTL.Audio.sfx.click) TTL.Audio.sfx.click();
  }

  function findSlot(id) {
    for (let i = 0; i < TTL.gearSlots.length; i++) {
      if (TTL.gearSlots[i].id === id) return TTL.gearSlots[i];
    }
    return null;
  }
  function findItem(slotId, itemId) {
    const s = findSlot(slotId);
    if (!s) return null;
    for (let i = 0; i < s.items.length; i++) if (s.items[i].id === itemId) return s.items[i];
    return s.items[0] || null;
  }

  function lightItem() { return findItem('light', state.equipped.light); }
  function lensItemId() { const it = findItem('lens', state.equipped.lens); return it ? it.id : 'standard'; }
  function bodyComboSrc() {
    const b = findItem('body', state.equipped.body);
    return asset((b ? b.id : 'camcorder') + '_' + lensItemId() + '.webp');
  }
  function lightSrc(id, on) { return asset(id + (on ? '_on' : '') + '.webp'); }

  /* --------------------------- double-buffered art ------------------------ */
  /* every stage image (body + five docks) is two stacked <img> layers. a swap
     loads the next render in the idle layer, then crossfades it over the old
     one once it is decoded. a token per holder drops stale loads, so fast
     clicking can never flash an older render. */
  function makeArt(layers) {
    return { layers: layers, active: -1, token: 0 };
  }

  function setArt(art, src, alt) {
    if (!art || !art.layers || !art.layers.length || !src) return;
    const layers = art.layers;
    const cur = art.active >= 0 ? layers[art.active] : null;
    if (cur && cur._src === src) {
      if (alt != null) cur.alt = alt;
      /* bump the token so an in-flight swap for a different render can never land on top */
      art.token++;
      return;
    }
    const idx = art.active === 0 ? 1 : 0;
    const next = layers[idx];
    if (next._src === src && next.complete && next.naturalWidth > 0) {
      /* this layer already holds the target render: still swap over cleanly */
    }
    const token = ++art.token;
    next._src = src;
    if (alt != null) next.alt = alt;
    function commit() {
      if (art.token !== token) return;
      /* reveal a frame later so the fade always has a start state to run from */
      requestAnimationFrame(function () {
        if (art.token !== token) return;
        for (let i = 0; i < layers.length; i++) layers[i].classList.toggle('is-on', layers[i] === next);
        art.active = idx;
      });
    }
    next.onload = function () { next.onload = null; commit(); };
    next.onerror = function () { next.onerror = null; commit(); };
    next.classList.remove('is-on');
    next.src = src;
    if (next.complete && next.naturalWidth > 0) {
      next.onload = null;
      commit();
    }
  }

  function setupBodyArt() {
    if (!els || !els.body || !els.bodyWrap) return null;
    if (!els.bodyWrap._art) {
      const second = els.body.cloneNode(false);
      second.removeAttribute('id');
      second.removeAttribute('src');
      second.alt = '';
      second.setAttribute('aria-hidden', 'true');
      els.body.classList.add('rig-art-layer');
      second.classList.add('rig-art-layer');
      els.bodyWrap.appendChild(second);
      els.bodyWrap._art = makeArt([els.body, second]);
    }
    return els.bodyWrap._art;
  }

  function setupDockArt(dock) {
    if (!dock) return null;
    if (dock._art) return dock._art;
    const first = dock.querySelector('[data-dock-img]');
    if (!first) return null;
    const wrap = document.createElement('span');
    wrap.className = 'rig-dock-art';
    wrap.setAttribute('aria-hidden', 'true');
    first.parentNode.insertBefore(wrap, first);
    wrap.appendChild(first);
    const second = first.cloneNode(false);
    second.removeAttribute('data-dock-img');
    second.removeAttribute('src');
    second.alt = '';
    first.classList.add('rig-art-layer');
    second.classList.add('rig-art-layer');
    wrap.appendChild(second);
    dock._art = makeArt([first, second]);
    return dock._art;
  }

  function modChips(mods) {
    const keys = Object.keys(mods || {});
    if (!keys.length) return '<span class="mod">No stat change</span>';
    return keys.map(function (k) {
      const v = mods[k];
      return '<span class="mod' + (v < 0 ? ' neg' : '') + '">' + (STAT_LABEL[k] || k) + ' ' + (v > 0 ? '+' : '') + v + '</span>';
    }).join('');
  }

  /* ------------------------------- tabs ---------------------------------- */
  function renderSlots(focusId) {
    els.slots.innerHTML = TTL.gearSlots.map(function (s, i) {
      const on = s.id === state.slot;
      return '<button class="rig-tab' + (on ? ' on' : '') + '" type="button" role="tab" aria-selected="' + on + '" data-slot="' + s.id + '">' +
        '<span>' + pad2(i + 1) + ' ' + esc(s.label) + '</span><i>' + s.items.length + '</i></button>';
    }).join('');
    if (focusId) focusIn(els.slots, '[data-slot="' + focusId + '"]');
  }

  /* ------------------------------- cards --------------------------------- */
  function itemHtml(slot) {
    return slot.items.map(function (it, i) {
      const on = state.equipped[slot.id] === it.id;
      const empty = it.id === 'none';
      const thumb = empty ? EMPTY_IMG : asset(it.id + '-t.webp');
      return '<button class="rig-item' + (on ? ' on' : '') + (empty ? ' is-empty' : '') + '" type="button" data-item="' + it.id + '" aria-pressed="' + on + '" style="--i:' + i + '">' +
        '<span class="rig-thumb">' +
          '<img src="' + thumb + '" alt="' + (empty ? '' : esc(it.name) + ' rendered gear') + '" width="440" height="440" decoding="async" draggable="false">' +
          '<span class="rig-thumb-n">' + pad2(i + 1) + ' / ' + pad2(slot.items.length) + '</span>' +
        '</span>' +
        '<span class="rig-eq">Equipped</span>' +
        '<span class="rig-item-body">' +
          '<span class="rig-tag">' + esc(it.tag) + '</span>' +
          '<span class="rig-name">' + esc(it.name) + '</span>' +
          '<span class="rig-desc">' + esc(it.desc) + '</span>' +
          '<span class="rig-mods">' + modChips(it.mods) + '</span>' +
        '</span>' +
      '</button>';
    }).join('');
  }

  function renderItems(focusId, anim) {
    const slot = findSlot(state.slot);
    if (!slot) return;
    els.items.classList.toggle('no-enter', !anim);
    if (!itemCache[slot.id]) itemCache[slot.id] = itemHtml(slot);
    els.items.innerHTML = itemCache[slot.id];
    if (focusId) focusIn(els.items, '[data-item="' + focusId + '"]');
  }
  function focusIn(root, sel) {
    const b = root.querySelector(sel);
    if (b) { try { b.focus({ preventScroll: true }); } catch (e) {} }
  }

  /* ------------------------------- loadout -------------------------------- */
  function renderLoadout(changedSlot) {
    els.list.innerHTML = TTL.gearSlots.map(function (s) {
      const it = findItem(s.id, state.equipped[s.id]);
      return '<li' + (s.id === changedSlot ? ' class="is-changed"' : '') + '>' +
        '<span class="ll-slot">' + esc(s.label) + '</span>' +
        '<span class="ll-item">' + esc(it.name) + '</span>' +
        '<span class="ll-tag">' + esc(it.tag) + '</span></li>';
    }).join('');
  }

  /* ------------------------------- stats ---------------------------------- */
  function computeStats() {
    const out = {};
    TTL.gearStats.forEach(function (s) { out[s.id] = TTL.gearBase[s.id] || 0; });
    TTL.gearSlots.forEach(function (s) {
      const it = findItem(s.id, state.equipped[s.id]);
      if (!it || !it.mods) return;
      Object.keys(it.mods).forEach(function (k) {
        if (out[k] !== undefined) out[k] += it.mods[k];
      });
    });
    Object.keys(out).forEach(function (k) { out[k] = Math.max(0, Math.min(100, out[k])); });
    return out;
  }

  function noteFor(st) {
    if (st.stealth <= 24) return 'Loud kit. You might as well tell the caretaker which door you’re using.';
    if (st.stealth < 45) return 'A bit bright. Stay behind the light, not in it.';
    if (st.framing >= 82 && st.stability >= 60) return 'The frame’s sorted. Now get out before someone notices.';
    if (st.light >= 72) return 'You’ve lit the whole room. And yourself.';
    if (st.storage >= 75) return 'Plenty of room for clips. Storage is the gap between one post and a full short.';
    return 'Stock kit. Quiet, cheap, limited.';
  }

  function buildStats() {
    els.stats.innerHTML = TTL.gearStats.map(function (s) {
      return '<div class="stat" data-stat="' + s.id + '">' +
        '<span>' + esc(s.label) + '</span>' +
        '<span class="stat-bar"><i></i></span>' +
        '<span class="stat-val">0</span>' +
        '<em class="stat-delta"></em>' +
      '</div>';
    }).join('');
    TTL.gearStats.forEach(function (s) {
      statEls[s.id] = els.stats.querySelector('[data-stat="' + s.id + '"]');
    });
  }

  function updateStats(prev) {
    const st = computeStats();
    TTL.gearStats.forEach(function (s) {
      const row = statEls[s.id];
      if (!row) return;
      const v = st[s.id];
      const bar = row.querySelector('.stat-bar i');
      if (bar) bar.style.width = v + '%';
      const valEl = row.querySelector('.stat-val');
      if (valEl) valEl.textContent = String(v);
      if (!prev) return;
      const d = v - (prev[s.id] || 0);
      if (!d) return;
      const em = row.querySelector('.stat-delta');
      if (em) {
        em.textContent = (d > 0 ? '+' : '-') + Math.abs(d);
        em.className = 'stat-delta ' + (d > 0 ? 'up' : 'down');
      }
      row.classList.remove('bump');
      void row.offsetWidth;
      row.classList.add('bump');
      clearTimeout(row._bumpT);
      row._bumpT = setTimeout(function () { row.classList.remove('bump'); }, 1420);
    });
    if (els.note) els.note.textContent = noteFor(st);
    return st;
  }

  /* ------------------------------- rig swaps ------------------------------ */
  function dockFor(slotId) {
    return els.stage ? els.stage.querySelector('.rig-dock[data-dock="' + slotId + '"]') : null;
  }

  function pulse(el, cls, ms) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    clearTimeout(el._swapT);
    el._swapT = setTimeout(function () { el.classList.remove(cls); }, ms);
  }

  function swapDock(slotId, animate) {
    const dock = dockFor(slotId);
    if (!dock) return;
    const it = findItem(slotId, state.equipped[slotId]);
    if (!it) return;
    const label = dock.querySelector('[data-dock-label]');
    const empty = it.id === 'none';
    const on = slotId === 'light' && !!it.lit && state.lit;
    const src = empty ? EMPTY_IMG : (slotId === 'light' ? lightSrc(it.id, on) : asset(it.id + '.webp'));
    setArt(setupDockArt(dock), src, empty ? '' : it.name + ' rendered gear');
    if (label) label.textContent = it.name;
    dock.classList.toggle('is-empty', empty);
    if (slotId === 'light') {
      dock.classList.toggle('is-lit', on);
      dock.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (animate) pulse(dock, 'is-swap', 700);
  }

  function swapBody(animate) {
    const it = findItem('body', state.equipped.body);
    if (!it || !els.body) return;
    setArt(setupBodyArt(), bodyComboSrc(), it.name + ' with ' + lensItemId() + ' lens');
    if (animate) pulse(els.bodyWrap, 'is-swap', 780);
  }

  /* power state for the equipped light: swaps the off render for the lit
     render through the same crossfade, and drops a flare on the stage */
  function setLit(on, silent) {
    const it = lightItem();
    if (!it || !it.lit) on = false;
    state.lit = !!on;
    const dock = dockFor('light');
    const stage = els.stage;
    if (dock) {
      dock.classList.remove('is-lit', 'is-dying');
      void dock.offsetWidth;
      swapDock('light', false);
      if (!state.lit && !silent) {
        dock.classList.add('is-dying');
        clearTimeout(dock._dieT);
        dock._dieT = setTimeout(function () { dock.classList.remove('is-dying'); }, 460);
      }
    }
    if (stage) {
      const art = dock ? (dock.querySelector('.rig-dock-art') || dock.querySelector('[data-dock-img]')) : null;
      stage.style.setProperty('--flare', FLARE_RGB[it && it.id] || '255, 220, 160');
      if (art) {
        const sr = stage.getBoundingClientRect();
        const ir = art.getBoundingClientRect();
        if (sr.width > 0 && ir.width > 0) {
          stage.style.setProperty('--fx', Math.round(ir.left + ir.width * 0.5 - sr.left) + 'px');
          stage.style.setProperty('--fy', Math.round(ir.top + ir.height * 0.5 - sr.top) + 'px');
          stage.style.setProperty('--fpx', Math.round(Math.max(ir.width * 1.75, 150)) + 'px');
        }
      }
      stage.classList.remove('is-lit');
      if (state.lit) { void stage.offsetWidth; stage.classList.add('is-lit'); }
      stage.dataset.lit = state.lit ? '1' : '0';
    }
    if (!silent) {
      if (state.lit) { if (TTL.Audio && TTL.Audio.sfx && TTL.Audio.sfx.lightOn) TTL.Audio.sfx.lightOn(); }
      else { if (TTL.Audio && TTL.Audio.sfx && TTL.Audio.sfx.lightOff) TTL.Audio.sfx.lightOff(); }
    }
    if (els.hint) {
      els.hint.textContent = state.lit ? 'Light on. Click it again to shut it off.' : 'Pick a dock to swap gear. Click the light to switch it on.';
    }
  }

  function toggleLight() {
    const it = lightItem();
    if (!it || !it.lit) return;
    setLit(!state.lit);
  }

  /* --------------------------- stage detail loupe -------------------------- */
  /* hover the rig render (or press-drag on touch) to inspect the 1080 cutout
     at 2.6x, centred on the pointer. reads the active art layer's src, so a
     body/lens swap or lit render never leaves a stale image in the lens. */
  function initLoupe() {
    const stage = els.stage;
    const wrap = els.bodyWrap;
    const loupe = $('rigLoupe');
    if (!stage || !wrap || !loupe) return;
    const inner = loupe.querySelector('.rig-loupe-in') || loupe;
    const Z = 2.6;
    let raf = 0, cx = 0, cy = 0, on = false;

    function liveSrc() {
      const layers = wrap.querySelectorAll('.rig-art-layer');
      let src = '';
      for (let i = 0; i < layers.length; i++) if (layers[i].classList.contains('is-on')) src = layers[i].src;
      if (!src && els.body) src = els.body.src;
      return src || '';
    }

    /* 64px alpha probe of the active layer: the lens only opens over the
       object itself, not the transparent padding around the cutout */
    const probe = document.createElement('canvas');
    probe.width = probe.height = 64;
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    let grid = null, gridSrc = '', blocked = false;
    function alphaAt(lx, ly) {
      if (blocked) return 255;
      const src = liveSrc();
      if (src !== gridSrc) { grid = null; gridSrc = src; }
      if (!grid) {
        const layers = wrap.querySelectorAll('.rig-art-layer');
        let img = els.body;
        for (let i = 0; i < layers.length; i++) if (layers[i].classList.contains('is-on')) img = layers[i];
        if (!img || !img.complete || !img.naturalWidth || !pctx) return 255;
        try {
          pctx.clearRect(0, 0, 64, 64);
          pctx.drawImage(img, 0, 0, 64, 64);
          grid = pctx.getImageData(0, 0, 64, 64).data;
        } catch (err) { blocked = true; return 255; }
        if (!grid) return 255;
      }
      const ax = Math.min(63, Math.max(0, Math.floor(lx * 64)));
      const ay = Math.min(63, Math.max(0, Math.floor(ly * 64)));
      return grid[(ay * 64 + ax) * 4 + 3];
    }

    function hide() {
      if (!on) return;
      on = false;
      loupe.classList.remove('is-on');
      stage.classList.remove('is-inspecting');
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }

    function place() {
      raf = 0;
      if (!on) return;
      const r = wrap.getBoundingClientRect();
      const sr = stage.getBoundingClientRect();
      if (!r.width || !sr.width) { hide(); return; }
      const lx = (cx - r.left) / r.width;
      const ly = (cy - r.top) / r.height;
      if (lx < 0 || lx > 1 || ly < 0 || ly > 1) { hide(); return; }
      if (alphaAt(lx, ly) < 24) { hide(); return; }
      const L = loupe.offsetWidth || 200;
      const zx = r.width * Z, zy = r.height * Z;
      inner.style.backgroundSize = zx.toFixed(1) + 'px ' + zy.toFixed(1) + 'px';
      inner.style.backgroundPosition = (L / 2 - lx * zx).toFixed(1) + 'px ' + (L / 2 - ly * zy).toFixed(1) + 'px';
      const src = liveSrc();
      if (src && inner.dataset.src !== src) { inner.dataset.src = src; inner.style.backgroundImage = 'url("' + src + '")'; }
      loupe.style.transform = 'translate3d(' + (cx - sr.left - L / 2).toFixed(1) + 'px,' + (cy - sr.top - L / 2).toFixed(1) + 'px,0)';
    }

    function show(x, y) {
      cx = x; cy = y;
      if (!on) {
        on = true;
        loupe.classList.add('is-on');
        stage.classList.add('is-inspecting');
      }
      if (!raf) raf = requestAnimationFrame(place);
    }

    wrap.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch' && !e.buttons) return;
      show(e.clientX, e.clientY);
    });
    wrap.addEventListener('pointerdown', function (e) { show(e.clientX, e.clientY); });
    wrap.addEventListener('pointerleave', hide);
    wrap.addEventListener('pointercancel', hide);
    window.addEventListener('pointerup', function (e) {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') hide();
    });
  }

  /* every dock render, every card tile, every body+lens combo and every lit
     render, in two waves: the open tab, the equipped pieces and the current
     body's combos first; the rest once the page goes idle. the Image refs are
     kept so the decoded bitmaps stay warm for the first swap */
  function preload() {
    if (preloaded) return;
    preloaded = true;
    const first = [], rest = [];
    const seen = {};
    function push(list, u) {
      if (!u || seen[u]) return;
      seen[u] = 1;
      list.push(u);
    }
    const cur = findSlot(state.slot);
    if (cur) {
      (cur.items || []).forEach(function (it) {
        if (!it || !it.id || it.id === 'none') return;
        push(first, asset(it.id + '-t.webp'));
      });
    }
    LENSES.forEach(function (l) { push(first, asset((state.equipped.body || 'camcorder') + '_' + l + '.webp')); });
    (TTL.gearSlots || []).forEach(function (s) {
      const it = findItem(s.id, state.equipped[s.id]);
      if (!it || !it.id || it.id === 'none') return;
      push(first, asset(it.id + '.webp'));
      if (it.lit) push(first, lightSrc(it.id, true));
    });
    BODIES.forEach(function (b) { LENSES.forEach(function (l) { push(rest, asset(b + '_' + l + '.webp')); }); });
    (TTL.gearSlots || []).forEach(function (s) {
      (s.items || []).forEach(function (it) {
        if (!it || !it.id || it.id === 'none') return;
        push(rest, asset(it.id + '.webp'));
        push(rest, asset(it.id + '-t.webp'));
        if (it.lit) push(rest, lightSrc(it.id, true));
      });
    });
    function load(urls) {
      urls.forEach(function (u) {
        const im = new Image();
        im.decoding = 'async';
        im.src = u;
        kept.push(im);
      });
    }
    load(first);
    const startRest = function () { load(rest); };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(startRest, { timeout: 2500 });
    else setTimeout(startRest, 800);
  }

  function armPreload() {
    const sec = document.getElementById('kit');
    if (sec && typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { io.disconnect(); preload(); }
        });
      }, { rootMargin: '1400px 0px' });
      io.observe(sec);
      setTimeout(function () { io.disconnect(); preload(); }, 9000);
    } else {
      preload();
    }
  }

  /* ------------------------------- actions -------------------------------- */
  function selectSlot(id, focus) {
    if (!findSlot(id) || id === state.slot) {
      if (focus) focusIn(els.slots, '[data-slot="' + id + '"]');
      return;
    }
    state.slot = id;
    sfxClick();
    renderSlots(focus ? id : null);
    renderItems(null, true);
  }

  function equip(slotId, itemId) {
    const slot = findSlot(slotId);
    if (!slot || !findItem(slotId, itemId)) return;
    if (state.equipped[slotId] === itemId) return;
    const prev = computeStats();
    const prevItem = findItem(slotId, state.equipped[slotId]);
    const nextItem = findItem(slotId, itemId);
    state.equipped[slotId] = itemId;
    if (slotId === 'light') {
      state.lit = false;
      const ld = dockFor('light');
      if (ld) ld.classList.remove('is-lit', 'is-dying');
      if (els.stage) els.stage.classList.remove('is-lit');
    }
    if (TTL.Audio && TTL.Audio.sfx && TTL.Audio.sfx.equip) TTL.Audio.sfx.equip();
    else sfxClick();
    itemCache[slotId] = '';
    renderItems(itemId);
    renderLoadout(slotId);
    if (slotId === 'body') {
      swapBody(true);
    } else if (slotId === 'lens') {
      swapBody(true);
      swapDock('lens', true);
    } else {
      swapDock(slotId, true);
    }
    if (slotId === 'light' && els.hint) els.hint.textContent = 'Pick a dock to swap gear. Click the light to switch it on.';
    const now = updateStats(prev);
    if (els.swapLog && prevItem && nextItem) {
      const parts = [];
      const keys = Object.keys(prev || {});
      for (let i = 0; i < keys.length && parts.length < 2; i++) {
        const k = keys[i];
        const d = (now[k] || 0) - (prev[k] || 0);
        if (!d) continue;
        parts.push((STAT_LABEL[k] || k) + ' ' + (d > 0 ? '+' : '-') + Math.abs(d));
      }
      els.swapLog.textContent = slot.label + ': ' + prevItem.name + ' \u2192 ' + nextItem.name + (parts.length ? ' \u00b7 ' + parts.join(' \u00b7 ') : '');
    }
  }

  /* --------------------------------- init --------------------------------- */
  function init() {
    els = {
      slots: $('gearSlots'),
      items: $('gearItems'),
      list: $('loadoutList'),
      stats: $('loadoutStats'),
      note: $('gearNote'),
      count: $('loadoutCount'),
      swapLog: $('swapLog'),
      stage: document.querySelector('.rig-stage'),
      body: $('rigBody'),
      bodyWrap: $('rigBodyWrap'),
      hint: document.querySelector('.rig-hint')
    };
    if (!els.slots || !els.items || !TTL.gearSlots) return;

    /* self-heal: any unknown equipped id falls back to the slot's first item */
    TTL.gearSlots.forEach(function (s) {
      if (!findItem(s.id, state.equipped[s.id]) || !s.items.length) {
        state.equipped[s.id] = (s.items[0] || {}).id;
      }
    });

    buildStats();
    renderSlots();
    renderItems();
    renderLoadout();
    setupBodyArt();
    swapBody(false);
    TTL.gearSlots.forEach(function (s) { if (s.id !== 'body') swapDock(s.id, false); });
    setLit(false, true);
    updateStats(null);
    armPreload();

    els.slots.addEventListener('click', function (e) {
      const b = e.target.closest ? e.target.closest('.rig-tab') : null;
      if (!b) return;
      selectSlot(b.getAttribute('data-slot'), true);
    });

    els.slots.addEventListener('keydown', function (e) {
      const k = e.key;
      if (k !== 'ArrowRight' && k !== 'ArrowLeft' && k !== 'ArrowDown' && k !== 'ArrowUp') return;
      e.preventDefault();
      const ids = TTL.gearSlots.map(function (s) { return s.id; });
      const i = ids.indexOf(state.slot);
      const step = (k === 'ArrowRight' || k === 'ArrowDown') ? 1 : ids.length - 1;
      const next = ids[(i + step) % ids.length];
      state.slot = next;
      renderSlots(next);
      renderItems(null, true);
      sfxClick();
    });

    els.items.addEventListener('click', function (e) {
      const b = e.target.closest ? e.target.closest('.rig-item') : null;
      if (!b) return;
      equip(state.slot, b.getAttribute('data-item'));
    });

    /* arrow keys walk the card grid in DOM order; Enter/Space equip via button default */
    els.items.addEventListener('keydown', function (e) {
      const k = e.key;
      if (k !== 'ArrowRight' && k !== 'ArrowLeft' && k !== 'ArrowDown' && k !== 'ArrowUp' && k !== 'Home' && k !== 'End') return;
      const cards = Array.prototype.slice.call(els.items.querySelectorAll('.rig-item'));
      if (!cards.length) return;
      const cur = cards.indexOf(document.activeElement);
      if (cur < 0) return;
      e.preventDefault();
      let next = cur;
      if (k === 'Home') next = 0;
      else if (k === 'End') next = cards.length - 1;
      else if (k === 'ArrowLeft' || k === 'ArrowUp') next = Math.max(0, cur - 1);
      else next = Math.min(cards.length - 1, cur + 1);
      try { cards[next].focus({ preventScroll: true }); } catch (err) { cards[next].focus(); }
    });

    if (els.stage) {
      els.stage.addEventListener('click', function (e) {
        const d = e.target.closest ? e.target.closest('.rig-dock') : null;
        if (!d) return;
        const slot = d.getAttribute('data-dock');
        if (slot === 'light') {
          const it = lightItem();
          if (it && it.lit) toggleLight();
        }
        selectSlot(slot, true);
      });
    }
    initLoupe();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  TTL.GearTest = { bodyComboSrc: bodyComboSrc, lightSrc: lightSrc };
})();
