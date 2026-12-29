/* ==========================================================================
   THRU THE LENS — gear bench
   slots → item cards → live loadout list + 6 stat bars + dynamic note
   ========================================================================== */
(function () {
  'use strict';
  const TTL = (window.TTL = window.TTL || {});
  const $ = function (id) { return document.getElementById(id); };
  const STAT_LABEL = {};
  (TTL.gearStats || []).forEach(function (s) { STAT_LABEL[s.id] = s.label; });

  const state = {
    slot: 'body',
    equipped: Object.assign({}, TTL.gearDefault || {})
  };
  let els = null;
  let statEls = {};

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

  function modChips(mods) {
    const keys = Object.keys(mods || {});
    if (!keys.length) return '<span class="mod">No stat change</span>';
    return keys.map(function (k) {
      const v = mods[k];
      return '<span class="mod' + (v < 0 ? ' neg' : '') + '">' + (STAT_LABEL[k] || k) + ' ' + (v > 0 ? '+' : '') + v + '</span>';
    }).join('');
  }

  function renderSlots(focusId) {
    els.slots.innerHTML = TTL.gearSlots.map(function (s, i) {
      const on = s.id === state.slot;
      return '<button class="slot' + (on ? ' on' : '') + '" type="button" role="tab" aria-selected="' + on + '" data-slot="' + s.id + '">' +
        '<span>' + (i < 9 ? '0' : '') + (i + 1) + ' ' + s.label + '</span><i>' + s.items.length + '</i></button>';
    }).join('');
    if (focusId) {
      const b = els.slots.querySelector('[data-slot="' + focusId + '"]');
      if (b) { try { b.focus({ preventScroll: true }); } catch (e) {} }
    }
  }

  function renderItems(focusId) {
    const slot = findSlot(state.slot);
    if (!slot) return;
    els.items.innerHTML = slot.items.map(function (it) {
      const on = state.equipped[slot.id] === it.id;
      return '<button class="gear-card' + (on ? ' on' : '') + '" type="button" data-item="' + it.id + '" aria-pressed="' + on + '">' +
        '<span class="gear-tag mono">' + it.tag + '</span>' +
        '<span class="gear-name">' + it.name + '</span>' +
        '<span class="gear-desc">' + it.desc + '</span>' +
        '<span class="gear-mods">' + modChips(it.mods) + '</span>' +
      '</button>';
    }).join('');
    if (focusId) {
      const b = els.items.querySelector('[data-item="' + focusId + '"]');
      if (b) { try { b.focus({ preventScroll: true }); } catch (e) {} }
    }
  }

  function renderLoadout() {
    els.list.innerHTML = TTL.gearSlots.map(function (s) {
      const it = findItem(s.id, state.equipped[s.id]);
      return '<li><span class="ll-slot">' + s.label + '</span><span class="ll-item">' + it.name + '</span><span class="ll-tag">' + it.tag + '</span></li>';
    }).join('');
  }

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
    if (st.stealth <= 24) return 'Loud kit. Every caretaker in the building knows where you are.';
    if (st.stealth < 45) return 'A bit loud. Stay behind the light, not in it.';
    if (st.framing >= 82 && st.stability >= 60) return 'Built for the shot. Now survive long enough to post it.';
    if (st.light >= 72) return 'The room is lit. So are you.';
    if (st.storage >= 75) return 'Room for every angle. Storage is the gap between one clip and a full short.';
    return 'Stock kit. Quiet, cheap, limited.';
  }

  function buildStats() {
    els.stats.innerHTML = TTL.gearStats.map(function (s) {
      return '<div class="stat" data-stat="' + s.id + '"><span>' + s.label + '</span><span class="stat-bar"><i></i></span><span class="stat-val">0</span></div>';
    }).join('');
    TTL.gearStats.forEach(function (s) {
      statEls[s.id] = els.stats.querySelector('[data-stat="' + s.id + '"]');
    });
  }

  function updateStats() {
    const st = computeStats();
    TTL.gearStats.forEach(function (s) {
      const row = statEls[s.id];
      if (!row) return;
      row.querySelector('.stat-bar i').style.width = st[s.id] + '%';
      row.querySelector('.stat-val').textContent = String(st[s.id]);
    });
    els.note.textContent = noteFor(st);
  }

  function init() {
    els = {
      slots: $('gearSlots'),
      items: $('gearItems'),
      list: $('loadoutList'),
      stats: $('loadoutStats'),
      note: $('gearNote')
    };
    if (!els.slots || !els.items) return;

    buildStats();
    renderSlots();
    renderItems();
    renderLoadout();
    updateStats();

    els.slots.addEventListener('click', function (e) {
      const b = e.target.closest('.slot');
      if (!b) return;
      const id = b.getAttribute('data-slot');
      if (id === state.slot) return;
      state.slot = id;
      if (TTL.Audio) TTL.Audio.sfx.click();
      renderSlots(id);
      renderItems();
    });

    els.items.addEventListener('click', function (e) {
      const b = e.target.closest('.gear-card');
      if (!b) return;
      const itemId = b.getAttribute('data-item');
      const slot = findSlot(state.slot);
      if (!slot || state.equipped[slot.id] === itemId) return;
      state.equipped[slot.id] = itemId;
      if (TTL.Audio) TTL.Audio.sfx.click();
      renderSlots();
      renderItems(itemId);
      renderLoadout();
      updateStats();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
