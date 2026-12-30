/* ==========================================================================
   THRU THE LENS — gear rig bench (pass 15)
   role tabs -> rendered tile cards -> rig docks + body cutout swap ->
   loadout list + 6 animated stat bars + delta chips + dynamic note
   ========================================================================== */
(function () {
  'use strict';
  const TTL = (window.TTL = window.TTL || {});
  const $ = function (id) { return document.getElementById(id); };
  const STAT_LABEL = {};
  (TTL.gearStats || []).forEach(function (s) { STAT_LABEL[s.id] = s.label; });

  const ASSET = 'assets/gear/';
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
    return ASSET + (b ? b.id : 'camcorder') + '_' + lensItemId() + '.webp';
  }
  function lightSrc(id, on) { return ASSET + id + (on ? '_on' : '') + '.webp'; }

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
  function renderItems(focusId, anim) {
    const slot = findSlot(state.slot);
    if (!slot) return;
    els.items.classList.toggle('no-enter', !anim);
    els.items.innerHTML = slot.items.map(function (it, i) {
      const on = state.equipped[slot.id] === it.id;
      const empty = it.id === 'none';
      const thumb = empty ? EMPTY_IMG : ASSET + it.id + '-t.webp';
      return '<button class="rig-item' + (on ? ' on' : '') + (empty ? ' is-empty' : '') + '" type="button" data-item="' + it.id + '" aria-pressed="' + on + '" style="--i:' + i + '">' +
        '<span class="rig-thumb">' +
          '<img src="' + thumb + '" alt="' + (empty ? '' : esc(it.name) + ' rendered gear') + '" width="440" height="440" loading="lazy" decoding="async">' +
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
    const img = dock.querySelector('[data-dock-img]');
    const label = dock.querySelector('[data-dock-label]');
    const empty = it.id === 'none';
    const on = slotId === 'light' && !!it.lit && state.lit;
    if (img) {
      img.src = empty ? EMPTY_IMG : (slotId === 'light' ? lightSrc(it.id, on) : ASSET + it.id + '.webp');
      img.alt = empty ? '' : it.name + ' rendered gear';
    }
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
    els.body.src = bodyComboSrc();
    els.body.alt = it.name + ' with ' + lensItemId() + ' lens';
    if (animate) pulse(els.bodyWrap, 'is-swap', 780);
  }

  /* power state for the equipped light: swaps the off render for the lit render
     with a stepped ramp (CSS) + synthesized click/whine, and drops a flare on the stage */
  function setLit(on, silent) {
    const it = lightItem();
    if (!it || !it.lit) on = false;
    state.lit = !!on;
    const dock = dockFor('light');
    const img = dock ? dock.querySelector('[data-dock-img]') : null;
    const stage = els.stage;
    if (dock && img) {
      dock.classList.remove('is-lit', 'is-dying');
      void dock.offsetWidth;
      img.src = lightSrc(it.id, state.lit);
      dock.setAttribute('aria-pressed', state.lit ? 'true' : 'false');
      if (state.lit) dock.classList.add('is-lit');
      else if (!silent) {
        dock.classList.add('is-dying');
        clearTimeout(dock._dieT);
        dock._dieT = setTimeout(function () { dock.classList.remove('is-dying'); }, 460);
      }
    }
    if (stage) {
      stage.style.setProperty('--flare', FLARE_RGB[it && it.id] || '255, 220, 160');
      if (dock && img) {
        const sr = stage.getBoundingClientRect();
        const ir = img.getBoundingClientRect();
        if (sr.width > 0 && ir.width > 0) {
          stage.style.setProperty('--fx', Math.round(ir.left + ir.width * 0.5 - sr.left) + 'px');
          stage.style.setProperty('--fy', Math.round(ir.top + ir.height * 0.5 - sr.top) + 'px');
          stage.style.setProperty('--fpx', Math.round(Math.max(ir.width * 1.75, 150)) + 'px');
        }
      }
      stage.classList.remove('is-lit');
      if (state.lit) { void stage.offsetWidth; stage.classList.add('is-lit'); }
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

  function preload() {
    const urls = [];
    BODIES.forEach(function (b) { LENSES.forEach(function (l) { urls.push(ASSET + b + '_' + l + '.webp'); }); });
    ['torch', 'flood', 'spot'].forEach(function (id) { urls.push(lightSrc(id, true)); });
    urls.forEach(function (u, i) {
      setTimeout(function () { const im = new Image(); im.src = u; }, 600 + i * 110);
    });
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
    renderItems(itemId);
    renderLoadout(slotId);
    if (slotId === 'body' || slotId === 'lens') swapBody(true);
    else swapDock(slotId, true);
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
    swapBody(false);
    TTL.gearSlots.forEach(function (s) { if (s.id !== 'body') swapDock(s.id, false); });
    setLit(false, true);
    updateStats(null);
    preload();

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
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
