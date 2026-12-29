/* ==========================================================================
   THRU THE LENS — simulated feed
   weekly hot tags → reach multiplier (×1.0 – ×2.5) → post a short → phone feed
   ========================================================================== */
(function () {
  'use strict';
  const TTL = (window.TTL = window.TTL || {});
  const $ = function (id) { return document.getElementById(id); };
  const MAX_TAGS = 3;

  let els = null;
  let selected = [];

  const SCENE_BY_TAG = {
    '#AbandonedWaterPark': 'waterpark',
    '#ScaryMoments': 'hospital',
    '#HiddenRooms': 'quarry',
    '#LostPlaces': 'motel',
    '#DeadMall': 'mall',
    '#Flooded': 'subway',
    '#GearCheck': 'cta',
    '#Unfiltered': 'room13'
  };
  const TITLES_BY_SCENE = {
    waterpark: [
      'the pool was empty. something still splashed.',
      'slide tower at dusk. nobody around.',
      'found the pump room under the park'
    ],
    hospital: [
      'something at the end of the corridor. we ran.',
      'the ward lights still flicker on a timer',
      'records room. one folder was warm'
    ],
    quarry: [
      'the shaft goes deeper than the map says',
      'mine cart moved on its own down here',
      'fog in the pit at 4am'
    ],
    motel: [
      'room 13 had the tv on. nobody booked 13.',
      'the pool light is still running at night',
      'neon sign half dead, whole lot empty'
    ],
    mall: [
      'the carousel still has one bulb on',
      'escalators into the dark upper floor',
      'skylight dust shaft at noon'
    ],
    subway: [
      'we walked the flooded platform at 3am',
      'the water moved at 0:09',
      'a work lamp is on down the tunnel'
    ],
    room13: [
      'unedited cut. watch the tv at 0:06',
      'the door opened from the inside',
      'raw footage: room 13'
    ],
    cta: [
      'gear check before we went in',
      'last clip from the van'
    ]
  };
  const COMMENTS = [
    'ANOMALY?? unconfirmed. lock the replies',
    'bro the water moved at 0:09',
    'the horses look different in pic 2',
    'no signal out there + tv is on = i am out',
    'how did you get in there',
    'that is a caretaker torch at 0:05',
    'watch the hallway again. second 4.',
    'gear check?? drop the loadout'
  ];

  function fmtViews(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(n >= 10000000 ? 0 : 1) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(n >= 100000 ? 0 : 1) + 'K';
    return String(n);
  }
  function hotCount() {
    return TTL.tags.filter(function (t) { return t.hot && selected.indexOf(t.tag) > -1; }).length;
  }
  function mult() { return 1 + 0.5 * hotCount(); }

  function buildPost(p, fresh) {
    const el = document.createElement('article');
    el.className = 'post' + (fresh ? ' fresh' : '');
    const tagHtml = p.tags.map(function (t) { return '<span class="post-tag">' + t + '</span>'; }).join('');
    const av = p.handle.replace(/[^a-z0-9]/gi, '').slice(0, 1).toUpperCase() || 'Y';
    const likes = p.likes !== undefined ? p.likes : Math.round(p.views * 0.084);
    const replies = p.replies !== undefined ? p.replies : Math.max(4, Math.round(p.views / 1400));
    el.innerHTML =
      '<div class="post-media">' +
        '<span class="post-grade" data-grade="' + p.grade + '">' + p.grade + '</span>' +
        (p.hot ? '<span class="post-hot">Trending</span>' : '') +
        '<span class="phone-dur">' + p.dur + '</span>' +
      '</div>' +
      '<div class="post-head">' +
        '<span class="post-av">' + av + '</span>' +
        '<span class="post-handle">' + p.handle + '</span>' +
        '<span class="post-meta">' + (p.meta || '1D') + '</span>' +
      '</div>' +
      '<p class="post-title">' + p.title + '</p>' +
      '<div class="post-tags">' + tagHtml + '</div>' +
      '<div class="post-stats">' +
        '<span class="views"><b>' + fmtViews(p.views) + '</b> views</span>' +
        '<span>' + fmtViews(likes) + ' likes</span>' +
        '<span>' + fmtViews(replies) + ' replies</span>' +
      '</div>' +
      '<div class="post-comment"><b>@' + p.commenter + '</b> ' + p.comment + '</div>';
    const media = el.querySelector('.post-media');
    if (media) {
      if (TTL.Scenes.assign) TTL.Scenes.assign(media, p.scene);
      else media.style.backgroundImage = TTL.Scenes.dataUrlCss(p.scene);
    }
    return el;
  }

  function countUp(el, to, ms) {
    const t0 = performance.now();
    function step(now) {
      const p = Math.min(1, (now - t0) / ms);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fmtViews(Math.round(to * eased));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function renderSeed() {
    const metas = ['2H', '5H', '1D', '3H'];
    TTL.posts.forEach(function (p, i) {
      const el = buildPost({
        handle: p.handle,
        scene: p.scene,
        grade: p.grade,
        hot: p.hot,
        dur: p.dur,
        title: p.title,
        tags: p.tags,
        views: p.views,
        commenter: 'viewer_' + (11 + i * 7),
        comment: p.comment,
        meta: metas[i] || '1D'
      }, false);
      el.style.animationDelay = (i * 90) + 'ms';
      els.feed.appendChild(el);
    });
  }

  function renderChips() {
    els.chips.innerHTML = TTL.tags.map(function (t) {
      return '<button class="chip' + (t.hot ? ' hot' : '') + '" type="button" data-tag="' + t.tag + '" aria-pressed="false">' + t.tag + '</button>';
    }).join('');
  }

  function updateUI() {
    const m = mult();
    const n = selected.length;
    els.multVal.textContent = '×' + m.toFixed(1);
    els.multMeter.style.width = (8 + ((m - 1) / 1.5) * 84).toFixed(1) + '%';
    els.postBtn.disabled = n === 0;
    if (n === 0) els.hint.textContent = 'Pick up to 3 tags';
    else if (n < MAX_TAGS) els.hint.textContent = n + ' of 3 picked. Hot tags add ×0.5 each';
    else els.hint.textContent = 'Full set, ready to post';
    const chips = els.chips.querySelectorAll('.chip');
    chips.forEach(function (c) {
      const on = selected.indexOf(c.getAttribute('data-tag')) > -1;
      c.classList.toggle('on', on);
      c.classList.toggle('locked', !on && n >= MAX_TAGS);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function postShort() {
    if (!selected.length) return;
    const m = mult();
    const hot = hotCount();
    const hotTag = selected.filter(function (t) {
      const found = TTL.tags.filter(function (x) { return x.tag === t; })[0];
      return found && found.hot;
    })[0];
    const scene = SCENE_BY_TAG[hotTag || selected[0]] || 'waterpark';
    const titles = TITLES_BY_SCENE[scene] || TITLES_BY_SCENE.waterpark;
    const views = Math.round(9200 * m * (0.8 + Math.random() * 0.55));
    const gradePool = hot >= 2 ? ['S', 'A', 'A'] : hot === 1 ? ['A', 'A', 'B'] : ['B', 'B', 'C'];
    const grade = gradePool[(Math.random() * gradePool.length) | 0];
    const secs = 6 + Math.floor(Math.random() * 6);
    const dur = '0:' + (secs < 10 ? '0' + secs : secs);
    const p = {
      handle: '@you',
      scene: scene,
      grade: grade,
      hot: hot >= 2,
      dur: dur,
      title: titles[(Math.random() * titles.length) | 0],
      tags: selected.slice(),
      views: 0,
      likes: 0,
      replies: 0,
      commenter: 'viewer_' + (100 + ((Math.random() * 90) | 0)),
      comment: COMMENTS[(Math.random() * COMMENTS.length) | 0],
      meta: 'NOW'
    };
    const el = buildPost(p, true);
    els.feed.insertBefore(el, els.feed.firstChild);
    while (els.feed.children.length > 7) els.feed.removeChild(els.feed.lastChild);
    els.feed.scrollTop = 0;
    const viewsEl = el.querySelector('.post-stats .views b');
    if (viewsEl) countUp(viewsEl, views, 1100);
    if (TTL.Audio) {
      TTL.Audio.sfx.stamp();
      if (grade === 'S') setTimeout(function () { TTL.Audio.sfx.declassify(); }, 240);
    }
    selected = [];
    updateUI();
    els.hint.textContent = 'Posted. Pick tags for another short';
  }

  function init() {
    els = {
      chips: $('tagChips'),
      multVal: $('multVal'),
      multMeter: $('multMeter'),
      postBtn: $('postBtn'),
      hint: $('postHint'),
      feed: $('phoneFeed')
    };
    if (!els.chips || !els.feed) return;

    renderChips();
    renderSeed();
    updateUI();

    els.chips.addEventListener('click', function (e) {
      const b = e.target.closest('.chip');
      if (!b) return;
      const tag = b.getAttribute('data-tag');
      const i = selected.indexOf(tag);
      if (i > -1) selected.splice(i, 1);
      else {
        if (selected.length >= MAX_TAGS) return;
        selected.push(tag);
      }
      if (TTL.Audio) TTL.Audio.sfx.click();
      updateUI();
    });

    els.postBtn.addEventListener('click', postShort);
  }

  function boot() {
    if (!$('phoneFeed')) return;
    if (!('IntersectionObserver' in window)) { init(); return; }
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          io.disconnect();
          init();
        }
      });
    }, { rootMargin: '800px 0px' });
    io.observe($('phoneFeed'));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
