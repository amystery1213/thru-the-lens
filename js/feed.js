/* ==========================================================================
   THRU THE LENS — simulated feed
   weekly hot tags → reach multiplier (×1.0 – ×2.5) → post a short → phone feed
   story row filters the feed · likes are live · fresh posts count up
   ========================================================================== */
(function () {
  'use strict';
  const TTL = (window.TTL = window.TTL || {});
  const $ = function (id) { return document.getElementById(id); };
  const MAX_TAGS = 3;
  const MAX_POSTS = 7;

  let els = null;
  let selected = [];
  let storyFilter = '';

  const STORIES = [
    { handle: '@lens.crew', scene: 'hospital' },
    { handle: '@dead_air.di', scene: 'subway' },
    { handle: '@rusted.hours', scene: 'mall' },
    { handle: '@static.kid', scene: 'motel' },
    { handle: '@pale.lamp', scene: 'quarry' },
    { handle: '@soft.rewind', scene: 'waterpark' }
  ];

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
      'empty pool, 6am. listen to the drain.',
      'slide tower at dusk. place was dead quiet.',
      'found the pump room under the park. it was still running.'
    ],
    hospital: [
      'east wing at 3am. didn’t stay long.',
      'the ward lights are still on a timer',
      'records room. one of the files was warm.'
    ],
    quarry: [
      'the shaft goes deeper than the survey says',
      'empty mine cart rolled ten metres on its own',
      'fog in the pit at 4am'
    ],
    motel: [
      'room 13. tv’s on. nobody booked 13.',
      'pool light is still on at night',
      'half the neon’s dead. whole lot’s empty.'
    ],
    mall: [
      'carousel still turns. one bulb left.',
      'escalators going up to a floor nobody’s used in years',
      'skylight dust shaft at noon'
    ],
    subway: [
      '3am on the flooded platform. water moved at 0:09.',
      'work lamp on in the tunnel. 40 metres down.',
      'ticket hall from above. nobody at the gates.'
    ],
    room13: [
      'unedited cut. watch the tv at 0:06',
      'the door opened from the inside',
      'raw footage: room 13'
    ],
    cta: [
      'gear check before we go in',
      'one from the van'
    ]
  };
  const COMMENTS = [
    'rewatch 0:09. the water goes the wrong way',
    'a call light comes on at 0:06. from inside one of the rooms',
    'count the horses in the first shot and then the last',
    'no cable out there + tv playing static = i’m out',
    'how did you even get in there',
    'that’s a caretaker torch at 0:05',
    'watch the hallway again. second four.',
    'drop the loadout already',
    'the wind on the mic isn’t wind',
    'count the rungs going down, then again coming up',
    'you can hear a second set of steps around 0:03',
    'why is the tv already on when you walk in'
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
    el.setAttribute('data-handle', p.handle);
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
        '<button class="post-like" type="button" aria-pressed="false" aria-label="Like this post" data-likes="' + likes + '"><b>' + fmtViews(likes) + '</b> likes</button>' +
        '<span class="post-replies"><b>' + fmtViews(replies) + '</b> replies</span>' +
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

  function renderStories() {
    const row = document.createElement('div');
    row.className = 'phone-stories';
    row.innerHTML = STORIES.map(function (s, i) {
      const name = s.handle.replace(/^@/, '');
      return '<button class="story" type="button" style="--h:' + (i * 58) + 'deg" data-handle="' + s.handle + '" aria-pressed="false" aria-label="Show posts from ' + s.handle + '">' +
        '<span class="story-ring"><span class="story-av">' + name.slice(0, 1).toUpperCase() + '</span></span>' +
        '<span class="story-name">' + name + '</span>' +
      '</button>';
    }).join('');
    els.feed.appendChild(row);
  }

  function renderSeed() {
    const metas = ['2H', '5H', '1D', '3H', '8H', '2D'];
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
        meta: p.meta || metas[i] || '1D'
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
    if (n === 0) els.hint.textContent = 'Pick up to three tags';
    else if (n < MAX_TAGS) els.hint.textContent = n + ' of 3 tags. Each hot tag adds ×0.5.';
    else els.hint.textContent = 'Three tags. Good to post.';
    const chips = els.chips.querySelectorAll('.chip');
    chips.forEach(function (c) {
      const on = selected.indexOf(c.getAttribute('data-tag')) > -1;
      c.classList.toggle('on', on);
      c.classList.toggle('locked', !on && n >= MAX_TAGS);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function applyStoryFilter() {
    els.feed.querySelectorAll('.story').forEach(function (s) {
      const on = s.getAttribute('data-handle') === storyFilter;
      s.classList.toggle('on', on);
      s.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    els.feed.querySelectorAll('.post').forEach(function (post) {
      const match = !storyFilter || post.getAttribute('data-handle') === storyFilter;
      post.classList.toggle('filtered', !match);
    });
  }

  function toggleLike(btn) {
    const base = parseInt(btn.getAttribute('data-likes'), 10) || 0;
    const on = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    const b = btn.querySelector('b');
    if (b) b.textContent = fmtViews(Math.max(0, base + (on ? 1 : 0)));
    btn.classList.remove('pop');
    void btn.offsetWidth;
    btn.classList.add('pop');
    if (TTL.Audio) TTL.Audio.sfx.click();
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
    storyFilter = '';
    applyStoryFilter();
    const stories = els.feed.querySelector('.phone-stories');
    els.feed.insertBefore(el, stories ? stories.nextSibling : els.feed.firstChild);
    while (els.feed.children.length > MAX_POSTS + 1) els.feed.removeChild(els.feed.lastChild);
    els.feed.scrollTop = 0;
    const viewsEl = el.querySelector('.post-stats .views b');
    if (viewsEl) countUp(viewsEl, views, 1100);
    const likeBtn = el.querySelector('.post-like');
    const likeB = el.querySelector('.post-like b');
    const repB = el.querySelector('.post-replies b');
    const targetLikes = Math.round(views * 0.084);
    const targetReplies = Math.max(3, Math.round(views / 1400));
    setTimeout(function () {
      if (likeB) countUp(likeB, targetLikes, 800);
      if (repB) countUp(repB, targetReplies, 650);
      if (likeBtn) likeBtn.setAttribute('data-likes', String(targetLikes));
    }, 460);
    if (TTL.Audio) {
      TTL.Audio.sfx.stamp();
      if (grade === 'S') setTimeout(function () { TTL.Audio.sfx.declassify(); }, 240);
    }
    selected = [];
    updateUI();
    els.hint.textContent = 'Posted. Go again whenever.';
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
    renderStories();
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

    els.feed.addEventListener('click', function (e) {
      const like = e.target.closest('.post-like');
      if (like) { toggleLike(like); return; }
      const story = e.target.closest('.story');
      if (!story) return;
      const h = story.getAttribute('data-handle');
      storyFilter = storyFilter === h ? '' : h;
      applyStoryFilter();
      if (storyFilter) els.feed.scrollTop = 0;
      if (TTL.Audio) TTL.Audio.sfx.click();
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
