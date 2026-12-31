/* ==========================================================================
   THRU THE LENS — simulated feed
   weekly hot tags -> reach multiplier (x1.0 - x2.5) -> post a short -> phone
   phone = home screen + Clippy (feed app: feed / following / for you, story
   filters, likes, replies, share, profile card) + Titris (block stacker)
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
  let tab = 'all';
  let order = [];
  let toastTimer = 0;
  let clockTimer = 0;

  const STORIES = [
    { handle: '@lens.crew', scene: 'hospital' },
    { handle: '@dead_air.di', scene: 'subway' },
    { handle: '@rusted.hours', scene: 'mall' },
    { handle: '@static.kid', scene: 'motel' },
    { handle: '@pale.lamp', scene: 'quarry' },
    { handle: '@soft.rewind', scene: 'waterpark' }
  ];
  /* follow list starts empty and lives in localStorage. @you always counts as
     followed so your own shorts stay visible under Following */
  const FOLLOW_KEY = 'ttl.following.v1';
  let following = [];
  (function loadFollowing() {
    try {
      const raw = JSON.parse(window.localStorage.getItem(FOLLOW_KEY) || '[]');
      if (Array.isArray(raw)) {
        raw.forEach(function (h) {
          if (typeof h === 'string' && h && h !== '@you' && following.indexOf(h) < 0) following.push(h);
        });
      }
    } catch (e) {}
  })();
  function saveFollowing() {
    try { window.localStorage.setItem(FOLLOW_KEY, JSON.stringify(following)); } catch (e) {}
  }

  /* pure filter rules — unit-tested in Node, no DOM needed */
  function isFollowing(handle) {
    return handle === '@you' || following.indexOf(handle) > -1;
  }
  function visibleHandles(posts, view, story, list) {
    const set = Array.isArray(list) ? list : following;
    return posts.filter(function (p) {
      if (story) return p.handle === story;
      if (view === 'following') return p.handle === '@you' || set.indexOf(p.handle) > -1;
      return true;
    }).map(function (p) { return p.handle; });
  }

  const AVATARS = {
    '@lens.crew': {
      k: 'crew',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="6.4"/><circle cx="12" cy="12" r="2.3" fill="currentColor" stroke="none"/><path d="M12 2.2v3.4M12 18.4v3.4M2.2 12h3.4M18.4 12h3.4"/></svg>'
    },
    '@dead_air.di': {
      k: 'dead',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="3.5" y="6" width="17" height="12" rx="2"/><circle cx="8.5" cy="12" r="2.1"/><circle cx="15.5" cy="12" r="2.1"/><path d="M12 10.2v3.6"/></svg>'
    },
    '@rusted.hours': {
      k: 'rust',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="7.4"/><path d="M12 7.6V12l3 2"/><path d="M12 4.2V5.4M19.8 12h-1.2M12 19.8v-1.2M4.2 12h1.2"/></svg>'
    },
    '@static.kid': {
      k: 'static',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13h3l2.2-6 3.2 11 2.6-8 1.8 5 1.6-2H21"/></svg>'
    },
    '@pale.lamp': {
      k: 'lamp',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M8.5 14.5a5.2 5.2 0 1 1 7 0c-.7.7-1 1.4-1 2.2h-5c0-.8-.3-1.5-1-2.2Z"/><path d="M9.8 19.4h4.4M10.5 21.4h3"/></svg>'
    },
    '@soft.rewind': {
      k: 'rewind',
      svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 7.2v9.6L4.4 12 11 7.2Z"/><path d="M19.6 7.2v9.6L13 12l6.6-4.8Z"/></svg>'
    },
    '@you': {
      k: 'you',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="8.6" r="3.4"/><path d="M5.4 19.8c.7-3.7 3.2-5.6 6.6-5.6s5.9 1.9 6.6 5.6"/></svg>'
    }
  };

  function avatarMeta(handle) { return AVATARS[handle] || AVATARS['@you']; }
  function avatarHtml(handle, cls) {
    const a = avatarMeta(handle);
    return '<span class="' + cls + ' av-' + a.k + '" aria-hidden="true">' + a.svg + '</span>';
  }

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
  const REPLIES = [
    'the angle on that second shot is unreal',
    'no way that light was on a timer',
    'that echo at 0:04 is not from the hall',
    'bro brought a tripod into a condemned building',
    'ok the grade on this is clean',
    'went there last week. it was not this quiet.',
    'this is why i never go past the lobby',
    'the caretaker van is in frame at the end lol',
    'how many takes did this take',
    'saving this for the next run',
    'that frame would make a good thumbnail',
    'the way the dust moves right before the cut'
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

  function hashStr(s) {
    let h = 7;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  }
  function seededReplies(p, count) {
    const h = hashStr((p.handle || '') + '|' + (p.title || ''));
    let out = '';
    const n = Math.min(2, count);
    for (let i = 0; i < n; i++) {
      const who = ['viewer_' + (220 + (h + i * 37) % 700), '@' + STORIES[(h + i) % STORIES.length].handle.slice(1).split('.')[0]][i % 2];
      const line = REPLIES[(h + i * 5) % REPLIES.length];
      out += '<p><b>' + who + '</b> ' + line + '</p>';
    }
    return out;
  }

  function buildPost(p, fresh) {
    const el = document.createElement('article');
    el.className = 'post' + (fresh ? ' fresh' : '');
    el.setAttribute('data-handle', p.handle);
    el.setAttribute('data-following', isFollowing(p.handle) ? '1' : '0');
    const initialViews = p.views || 0;
    const likes = p.likes !== undefined ? p.likes : Math.round(p.views * 0.084);
    const replies = p.replies !== undefined ? p.replies : Math.max(4, Math.round((p.views || 1000) / 1400));
    el.setAttribute('data-views', String(initialViews));
    el.setAttribute('data-replies', String(replies));
    const tagHtml = p.tags.map(function (t) { return '<span class="post-tag">' + t + '</span>'; }).join('');
    const seedCount = fresh ? 1 : 2;
    const seedHtml = seededReplies(p, seedCount);
    const followed = isFollowing(p.handle);
    const followHtml = p.handle === '@you' ? '' :
      '<button class="post-follow' + (followed ? ' on' : '') + '" type="button" data-follow="' + p.handle + '" aria-pressed="' + (followed ? 'true' : 'false') + '" aria-label="' + (followed ? 'Unfollow ' : 'Follow ') + p.handle + '">' + (followed ? 'Following' : 'Follow') + '</button>';
    el.innerHTML =
      '<div class="post-media">' +
        '<span class="post-grade" data-grade="' + p.grade + '">' + p.grade + '</span>' +
        (p.hot ? '<span class="post-hot">Trending</span>' : '') +
        '<span class="phone-dur">' + p.dur + '</span>' +
      '</div>' +
      '<div class="post-head">' +
        avatarHtml(p.handle, 'post-av') +
        '<span class="post-handle">' + p.handle + '</span>' +
        followHtml +
        '<span class="post-meta">' + (p.meta || '1D') + '</span>' +
      '</div>' +
      '<p class="post-title">' + p.title + '</p>' +
      '<div class="post-tags">' + tagHtml + '</div>' +
      '<div class="post-stats">' +
        '<span class="views"><b>' + fmtViews(initialViews) + '</b> views</span>' +
        '<button class="post-like" type="button" aria-pressed="false" aria-label="Like this post" data-likes="' + likes + '"><b>' + fmtViews(likes) + '</b> likes</button>' +
        '<button class="post-replies" type="button" aria-expanded="false"><b>' + fmtViews(replies) + '</b> replies</button>' +
        '<button class="post-share" type="button" aria-label="Copy link to this post"><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 7.5L12 3.5l4 4M5 13.5V19h14v-5.5"/></svg><b>Share</b></button>' +
      '</div>' +
      '<button class="post-comment" type="button" aria-expanded="false"><span><b>@' + p.commenter + '</b> ' + p.comment + '</span><em>Replies</em></button>' +
      '<div class="post-replies-panel" hidden>' + seedHtml + '</div>' +
      '<form class="post-reply-form" hidden autocomplete="off"><input type="text" maxlength="90" placeholder="Add a reply" aria-label="Add a reply"><button type="submit">Post</button></form>';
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
        '<span class="story-ring">' + avatarHtml(s.handle, 'story-av') + '</span>' +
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
      order.push(el);
    });
    const empty = document.createElement('div');
    empty.className = 'feed-empty';
    empty.id = 'feedEmpty';
    empty.hidden = true;
    empty.innerHTML =
      '<span id="feedEmptyText">Nothing here yet. Follow someone from Feed, or post a short and it shows up under Following.</span>' +
      '<button class="feed-empty-btn" type="button" data-empty-all hidden>Browse Feed</button>';
    els.feed.appendChild(empty);
    els.empty = empty;
    els.emptyText = empty.querySelector('#feedEmptyText');
    els.emptyAll = empty.querySelector('.feed-empty-btn');
  }

  function chipsHtml() {
    return TTL.tags.map(function (t) {
      return '<button class="chip' + (t.hot ? ' hot' : '') + '" type="button" data-tag="' + t.tag + '" aria-pressed="false">' + t.tag + '</button>';
    }).join('');
  }

  function renderChips() {
    const html = chipsHtml();
    if (els.chips) els.chips.innerHTML = html;
    if (els.composeChips) els.composeChips.innerHTML = html;
  }

  function paintChipButtons(root) {
    if (!root) return;
    const n = selected.length;
    root.querySelectorAll('.chip').forEach(function (c) {
      const on = selected.indexOf(c.getAttribute('data-tag')) > -1;
      c.classList.toggle('on', on);
      c.classList.toggle('locked', !on && n >= MAX_TAGS);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function setButtonLabel(el, label) {
    if (!el) return;
    const span = el.querySelector('.btn-label span');
    if (span) { if (span.textContent !== label) span.textContent = label; }
    else if (el.textContent !== label) el.textContent = label;
  }

  function updateUI() {
    const m = mult();
    const n = selected.length;
    const multText = '×' + m.toFixed(1);
    const meterW = (8 + ((m - 1) / 1.5) * 84).toFixed(1) + '%';
    const hint = n === 0 ? 'Pick up to three tags' : n < MAX_TAGS ? n + ' of 3 tags. Each hot tag adds ×0.5.' : 'Three tags. Good to post.';
    [els.multVal, els.composeMult].forEach(function (el) { if (el && el.textContent !== multText) el.textContent = multText; });
    [els.multMeter, els.composeMeter].forEach(function (el) { if (el) el.style.width = meterW; });
    [els.postBtn, els.composePost].forEach(function (el) { if (el) el.disabled = n === 0; });
    [els.hint, els.composeHint].forEach(function (el) { if (el && el.textContent !== hint) el.textContent = hint; });
    paintChipButtons(els.chips);
    paintChipButtons(els.composeChips);
  }

  function toggleTag(tag) {
    if (!tag) return;
    const i = selected.indexOf(tag);
    if (i > -1) selected.splice(i, 1);
    else {
      if (selected.length >= MAX_TAGS) return;
      selected.push(tag);
    }
    if (TTL.Audio) TTL.Audio.sfx.click();
    updateUI();
  }

  function syncFollowButtons() {
    if (!els.feed) return;
    els.feed.querySelectorAll('.post-follow').forEach(function (b) {
      const h = b.getAttribute('data-follow');
      const on = isFollowing(h);
      const label = on ? 'Following' : 'Follow';
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', (on ? 'Unfollow ' : 'Follow ') + h);
      if (b.textContent !== label) b.textContent = label;
    });
  }

  function toggleFollow(handle) {
    if (!handle || handle === '@you') return;
    const i = following.indexOf(handle);
    if (i > -1) following.splice(i, 1);
    else following.push(handle);
    saveFollowing();
    applyView();
    if (TTL.Audio) TTL.Audio.sfx.click();
    toast(i > -1 ? 'Unfollowed ' + handle : 'Following ' + handle);
  }

  function syncTabs() {
    if (!els.tabs) return;
    els.tabs.querySelectorAll('.phone-tab').forEach(function (b) {
      const on = b.getAttribute('data-tab') === tab;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.setAttribute('tabindex', on ? '0' : '-1');
    });
  }

  /* one source of truth for what the feed shows: tab, story pick, sort order */
  function applyView() {
    syncTabs();
    els.feed.querySelectorAll('.story').forEach(function (s) {
      const on = s.getAttribute('data-handle') === storyFilter;
      s.classList.toggle('on', on);
      s.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    els.feed.setAttribute('data-view', storyFilter ? 'story' : tab);

    const list = order.filter(function (post) { return !!(post && post.classList); });
    let shown = 0;
    list.forEach(function (post) {
      const h = post.getAttribute('data-handle') || '';
      const follow = isFollowing(h);
      post.setAttribute('data-following', follow ? '1' : '0');
      let show = true;
      if (storyFilter) show = h === storyFilter;
      else if (tab === 'following') show = follow;
      post.classList.toggle('filtered', !show);
      if (show) shown++;
    });
    if (els.empty) {
      els.empty.hidden = shown > 0;
      const followingView = !storyFilter && tab === 'following';
      if (els.emptyText) {
        els.emptyText.textContent = followingView
          ? 'Nothing here yet. Follow someone from Feed, or post a short and it shows up under Following.'
          : (storyFilter ? 'No posts from this account yet.' : 'Nothing here yet. Switch back to Feed, or post a short.');
      }
      if (els.emptyAll) els.emptyAll.hidden = !followingView;
    }
    syncFollowButtons();

    let ordered = list.filter(function (post) { return !post.classList.contains('filtered'); });
    if (tab === 'foryou' && !storyFilter) {
      ordered = ordered.slice().sort(function (a, b) {
        return (Number(b.getAttribute('data-views')) || 0) - (Number(a.getAttribute('data-views')) || 0);
      });
    }
    /* only re-append when the DOM order actually differs */
    const current = Array.prototype.slice.call(els.feed.querySelectorAll('.post'));
    let same = current.length === ordered.length;
    if (same) for (let i = 0; i < ordered.length; i++) if (current[i] !== ordered[i]) { same = false; break; }
    if (!same) ordered.forEach(function (post) { els.feed.appendChild(post); });
    const stories = els.feed.querySelector('.phone-stories');
    if (stories && els.feed.firstChild !== stories) els.feed.insertBefore(stories, els.feed.firstChild);
    if (els.empty && els.empty.parentNode === els.feed) els.feed.appendChild(els.empty);
    els.feed.scrollTop = 0;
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

  function toggleReplies(trigger) {
    const post = trigger.closest('.post');
    if (!post) return;
    const panel = post.querySelector('.post-replies-panel');
    const form = post.querySelector('.post-reply-form');
    const open = trigger.getAttribute('aria-expanded') !== 'true';
    trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (panel) panel.hidden = !open;
    if (form) form.hidden = !open;
    const btn = post.querySelector('.post-replies');
    const com = post.querySelector('.post-comment');
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (com) com.setAttribute('aria-expanded', open ? 'true' : 'false');
    post.classList.toggle('replies-open', open);
    if (open && form) {
      setTimeout(function () { try { form.querySelector('input').focus({ preventScroll: true }); } catch (e) {} }, 60);
    }
    if (TTL.Audio) TTL.Audio.sfx.click();
  }

  function submitReply(form) {
    const input = form.querySelector('input');
    if (!input) return;
    const text = input.value.replace(/\s+/g, ' ').trim();
    if (!text) return;
    const post = form.closest('.post');
    const panel = post ? post.querySelector('.post-replies-panel') : null;
    if (panel) {
      const p = document.createElement('p');
      p.className = 'mine';
      p.innerHTML = '<b>@you</b> ';
      p.appendChild(document.createTextNode(text));
      panel.appendChild(p);
      panel.hidden = false;
    }
    input.value = '';
    if (post) {
      const n = (parseInt(post.getAttribute('data-replies'), 10) || 0) + 1;
      post.setAttribute('data-replies', String(n));
      const b = post.querySelector('.post-replies b');
      if (b) b.textContent = fmtViews(n);
    }
    if (TTL.Audio) TTL.Audio.sfx.click();
    toast('Reply posted');
  }

  function toast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.remove('show');
    void els.toast.offsetWidth;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { if (els.toast) els.toast.classList.remove('show'); }, 1800);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('Link copied'); }, function () { fallbackCopy(text); });
    } else fallbackCopy(text);
  }
  function fallbackCopy(text) {
    let ok = false;
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      ok = document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (e) { ok = false; }
    toast(ok ? 'Link copied' : 'Copy failed');
  }

  function sharePost(post) {
    const h = post ? post.getAttribute('data-handle') : '';
    const base = location.href.split('#')[0];
    const link = base + '#feed' + (h ? '-' + h.replace(/[^a-z0-9]/gi, '') : '');
    copyText(link);
    if (TTL.Audio) TTL.Audio.sfx.click();
  }

  function setTab(next, silent) {
    if (tab === next && !storyFilter) return;
    tab = next;
    storyFilter = '';
    applyView();
    if (!silent && TTL.Audio) TTL.Audio.sfx.click();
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
    el.setAttribute('data-views', String(views));
    tab = 'all';
    storyFilter = '';
    const stories = els.feed.querySelector('.phone-stories');
    els.feed.insertBefore(el, stories ? stories.nextSibling : els.feed.firstChild);
    order.unshift(el);
    while (order.length > MAX_POSTS) {
      const old = order.pop();
      if (old && old.parentNode) old.parentNode.removeChild(old);
    }
    applyView();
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
      if (el.parentNode) el.setAttribute('data-replies', String(targetReplies));
    }, 460);
    if (TTL.Audio) {
      TTL.Audio.sfx.stamp();
      if (grade === 'S') setTimeout(function () { TTL.Audio.sfx.declassify(); }, 240);
    }
    selected = [];
    updateUI();
    if (els.hint) els.hint.textContent = 'Posted. Go again whenever.';
    if (els.composeHint) els.composeHint.textContent = 'Posted. Go again whenever.';
    setCompose(false, true);
    updateAccount();
    toast('Short posted');
  }

  /* ------------------------------ profile card ----------------------------- */
  function updateAccount() {
    const mine = order.filter(function (p) { return p && p.getAttribute('data-handle') === '@you'; }).length;
    const aPosts = $('paPosts');
    if (aPosts) aPosts.textContent = String(mine);
    const aViews = $('paViews');
    if (aViews) {
      let v = 0;
      order.forEach(function (p) { if (p && p.getAttribute('data-handle') === '@you') v += Number(p.getAttribute('data-views')) || 0; });
      aViews.textContent = v ? fmtViews(v) : '0';
    }
  }
  function setAccount(open, silent) {
    if (!els.account || !els.phone) return;
    els.phone.classList.toggle('account-open', !!open);
    els.account.setAttribute('aria-hidden', open ? 'false' : 'true');
    const nav = els.nav && els.nav.querySelector('[data-nav="profile"]');
    if (nav) nav.classList.toggle('is-on', !!open);
    if (open) updateAccount();
    if (!silent && TTL.Audio) TTL.Audio.sfx.click();
  }

  /* --------------------------- phone: home + apps --------------------------- */
  function setCompose(open, silent) {
    if (!els.compose || !els.phone) return;
    const on = !!open && els.phone.classList.contains('app-clippy');
    els.phone.classList.toggle('compose-open', on);
    els.compose.setAttribute('aria-hidden', on ? 'false' : 'true');
    if (on) {
      updateUI();
      setTimeout(function () {
        const first = els.composeChips && els.composeChips.querySelector('.chip');
        if (first) { try { first.focus({ preventScroll: true }); } catch (e) {} }
      }, 90);
    }
    if (!silent && TTL.Audio) TTL.Audio.sfx.click();
  }

  function setPhoneApp(app) {
    if (!els.phone) return;
    const want = app === 'clippy' ? 'app-clippy' : app === 'titris' ? 'app-titris' : 'app-home';
    els.phone.classList.remove('app-home', 'app-clippy', 'app-titris');
    els.phone.classList.add(want);
    if (els.home) els.home.setAttribute('aria-hidden', want === 'app-home' ? 'false' : 'true');
    if (els.app) els.app.setAttribute('aria-hidden', want === 'app-clippy' ? 'false' : 'true');
    if (els.tetris) els.tetris.setAttribute('aria-hidden', want === 'app-titris' ? 'false' : 'true');
    if (want !== 'app-clippy') { setCompose(false, true); setAccount(false, true); }
    if (els.nav) {
      const homeBtn = els.nav.querySelector('[data-nav="home"]');
      if (homeBtn) homeBtn.classList.toggle('is-on', want === 'app-home');
    }
  }
  function openClippy() {
    stopTetris();
    if (tab !== 'all' || storyFilter) { tab = 'all'; storyFilter = ''; applyView(); }
    setPhoneApp('clippy');
    setAccount(false, true);
  }
  function goHome() {
    stopTetris();
    setPhoneApp('home');
    setAccount(false, true);
  }
  function tickPhoneClock() {
    const c = $('phoneClock'), d = $('phoneDate');
    if (!c) return;
    const now = new Date();
    const hh = now.getHours(), mm = now.getMinutes();
    c.textContent = (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
    if (d) {
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      d.textContent = 'Tape 03 · ' + days[now.getDay()];
    }
  }

  /* --------------------------- titris (block stacker) ---------------------- */
  const TET = {
    COLS: 10, ROWS: 16, CELL: 16,
    SHAPES: [
      [[1, 1, 1, 1]],
      [[1, 1], [1, 1]],
      [[0, 1, 0], [1, 1, 1]],
      [[1, 0, 0], [1, 1, 1]],
      [[0, 0, 1], [1, 1, 1]],
      [[1, 1, 0], [0, 1, 1]],
      [[0, 1, 1], [1, 1, 0]]
    ],
    COLORS: ['#67f5db', '#8fe6bf', '#d6f7ec', '#b9a6ff', '#ffab52', '#ff6b6b', '#8fb6ff']
  };
  let tet = null;

  function tetRotate(m) {
    const rows = m.length, cols = m[0].length;
    const out = [];
    for (let y = 0; y < cols; y++) {
      out.push([]);
      for (let x = 0; x < rows; x++) out[y].push(m[rows - 1 - x][y]);
    }
    return out;
  }
  function tetNewPiece(s) {
    const i = (Math.random() * TET.SHAPES.length) | 0;
    const m = TET.SHAPES[i].map(function (r) { return r.slice(); });
    return { m: m, color: TET.COLORS[i], x: Math.floor((TET.COLS - m[0].length) / 2), y: 0 };
  }
  function tetCollide(s, piece, ox, oy, m) {
    const shape = m || piece.m;
    for (let y = 0; y < shape.length; y++) {
      for (let x = 0; x < shape[y].length; x++) {
        if (!shape[y][x]) continue;
        const bx = piece.x + x + ox;
        const by = piece.y + y + oy;
        if (bx < 0 || bx >= TET.COLS || by >= TET.ROWS) return true;
        if (by >= 0 && s.board[by][bx]) return true;
      }
    }
    return false;
  }
  function tetSpawn(s) {
    s.piece = tetNewPiece(s);
    if (tetCollide(s, s.piece, 0, 0)) {
      s.over = true;
      if (s.score > s.best) s.best = s.score;
    }
  }
  function tetLock(s) {
    const p = s.piece;
    for (let y = 0; y < p.m.length; y++) for (let x = 0; x < p.m[y].length; x++) {
      if (!p.m[y][x]) continue;
      const by = p.y + y, bx = p.x + x;
      if (by >= 0 && by < TET.ROWS && bx >= 0 && bx < TET.COLS) s.board[by][bx] = p.color;
    }
    let cleared = 0;
    for (let y = TET.ROWS - 1; y >= 0; y--) {
      if (s.board[y].every(function (c) { return c; })) {
        s.board.splice(y, 1);
        s.board.unshift(new Array(TET.COLS).fill(0));
        cleared++;
        y++;
      }
    }
    if (cleared) {
      s.lines += cleared;
      s.score += [0, 100, 300, 500, 800][cleared] || cleared * 300;
      s.level = 1 + Math.floor(s.lines / 8);
      s.interval = Math.max(90, 620 - (s.level - 1) * 55);
      if (s.score > s.best) s.best = s.score;
    }
    s.piece = null;
    tetSpawn(s);
  }
  function tetStep(s) {
    if (s.over || !s.piece) return;
    if (!tetCollide(s, s.piece, 0, 1)) s.piece.y++;
    else tetLock(s);
  }
  function tetAct(act) {
    const s = tet;
    if (!s || !s.open) return;
    if (s.over) { if (act === 'drop' || act === 'rotate') tetReset(s); return; }
    const p = s.piece;
    if (!p) return;
    if (act === 'left' && !tetCollide(s, p, -1, 0)) p.x--;
    else if (act === 'right' && !tetCollide(s, p, 1, 0)) p.x++;
    else if (act === 'down') {
      if (!tetCollide(s, p, 0, 1)) { p.y++; s.score += 1; if (s.score > s.best) s.best = s.score; }
      else tetLock(s);
      s.lastDrop = performance.now();
    } else if (act === 'rotate') {
      const r = tetRotate(p.m);
      if (!tetCollide(s, p, 0, 0, r)) p.m = r;
      else if (!tetCollide(s, p, -1, 0, r)) { p.m = r; p.x--; }
      else if (!tetCollide(s, p, 1, 0, r)) { p.m = r; p.x++; }
    } else if (act === 'drop') {
      let n = 0;
      while (!tetCollide(s, p, 0, 1) && n < TET.ROWS) { p.y++; n++; }
      s.score += n * 2;
      tetLock(s);
      s.lastDrop = performance.now();
    }
    if (TTL.Audio && TTL.Audio.sfx.click) TTL.Audio.sfx.click();
  }
  function tetReset(s) {
    s.board = [];
    for (let y = 0; y < TET.ROWS; y++) s.board.push(new Array(TET.COLS).fill(0));
    s.score = 0;
    s.lines = 0;
    s.level = 1;
    s.interval = 620;
    s.over = false;
    s.lastDrop = performance.now();
    s.piece = null;
    tetSpawn(s);
  }
  function tetDraw(s) {
    if (!s || !s.ctx) return;
    const ctx = s.ctx;
    const W = TET.COLS * TET.CELL, H = TET.ROWS * TET.CELL;
    ctx.fillStyle = '#04070b';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(208, 224, 216, 0.07)';
    ctx.lineWidth = 1;
    for (let x = 1; x < TET.COLS; x++) {
      ctx.beginPath(); ctx.moveTo(x * TET.CELL + 0.5, 0); ctx.lineTo(x * TET.CELL + 0.5, H); ctx.stroke();
    }
    for (let y = 1; y < TET.ROWS; y++) {
      ctx.beginPath(); ctx.moveTo(0, y * TET.CELL + 0.5); ctx.lineTo(W, y * TET.CELL + 0.5); ctx.stroke();
    }
    function cell(cx, cy, color) {
      ctx.fillStyle = color;
      ctx.fillRect(cx * TET.CELL + 1, cy * TET.CELL + 1, TET.CELL - 2, TET.CELL - 2);
      ctx.fillStyle = 'rgba(4, 7, 11, 0.25)';
      ctx.fillRect(cx * TET.CELL + 1, cy * TET.CELL + TET.CELL - 5, TET.CELL - 2, 4);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fillRect(cx * TET.CELL + 2, cy * TET.CELL + 2, TET.CELL - 4, 2);
    }
    for (let y = 0; y < TET.ROWS; y++) for (let x = 0; x < TET.COLS; x++) {
      if (s.board[y][x]) cell(x, y, s.board[y][x]);
    }
    if (s.piece) {
      const p = s.piece;
      /* landing ghost */
      let gy = 0;
      while (!tetCollide(s, p, 0, gy + 1)) gy++;
      ctx.globalAlpha = 0.18;
      for (let y = 0; y < p.m.length; y++) for (let x = 0; x < p.m[y].length; x++) {
        if (p.m[y][x] && p.y + y + gy >= 0) cell(p.x + x, p.y + y + gy, p.color);
      }
      ctx.globalAlpha = 1;
      for (let y = 0; y < p.m.length; y++) for (let x = 0; x < p.m[y].length; x++) {
        if (p.m[y][x] && p.y + y >= 0) cell(p.x + x, p.y + y, p.color);
      }
    }
    if (s.over) {
      ctx.fillStyle = 'rgba(4, 7, 11, 0.82)';
      ctx.fillRect(0, H * 0.34, W, H * 0.32);
      ctx.fillStyle = '#ff5b4f';
      ctx.font = '700 15px "IBM Plex Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TITRIS OVER', W / 2, H * 0.45);
      ctx.fillStyle = '#e9e4d6';
      ctx.font = '500 10px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillText('score ' + s.score + '  ·  best ' + s.best, W / 2, H * 0.53);
      ctx.fillStyle = 'rgba(233, 228, 214, 0.65)';
      ctx.fillText('press drop to restart', W / 2, H * 0.6);
    }
    if (s.hud.score && s.hud.score.textContent !== String(s.score)) s.hud.score.textContent = String(s.score);
    if (s.hud.lines && s.hud.lines.textContent !== String(s.lines)) s.hud.lines.textContent = String(s.lines);
    if (s.hud.level && s.hud.level.textContent !== String(s.level)) s.hud.level.textContent = String(s.level);
  }
  function tetLoop(now) {
    const s = tet;
    if (!s || !s.open) return;
    if (!s.over && now - s.lastDrop > s.interval) {
      s.lastDrop = now;
      tetStep(s);
    }
    tetDraw(s);
    s.raf = requestAnimationFrame(tetLoop);
  }
  function tetState() {
    if (tet) return tet;
    const cv = $('tetrisCv');
    if (!cv) return null;
    const s = {
      cv: cv, ctx: cv.getContext('2d'), open: false, raf: 0, best: 0,
      board: [], piece: null, score: 0, lines: 0, level: 1, interval: 620, over: false, lastDrop: 0,
      hud: { score: $('tetrisScore'), lines: $('tetrisLines'), level: $('tetrisLevel') }
    };
    tet = s;
    tetReset(s);
    return s;
  }
  function stopTetris() {
    if (!tet) return;
    tet.open = false;
    if (tet.raf) { cancelAnimationFrame(tet.raf); tet.raf = 0; }
  }
  function openTetris() {
    const s = tetState();
    if (!s) return;
    setPhoneApp('titris');
    setAccount(false, true);
    s.open = true;
    s.lastDrop = performance.now();
    tetReset(s);
    if (!s.raf) s.raf = requestAnimationFrame(tetLoop);
    if (TTL.Audio && TTL.Audio.sfx.glitch) TTL.Audio.sfx.glitch();
    toast('Titris loaded');
  }
  function closeTetris() {
    if (!tet || !tet.open) return;
    stopTetris();
    setPhoneApp('home');
    if (TTL.Audio && TTL.Audio.sfx.click) TTL.Audio.sfx.click();
  }
  function tetrisKey(e) {
    if (!tet || !tet.open) return;
    const k = e.key;
    let act = '';
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') act = 'left';
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') act = 'right';
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') act = 'rotate';
    else if (k === 'ArrowDown' || k === 's' || k === 'S') act = 'down';
    else if (k === ' ' || k === 'Enter') act = 'drop';
    else if (k === 'Escape' || k === 'p' || k === 'P') {
      e.preventDefault();
      e.stopImmediatePropagation();
      closeTetris();
      return;
    }
    if (!act) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat && k !== 'ArrowDown' && k !== 's' && k !== 'S') return;
    tetAct(act);
  }

  /* --------------------------------- init ---------------------------------- */
  function init() {
    els = {
      chips: $('tagChips'),
      multVal: $('multVal'),
      multMeter: $('multMeter'),
      postBtn: $('postBtn'),
      hint: $('postHint'),
      compose: $('phoneCompose'),
      composeChips: $('composeChips'),
      composeMult: $('composeMult'),
      composeMeter: $('composeMeter'),
      composePost: $('composePost'),
      composeHint: $('composeHint'),
      homeBar: document.querySelector('.ph-home-bar'),
      feed: $('phoneFeed'),
      tabs: $('phoneTabs'),
      nav: $('phoneNav'),
      account: $('phoneAccount'),
      tetris: $('phoneTetris'),
      phone: $('phone'),
      home: $('phoneHome'),
      app: $('phoneApp'),
      toast: $('phoneToast'),
      notch: document.querySelector('.phone-notch'),
      wrap: $('phoneWrap')
    };
    if (!els.chips || !els.feed) return;

    renderChips();
    renderStories();
    renderSeed();
    updateUI();
    applyView();
    tickPhoneClock();
    clearInterval(clockTimer);
    clockTimer = setInterval(tickPhoneClock, 30000);

    els.chips.addEventListener('click', function (e) {
      const b = e.target.closest('.chip');
      if (!b) return;
      toggleTag(b.getAttribute('data-tag'));
    });
    if (els.composeChips) {
      els.composeChips.addEventListener('click', function (e) {
        const b = e.target.closest('.chip');
        if (!b) return;
        toggleTag(b.getAttribute('data-tag'));
      });
    }

    els.feed.addEventListener('click', function (e) {
      const followBtn = e.target.closest('.post-follow');
      if (followBtn) { toggleFollow(followBtn.getAttribute('data-follow')); return; }
      const browse = e.target.closest('[data-empty-all]');
      if (browse) { setTab('all'); return; }
      const like = e.target.closest('.post-like');
      if (like) { toggleLike(like); return; }
      const share = e.target.closest('.post-share');
      if (share) { sharePost(share.closest('.post')); return; }
      const replyTrigger = e.target.closest('.post-comment, .post-replies');
      if (replyTrigger) { toggleReplies(replyTrigger); return; }
      const story = e.target.closest('.story');
      if (story) {
        const h = story.getAttribute('data-handle');
        storyFilter = storyFilter === h ? '' : h;
        tab = 'all';
        applyView();
        if (TTL.Audio) TTL.Audio.sfx.click();
      }
    });

    els.feed.addEventListener('submit', function (e) {
      const form = e.target.closest('.post-reply-form');
      if (!form) return;
      e.preventDefault();
      submitReply(form);
    });

    if (els.tabs) {
      els.tabs.addEventListener('click', function (e) {
        const b = e.target.closest('.phone-tab');
        if (!b) return;
        const next = b.getAttribute('data-tab');
        if (next) setTab(next);
      });
      els.tabs.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const list = Array.prototype.slice.call(els.tabs.querySelectorAll('.phone-tab'));
        const cur = list.indexOf(document.activeElement);
        if (cur < 0) return;
        e.preventDefault();
        const nxt = list[(cur + (e.key === 'ArrowRight' ? 1 : list.length - 1)) % list.length];
        if (nxt) { nxt.focus(); setTab(nxt.getAttribute('data-tab')); }
      });
    }

    if (els.home) {
      els.home.addEventListener('click', function (e) {
        const b = e.target.closest('[data-app]');
        if (!b) return;
        const app = b.getAttribute('data-app');
        if (app === 'clippy') { openClippy(); if (TTL.Audio) TTL.Audio.sfx.click(); }
        else if (app === 'titris') openTetris();
      });
    }

    if (els.nav) {
      els.nav.addEventListener('click', function (e) {
        const b = e.target.closest('[data-nav]');
        if (!b) return;
        const which = b.getAttribute('data-nav');
        if (which === 'home') {
          goHome();
          if (TTL.Audio) TTL.Audio.sfx.click();
        } else if (which === 'create') {
          openClippy();
          setCompose(true);
        } else if (which === 'profile') {
          const inClippy = els.phone && els.phone.classList.contains('app-clippy');
          const open = inClippy && els.phone.classList.contains('account-open');
          if (open) setAccount(false);
          else {
            if (!inClippy) openClippy();
            setAccount(true);
            if (TTL.Audio) TTL.Audio.sfx.click();
          }
        }
      });
    }

    if (els.app) {
      els.app.addEventListener('click', function (e) {
        const close = e.target.closest('[data-clippy-close]');
        if (!close) return;
        goHome();
        if (TTL.Audio) TTL.Audio.sfx.click();
      });
    }
    if (els.account) {
      els.account.addEventListener('click', function (e) {
        const close = e.target.closest('[data-account-close]');
        if (close) { setAccount(false); return; }
        const cart = e.target.closest('[data-cart]');
        if (cart) { openTetris(); }
      });
    }
    if (els.tetris) {
      els.tetris.addEventListener('click', function (e) {
        const close = e.target.closest('[data-tetris-close]');
        if (close) { closeTetris(); return; }
        const pad = e.target.closest('[data-tet]');
        if (pad) {
          e.preventDefault();
          tetAct(pad.getAttribute('data-tet'));
        }
      });
    }
    if (els.notch) {
      let taps = 0, tapT = 0;
      els.notch.addEventListener('click', function () {
        const now = Date.now();
        if (now - tapT > 1600) taps = 0;
        tapT = now;
        taps++;
        if (taps >= 5) { taps = 0; openTetris(); }
      });
    }
    if (els.compose) {
      els.compose.addEventListener('click', function (e) {
        if (e.target.closest('[data-compose-close]')) setCompose(false);
      });
    }
    if (els.homeBar) {
      els.homeBar.addEventListener('click', function () {
        if (!els.phone || els.phone.classList.contains('app-home')) return;
        goHome();
        if (TTL.Audio) TTL.Audio.sfx.click();
      });
    }
    window.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (els.phone && els.phone.classList.contains('compose-open')) {
        e.preventDefault();
        setCompose(false);
        return;
      }
      if (els.phone && els.phone.classList.contains('account-open')) {
        e.preventDefault();
        setAccount(false);
      }
    });
    window.addEventListener('keydown', tetrisKey, true);
    if (els.postBtn) els.postBtn.addEventListener('click', postShort);
    if (els.composePost) els.composePost.addEventListener('click', postShort);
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
    }, { rootMargin: '1400px 0px' });
    io.observe($('phoneFeed'));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  TTL.FeedTest = {
    isFollowing: isFollowing,
    visibleHandles: visibleHandles,
    get FOLLOWING() { return following.slice(); }
  };
})();
