/* ==========================================================================
   THRU THE LENS — cinema pass (js/scenes-cine.js)
   Overrides TTL.Scenes with nine rebuilt 1600 x 1000 film stills:
   fractal cloud decks, grime/streak texture passes, true mirror reflections
   with ripple shear, volumetric beams, bokeh dust, bloom + halation and a
   final film grade (split tone, vignette, lens fringe, grain) in one pixel pass.
   Depends on primitives exported by scenes.js as TTL._sc.
   ========================================================================== */
(function () {
  'use strict';
  const TTL = (window.TTL = window.TTL || {});
  const S = TTL._sc, OLD = TTL.Scenes;
  const W = 1600, H = 1000, TAU = Math.PI * 2;
  /* backing store is 1200 x 750: painters keep 1600 x 1000 coordinates and the base
     transform scales them down once — same framing, ~44% fewer pixels through every pass */
  const OUT_S = 0.75, CW = Math.round(W * OUT_S), CH = Math.round(H * OUT_S);
  const rng = S.rng, lerp = S.lerp, clamp = S.clamp, mixc = S.mixc, rgb = S.rgb, rgba = S.rgba;
  const lg = S.lg, rg = S.rg, glow = S.glow, disc = S.disc, ell = S.ell, poly2 = S.poly2, soft = S.soft,
    rrect = S.rrect, stroke2 = S.stroke2, stars = S.stars, ridge = S.ridge, bez = S.bez, bezPts = S.bezPts, rect = S.rect;

  /* ------------------------------ scratch canvases ------------------------- */
  const _pool = {};
  function scv(key, w, h) {
    let c = _pool[key];
    if (!c) { c = _pool[key] = document.createElement('canvas'); }
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return c;
  }

  /* ------------------------------ fractal noise ---------------------------- */
  function h2(ix, iy, seed) {
    let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function fbm(x, y, seed, oct, gain, lac) {
    let sum = 0, amp = 0.5, norm = 0, fx = x, fy = y;
    gain = gain || 0.52; lac = lac || 2.03;
    for (let o = 0; o < oct; o++) {
      const xi = Math.floor(fx), yi = Math.floor(fy);
      let tx = fx - xi, ty = fy - yi;
      tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      const s = seed + o * 131;
      const a = h2(xi, yi, s), b = h2(xi + 1, yi, s), c = h2(xi, yi + 1, s), d = h2(xi + 1, yi + 1, s);
      const top = a + (b - a) * tx, bot = c + (d - c) * tx;
      sum += amp * (top + (bot - top) * ty);
      norm += amp; amp *= gain; fx *= lac; fy *= lac;
    }
    return sum / norm;
  }
  function smooth(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  /* generic fbm layer: map(v, u, t) -> [r,g,b,a] or null */
  function fbmLayer(key, w, h, o, map) {
    const c = scv(key, w, h), x = c.getContext('2d');
    const id = x.createImageData(w, h), d = id.data;
    const seed = o.seed | 0, cx = o.cell || 80, cy = o.cellY || cx, oct = o.oct || 5, warp = o.warp || 0;
    const invW = 1 / Math.max(1, w - 1), invH = 1 / Math.max(1, h - 1);
    let i = 0;
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        let nx = px / cx, ny = py / cy;
        if (warp) {
          const wx = fbm(nx * 0.7 + 11.3, ny * 0.7 + 4.7, seed + 501, 3, 0.5, 2.0) - 0.5;
          const wy = fbm(nx * 0.7 + 27.1, ny * 0.7 + 9.2, seed + 733, 3, 0.5, 2.0) - 0.5;
          nx += wx * warp; ny += wy * warp;
        }
        const v = fbm(nx, ny, seed, oct, 0.52, 2.03);
        const m = map(v, px * invW, py * invH, px, py);
        if (m) { d[i] = m[0]; d[i + 1] = m[1]; d[i + 2] = m[2]; d[i + 3] = m[3]; }
        i += 4;
      }
    }
    x.putImageData(id, 0, 0);
    return c;
  }

  /* cloud deck: fractal clouds with lit cores, soft edges and an optional hole around a light source */
  function cloudDeck(ctx, o) {
    const res = o.res || 3;
    const w = Math.max(16, Math.round(o.rw / res)), h = Math.max(16, Math.round(o.rh / res));
    const sun = o.sun;                       // { x, y, r, r0, k, boost, sq } in screen px
    const dark = o.dark, light = o.light, mid = o.mid;
    const th = o.th === undefined ? 0.48 : o.th, sf = o.soft || 0.22;
    const aMax = o.aMax === undefined ? 0.9 : o.aMax;
    const gA = o.gradA || null;              // [top multiplier, bottom multiplier]
    const litK = o.litK === undefined ? 1.1 : o.litK;
    const litB = o.litB === undefined ? 0.12 : o.litB;
    const sunK = sun ? (sun.k === undefined ? 0.92 : sun.k) : 0;
    const sunB = sun ? (sun.boost === undefined ? 0.8 : sun.boost) : 0;
    const sq = sun ? (sun.sq || 0.75) : 1, r0 = sun ? (sun.r0 || 0) : 0;
    const layer = fbmLayer('cl', w, h, {
      seed: o.seed || 7, cell: o.cell || 64, cellY: o.cellY || (o.cell || 64) * 0.5,
      oct: o.oct || 5, warp: o.warp === undefined ? 0.6 : o.warp
    }, function (v, u, t) {
      let dens = smooth(th, th + sf, v);
      if (gA) dens *= lerp(gA[0], gA[1], t);
      let hole = 0;
      if (sun) {
        const sx = o.rx + u * o.rw, sy = o.ry + t * o.rh;
        const dx = (sx - sun.x) / sun.r, dy = (sy - sun.y) / (sun.r * sq);
        const dd = Math.sqrt(dx * dx + dy * dy);
        hole = 1 - smooth(r0, 1, dd);
        dens *= 1 - hole * sunK;
      }
      const a = dens * aMax;
      if (a < 0.004) return null;
      let lit = clamp(litB + dens * 0.4 + (v - th) * litK + hole * sunB, 0, 1);
      lit = lit * lit * (3 - 2 * lit);
      const c = mid ? mixc(mixc(dark, mid, clamp(lit * 1.6, 0, 1)), light, clamp(lit * 1.6 - 0.6, 0, 1)) : mixc(dark, light, lit);
      return [c[0], c[1], c[2], a * 255];
    });
    ctx.save();
    if (o.comp) ctx.globalCompositeOperation = o.comp;
    if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(layer, o.rx, o.ry, o.rw, o.rh);
    ctx.restore();
  }

  /* surface grime: fractal luminance overlay inside a rect (clip before calling for odd shapes) */
  function grunge(ctx, x, y, w, h, o) {
    o = o || {};
    const res = o.res || 4;
    const ww = Math.max(8, Math.round(w / res)), hh = Math.max(8, Math.round(h / res));
    const dark = o.dark || [10, 12, 12], light = o.light || [242, 242, 238];
    const alpha = o.alpha === undefined ? 0.5 : o.alpha;
    const lo = o.lo === undefined ? 0.34 : o.lo, hi = o.hi === undefined ? 0.62 : o.hi;
    const tilt = o.tilt || 0, bias = o.bias || 0;
    const layer = fbmLayer('gr', ww, hh, {
      seed: o.seed || 3, cell: o.cell || 26, cellY: o.cellY || o.cell || 26,
      oct: o.oct || 5, warp: o.warp === undefined ? 0.5 : o.warp
    }, function (v, u, t) {
      let k = clamp((v - lo) / (hi - lo), 0, 1);
      if (tilt) k = clamp(k + (t - 0.5) * tilt, 0, 1);
      if (bias) k = clamp(k + bias, 0, 1);
      const c = mixc(dark, light, k);
      return [c[0], c[1], c[2], alpha * 255];
    });
    ctx.save();
    ctx.globalCompositeOperation = o.comp || 'overlay';
    if (o.op !== undefined) ctx.globalAlpha = o.op;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(layer, x, y, w, h);
    ctx.restore();
  }

  /* vertical drip stains running down from a top edge */
  function streaks(ctx, x, y, w, h, o) {
    o = o || {};
    const ww = Math.max(8, Math.round(w / 2)), hh = Math.max(8, Math.round(h / 2));
    const c = o.c || [10, 14, 13];
    const th = o.th === undefined ? 0.5 : o.th;
    const layer = fbmLayer('st', ww, hh, {
      seed: o.seed || 9, cell: o.cell || 2.4, cellY: o.cellY || 44, oct: o.oct || 3, warp: 0.2
    }, function (v, u, t) {
      let k = smooth(th, th + 0.15, v);
      k *= lerp(o.g0 === undefined ? 1 : o.g0, o.g1 === undefined ? 0.12 : o.g1, t);
      if (k < 0.012) return null;
      return [c[0], c[1], c[2], k * (o.alpha === undefined ? 0.65 : o.alpha) * 255];
    });
    ctx.save();
    ctx.globalCompositeOperation = o.comp || 'multiply';
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(layer, x, y, w, h);
    ctx.restore();
  }

  /* mirror reflection with horizontal ripple shear; fills y..y+h with the flip of what sits above y */
  function waterMirror(ctx, o) {
    const y = Math.round(o.y), h = Math.round(Math.min(o.h, H - y));
    const srcH = Math.min(y, Math.round(o.srcH || h / (o.squash || 0.9)));
    const m1 = scv('mir1', W, H).getContext('2d'), m2 = scv('mir2', W, H).getContext('2d');
    m1.setTransform(1, 0, 0, 1, 0, 0); m1.filter = 'none'; m1.globalCompositeOperation = 'source-over'; m1.globalAlpha = 1;
    m1.clearRect(0, 0, W, H);
    m1.save();
    m1.translate(0, y + h); m1.scale(1, -1);
    m1.drawImage(ctx.canvas, 0, (y - srcH) * OUT_S, CW, srcH * OUT_S, 0, 0, W, h);
    m1.restore();
    m2.setTransform(1, 0, 0, 1, 0, 0); m2.globalCompositeOperation = 'source-over'; m2.globalAlpha = 1;
    m2.clearRect(0, 0, W, H);
    m2.filter = 'blur(' + (o.blur === undefined ? 2.2 : o.blur) + 'px) brightness(' + (o.dim === undefined ? 0.82 : o.dim) + ') saturate(' + (o.sat === undefined ? 1.05 : o.sat) + ')';
    m2.drawImage(scv('mir1', W, H), 0, y, W, h, 0, y, W, h);
    m2.filter = 'none';
    const band = o.band || 4, amp = o.amp === undefined ? 7 : o.amp, fq = o.freq || 0.085;
    const seed = o.seed || 5, ph = o.phase || 0, r = rng(seed);
    ctx.save();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    if (o.base) { ctx.fillStyle = o.base; ctx.fillRect(0, y, W, h); }
    for (let k = 0; k < h; k += band) {
      const t = k / h;
      const wob = (Math.sin(k * fq + ph) * 0.6 + Math.sin(k * fq * 2.7 + ph * 1.7 + 1.3) * 0.32 + (r() - 0.5) * 0.55) * amp * (0.18 + 0.82 * t);
      ctx.drawImage(scv('mir2', W, H), 0, y + k, W, Math.min(band + 1, h - k), wob, y + k, W, Math.min(band + 1, h - k));
    }
    ctx.restore();
  }

  /* broken-light shimmer column on water */
  function shimmer(ctx, o) {
    const r = rng(o.seed || 3);
    ctx.save(); ctx.globalCompositeOperation = o.comp || 'lighter';
    const n = o.n || 60, fade = o.fade === undefined ? 0.35 : o.fade, thick = o.thick || 2.2;
    for (let i = 0; i < n; i++) {
      const t = Math.pow(r(), 0.85);
      const yy = lerp(o.y0, o.y1, t);
      const ww = o.w * (0.22 + t * 0.95) * (0.25 + r() * 0.75);
      const xx = o.x + (r() - 0.5) * o.w * (0.3 + t * 0.9);
      const hh = 0.9 + r() * thick;
      const al = o.a * (0.3 + r() * 0.7) * (1 - t * fade);
      ell(ctx, xx, yy, Math.max(2, ww * 0.5), hh, rgba(o.c[0], o.c[1], o.c[2], al));
    }
    ctx.restore();
  }

  /* stagnant pool film: two-tier green algae / bacteria layer over a basin */
  function standingWater(ctx, o) {
    const ww = 420, hh = Math.max(24, Math.round(ww * o.h / o.w));
    const c1 = o.c1 || [30, 54, 40], c2 = o.c2 || [138, 144, 76];
    const th = o.th === undefined ? 0.5 : o.th, th2 = o.th2 === undefined ? (th + 0.12) : o.th2;
    const alpha = o.alpha === undefined ? 0.9 : o.alpha;
    const layer = fbmLayer('al', ww, hh, { seed: o.seed || 5, cell: o.cell || 22, cellY: o.cellY || 7, oct: 5, warp: o.warp === undefined ? 0.85 : o.warp }, function (v, u, t) {
      const k = smooth(th, th + 0.1, v);
      if (k < 0.01) return null;
      const m = smooth(th2, th2 + 0.1, v);
      const c = mixc(c1, c2, m);
      /* mat is thicker along the basin edges, thinner mid-pool */
      const edge = Math.max(0, 1 - u * 2.2) + Math.max(0, u * 2.2 - 1.2);
      const gain = clamp(0.4 + edge * 0.5 + m * 0.5, 0, 1);
      return [c[0], c[1], c[2], k * gain * alpha * 255];
    });
    ctx.save();
    ctx.globalCompositeOperation = o.comp || 'source-over';
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(layer, o.x, o.y, o.w, o.h);
    ctx.restore();
  }
  /* one floating algae mat: ragged blob, dense core, broken pale rim, bubbles */
  function scumMat(ctx, cx, cy, rx, ry, seed, opt) {
    opt = opt || {};
    const r = rng(seed || 3), n = 26, pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, wob = 1 + Math.sin(a * 3 + seed) * 0.14 + Math.sin(a * 5 + seed * 1.7) * 0.1 + (r() - 0.5) * 0.22;
      pts.push([cx + Math.cos(a) * rx * wob, cy + Math.sin(a) * ry * wob]);
    }
    ctx.save();
    poly2(ctx, pts, opt.fill || 'rgba(96, 112, 58, 0.72)');
    const pts2 = pts.map(function (p) { return [cx + (p[0] - cx) * 0.62 + (r() - 0.5) * rx * 0.08, cy + (p[1] - cy) * 0.62 + (r() - 0.5) * ry * 0.08]; });
    poly2(ctx, pts2, opt.core || 'rgba(40, 62, 36, 0.62)');
    ctx.strokeStyle = opt.rim || 'rgba(180, 188, 136, 0.28)'; ctx.lineWidth = opt.rimW || 1.8;
    for (let i = 0; i < n; i++) {
      if (r() < 0.5) continue;
      const p = pts[i], q = pts[(i + 1) % n];
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    }
    for (let i = 0; i < (opt.bubbles === undefined ? 14 : opt.bubbles); i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 0.72;
      const bx = cx + Math.cos(a) * rx * d, by = cy + Math.sin(a) * ry * d, s = 0.8 + r() * 2.4;
      if (r() < 0.55) { ell(ctx, bx, by, s, s * 0.5, 'rgba(198, 206, 150, ' + (0.2 + r() * 0.3) + ')'); }
      else { ctx.strokeStyle = 'rgba(206, 214, 168, ' + (0.16 + r() * 0.22) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(bx, by, s * 1.6, s * 0.72, 0, 0, TAU); ctx.stroke(); }
    }
    ctx.restore();
  }

  /* volumetric beam from a source toward a floor point */
  function beam(ctx, o) {
    const dx = o.x1 - o.x0, dy = o.y1 - o.y0, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    ctx.save();
    ctx.globalCompositeOperation = o.comp || 'screen';
    if (o.blur) ctx.filter = 'blur(' + (o.blur * OUT_S) + 'px)';
    const g = ctx.createLinearGradient(o.x0, o.y0, o.x1, o.y1);
    g.addColorStop(0, rgb(o.c, o.a));
    g.addColorStop(o.mid || 0.55, rgb(o.c, o.a * (o.midA === undefined ? 0.42 : o.midA)));
    g.addColorStop(1, rgb(o.c, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(o.x0 + nx * o.w0, o.y0 + ny * o.w0);
    ctx.lineTo(o.x0 - nx * o.w0, o.y0 - ny * o.w0);
    ctx.lineTo(o.x1 - nx * o.w1, o.y1 - ny * o.w1);
    ctx.lineTo(o.x1 + nx * o.w1, o.y1 + ny * o.w1);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  /* dust / bokeh motes */
  function motes(ctx, o) {
    const r = rng(o.seed || 2);
    const c = o.c || [255, 230, 200];
    ctx.save(); ctx.globalCompositeOperation = o.comp || 'lighter';
    for (let i = 0; i < (o.n || 60); i++) {
      const px = o.x + r() * o.w, py = o.y + Math.pow(r(), o.pow || 1.2) * o.h;
      const s = lerp(o.rMin || 1, o.rMax || 4, r() * r()), al = o.a * (0.2 + r() * 0.8);
      const g = ctx.createRadialGradient(px, py, 0, px, py, s);
      g.addColorStop(0, rgba(c[0], c[1], c[2], al));
      g.addColorStop(0.5, rgba(c[0], c[1], c[2], al * 0.45));
      g.addColorStop(1, rgba(c[0], c[1], c[2], 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, s, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* reed / tall grass blades */
  function reeds(ctx, x0, x1, base, n, hMin, hMax, color, seed, sway) {
    const r = rng(seed || 2);
    ctx.save(); ctx.strokeStyle = color; ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = lerp(x0, x1, r()), h = lerp(hMin, hMax, r() * r()), sw = sway || 60;
      ctx.lineWidth = 1.2 + r() * 2.2;
      ctx.beginPath(); ctx.moveTo(x, base + r() * 12);
      ctx.quadraticCurveTo(x + (r() - 0.5) * 26, base - h * 0.55, x + (r() - 0.35) * sw * (h / hMax), base - h);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* chain-link mesh inside a rect */
  function mesh(ctx, x0, x1, y0, y1, step, color, lw) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
    ctx.strokeStyle = color; ctx.lineWidth = lw || 1.1;
    const hh = y1 - y0;
    ctx.beginPath();
    for (let x = x0 - hh; x < x1 + hh; x += step) {
      ctx.moveTo(x, y0); ctx.lineTo(x + hh, y1);
      ctx.moveTo(x + hh, y0); ctx.lineTo(x, y1);
    }
    ctx.stroke();
    ctx.restore();
  }
  /* jagged crack with a couple of branches */
  function crack(ctx, x, y, len, seed, color, lw) {
    const r = rng(seed || 3);
    let px = x, py = y, ang = r() * TAU;
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = lw || 1.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(px, py);
    const n = Math.ceil(len / 13);
    for (let i = 0; i < n; i++) {
      ang += (r() - 0.5) * 1.15; px += Math.cos(ang) * 13; py += Math.sin(ang) * 9 + 4;
      ctx.lineTo(px, py);
      if (r() < 0.2) {
        const ba = ang + (r() < 0.5 ? 1 : -1) * (0.7 + r() * 0.5);
        ctx.lineTo(px + Math.cos(ba) * 22, py + Math.sin(ba) * 13 + 5);
        ctx.moveTo(px, py);
      }
    }
    ctx.stroke(); ctx.restore();
  }
  /* --- horror detail kit -------------------------------------------------- */
  /* smeared handprint with drag trail */
  function handprint(ctx, x, y, s, ang, color, alpha) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = color; ctx.globalAlpha = alpha;
    /* drag smear under the palm */
    const g = ctx.createLinearGradient(0, 0, 0, s * 5);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha * 0.55; ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-s * 0.55, s * 0.4); ctx.lineTo(s * 0.55, s * 0.4); ctx.lineTo(s * 0.28, s * 5.2); ctx.lineTo(-s * 0.2, s * 5.2); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = alpha; ctx.fillStyle = color;
    ell(ctx, 0, 0, s * 0.62, s * 0.72, color);
    for (let i = 0; i < 4; i++) {
      const fx = (-0.48 + i * 0.32) * s, fa = -0.34 + i * 0.22;
      ell(ctx, fx, -s * 0.82 - (i === 1 || i === 2 ? s * 0.14 : 0), s * 0.14, s * 0.46, color, fa);
    }
    ell(ctx, s * 0.66, s * 0.05, s * 0.15, s * 0.4, color, 1.05);
    ctx.restore();
  }
  /* four parallel claw scratches, slightly curved */
  function scratches(ctx, x, y, len, ang, gap, n, seed, color, lw) {
    const r = rng(seed || 9);
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < (n || 4); i++) {
      const ox = (i - ((n || 4) - 1) / 2) * gap, l = len * (0.72 + r() * 0.34), bend = (r() - 0.5) * gap * 0.5;
      ctx.strokeStyle = color; ctx.lineWidth = (lw || 2) * (0.7 + r() * 0.5);
      ctx.beginPath(); ctx.moveTo(ox, 0);
      ctx.quadraticCurveTo(ox + bend, l * 0.5, ox + bend * 0.4 + (r() - 0.5) * 5, l);
      ctx.stroke();
    }
    ctx.restore();
  }
  /* peeling paint / plaster patch: ragged polygon with a darker under-layer */
  function peel(ctx, x, y, w, h, seed, under, edge) {
    const r = rng(seed || 3), pts = [], n = 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, rad = 0.72 + r() * 0.36;
      pts.push([x + Math.cos(a) * w * 0.5 * rad + (r() - 0.5) * w * 0.1, y + Math.sin(a) * h * 0.5 * rad + (r() - 0.5) * h * 0.1]);
    }
    poly2(ctx, pts, under);
    if (edge) {
      ctx.save(); ctx.strokeStyle = edge; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i <= n; i++) { const p = pts[i % n]; ctx.lineTo(p[0], p[1]); }
      ctx.stroke(); ctx.restore();
    }
  }
  /* hanging vine / root strand with leaves */
  function vine(ctx, x, y, len, seed, color, leafC, droop) {
    const r = rng(seed || 5);
    const pts = []; let px = x, py = y, dx = (r() - 0.5) * 0.25;
    const n = Math.max(6, Math.round(len / 22));
    for (let i = 0; i <= n; i++) {
      pts.push([px, py]);
      const t = i / n;
      dx += (r() - 0.5) * (0.42 - 0.3 * t);
      px += dx * 16 + (droop || 0) * 0.3; py += len / n;
    }
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.2, 3.4 * (1 - i / n) + 0.6);
      ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i + 1][0], pts[i + 1][1]); ctx.stroke();
    }
    if (leafC) {
      for (let i = 1; i < n; i++) {
        if (r() < 0.72) {
          const p = pts[i], s = 5 + r() * 9, side = r() < 0.5 ? -1 : 1;
          ell(ctx, p[0] + side * (s * 0.6 + 2), p[1] + r() * 6, s, s * 0.42, leafC, side * (0.5 + r() * 0.9));
        }
      }
    }
    ctx.restore();
  }
  /* broken glass glitter: small floor glitter, clustered low in the rect */
  function shards(ctx, x, y, w, h, n, seed, c) {
    const r = rng(seed || 7);
    ctx.save();
    for (let i = 0; i < n; i++) {
      const px = x + w * (0.1 + 0.8 * r()), py = y + h * (0.3 + 0.7 * Math.pow(r(), 0.6));
      const s = 1.4 + r() * r() * 4.2, a = r() * TAU;
      ctx.fillStyle = rgba(c[0], c[1], c[2], 0.16 + r() * 0.3);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(a) * s, py + Math.sin(a) * s * 0.5);
      ctx.lineTo(px + Math.cos(a + 1.4) * s * 0.7, py + Math.sin(a + 1.4) * s * 0.5);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  /* floor litter: small flattened sheets in a few clumps with contact shadows under each */
  function papers(ctx, x, y, w, h, n, seed, base, shadow) {
    const r = rng(seed || 4);
    ctx.save();
    const anchors = [[0.12 + r() * 0.14, 0.62 + r() * 0.26], [0.42 + r() * 0.16, 0.4 + r() * 0.3], [0.76 + r() * 0.14, 0.5 + r() * 0.32]];
    for (let i = 0; i < n; i++) {
      const an = anchors[i % 3];
      const px = x + w * (an[0] + (r() - 0.5) * 0.2), py = y + h * (an[1] + (r() - 0.5) * 0.3);
      const sw = 12 + r() * 13, sh = sw * (0.3 + r() * 0.16), a = (r() - 0.5) * 1.6;
      ctx.save(); ctx.translate(px, py); ctx.rotate(a);
      /* contact shadow sits under the sheet, offset with the light */
      ctx.fillStyle = shadow || 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(1.5, sh * 0.62, sw * 0.56, sh * 0.55, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = base || 'rgba(190,186,168,0.5)';
      poly2(ctx, [[-sw / 2, -sh / 2 + r() * 2], [sw / 2 - r() * 3, -sh / 2], [sw / 2, sh / 2], [-sw / 2 + r() * 3, sh / 2 - 1]], ctx.fillStyle);
      ctx.fillStyle = 'rgba(30,36,34,0.24)';
      ctx.fillRect(-sw / 2 + 3, -sh * 0.22, sw * 0.5, 1.1); ctx.fillRect(-sw / 2 + 3, 0, sw * 0.36, 1.1);
      ctx.restore();
    }
    ctx.restore();
  }
  /* dangling broken cables */
  function cables(ctx, x0, y0, x1, y1, n, sag, color, seed) {
    const r = rng(seed || 3);
    ctx.save(); ctx.strokeStyle = color; ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const s = sag * (0.5 + r() * 0.8), oy = (r() - 0.5) * 8;
      ctx.lineWidth = 1.4 + r() * 1.6;
      ctx.beginPath(); ctx.moveTo(x0 + (r() - 0.5) * 10, y0 + oy);
      ctx.quadraticCurveTo((x0 + x1) / 2 + (r() - 0.5) * 40, (y0 + y1) / 2 + s, x1 + (r() - 0.5) * 14, y1 + (r() - 0.3) * 20);
      ctx.stroke();
    }
    ctx.restore();
  }
  /* dark humanoid silhouette for deep-doorway dread (h px tall) */
  function figure(ctx, x, foot, h, color, eyeC, eyeA) {
    ctx.save(); ctx.fillStyle = color;
    const hw = h * 0.11;
    ell(ctx, x, foot - h * 0.86, h * 0.062, h * 0.075, color);                /* head */
    ctx.beginPath();                                                           /* shoulders → hips */
    ctx.moveTo(x - hw * 1.25, foot - h * 0.74);
    ctx.quadraticCurveTo(x, foot - h * 0.82, x + hw * 1.25, foot - h * 0.74);
    ctx.lineTo(x + hw * 0.95, foot - h * 0.4); ctx.lineTo(x + hw * 0.8, foot);
    ctx.lineTo(x + hw * 0.22, foot); ctx.lineTo(x + hw * 0.12, foot - h * 0.36);
    ctx.lineTo(x - hw * 0.12, foot - h * 0.36); ctx.lineTo(x - hw * 0.22, foot);
    ctx.lineTo(x - hw * 0.8, foot); ctx.lineTo(x - hw * 0.95, foot - h * 0.4);
    ctx.closePath(); ctx.fill();
    if (eyeC) { glow(ctx, x - h * 0.022, foot - h * 0.87, h * 0.045, eyeC, eyeA || 0.6); glow(ctx, x + h * 0.022, foot - h * 0.87, h * 0.045, eyeC, eyeA || 0.6); }
    ctx.restore();
  }
  /* tape X across a door / hatch */
  function tapeX(ctx, x, y, w, h, color, alpha) {
    ctx.save(); ctx.globalAlpha = alpha === undefined ? 0.8 : alpha;
    poly2(ctx, [[x - w * 0.52, y - h * 0.5], [x - w * 0.44, y - h * 0.56], [x + w * 0.54, y + h * 0.44], [x + w * 0.46, y + h * 0.52]], color);
    poly2(ctx, [[x + w * 0.52, y - h * 0.5], [x + w * 0.58, y - h * 0.42], [x - w * 0.46, y + h * 0.54], [x - w * 0.52, y + h * 0.46]], color);
    ctx.restore();
  }

  /* palm silhouette v2: tapered curved trunk + arcing fronds with hanging leaflets */
  function palm2(ctx, x, base, h, lean, color, seed) {
    const r = rng(seed || 5);
    const tx = x + lean * h * 0.22 + (r() - 0.5) * h * 0.03, ty = base - h;
    const c1x = x + lean * h * 0.015, c1y = base - h * 0.52;
    const segs = 12, Lp = [], Rp = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, u = 1 - t;
      const px = u * u * x + 2 * u * t * c1x + t * t * tx;
      const py = u * u * base + 2 * u * t * c1y + t * t * ty;
      const w = lerp(h * 0.03, h * 0.013, t) * (1 + 0.5 * Math.sin(t * 9 + (seed || 0)));
      Lp.push([px - w, py]); Rp.push([px + w, py]);
    }
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(Lp[0][0], Lp[0][1]);
    for (let i = 1; i <= segs; i++) ctx.lineTo(Lp[i][0], Lp[i][1]);
    for (let i = segs; i >= 0; i--) ctx.lineTo(Rp[i][0], Rp[i][1]);
    ctx.closePath(); ctx.fill();
    /* ragged dead fronds hanging off the crown */
    const nF = 12;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < nF; i++) {
      const a = -Math.PI * (1.02 - 1.02 * (i / (nF - 1))) + (r() - 0.5) * 0.14;
      const L = h * (0.30 + r() * 0.11);
      const ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.72 + L * 0.34;
      const mx = tx + Math.cos(a) * L * 0.55, my = ty + Math.sin(a) * L * 0.62 - L * 0.13;
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, h * 0.014);
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
      /* leaflets: drooping blades built from triangles along the spine (both sides) */
      const nl = 12;
      ctx.fillStyle = color;
      for (let k = 1; k <= nl; k++) {
        const t = k / (nl + 0.8), u = 1 - t;
        const px = u * u * tx + 2 * u * t * mx + t * t * ex;
        const py = u * u * ty + 2 * u * t * my + t * t * ey;
        const q = Math.min(1, t + 0.7 / nl), u2 = 1 - q;
        const qx = u2 * u2 * tx + 2 * u2 * q * mx + q * q * ex;
        const qy = u2 * u2 * ty + 2 * u2 * q * my + q * q * ey;
        const dx = qx - px, dy = qy - py;
        const prof = Math.sin(clamp(t * 1.05, 0, 1) * Math.PI * 0.86 + 0.3);
        const ll = L * 0.2 * prof * (0.7 + r() * 0.55);
        for (let s = -1; s <= 1; s += 2) {
          const tx2 = px + dx * 0.25 + s * ll * 0.42;
          const ty2 = py + Math.abs(dy) * 0.2 + ll * 0.86;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(qx, qy); ctx.lineTo(tx2, ty2); ctx.closePath(); ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  /* fat shaded tube along a polyline (water slide): base pass + lit pass + highlight + ribs */
  function tube(ctx, pts, w0, w1, pal, opt) {
    opt = opt || {};
    const n = pts.length; if (n < 2) return;
    const wAt = function (i) { const t = i / (n - 1); return lerp(w0, w1, t) * (opt.wMul || 1); };
    const N = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      let nx = ty, ny = -tx;
      const lite = opt.lite || [0.55, -0.85];
      if (nx * lite[0] + ny * lite[1] < 0) { nx = -nx; ny = -ny; }
      N.push([nx, ny]);
    }
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const pass = function (col, off, mul) {
      ctx.strokeStyle = col;
      for (let i = 0; i < n - 1; i++) {
        const w = wAt(i + 0.5);
        ctx.lineWidth = Math.max(0.8, w * mul);
        const o0 = w * off, o1 = wAt(i + 1) * off;
        ctx.beginPath();
        ctx.moveTo(pts[i][0] + N[i][0] * o0, pts[i][1] + N[i][1] * o0);
        ctx.lineTo(pts[i + 1][0] + N[i + 1][0] * o1, pts[i + 1][1] + N[i + 1][1] * o1);
        ctx.stroke();
      }
    };
    pass(pal.base, 0, 1);
    if (pal.mid) pass(pal.mid, 0.2, 0.5);
    if (pal.hi) pass(pal.hi, 0.33, 0.13);
    if (opt.ribs) {
      ctx.strokeStyle = opt.ribC || 'rgba(4,10,14,0.5)';
      ctx.lineWidth = opt.ribW || 1.5;
      for (let i = opt.ribs; i < n - 1; i += opt.ribs) {
        const w = wAt(i) * 0.48;
        ctx.beginPath();
        ctx.moveTo(pts[i][0] - N[i][0] * w, pts[i][1] - N[i][1] * w);
        ctx.lineTo(pts[i][0] + N[i][0] * w, pts[i][1] + N[i][1] * w);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /* big ferris wheel with rim-light pass and a couple of live gondola lamps */
  function wheelBig(ctx, cx, cy, r, baseY, dark) {
    const N = 16;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    /* A-frame legs */
    ctx.strokeStyle = dark; ctx.lineWidth = r * 0.05;
    ctx.beginPath(); ctx.moveTo(cx - r * 0.52, baseY); ctx.lineTo(cx, cy); ctx.lineTo(cx + r * 0.52, baseY); ctx.stroke();
    ctx.lineWidth = r * 0.014;
    for (let k = 1; k <= 4; k++) {
      const t = k / 5, yy = lerp(cy, baseY, t), hw = r * 0.52 * t;
      ctx.beginPath(); ctx.moveTo(cx - hw, yy); ctx.lineTo(cx + hw, yy); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(cx - r * 0.26, lerp(cy, baseY, 0.5)); ctx.lineTo(cx + r * 0.44, baseY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + r * 0.26, lerp(cy, baseY, 0.5)); ctx.lineTo(cx - r * 0.44, baseY); ctx.stroke();
    const rim = function (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = Math.max(2, r * 0.034); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
      ctx.lineWidth = Math.max(1.5, r * 0.016); ctx.beginPath(); ctx.arc(cx, cy, r * 0.9, 0, TAU); ctx.stroke();
      ctx.lineWidth = Math.max(1, r * 0.007);
      for (let i = 0; i < N; i++) {
        const a = (i / N) * TAU + 0.13;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * 0.06, cy + Math.sin(a) * r * 0.06);
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke();
      }
      ctx.lineWidth = Math.max(0.8, r * 0.005);
      ctx.beginPath();
      for (let i = 0; i <= N * 2; i++) {
        const a = (i / (N * 2)) * TAU, rr = r * (i % 2 ? 0.9 : 1);
        const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.stroke();
    };
    rim(dark);
    /* rim light from the hole in the clouds (upper right) */
    const g = lg(ctx, cx - r, cy - r * 0.4, cx + r, cy + r * 0.7, [
      [0, 'rgba(120,170,170,0)'], [0.42, 'rgba(120,170,170,0.05)'], [0.72, 'rgba(150,196,192,0.30)'], [1, 'rgba(196,228,220,0.72)']
    ]);
    rim(g);
    /* hub */
    disc(ctx, cx, cy, r * 0.055, dark);
    ctx.strokeStyle = 'rgba(150,196,192,0.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.085, -1.3, 0.5); ctx.stroke();
    /* gondolas */
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU + 0.13;
      const gx = cx + Math.cos(a) * r * 0.95, gy = cy + Math.sin(a) * r * 0.95;
      const gw = r * 0.062, gh = r * 0.086;
      ctx.strokeStyle = dark; ctx.lineWidth = Math.max(1.2, r * 0.01);
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + gh * 0.75); ctx.stroke();
      /* capsule */
      rrect(ctx, gx - gw, gy + gh * 0.7, gw * 2, gh * 1.15, gw * 0.42); ctx.fillStyle = dark; ctx.fill();
      /* lit edge */
      ctx.strokeStyle = 'rgba(170,206,200,0.35)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(gx + gw * 0.9, gy + gh * 1.05); ctx.lineTo(gx + gw * 0.9, gy + gh * 1.62); ctx.stroke();
      if (i === 1 || i === 6 || i === 15) {
        glow(ctx, gx, gy + gh * 1.35, r * 0.13, [255, 176, 96], 0.55);
        disc(ctx, gx, gy + gh * 1.35, r * 0.022, '#ffe2ae');
      }
    }
    /* beacons */
    glow(ctx, cx + r * 0.74, cy - r * 0.68, 20, [255, 84, 64], 0.6);
    disc(ctx, cx + r * 0.74, cy - r * 0.68, 3, '#ff8c6e');
    glow(ctx, cx - r * 0.94, cy - r * 0.22, 16, [255, 150, 90], 0.4);
    disc(ctx, cx - r * 0.94, cy - r * 0.22, 2.4, '#ffc890');
    ctx.restore();
  }

  /* ================================= HERO ================================= */
  /* Dead water park at storm-twilight: a hole in the cloud deck mirrors in still water. */
  function hero(ctx) {
    const HY = 652;                     /* far shore / deck line */
    const SX = 1042, SY = 414;          /* hole in the clouds */
    /* --- sky shell */
    ctx.fillStyle = lg(ctx, 0, 0, 0, HY, [
      [0, '#02040b'], [0.16, '#060a19'], [0.32, '#0c152c'], [0.46, '#152543'], [0.6, '#223a58'],
      [0.72, '#35546f'], [0.84, '#4c6d84'], [0.95, '#6d8c99'], [1, '#7f9aa2']
    ]);
    ctx.fillRect(0, 0, W, HY);
    /* afterglow: cold corpse-green left, last ember right */
    glow(ctx, 250, 630, 500, [44, 100, 88], 0.34);
    glow(ctx, 1390, 628, 430, [150, 62, 44], 0.3);
    glow(ctx, 1470, 618, 170, [232, 118, 62], 0.24);

    /* --- cloud decks */
    cloudDeck(ctx, { rx: 0, ry: 0, rw: W, rh: 600, res: 3.2, seed: 411, cell: 128, cellY: 54, oct: 5, warp: 0.85, th: 0.5, soft: 0.3, dark: [24, 34, 50], light: [92, 114, 138], aMax: 0.52, gradA: [0.55, 1], sun: { x: SX, y: SY, r: 640, sq: 0.7, r0: 0.08, k: 0.5, boost: 0.45 } });
    cloudDeck(ctx, { rx: 0, ry: 0, rw: W, rh: 640, res: 3, seed: 412, cell: 92, cellY: 40, oct: 5, warp: 0.95, th: 0.455, soft: 0.2, dark: [7, 13, 24], mid: [46, 62, 78], light: [126, 148, 156], aMax: 0.97, gradA: [1, 0.93], litK: 1.15, sun: { x: SX, y: SY, r: 430, sq: 0.7, r0: 0.14, k: 0.94, boost: 0.92 } });
    cloudDeck(ctx, { rx: 0, ry: 40, rw: W, rh: 560, res: 2.6, seed: 413, cell: 70, cellY: 30, oct: 5, warp: 0.9, th: 0.585, soft: 0.1, dark: [40, 62, 74], light: [184, 216, 214], aMax: 0.46, comp: 'screen', sun: { x: SX, y: SY, r: 330, sq: 0.72, r0: 0.1, k: 0.86, boost: 0.5 } });
    cloudDeck(ctx, { rx: 0, ry: 360, rw: W, rh: 300, res: 3, seed: 414, cell: 150, cellY: 26, oct: 4, warp: 0.5, th: 0.48, soft: 0.32, dark: [70, 100, 108], light: [156, 184, 186], aMax: 0.5, gradA: [0.1, 0.95], sun: { x: SX, y: SY, r: 520, sq: 0.5, r0: 0.1, k: 0.35, boost: 0.3 } });

    /* --- light through the hole */
    glow(ctx, SX, SY, 470, [74, 142, 140], 0.34);
    glow(ctx, SX, SY, 220, [140, 200, 190], 0.44);
    glow(ctx, SX, SY, 96, [206, 238, 226], 0.62);
    glow(ctx, SX, SY, 54, [240, 252, 244], 0.66);
    disc(ctx, SX, SY, 27, 'rgba(238,250,242,0.96)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ell(ctx, SX, SY, 300, 2.6, 'rgba(178,228,214,0.2)');
    ell(ctx, SX, SY, 150, 1.4, 'rgba(230,248,238,0.34)');
    ctx.restore();

    /* --- horizon vapours + far shore */
    ctx.fillStyle = lg(ctx, 0, 540, 0, HY, [[0, 'rgba(120,156,158,0)'], [0.7, 'rgba(124,160,160,0.24)'], [1, 'rgba(124,160,160,0.08)']]);
    ctx.fillRect(0, 540, W, HY - 540);
    ridge(ctx, 636, 30, 5, '#0c1822', 0.7);
    ridge(ctx, 648, 16, 9, '#07111a', 0.9);
    /* slim watchtower / mast on the left horizon */
    ctx.strokeStyle = '#08131c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(212, 644); ctx.lineTo(212, 566); ctx.stroke();
    ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(200, 580); ctx.lineTo(224, 580); ctx.moveTo(203, 594); ctx.lineTo(221, 594); ctx.stroke();
    disc(ctx, 212, 563, 2.6, '#ffb46e'); glow(ctx, 212, 563, 16, [255, 150, 80], 0.5);
    /* deck strip */
    ctx.fillStyle = '#040a10'; ctx.fillRect(0, HY - 2, W, 12);

    /* --- ferris wheel + palms mid */
    wheelBig(ctx, 352, 392, 244, 656, '#04090f');
    palm2(ctx, 590, 690, 206, 0.35, '#040b10', 14);
    palm2(ctx, 1474, 692, 214, -0.32, '#040b10', 17);
    palm2(ctx, 760, 686, 132, 0.3, '#050c11', 19);

    /* --- slide tower */
    const scx = 1148, sy0 = 246, sBase = 654;
    (function tower() {
      const dark = '#070f15', steel = '#0d1a22';
      ctx.save();
      const vline = function (x, y0, y1, col, lw) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke(); };
      /* rear legs */
      vline(scx - 58, sy0 + 8, sBase, 'rgba(5,11,16,0.92)', 6);
      vline(scx + 58, sy0 + 8, sBase, 'rgba(5,11,16,0.92)', 6);
      /* front legs */
      vline(scx - 96, sy0, sBase, dark, 9);
      vline(scx + 96, sy0, sBase, dark, 9);
      /* ledgers + cross braces */
      ctx.lineCap = 'butt';
      for (let yy = sy0 + 34; yy < sBase; yy += 52) {
        ctx.strokeStyle = 'rgba(8,17,23,0.95)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(scx - 96, yy); ctx.lineTo(scx + 96, yy); ctx.stroke();
        ctx.strokeStyle = 'rgba(130,170,170,0.10)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(scx - 96, yy - 2); ctx.lineTo(scx + 96, yy - 2); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(7,15,21,0.9)'; ctx.lineWidth = 3;
      let flip = 1;
      for (let yy = sy0 + 34; yy < sBase - 52; yy += 52) {
        ctx.beginPath(); ctx.moveTo(scx - 96 * flip, yy); ctx.lineTo(scx + 96 * flip, yy + 52); ctx.stroke();
        flip = -flip;
      }
      /* ladder */
      vline(scx - 44, sy0 + 4, sBase, 'rgba(10,20,26,0.95)', 3);
      vline(scx - 30, sy0 + 4, sBase, 'rgba(10,20,26,0.95)', 3);
      ctx.strokeStyle = 'rgba(10,20,26,0.8)'; ctx.lineWidth = 2;
      for (let yy = sy0 + 16; yy < sBase; yy += 18) { ctx.beginPath(); ctx.moveTo(scx - 44, yy); ctx.lineTo(scx - 30, yy); ctx.stroke(); }
      /* platform + canopy */
      ctx.fillStyle = '#081118'; ctx.fillRect(scx - 112, sy0 - 12, 224, 14);
      ctx.fillStyle = 'rgba(140,178,176,0.16)'; ctx.fillRect(scx - 112, sy0 - 12, 224, 2);
      for (let i = 0; i < 4; i++) vline(scx - 92 + i * 61, 158, sy0 - 12, '#070f15', 5);
      ctx.fillStyle = '#0a151c';
      ctx.beginPath(); ctx.moveTo(scx - 136, 160); ctx.lineTo(scx + 136, 160); ctx.lineTo(scx + 118, 138); ctx.lineTo(scx - 118, 138); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(150,190,186,0.3)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(scx + 40, 139); ctx.lineTo(scx + 118, 139); ctx.lineTo(scx + 136, 160); ctx.stroke();
      /* spiral flume: 2.36 turns around the scaffold, 0.4 rad start → ends front-left */
      const turns = 2.36, a0 = 0.4, N = 252, pts = [], zs = [];
      const rx = 122, ry = 30, yTop = 276, yBot = 612;
      for (let i = 0; i <= N; i++) {
        const t = i / N, a = a0 + turns * TAU * t;
        pts.push([scx + Math.cos(a) * rx * (0.96 + 0.06 * t), lerp(yTop, yBot, t) + Math.sin(a) * ry]);
        zs.push(Math.sin(a));
      }
      /* exit flume: from end point down-left to the pool edge */
      const e = pts[N];
      const tail = [[e[0] - 16, e[1] + 10], [e[0] - 34, e[1] + 20], [e[0] - 58, e[1] + 30], [scx - 170, sBase + 4], [scx - 206, sBase + 12]];
      /* split runs at the front/back boundary */
      const runs = [];
      let cur = null, curFront = null;
      for (let i = 0; i <= N; i++) {
        const front = zs[i] >= -0.12;
        if (cur === null || front !== curFront) { cur = []; runs.push({ front: front, pts: cur }); curFront = front; }
        cur.push(pts[i]);
      }
      /* draw back runs, then front runs, then the tail */
      const backPal = { base: '#08141a', mid: 'rgba(26,58,66,0.9)', hi: null };
      const frontPal = { base: '#0e242c', mid: '#285a66', hi: 'rgba(150,200,198,0.62)' };
      const rb = runs.filter(function (r0) { return !r0.front; });
      const rf = runs.filter(function (r0) { return r0.front; });
      rb.forEach(function (rn) { if (rn.pts.length > 1) tube(ctx, rn.pts, 25, 27, backPal, { ribs: 9, ribC: 'rgba(3,8,11,0.55)', ribW: 1.6 }); });
      rf.forEach(function (rn) { if (rn.pts.length > 1) tube(ctx, rn.pts, 25, 28, frontPal, { ribs: 9, ribC: 'rgba(3,8,11,0.5)', ribW: 1.8 }); });
      /* tail: widen to funnel mouth */
      const tailRun = [e].concat(tail);
      tube(ctx, tailRun, 28, 42, frontPal, { ribs: 0 });
      /* tail mouth */
      ell(ctx, tail[tail.length - 1][0], tail[tail.length - 1][1] + 2, 30, 12, '#04090d');
      ctx.strokeStyle = 'rgba(140,186,184,0.4)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(tail[tail.length - 1][0], tail[tail.length - 1][1] + 2, 30, 12, 0, Math.PI * 0.95, Math.PI * 1.9); ctx.stroke();
      /* a few support collars on the flume */
      for (let k = 12; k < N; k += 28) {
        if (zs[k] < -0.12) continue;
        const p = pts[k], w = 15;
        ctx.strokeStyle = 'rgba(4,10,13,0.85)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(p[0], p[1] + 10); ctx.lineTo(scx + (p[0] > scx ? 80 : -80), Math.min(p[1] + 46, sBase)); ctx.stroke();
      }
      ctx.restore();
    })();

    /* --- lamps + sagging string between them */
    const lamp = function (x, top, bulbX, bulbY, a) {
      ctx.strokeStyle = '#0a141a'; ctx.lineCap = 'round';
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, HY); ctx.lineTo(x, top); ctx.stroke();
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, top + 4); ctx.lineTo(bulbX, bulbY - 6); ctx.stroke();
      rrect(ctx, bulbX - 5, bulbY - 6, 10, 7, 2); ctx.fillStyle = '#0a141a'; ctx.fill();
      glow(ctx, bulbX, bulbY + 2, 120, [255, 148, 72], 0.2 * a);
      glow(ctx, bulbX, bulbY + 2, 44, [255, 176, 100], 0.55 * a);
      glow(ctx, bulbX, bulbY + 2, 15, [255, 236, 196], 0.9 * a);
      disc(ctx, bulbX, bulbY + 2, 4.4, '#fff3d6');
    };
    ctx.strokeStyle = 'rgba(8,14,18,0.9)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(700, 470); ctx.quadraticCurveTo(826, 532, 966, 478); ctx.stroke();
    const fr = rng(23);
    for (let i = 1; i < 13; i++) {
      const t = i / 13, u = 1 - t;
      const bx = u * u * 700 + 2 * u * t * 826 + t * t * 966, by = u * u * 470 + 2 * u * t * 532 + t * t * 478;
      if (fr() < 0.8) { glow(ctx, bx, by + 9, 22, [255, 168, 96], 0.5); glow(ctx, bx, by + 9, 7, [255, 236, 200], 0.85); disc(ctx, bx, by + 9, 3, '#fff2d8'); }
      else disc(ctx, bx, by + 9, 2.6, '#131c22');
    }
    lamp(700, 474, 712, 470, 1);
    lamp(966, 482, 978, 478, 0.8);

    /* --- birds */
    S.birds(ctx, 884, 306, 6, 'rgba(6,13,18,0.85)', 5);

    /* --- water: mirror the upper world, then grade the surface */
    waterMirror(ctx, { y: HY + 10, h: H - HY - 10, srcH: 470, amp: 10, freq: 0.076, blur: 2.6, dim: 0.82, sat: 1.08, base: '#050d14', seed: 41, phase: 0.6 });
    /* depth darkening + near-horizon haze */
    ctx.fillStyle = lg(ctx, 0, HY + 10, 0, H, [[0, 'rgba(6,12,18,0)'], [0.22, 'rgba(4,9,14,0.2)'], [1, 'rgba(2,5,9,0.8)']]);
    ctx.fillRect(0, HY + 10, W, H - HY - 10);
    ctx.fillStyle = lg(ctx, 0, HY + 10, 0, HY + 86, [[0, 'rgba(96,130,136,0.3)'], [1, 'rgba(96,130,136,0)']]);
    ctx.fillRect(0, HY + 10, W, 76);
    /* sun path + lamp paths */
    shimmer(ctx, { x: SX, y0: HY + 22, y1: 960, w: 250, n: 110, c: [146, 206, 198], a: 0.4, seed: 8 });
    shimmer(ctx, { x: 712, y0: HY + 20, y1: 900, w: 54, n: 34, c: [255, 176, 100], a: 0.42, seed: 11 });
    shimmer(ctx, { x: 978, y0: HY + 20, y1: 860, w: 44, n: 26, c: [255, 168, 96], a: 0.34, seed: 12 });
    /* long ripple strokes */
    (function ripples() {
      const r = rng(77);
      ctx.save();
      for (let i = 0; i < 64; i++) {
        const yy = HY + 24 + Math.pow(r(), 0.9) * (H - HY - 50);
        const t = (yy - HY) / (H - HY);
        const ww = (24 + r() * 170) * (0.35 + t);
        ell(ctx, r() * W, yy, ww * 0.5, 0.8 + r() * 1.1, rgba(160, 196, 196, 0.028 + r() * 0.05));
      }
      for (let i = 0; i < 26; i++) {
        const yy = HY + 30 + r() * (H - HY - 80);
        const ww = (60 + r() * 240) * (0.4 + (yy - HY) / (H - HY));
        ell(ctx, r() * W, yy, ww * 0.5, 1.4 + r() * 1.8, rgba(0, 4, 8, 0.16));
      }
      ctx.restore();
    })();
    motes(ctx, { n: 26, x: 780, y: 200, w: 560, h: 400, c: [214, 238, 228], a: 0.3, seed: 33, rMin: 0.8, rMax: 2.6 });

    /* --- foreground: pool curb, reeds, framing palms */
    poly2(ctx, [[-10, 916], [128, 902], [232, 926], [318, 1008], [-10, 1008]], '#060c11');
    poly2(ctx, [[-10, 916], [128, 902], [150, 906], [10, 922]], 'rgba(126,166,168,0.22)');
    grunge(ctx, 0, 900, 330, 100, { seed: 61, alpha: 0.55, cell: 22, dark: [2, 5, 7], light: [128, 150, 148] });
    poly2(ctx, [[W + 10, 930], [1470, 914], [1410, 1008], [W + 10, 1008]], '#050b10');
    poly2(ctx, [[W + 10, 930], [1470, 914], [1452, 918], [1590, 936]], 'rgba(126,166,168,0.18)');
    grunge(ctx, 1410, 910, 190, 90, { seed: 62, alpha: 0.5, cell: 20, dark: [2, 5, 7], light: [120, 142, 140] });
    reeds(ctx, -4, 210, 906, 46, 60, 250, 'rgba(4,9,12,0.96)', 31, 70);
    reeds(ctx, 1408, 1604, 918, 42, 56, 230, 'rgba(4,9,12,0.96)', 37, 70);
    palm2(ctx, 18, 1082, 760, 0.72, '#03080c', 44);
    palm2(ctx, 1582, 1060, 740, -0.68, '#03080c', 51);
  }

  /* =============================== WATERPARK ============================== */
  /* Dead water park at storm dusk: shuttered snack bar, festoon lights, drained pool, spiral flume. */
  function waterpark(ctx) {
    const HY = 556;
    const EX = 352, EY = 500;
    /* sky shell */
    ctx.fillStyle = lg(ctx, 0, 0, 0, HY + 8, [[0, '#03060a'], [0.2, '#070e11'], [0.42, '#0f1c1c'], [0.6, '#1a2a26'], [0.74, '#2c3a30'], [0.85, '#55492f'], [0.93, '#8a6036'], [1, '#5f3f26']]);
    ctx.fillRect(0, 0, W, HY + 8);
    glow(ctx, 1220, 470, 540, [48, 96, 92], 0.26);
    glow(ctx, EX, EY - 6, 480, [255, 116, 46], 0.32);
    glow(ctx, EX, EY - 2, 190, [255, 166, 86], 0.42);
    glow(ctx, EX, EY, 64, [255, 214, 146], 0.6);
    disc(ctx, EX, EY, 19, 'rgba(255, 236, 190, 0.95)');
    /* storm decks */
    cloudDeck(ctx, { rx: 0, ry: 0, rw: W, rh: 540, res: 3, seed: 421, cell: 102, cellY: 44, oct: 5, warp: 0.95, th: 0.45, soft: 0.22, dark: [5, 9, 12], mid: [18, 28, 28], light: [92, 88, 70], aMax: 0.96, gradA: [1, 0.94], sun: { x: EX, y: EY, r: 360, sq: 0.62, r0: 0.1, k: 0.94, boost: 0.95 } });
    cloudDeck(ctx, { rx: 0, ry: 70, rw: W, rh: 420, res: 2.8, seed: 422, cell: 82, cellY: 30, oct: 5, warp: 0.9, th: 0.6, soft: 0.1, dark: [70, 48, 32], light: [232, 138, 70], aMax: 0.34, comp: 'screen', sun: { x: EX, y: EY, r: 310, sq: 0.6, r0: 0.08, k: 0.74, boost: 0.3 } });
    cloudDeck(ctx, { rx: 0, ry: 0, rw: W, rh: 400, res: 3, seed: 423, cell: 150, cellY: 48, oct: 5, warp: 0.8, th: 0.52, soft: 0.26, dark: [8, 16, 16], light: [46, 72, 72], aMax: 0.55, gradA: [0.6, 0.5], sun: { x: EX, y: EY, r: 600, r0: 0.1, k: 0.4, boost: 0.2 } });
    /* mountains + deck */
    ridge(ctx, 522, 40, 13, '#12201f', 0.5);
    ridge(ctx, 540, 20, 21, '#0a1516', 0.85);
    ctx.fillStyle = lg(ctx, 0, 480, 0, 566, [[0, 'rgba(232, 152, 92, 0)'], [0.7, 'rgba(232, 152, 92, 0.18)'], [1, 'rgba(232, 152, 92, 0.04)']]);
    ctx.fillRect(0, 480, W, 86);
    rect(ctx, 0, HY - 4, W, 640 - HY + 4, '#081214');
    grunge(ctx, 0, HY, W, 84, { seed: 31, alpha: 0.5, cell: 30, dark: [3, 7, 8], light: [98, 112, 100] });

    /* --- snack bar */
    (function bar() {
      const bx = 26, bw = 392, by = 386, bb = 566;
      ctx.fillStyle = lg(ctx, 0, by, 0, bb, [[0, '#20322e'], [0.5, '#172624'], [1, '#0c1717']]);
      ctx.fillRect(bx, by, bw, bb - by);
      grunge(ctx, bx, by, bw, bb - by, { seed: 51, alpha: 0.62, cell: 26, dark: [4, 8, 8], light: [150, 160, 138], tilt: 0.3 });
      streaks(ctx, bx, by, bw, bb - by, { seed: 52, alpha: 0.42, c: [4, 8, 7], cell: 2.2, cellY: 40, th: 0.54 });
      /* faded paint stripes */
      ctx.fillStyle = 'rgba(150, 76, 52, 0.34)'; ctx.fillRect(bx, by + 58, bw, 9);
      ctx.fillStyle = 'rgba(206, 196, 164, 0.16)'; ctx.fillRect(bx, by + 71, bw, 4);
      /* service window, lit from inside */
      rect(ctx, bx + 50, 440, 202, 78, '#0a1214');
      ctx.fillStyle = lg(ctx, 0, 446, 0, 512, [[0, '#2a1c11'], [0.45, '#6e4521'], [1, '#b87838']]);
      ctx.fillRect(bx + 56, 446, 190, 64);
      /* shelves + clutter silhouettes */
      ctx.fillStyle = 'rgba(20, 12, 7, 0.8)';
      ctx.fillRect(bx + 56, 464, 190, 4); ctx.fillRect(bx + 56, 484, 190, 4);
      for (let i = 0; i < 9; i++) { ctx.fillRect(bx + 66 + i * 19, 452 + (i % 3) * 7, 9 + (i % 2) * 4, 12 - (i % 3) * 3); }
      soft(ctx, bx + 150, 492, 104, 40, [255, 172, 92], 0.5);
      /* glass glare */
      ctx.save(); ctx.beginPath(); ctx.rect(bx + 56, 446, 190, 64); ctx.clip();
      poly2(ctx, [[bx + 120, 446], [bx + 150, 446], [bx + 112, 510], [bx + 82, 510]], 'rgba(214, 236, 224, 0.07)');
      poly2(ctx, [[bx + 168, 446], [bx + 180, 446], [bx + 142, 510], [bx + 130, 510]], 'rgba(214, 236, 224, 0.05)');
      ctx.restore();
      /* mullions */
      ctx.fillStyle = '#0a1214'; ctx.fillRect(bx + 148, 446, 5, 64); ctx.fillRect(bx + 56, 476, 190, 3);
      /* counter ledge */
      rect(ctx, bx + 40, 518, 224, 8, '#1a2826');
      ctx.fillStyle = 'rgba(255, 196, 128, 0.22)'; ctx.fillRect(bx + 40, 518, 224, 2);
      /* door */
      rect(ctx, 306, 456, 58, 110, '#0c1618');
      ctx.strokeStyle = 'rgba(130, 150, 138, 0.16)'; ctx.lineWidth = 2; ctx.strokeRect(306, 456, 58, 110);
      rect(ctx, 320, 476, 28, 24, '#0f1d1f'); disc(ctx, 354, 514, 2.6, '#6e6248');
      /* roof + sign box */
      rect(ctx, bx - 14, by - 16, bw + 28, 18, '#0a1416');
      ctx.fillStyle = 'rgba(226, 176, 112, 0.22)'; ctx.fillRect(bx - 14, by - 16, bw + 28, 2);
      rect(ctx, bx + 86, 322, 240, 50, '#091013');
      ctx.strokeStyle = 'rgba(180, 150, 100, 0.2)'; ctx.lineWidth = 2; ctx.strokeRect(bx + 86, 322, 240, 50);
      for (let i = 0; i < 5; i++) {
        const lx = bx + 106 + i * 43, ly = 338;
        if (i === 3) { rect(ctx, lx, ly, 30, 20, '#1b2426'); continue; }
        rect(ctx, lx, ly, 30, 20, '#ffd79a');
        glow(ctx, lx + 15, ly + 10, 46, [255, 168, 90], 0.5);
        glow(ctx, lx + 15, ly + 10, 16, [255, 230, 184], 0.72);
      }
      rect(ctx, bx + 86, 370, 240, 5, '#0b1518');
      /* awning: 16 stripes, scalloped, torn */
      const sw = 23.5, ax0 = 34, ay0 = 421, ah = 40, nS = 16;
      ctx.save();
      ctx.beginPath(); ctx.moveTo(ax0, ay0); ctx.lineTo(ax0 + nS * sw, ay0); ctx.lineTo(ax0 + nS * sw, ay0 + ah);
      for (let i = nS - 1; i >= 0; i--) ctx.arc(ax0 + (i + 0.5) * sw, ay0 + ah, sw / 2, 0, Math.PI, false);
      ctx.closePath(); ctx.clip();
      ctx.fillStyle = '#b3a384'; ctx.fillRect(ax0, ay0, nS * sw, ah + 14);
      for (let i = 0; i < nS; i += 2) { ctx.fillStyle = '#7e392c'; ctx.fillRect(ax0 + i * sw, ay0, sw, ah + 14); }
      ctx.fillStyle = lg(ctx, ax0, ay0, ax0 + nS * sw, ay0, [[0, 'rgba(255, 160, 90, 0.24)'], [0.55, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.38)']]);
      ctx.fillRect(ax0, ay0, nS * sw, ah + 14);
      ctx.fillStyle = lg(ctx, 0, ay0, 0, ay0 + ah + 12, [[0, 'rgba(0,0,0,0.45)'], [0.4, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.3)']]);
      ctx.fillRect(ax0, ay0, nS * sw, ah + 14);
      grunge(ctx, ax0, ay0, nS * sw, ah + 14, { seed: 55, alpha: 0.62, cell: 16, dark: [16, 14, 10], light: [246, 232, 200] });
      ctx.fillStyle = '#0c1516';
      ctx.beginPath(); ctx.moveTo(146, ay0); ctx.lineTo(172, ay0); ctx.lineTo(158, ay0 + 32); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(302, ay0); ctx.lineTo(318, ay0); ctx.lineTo(308, ay0 + 24); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#7e392c';
      ctx.beginPath(); ctx.moveTo(150, ay0 + 28); ctx.lineTo(160, ay0 + 28); ctx.lineTo(160, ay0 + 60); ctx.closePath(); ctx.fill();
      /* window lamp + spill */
      glow(ctx, 268, 440, 64, [255, 178, 100], 0.5);
      glow(ctx, 268, 440, 16, [255, 232, 190], 0.85);
      disc(ctx, 268, 440, 4, '#fff2d4');
      beam(ctx, { x0: 268, y0: 444, x1: 232, y1: 664, w0: 8, w1: 120, c: [255, 176, 100], a: 0.26, midA: 0.3, blur: 14 });
      soft(ctx, 250, 606, 210, 36, [255, 168, 94], 0.24);
    })();

    /* --- chain-link fence */
    (function fence() {
      mesh(ctx, 428, 908, 492, 560, 15, 'rgba(8, 17, 19, 0.55)', 1.1);
      ctx.fillStyle = '#0a1416';
      for (const px of [426, 586, 748, 904]) ctx.fillRect(px, 484, 5, 78);
      ctx.fillStyle = 'rgba(10, 20, 22, 0.95)'; ctx.fillRect(426, 488, 482, 4); ctx.fillRect(426, 556, 482, 4);
      ctx.fillStyle = 'rgba(200, 172, 120, 0.18)'; ctx.fillRect(426, 488, 482, 1);
    })();

    /* --- slide tower + spiral flume */
    (function tower() {
      const cx = 1222, base = 566;
      ctx.save();
      /* rear legs + front legs */
      ctx.strokeStyle = 'rgba(6, 12, 15, 0.92)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(cx - 62, 186); ctx.lineTo(cx - 62, base); ctx.moveTo(cx + 62, 186); ctx.lineTo(cx + 62, base); ctx.stroke();
      ctx.strokeStyle = '#081114'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(cx - 102, 180); ctx.lineTo(cx - 102, base); ctx.moveTo(cx + 102, 180); ctx.lineTo(cx + 102, base); ctx.stroke();
      /* ledgers + braces */
      let flip = 1;
      for (let yy = 210; yy < base - 20; yy += 52) {
        ctx.strokeStyle = '#0a1519'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(cx - 102, yy); ctx.lineTo(cx + 102, yy); ctx.stroke();
        ctx.strokeStyle = 'rgba(214, 166, 108, 0.14)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(cx - 102, yy - 2); ctx.lineTo(cx + 102, yy - 2); ctx.stroke();
        if (yy < base - 70) {
          ctx.strokeStyle = 'rgba(7, 15, 19, 0.9)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(cx - 102 * flip, yy); ctx.lineTo(cx + 102 * flip, yy + 52); ctx.stroke();
          flip = -flip;
        }
      }
      /* ladder */
      ctx.strokeStyle = 'rgba(10, 20, 24, 0.95)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 14, 182); ctx.lineTo(cx - 14, base); ctx.moveTo(cx + 2, 182); ctx.lineTo(cx + 2, base); ctx.stroke();
      ctx.lineWidth = 2;
      for (let yy = 198; yy < base; yy += 18) { ctx.beginPath(); ctx.moveTo(cx - 14, yy); ctx.lineTo(cx + 2, yy); ctx.stroke(); }
      /* platform + canopy */
      rect(ctx, cx - 118, 168, 236, 13, '#0e1b1f');
      ctx.fillStyle = 'rgba(230, 184, 120, 0.24)'; ctx.fillRect(cx - 118, 168, 236, 2);
      ctx.fillStyle = '#091216';
      for (const px of [cx - 142, cx - 50, cx + 46, cx + 138]) ctx.fillRect(px, 148, 5, 22);
      poly2(ctx, [[cx - 158, 150], [cx + 152, 150], [cx + 134, 128], [cx - 140, 128]], '#0c171b');
      ctx.fillStyle = 'rgba(234, 186, 122, 0.2)'; ctx.fillRect(cx - 140, 128, 274, 2);
      /* straight slide from platform down-left */
      (function straight() {
        const ax = cx - 100, ay = 190, bx2 = cx - 252, by2 = 552;
        const dx = bx2 - ax, dy = by2 - ay, dl = Math.hypot(dx, dy);
        const nx = -dy / dl, ny = dx / dl;          /* left/up side normal */
        const wA = 20, wB = 32;
        const A = [ax + nx * wA, ay + ny * wA], B = [ax - nx * wA, ay - ny * wA];
        const C = [bx2 - nx * wB, by2 - ny * wB], D = [bx2 + nx * wB, by2 + ny * wB];
        ctx.fillStyle = lg(ctx, ax, ay, bx2, by2, [[0, '#16343c'], [0.5, '#0e262d'], [1, '#0a1c22']]);
        poly2(ctx, [A, B, C, D], ctx.fillStyle);
        /* ribs */
        ctx.save(); ctx.strokeStyle = 'rgba(4, 10, 13, 0.5)'; ctx.lineWidth = 2;
        for (let i = 1; i < 14; i++) {
          const t = i / 14, p = [lerp(ax, bx2, t), lerp(ay, by2, t)], w = lerp(wA, wB, t) * 0.94;
          ctx.beginPath(); ctx.moveTo(p[0] + nx * w, p[1] + ny * w); ctx.lineTo(p[0] - nx * w, p[1] - ny * w); ctx.stroke();
        }
        ctx.restore();
        /* lit left wall + dark right wall */
        ctx.strokeStyle = 'rgba(255, 190, 128, 0.5)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(D[0], D[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(2, 7, 9, 0.85)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(150, 190, 186, 0.2)'; ctx.lineWidth = 3;
        const midA = [ax - nx * 4, ay - ny * 4], midB = [bx2 - nx * 6, by2 - ny * 6];
        ctx.beginPath(); ctx.moveTo(midA[0], midA[1]); ctx.lineTo(midB[0], midB[1]); ctx.stroke();
        ell(ctx, bx2, by2 + 4, wB, 9, '#040a0d');
      })();
      /* spiral flume */
      const turns = 2.3, a0 = 0.45, N = 240, pts = [], zs = [];
      const rx = 128, ry = 30, yTop = 214, yBot = 522;
      for (let i = 0; i <= N; i++) {
        const t = i / N, a = a0 + turns * TAU * t;
        pts.push([cx + Math.cos(a) * rx * (0.96 + 0.06 * t), lerp(yTop, yBot, t) + Math.sin(a) * ry]);
        zs.push(Math.sin(a));
      }
      const e = pts[N];
      const tail = [[e[0] - 16, e[1] + 10], [e[0] - 36, e[1] + 20], [e[0] - 62, e[1] + 28], [cx - 220, base - 10], [cx - 252, base]];
      const runs = []; let cur = null, cf = null;
      for (let i = 0; i <= N; i++) {
        const front = zs[i] >= -0.12;
        if (cur === null || front !== cf) { cur = []; runs.push({ front: front, pts: cur }); cf = front; }
        cur.push(pts[i]);
      }
      const lite = [-0.5, -0.8];
      const backPal = { base: '#0a1c22', mid: 'rgba(34, 70, 74, 0.85)', hi: null };
      const frontPal = { base: '#12303a', mid: '#2f6068', hi: 'rgba(232, 196, 150, 0.5)' };
      runs.filter(function (r0) { return !r0.front; }).forEach(function (rn) { if (rn.pts.length > 1) tube(ctx, rn.pts, 25, 27, backPal, { ribs: 9, ribC: 'rgba(3, 8, 11, 0.55)', ribW: 1.6, lite: lite }); });
      runs.filter(function (r0) { return r0.front; }).forEach(function (rn) { if (rn.pts.length > 1) tube(ctx, rn.pts, 25, 28, frontPal, { ribs: 9, ribC: 'rgba(3, 8, 11, 0.5)', ribW: 1.8, lite: lite }); });
      tube(ctx, [e].concat(tail), 28, 44, frontPal, { lite: lite });
      const mt = tail[tail.length - 1];
      ell(ctx, mt[0], mt[1] + 2, 31, 12, '#04090d');
      ctx.strokeStyle = 'rgba(232, 196, 150, 0.42)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(mt[0], mt[1] + 2, 31, 12, 0, Math.PI * 0.92, Math.PI * 1.86); ctx.stroke();
      /* struts */
      for (let k = 18; k < N; k += 34) {
        if (zs[k] < -0.12) continue;
        const p = pts[k];
        ctx.strokeStyle = 'rgba(5, 11, 14, 0.9)'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(p[0], p[1] + 10); ctx.lineTo(cx + (p[0] > cx ? 76 : -76), Math.min(p[1] + 56, base)); ctx.stroke();
      }
      ctx.restore();
    })();

    /* --- palms behind the deck */
    palm2(ctx, 462, 582, 212, 0.42, '#050d10', 58);
    palm2(ctx, 1570, 592, 290, -0.36, '#050d10', 63);
    palm2(ctx, 1006, 578, 148, 0.26, '#061012', 66);

    /* --- festoon strands */
    (function strings() {
      const strand = function (x0, y0, x1, y1, sag, n, seed) {
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + sag;
        ctx.strokeStyle = 'rgba(6, 10, 12, 0.92)'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
        const r = rng(seed || 3);
        for (let i = 1; i < n; i++) {
          const t = i / n, u = 1 - t;
          const bx = u * u * x0 + 2 * u * t * mx + t * t * x1, by = u * u * y0 + 2 * u * t * my + t * t * y1;
          ctx.strokeStyle = 'rgba(6, 10, 12, 0.9)'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by + 7); ctx.stroke();
          if (r() < 0.84) {
            glow(ctx, bx, by + 11, 30, [255, 164, 88], 0.46);
            glow(ctx, bx, by + 11, 12, [255, 226, 176], 0.78);
            disc(ctx, bx, by + 11, 3.4, '#fff0d2');
          } else disc(ctx, bx, by + 11, 3, 'rgba(22, 28, 30, 0.95)');
        }
      };
      /* pole */
      ctx.strokeStyle = '#081214'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(760, 562); ctx.lineTo(760, 350); ctx.stroke();
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(748, 356); ctx.lineTo(772, 356); ctx.stroke();
      strand(420, 386, 758, 354, 44, 12, 31);
      strand(762, 354, 1122, 348, 40, 12, 33);
    })();

    /* --- drained pool */
    rect(ctx, 0, 560, W, 30, '#132528');
    ctx.fillStyle = 'rgba(226, 190, 130, 0.16)'; ctx.fillRect(0, 560, W, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (let x = 22; x < W; x += 46) ctx.fillRect(x, 562, 2, 28);
    grunge(ctx, 0, 560, W, 30, { seed: 61, alpha: 0.5, cell: 24, dark: [4, 8, 8], light: [128, 138, 118] });
    /* inner wall tiles */
    rect(ctx, 0, 590, W, 60, ctx.createLinearGradient ? lg(ctx, 0, 590, 0, 650, [[0, '#132a2f'], [1, '#0b1d21']]) : '#0e2226');
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    for (let x = 14; x < W; x += 27) ctx.fillRect(x, 590, 1.6, 60);
    ctx.fillRect(0, 606, W, 1.6); ctx.fillRect(0, 626, W, 1.6);
    grunge(ctx, 0, 590, W, 60, { seed: 62, alpha: 0.55, cell: 22, dark: [3, 7, 8], light: [112, 144, 140] });
    streaks(ctx, 0, 590, W, 60, { seed: 63, alpha: 0.55, c: [4, 10, 10], cell: 2, cellY: 26, th: 0.5, g0: 0.95, g1: 0.5 });
    /* high-water scum line along the tile base: pale green crust with drips below it */
    ctx.fillStyle = lg(ctx, 0, 634, 0, 650, [[0, 'rgba(108, 124, 72, 0)'], [0.55, 'rgba(112, 126, 74, 0.34)'], [1, 'rgba(146, 154, 98, 0.5)']]);
    ctx.fillRect(0, 634, W, 17);
    grunge(ctx, 0, 636, W, 14, { seed: 65, alpha: 0.52, cell: 20, cellY: 6, dark: [44, 58, 36], light: [176, 180, 124] });
    /* pool floor */
    rect(ctx, 0, 650, W, 350, lg(ctx, 0, 650, 0, 1000, [[0, '#16333a'], [0.45, '#0e252c'], [1, '#07151a']]));
    soft(ctx, 330, 740, 520, 160, [255, 150, 86], 0.2);
    soft(ctx, 1250, 710, 480, 160, [90, 150, 150], 0.12);
    /* floor joints + lane paint converging on VP (800, 600) */
    (function floor() {
      const vx = 800, vy = 600;
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)'; ctx.lineWidth = 2;
      for (const bx of [40, 310, 570, 830, 1090, 1350, 1610]) {
        const t = (650 - vy) / (1000 - vy);
        ctx.beginPath(); ctx.moveTo(bx, 1000); ctx.lineTo(vx + (bx - vx) * t, 650); ctx.stroke();
      }
      for (const yy of [672, 700, 736, 782, 840, 912]) {
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)'; ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy); ctx.stroke();
        ctx.strokeStyle = 'rgba(190, 210, 200, 0.05)'; ctx.beginPath(); ctx.moveTo(0, yy + 2); ctx.lineTo(W, yy + 2); ctx.stroke();
      }
      ctx.restore();
      /* lane lines */
      for (const bx of [230, 640, 1050, 1460]) {
        const t0 = (662 - vy) / (1000 - vy), t1 = 1;
        const x0 = vx + (bx - vx) * t0, x1 = vx + (bx - vx) * t1;
        poly2(ctx, [[x0 - 3, 662], [x0 + 3, 662], [bx + 42, 1000], [bx - 42, 1000]], 'rgba(206, 196, 158, 0.26)');
      }
    })();
    /* mottle the paint + floor, scum, drag trail, horror marks */
    grunge(ctx, 0, 650, W, 350, { seed: 64, alpha: 0.58, cell: 46, cellY: 18, dark: [6, 14, 16], light: [130, 168, 164], lo: 0.36, hi: 0.6 });
    soft(ctx, 520, 700, 240, 46, [6, 14, 14], 0.4); soft(ctx, 1180, 730, 200, 40, [5, 12, 13], 0.38);
    soft(ctx, 880, 950, 300, 50, [4, 10, 12], 0.45);
    /* long drag smear from the drain toward the ladder */
    ctx.save(); ctx.globalCompositeOperation = 'multiply';
    for (let i = 0; i < 9; i++) { const t = i / 8; soft(ctx, 806 - t * 190, 900 - t * 96, 34 - t * 12, 15 - t * 4, [8, 16, 16], 0.45 - t * 0.3); }
    ctx.restore();
    scratches(ctx, 880, 600, 46, 1.45, 7, 4, 12, 'rgba(2, 7, 9, 0.75)', 2.2);
    handprint(ctx, 706, 600, 8, 0.08, 'rgba(2, 8, 10, 0.62)', 1);
    handprint(ctx, 760, 604, 7, -0.14, 'rgba(2, 8, 10, 0.48)', 1);
    /* cracks */
    crack(ctx, 420, 690, 280, 7, 'rgba(3, 8, 10, 0.62)', 1.8);
    crack(ctx, 985, 676, 300, 11, 'rgba(3, 8, 10, 0.6)', 1.7);
    crack(ctx, 690, 832, 230, 13, 'rgba(3, 8, 10, 0.55)', 1.6);
    crack(ctx, 1320, 770, 200, 17, 'rgba(3, 8, 10, 0.55)', 1.5);
    /* --- standing water: dead-still sheet over the basin, algae mats and bacteria film */
    waterMirror(ctx, { y: 650, h: 350, srcH: 300, amp: 1.1, freq: 0.09, blur: 5.5, dim: 0.36, sat: 0.86, base: 'rgba(10, 26, 22, 0.34)', seed: 44, phase: 0.4, band: 5 });
    ctx.fillStyle = lg(ctx, 0, 650, 0, H, [[0, 'rgba(22, 46, 34, 0.26)'], [0.5, 'rgba(14, 34, 28, 0.22)'], [1, 'rgba(8, 22, 20, 0.34)']]);
    ctx.fillRect(0, 650, W, 350);
    standingWater(ctx, { x: 0, y: 650, w: W, h: 350, seed: 71, cell: 24, cellY: 6.5, th: 0.52, th2: 0.65, alpha: 0.6, c1: [24, 48, 40], c2: [104, 112, 62], warp: 0.9 });
    /* thicker mats clogging the corners, the drain and the ring */
    scumMat(ctx, 74, 878, 190, 44, 14, { fill: 'rgba(86, 102, 56, 0.54)', core: 'rgba(34, 54, 32, 0.5)' });
    scumMat(ctx, 322, 728, 138, 26, 15, { fill: 'rgba(92, 106, 58, 0.46)' });
    scumMat(ctx, 616, 694, 96, 20, 16, { fill: 'rgba(82, 98, 54, 0.42)' });
    scumMat(ctx, 822, 898, 168, 38, 17, { fill: 'rgba(78, 96, 54, 0.5)' });
    scumMat(ctx, 1256, 838, 176, 40, 18, { fill: 'rgba(86, 102, 56, 0.46)' });
    scumMat(ctx, 1494, 944, 178, 40, 19, { fill: 'rgba(80, 98, 52, 0.5)' });
    scumMat(ctx, 1010, 744, 90, 20, 20, { fill: 'rgba(78, 94, 52, 0.38)' });
    /* floating algae raft in the clear middle, smaller flecks */
    scumMat(ctx, 470, 812, 58, 13, 21, { fill: 'rgba(98, 112, 64, 0.42)', bubbles: 8 });
    scumMat(ctx, 1404, 742, 52, 11, 22, { fill: 'rgba(92, 106, 60, 0.38)', bubbles: 8 });
    for (const f of [[240, 790, 26], [700, 760, 22], [944, 830, 24], [1130, 890, 28], [1310, 930, 30], [1540, 800, 24], [110, 760, 22], [380, 900, 24]]) {
      scumMat(ctx, f[0], f[1], f[2], f[2] * 0.24, f[0] + 3, { fill: 'rgba(98, 114, 62, 0.34)', bubbles: 4, rimW: 1.2 });
    }
    /* bacteria bloom veins across the sheet */
    grunge(ctx, 0, 650, W, 350, { seed: 72, alpha: 0.24, cell: 30, cellY: 9, dark: [18, 40, 30], light: [128, 136, 84], lo: 0.52, hi: 0.74 });
    /* bubbles venting off the drain */
    (function gas() {
      const r = rng(73);
      for (let i = 0; i < 26; i++) {
        const a = r() * TAU, d = 20 + r() * 120;
        const bx = 822 + Math.cos(a) * d, by = 902 + Math.sin(a) * d * 0.3, s = 1 + r() * 2.6;
        ctx.strokeStyle = 'rgba(196, 208, 158, ' + (0.18 + r() * 0.26) + ')'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.ellipse(bx, by, s * 1.5, s * 0.66, 0, 0, TAU); ctx.stroke();
        if (r() < 0.5) ell(ctx, bx, by, s * 0.7, s * 0.3, 'rgba(206, 214, 168, 0.3)');
      }
    })();
    /* leaves + twigs */
    (function litter() {
      const r = rng(88);
      for (let i = 0; i < 70; i++) {
        const x = r() * W, y = 672 + Math.pow(r(), 0.8) * 320, s = 3 + r() * 5;
        const col = r() < 0.5 ? 'rgba(72, 58, 30, 0.75)' : (r() < 0.5 ? 'rgba(92, 46, 26, 0.7)' : 'rgba(46, 54, 34, 0.75)');
        ell(ctx, x, y, s, s * 0.42, col, r() * TAU);
      }
      ctx.strokeStyle = 'rgba(38, 28, 16, 0.7)'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 10; i++) {
        const x = r() * W, y = 690 + r() * 290, a = r() * TAU, l = 14 + r() * 26;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.5); ctx.stroke();
      }
    })();
    /* drain */
    disc(ctx, 820, 912, 34, '#050d11');
    ctx.strokeStyle = 'rgba(150, 170, 160, 0.2)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(820, 912, 34, 0, TAU); ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(80, 100, 96, 0.4)';
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(820 + i * 11, 886); ctx.lineTo(820 + i * 11, 938); ctx.stroke(); }
    /* open water windows in the algae sheet, each ringed with a broken scum rim */
    ell(ctx, 1210, 866, 172, 34, 'rgba(3, 9, 11, 0.6)');
    ell(ctx, 1210, 862, 168, 31, lg(ctx, 1150, 850, 1290, 890, [[0, '#17323a'], [1, '#0c2026']]));
    ctx.strokeStyle = 'rgba(188, 194, 138, 0.4)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(1210, 862, 170, 32, 0, 3.3, 4.5); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(1210, 862, 170, 32, 0, 0.2, 1.1); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(1210, 862, 170, 32, 0, 5.2, 5.9); ctx.stroke();
    shimmer(ctx, { x: 1190, y0: 846, y1: 884, w: 120, n: 12, c: [255, 176, 104], a: 0.3, seed: 4 });
    ell(ctx, 352, 926, 120, 22, 'rgba(3, 9, 11, 0.55)');
    ell(ctx, 352, 923, 116, 20, lg(ctx, 320, 915, 390, 940, [[0, '#1a3640'], [1, '#0d2128']]));
    ctx.strokeStyle = 'rgba(180, 188, 132, 0.34)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(352, 923, 118, 21, 0, 3.5, 4.4); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(352, 923, 118, 21, 0, 0.5, 1.2); ctx.stroke();
    /* deflated ring */
    (function ring() {
      const cx = 1086, cy = 788;
      ell(ctx, cx + 8, cy + 16, 104, 36, 'rgba(2, 6, 8, 0.55)');
      for (let i = 0; i < 12; i++) {
        const a0 = (i / 12) * TAU, a1 = ((i + 1) / 12) * TAU;
        ctx.strokeStyle = i % 2 ? '#c2aa82' : '#8a3e2c'; ctx.lineWidth = 21; ctx.lineCap = 'butt';
        ctx.beginPath(); ctx.ellipse(cx, cy, 86, 28, 0, a0, a1); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 200, 150, 0.35)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.ellipse(cx, cy - 6, 84, 25, 0, Math.PI * 1.08, Math.PI * 1.8); ctx.stroke();
      ctx.strokeStyle = 'rgba(20, 8, 6, 0.45)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(cx, cy + 6, 86, 26, 0, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    })();
    /* ladder */
    (function ladder() {
      const paint = '#b4b2a0', dark = 'rgba(10, 16, 16, 0.5)';
      ctx.save(); ctx.lineCap = 'round';
      /* shadow on floor */
      ctx.strokeStyle = 'rgba(2, 6, 8, 0.4)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(594, 560); ctx.lineTo(590 + 14, 720); ctx.moveTo(634, 560); ctx.lineTo(630 + 14, 720); ctx.stroke();
      ctx.strokeStyle = dark; ctx.lineWidth = 11;
      ctx.beginPath(); ctx.moveTo(594, 562); ctx.lineTo(590, 718); ctx.moveTo(634, 562); ctx.lineTo(630, 718); ctx.stroke();
      ctx.strokeStyle = paint; ctx.lineWidth = 7.5;
      ctx.beginPath(); ctx.moveTo(592, 560); ctx.lineTo(588, 716); ctx.moveTo(632, 560); ctx.lineTo(628, 716); ctx.stroke();
      /* handrail loops */
      ctx.lineWidth = 7.5;
      ctx.beginPath(); ctx.moveTo(592, 560); ctx.quadraticCurveTo(590, 526, 558, 534); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(632, 560); ctx.quadraticCurveTo(636, 526, 668, 534); ctx.stroke();
      for (let i = 0; i < 7; i++) {
        const y = 570 + i * 22, tx = 592 - (y - 560) * (4 / 156), bx2 = 632 - (y - 560) * (4 / 156);
        ctx.strokeStyle = 'rgba(10, 16, 16, 0.5)'; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(tx + 5, y + 4); ctx.lineTo(bx2 + 5, y + 4); ctx.stroke();
        ctx.strokeStyle = paint; ctx.lineWidth = 5.5;
        ctx.beginPath(); ctx.moveTo(tx, y); ctx.lineTo(bx2, y); ctx.stroke();
      }
      /* rust joints */
      ctx.fillStyle = 'rgba(120, 62, 32, 0.55)';
      ell(ctx, 590, 640, 5, 8, 'rgba(120, 62, 32, 0.5)');
      ell(ctx, 629, 684, 5, 8, 'rgba(120, 62, 32, 0.45)');
      ell(ctx, 588, 712, 6, 7, 'rgba(120, 62, 32, 0.5)');
      ctx.restore();
    })();
    /* low mist creeping across the pool floor */
    soft(ctx, 420, 800, 560, 90, [170, 186, 168], 0.08);
    soft(ctx, 1260, 830, 460, 80, [170, 186, 168], 0.07);
    S.birds(ctx, 640, 232, 4, 'rgba(8, 14, 16, 0.7)', 9);
    motes(ctx, { n: 44, x: 40, y: 360, w: 1020, h: 380, c: [255, 214, 160], a: 0.34, seed: 21, rMin: 0.8, rMax: 2.6 });
    /* near reeds, bottom corners */
    reeds(ctx, -6, 70, 1010, 14, 50, 140, 'rgba(4, 9, 11, 0.95)', 41, 40);
    reeds(ctx, 1540, 1608, 1010, 14, 50, 150, 'rgba(4, 9, 11, 0.95)', 44, 40);
  }

  /* ================================== MALL ================================= */
  /* Dead shopping atrium: broken skylight shafts, carousel under a canopy of dying bulbs. */
  function mall(ctx) {
    const VPX = 800, VPY = 470;
    /* dark shell */
    ctx.fillStyle = '#04090d'; ctx.fillRect(0, 0, W, H);

    /* --- skylight (fractal sky behind steel grid) */
    (function skylight() {
      const topL = 196, topR = 1404, botL = 586, botR = 1014, yB = 320, yT = -24;
      const XL = function (y) { return lerp(topL, botL, (y - yT) / (yB - yT)); };
      const XR = function (y) { return lerp(topR, botR, (y - yT) / (yB - yT)); };
      ctx.save();
      ctx.beginPath(); ctx.moveTo(topL, yT); ctx.lineTo(topR, yT); ctx.lineTo(botR, yB); ctx.lineTo(botL, yB); ctx.closePath(); ctx.clip();
      ctx.fillStyle = lg(ctx, 0, 0, 0, yB, [[0, '#29424e'], [0.45, '#587a84'], [1, '#a4bfbd']]);
      ctx.fillRect(0, 0, W, yB + 4);
      cloudDeck(ctx, { rx: 100, ry: -30, rw: 1400, rh: 360, res: 3, seed: 601, cell: 88, cellY: 42, oct: 4, warp: 0.7, th: 0.42, soft: 0.26, dark: [20, 34, 42], light: [180, 206, 204], aMax: 0.82, gradA: [0.72, 1] });
      /* steel grid */
      const YS = [yT, 12, 52, 100, 156, 216, 272, yB];
      ctx.strokeStyle = 'rgba(5, 11, 14, 0.92)'; ctx.lineWidth = 8;
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) { const xb = lerp(botL, botR, i / 8), xt = lerp(topL, topR, i / 8); ctx.moveTo(xt, yT); ctx.lineTo(xb, yB); }
      for (let j = 0; j < YS.length; j++) { ctx.moveTo(XL(YS[j]), YS[j]); ctx.lineTo(XR(YS[j]), YS[j]); }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(160, 196, 192, 0.16)'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) { const xb = lerp(botL, botR, i / 8) - 3, xt = lerp(topL, topR, i / 8) - 3; ctx.moveTo(xt, yT); ctx.lineTo(xb, yB); }
      ctx.stroke();
      /* three shattered panes: jagged voids with toothy shards */
      const holes = [[1, 2], [5, 1], [6, 3], [2, 5]];
      for (const hcell of holes) {
        const i = hcell[0], j = hcell[1], y0 = YS[j], y1 = YS[j + 1];
        const corner = function (ii, yy) { return [lerp(XL(yy), XR(yy), ii / 8), yy]; };
        const a = corner(i, y0), b = corner(i + 1, y0), c = corner(i + 1, y1), d = corner(i, y1);
        const cx = (a[0] + b[0] + c[0] + d[0]) / 4, cy = (a[1] + b[1] + c[1] + d[1]) / 4;
        const rr = rng(640 + i * 7 + j);
        const shrink = function (p, k) { return [lerp(cx, p[0], k), lerp(cy, p[1], k)]; };
        const pts = [];
        const edges = [[a, b], [b, c], [c, d], [d, a]];
        for (const ed of edges) {
          pts.push(shrink(ed[0], 0.9 + rr() * 0.16));
          pts.push(shrink([lerp(ed[0][0], ed[1][0], 0.5), lerp(ed[0][1], ed[1][1], 0.5)], 0.62 + rr() * 0.3));
        }
        poly2(ctx, pts, 'rgba(3, 7, 9, 0.94)');
        /* shards hanging from the rim */
        ctx.fillStyle = 'rgba(170, 205, 202, 0.4)';
        for (let k = 0; k < 5; k++) {
          const ed = edges[Math.floor(rr() * 4)], t = 0.2 + rr() * 0.6;
          const p = [lerp(ed[0][0], ed[1][0], t), lerp(ed[0][1], ed[1][1], t)];
          ctx.beginPath(); ctx.moveTo(p[0] - 5, p[1]); ctx.lineTo(p[0] + 5, p[1]); ctx.lineTo(p[0] + (rr() - 0.5) * 8, p[1] + 10 + rr() * 16); ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();
      /* truss lip shadow around the opening */
      ctx.save();
      ctx.strokeStyle = 'rgba(3, 7, 10, 0.9)'; ctx.lineWidth = 16;
      ctx.beginPath(); ctx.moveTo(topL, yT); ctx.lineTo(botL, yB); ctx.lineTo(botR, yB); ctx.lineTo(topR, yT); ctx.stroke();
      ctx.restore();
    })();

    /* --- far wall + dead shopfront + doorway where something stands */
    rect(ctx, 586, 318, 428, 340, lg(ctx, 0, 318, 0, 658, [[0, '#2a4a50'], [0.5, '#1a3238'], [1, '#0c1a1f']]));
    rect(ctx, 628, 352, 344, 306, '#081318');
    ctx.strokeStyle = 'rgba(120, 164, 160, 0.2)'; ctx.lineWidth = 3; ctx.strokeRect(628, 352, 344, 306);
    /* sign band with dead letters, one still buzzing */
    rect(ctx, 644, 330, 312, 34, '#061013');
    for (let i = 0; i < 6; i++) {
      const lx = 660 + i * 48;
      if (i === 4) { rect(ctx, lx, 338, 30, 18, '#e8d2a4'); glow(ctx, lx + 15, 347, 44, [255, 190, 110], 0.5); glow(ctx, lx + 15, 347, 14, [255, 232, 190], 0.75); }
      else rect(ctx, lx, 338, 30, 18, 'rgba(20, 32, 34, 0.9)');
    }
    /* doorway */
    rect(ctx, 752, 462, 116, 196, '#020507');
    ctx.strokeStyle = 'rgba(120, 160, 156, 0.18)'; ctx.lineWidth = 3; ctx.strokeRect(752, 462, 116, 196);
    figure(ctx, 812, 646, 128, 'rgba(2, 5, 7, 0.96)', [196, 236, 224], 0.3);
    glow(ctx, 810, 468, 26, [255, 70, 54], 0.5); disc(ctx, 810, 468, 3, '#ff9a82');
    /* glass flanking the doorway with faint interior shapes */
    for (const gx of [652, 874]) {
      rect(ctx, gx, 470, 84, 176, lg(ctx, 0, 470, 0, 646, [[0, '#0f262c'], [1, '#071216']]));
      ctx.strokeStyle = 'rgba(140, 180, 176, 0.1)'; ctx.lineWidth = 2; ctx.strokeRect(gx, 470, 84, 176);
      ctx.fillStyle = 'rgba(4, 9, 11, 0.7)'; ctx.fillRect(gx + 18, 560, 22, 70); ctx.fillRect(gx + 46, 540, 18, 90);
    }
    handprint(ctx, 690, 540, 9, 0.12, 'rgba(3, 8, 10, 0.64)', 1);
    handprint(ctx, 934, 560, 8, -0.2, 'rgba(3, 8, 10, 0.5)', 1);

    /* --- side storefront walls (upper tiers) */
    for (const side of [-1, 1]) {
      ctx.save();
      if (side > 0) { ctx.translate(W, 0); ctx.scale(-1, 1); }
      /* base wall: x 0..590, y 150..770 */
      ctx.fillStyle = lg(ctx, 0, 120, 590, 760, [[0, '#0a181d'], [0.5, '#122830'], [1, '#0a191f']]);
      ctx.beginPath(); ctx.moveTo(0, 120); ctx.lineTo(600, 322); ctx.lineTo(600, 652); ctx.lineTo(0, 776); ctx.closePath(); ctx.fill();
      /* upper shutter bays between columns */
      for (let k = 0; k < 3; k++) {
        const x0 = [110, 330, 480][k], x1 = [290, 452, 566][k], yT = [222, 302, 350][k], yB = [300, 356, 398][k];
        rect(ctx, x0, yT, x1 - x0, yB - yT, '#071216');
        ctx.strokeStyle = 'rgba(120, 156, 152, 0.12)'; ctx.lineWidth = 2;
        for (let yy = yT + 6; yy < yB; yy += 7) { ctx.beginPath(); ctx.moveTo(x0 + 3, yy); ctx.lineTo(x1 - 3, yy); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(3, 7, 9, 0.7)'; ctx.lineWidth = 4; ctx.strokeRect(x0, yT, x1 - x0, yB - yT);
      }
      /* lower storefront glazing behind the walkway: x 0..560, y 500..740 */
      ctx.fillStyle = lg(ctx, 0, 470, 0, 760, [[0, '#0b1c22'], [1, '#061014']]);
      ctx.beginPath(); ctx.moveTo(0, 500); ctx.lineTo(584, 500); ctx.lineTo(584, 656); ctx.lineTo(0, 758); ctx.closePath(); ctx.fill();
      /* window bays with dim mannequin silhouettes */
      for (let k = 0; k < 3; k++) {
        const x0 = [36, 268, 442][k], x1 = [228, 414, 548][k], yT = [530, 506, 498][k], yB = [690, 640, 610][k];
        rect(ctx, x0, yT, x1 - x0, yB - yT, lg(ctx, 0, yT, 0, yB, [[0, '#12303a'], [0.6, '#0d232b'], [1, '#081418']]));
        ctx.strokeStyle = 'rgba(150, 190, 186, 0.16)'; ctx.lineWidth = 3; ctx.strokeRect(x0, yT, x1 - x0, yB - yT);
        ctx.fillStyle = 'rgba(4, 9, 11, 0.72)';
        const mw = (x1 - x0) / 4;
        for (let m = 0; m < 3; m++) {
          const mx = x0 + mw * (m + 0.7), mh = (yB - yT) * 0.52;
          ell(ctx, mx, yT + (yB - yT) * 0.3, 7, 9, 'rgba(4, 9, 11, 0.72)');
          ctx.beginPath(); ctx.moveTo(mx - 13, yT + (yB - yT) * 0.38); ctx.lineTo(mx + 13, yT + (yB - yT) * 0.38); ctx.lineTo(mx + 9, yT + (yB - yT) * 0.38 + mh); ctx.lineTo(mx - 9, yT + (yB - yT) * 0.38 + mh); ctx.closePath(); ctx.fill();
        }
        /* slanted glass glare */
        ctx.save(); ctx.beginPath(); ctx.rect(x0, yT, x1 - x0, yB - yT); ctx.clip();
        poly2(ctx, [[x0 + (x1 - x0) * 0.45, yT], [x0 + (x1 - x0) * 0.62, yT], [x0 + (x1 - x0) * 0.3, yB], [x0 + (x1 - x0) * 0.13, yB]], 'rgba(170, 206, 202, 0.06)');
        ctx.restore();
      }
      /* a taped-up service door below the walkway */
      rect(ctx, 232, 590, 62, 118, '#0a1a1e'); ctx.strokeStyle = 'rgba(150, 186, 180, 0.22)'; ctx.lineWidth = 3; ctx.strokeRect(232, 590, 62, 118);
      tapeX(ctx, 263, 650, 70, 92, 'rgba(186, 164, 96, 0.78)', 0.9);
      handprint(ctx, 280, 610, 8, 0.1, 'rgba(4, 10, 12, 0.6)', 1);
      /* sign box above the walkway, half dead */
      rect(ctx, 60, 386, 168, 40, '#061014');
      ctx.strokeStyle = 'rgba(140, 176, 170, 0.18)'; ctx.lineWidth = 2; ctx.strokeRect(60, 386, 168, 40);
      for (let i = 0; i < 4; i++) rect(ctx, 76 + i * 38, 396, 24, 19, i === 1 ? 'rgba(232, 214, 170, 0.92)' : 'rgba(18, 28, 30, 0.9)');
      if (ctx.canvas) glow(ctx, 126, 406, 34, [255, 188, 110], 0.4);
      grunge(ctx, 0, 120, 600, 650, { seed: 611, alpha: 0.6, cell: 30, dark: [3, 7, 9], light: [120, 150, 146] });
      streaks(ctx, 0, 140, 600, 620, { seed: 612, alpha: 0.5, c: [2, 6, 8], cell: 2.4, cellY: 52, th: 0.52 });
      ctx.restore();
    }

    /* --- columns: 4 per side, converging */
    const colX = [60, 300, 468, 566];
    const colTopY = [0, 120, 226, 292], colBaseY = [778, 712, 672, 652], colW = [76, 56, 40, 28];
    for (const side of [-1, 1]) {
      for (let k = 3; k >= 0; k--) {
        const x = side < 0 ? colX[k] : W - colX[k], w = colW[k], y0 = colTopY[k], y1 = colBaseY[k];
        ctx.fillStyle = lg(ctx, x - w / 2, 0, x + w / 2, 0, [[0, '#071216'], [0.45, '#132c33'], [0.8, '#0d2026'], [1, '#050d10']]);
        ctx.fillRect(x - w / 2, y0, w, y1 - y0);
        /* capital + base blocks */
        ctx.fillStyle = '#0c1e24'; ctx.fillRect(x - w * 0.66, y1 - 16 - w * 0.2, w * 1.32, w * 0.3 + 14);
        ctx.fillStyle = 'rgba(160, 196, 190, 0.2)'; ctx.fillRect(x - w * 0.66, y1 - 16 - w * 0.2, w * 1.32, 3);
        if (y0 > 40) { ctx.fillStyle = '#0b1b21'; ctx.fillRect(x - w * 0.62, y0, w * 1.24, w * 0.3 + 10); }
        grunge(ctx, x - w / 2, y0 + 20, w, y1 - y0 - 20, { seed: 620 + k + (side > 0 ? 9 : 0), alpha: 0.55, cell: 16, cellY: 26, dark: [3, 7, 9], light: [110, 140, 136] });
        ctx.fillStyle = 'rgba(180, 214, 206, 0.12)'; ctx.fillRect(x - w / 2, y0, 2.5, y1 - y0);
      }
    }

    /* --- balcony slabs + glass rail (both sides) */
    for (const side of [-1, 1]) {
      ctx.save(); if (side > 0) { ctx.translate(W, 0); ctx.scale(-1, 1); }
      /* slab */
      poly2(ctx, [[0, 470], [592, 474], [592, 492], [0, 502]], '#0a181d');
      poly2(ctx, [[0, 470], [592, 474], [592, 476], [0, 472]], 'rgba(170, 206, 200, 0.22)');
      /* railing glass + mullions + handrail */
      ctx.fillStyle = 'rgba(60, 108, 108, 0.16)';
      ctx.beginPath(); ctx.moveTo(0, 430); ctx.lineTo(592, 456); ctx.lineTo(592, 474); ctx.lineTo(0, 470); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(150, 190, 184, 0.4)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 430); ctx.lineTo(592, 456); ctx.stroke();
      for (let i = 0; i < 13; i++) {
        const t = i / 12, x = lerp(6, 588, t), yt = lerp(430, 456, t), yb = lerp(470, 474, t);
        ctx.strokeStyle = 'rgba(14, 30, 34, 0.9)'; ctx.lineWidth = 4 - t * 1.6;
        ctx.beginPath(); ctx.moveTo(x, yt); ctx.lineTo(x, yb); ctx.stroke();
      }
      /* hanging vines + broken cable */
      for (let i = 0; i < 5; i++) vine(ctx, 90 + i * 104 + (i % 2) * 30, 474, 90 + (i % 3) * 60, 630 + i, 'rgba(8, 20, 16, 0.94)', 'rgba(22, 48, 34, 0.92)', i % 2 ? 1 : -1);
      cables(ctx, 330, 476, 470, 480, 2, 52, 'rgba(4, 8, 10, 0.85)', 633);
      ctx.restore();
    }

    /* --- escalator (left, climbing to the upper walkway) */
    (function escalator() {
      const x0 = 610, y0 = 786, x1 = 300, y1 = 486, w0 = 86, w1 = 44;
      const dx = x1 - x0, dy = y1 - y0, dl = Math.hypot(dx, dy), nx = -dy / dl, ny = dx / dl;
      const A = [x0 + nx * w0, y0 + ny * w0], B = [x0 - nx * w0, y0 - ny * w0], C = [x1 - nx * w1, y1 - ny * w1], D = [x1 + nx * w1, y1 + ny * w1];
      poly2(ctx, [A, B, C, D], lg(ctx, x0, y0, x1, y1, [[0, '#10242a'], [0.6, '#0b181d'], [1, '#081216']]));
      /* step treads */
      ctx.strokeStyle = 'rgba(2, 6, 8, 0.7)'; ctx.lineWidth = 2.4;
      for (let i = 1; i < 22; i++) {
        const t = i / 22, p = [lerp(x0, x1, t), lerp(y0, y1, t)], w = lerp(w0, w1, t) * 0.9;
        ctx.beginPath(); ctx.moveTo(p[0] + nx * w, p[1] + ny * w); ctx.lineTo(p[0] - nx * w, p[1] - ny * w); ctx.stroke();
      }
      /* balustrades */
      ctx.strokeStyle = 'rgba(150, 190, 184, 0.42)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(A[0], A[1] - 26); ctx.lineTo(D[0], D[1] - 26); ctx.stroke();
      ctx.strokeStyle = 'rgba(6, 14, 18, 0.96)'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(D[0], D[1]); ctx.stroke();
      ctx.strokeStyle = 'rgba(190, 222, 214, 0.28)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(A[0] + 2, A[1] - 2); ctx.lineTo(D[0] + 2, D[1] - 2); ctx.stroke();
      /* glass panel fill between handrail and body on the near side */
      poly2(ctx, [[A[0], A[1] - 26], [D[0], D[1] - 26], [D[0], D[1]], [A[0], A[1]]], 'rgba(70, 118, 118, 0.12)');
      /* newel end */
      ell(ctx, x0, y0, w0 * 0.6, 14, '#0a171c');
    })();

    /* --- light shafts through the broken panes */
    beam(ctx, { x0: 420, y0: 96, x1: 620, y1: 780, w0: 46, w1: 230, c: [176, 214, 206], a: 0.3, midA: 0.34, blur: 16 });
    beam(ctx, { x0: 772, y0: 70, x1: 1010, y1: 760, w0: 40, w1: 200, c: [186, 220, 212], a: 0.26, midA: 0.3, blur: 16 });
    beam(ctx, { x0: 886, y0: 152, x1: 1230, y1: 830, w0: 30, w1: 170, c: [166, 204, 198], a: 0.2, midA: 0.26, blur: 14 });
    soft(ctx, 800, 420, 420, 240, [120, 164, 160], 0.1);

    /* --- floor: polished tile mirror */
    const floorPoly = [[0, 772], [592, 650], [1008, 650], [1600, 772], [1600, 1000], [0, 1000]];
    ctx.save();
    ctx.beginPath(); ctx.moveTo(floorPoly[0][0], floorPoly[0][1]);
    for (let i = 1; i < floorPoly.length; i++) ctx.lineTo(floorPoly[i][0], floorPoly[i][1]);
    ctx.closePath(); ctx.clip();
    /* floor base */
    ctx.fillStyle = lg(ctx, 0, 650, 0, 1000, [[0, '#122a30'], [0.5, '#0c2026'], [1, '#061216']]);
    ctx.fillRect(0, 640, W, 360);
    /* soft mirror of everything above the floor line */
    waterMirror(ctx, { y: 650, h: 350, srcH: 400, amp: 2.4, freq: 0.11, blur: 4.2, dim: 0.62, sat: 1.06, base: 'rgba(8, 22, 27, 0.55)', seed: 611, phase: 1.2, band: 5 });
    /* damp the mirror, keep glow pools */
    ctx.fillStyle = lg(ctx, 0, 650, 0, 1000, [[0, 'rgba(8, 22, 27, 0.22)'], [0.5, 'rgba(6, 16, 20, 0.42)'], [1, 'rgba(4, 10, 13, 0.62)']]);
    ctx.fillRect(0, 640, W, 360);
    /* tile joints converging on the vanishing point */
    ctx.strokeStyle = 'rgba(2, 7, 9, 0.4)'; ctx.lineWidth = 2;
    for (const bx of [-200, 60, 300, 520, 720, 880, 1080, 1300, 1540, 1800]) {
      ctx.beginPath(); ctx.moveTo(VPX + (bx - VPX) * 0.16, 650); ctx.lineTo(bx, 1000); ctx.stroke();
    }
    for (const yy of [672, 700, 736, 782, 840, 912, 992]) { ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(160, 196, 190, 0.05)'; ctx.lineWidth = 1.4;
    for (const yy of [674, 702, 738, 784, 842, 914]) { ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy); ctx.stroke(); }
    /* skylight pool of light on the tiles */
    soft(ctx, 760, 830, 420, 100, [150, 190, 186], 0.24);
    soft(ctx, 420, 890, 320, 70, [140, 180, 176], 0.16);
    /* grime + debris */
    grunge(ctx, 0, 650, W, 350, { seed: 615, alpha: 0.56, cell: 40, cellY: 20, dark: [4, 10, 12], light: [130, 168, 162], lo: 0.36, hi: 0.6 });
    ctx.restore();

    /* --- carousel */
    (function carousel() {
      const cx = 1010, rimY = 560, baseY = 706, rx = 232, ry = 46;
      /* floor shadow + warm pool */
      soft(ctx, cx, baseY + 26, rx * 1.5, 62, [3, 8, 10], 0.55);
      soft(ctx, cx, baseY + 16, rx * 1.25, 52, [255, 178, 104], 0.16);
      /* base drum */
      ell(ctx, cx, baseY + 8, rx * 0.86, ry * 0.82, '#081418');
      ell(ctx, cx, baseY, rx * 0.86, ry * 0.82, '#132c33');
      ell(ctx, cx, baseY - 2, rx * 0.86, ry * 0.82, null);
      ctx.strokeStyle = 'rgba(196, 164, 104, 0.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, baseY - 2, rx * 0.86, ry * 0.82, 0, 0, TAU); ctx.stroke();
      /* centre column */
      ctx.fillStyle = lg(ctx, cx - 18, 0, cx + 18, 0, [[0, '#0a1c22'], [0.5, '#2a545c'], [1, '#0a1c22']]);
      ctx.fillRect(cx - 17, 540, 34, baseY - 540);
      /* poles + ghosts of horses (far → near) */
      const hs = [-2.55, -2.05, -1.55, -1.05, -0.55, -0.05, 0.45, 0.95, 1.45, 1.95, 2.45];
      const order = hs.slice().sort(function (a, b) { return Math.sin(a) - Math.sin(b); });
      for (const a of order) {
        const front = Math.sin(a) > 0;
        const hx = cx + Math.cos(a) * rx * 0.7, hy = 632 + Math.sin(a) * 30;
        const s = 46 + Math.sin(a) * 9;
        ctx.strokeStyle = front ? 'rgba(196, 164, 104, 0.75)' : 'rgba(96, 84, 56, 0.6)';
        ctx.lineWidth = front ? 4 : 3;
        ctx.beginPath(); ctx.moveTo(hx, rimY - 16 + Math.sin(a) * 20); ctx.lineTo(hx, baseY - 4 + Math.sin(a) * 16); ctx.stroke();
        const body = front ? '#16343a' : '#0a1c22', hi = front ? 'rgba(255, 206, 140, 0.5)' : 'rgba(150, 160, 140, 0.22)';
        /* body */
        ell(ctx, hx, hy, s * 0.46, s * 0.2, body, -0.06);
        /* neck + head */
        poly2(ctx, [[hx + s * 0.22, hy - s * 0.14], [hx + s * 0.44, hy - s * 0.46], [hx + s * 0.58, hy - s * 0.38], [hx + s * 0.36, hy - s * 0.04]], body);
        ell(ctx, hx + s * 0.58, hy - s * 0.42, s * 0.16, s * 0.085, body, 0.55);
        poly2(ctx, [[hx + s * 0.5, hy - s * 0.52], [hx + s * 0.54, hy - s * 0.64], [hx + s * 0.58, hy - s * 0.52]], body);
        /* legs in gallop */
        ctx.strokeStyle = body; ctx.lineCap = 'round';
        ctx.lineWidth = s * 0.075;
        ctx.beginPath(); ctx.moveTo(hx + s * 0.28, hy + s * 0.1); ctx.lineTo(hx + s * 0.62, hy + s * 0.04); ctx.lineTo(hx + s * 0.74, hy + s * 0.2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(hx + s * 0.2, hy + s * 0.12); ctx.lineTo(hx + s * 0.46, hy + s * 0.26); ctx.lineTo(hx + s * 0.5, hy + s * 0.46); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(hx - s * 0.28, hy + s * 0.1); ctx.lineTo(hx - s * 0.58, hy + s * 0.22); ctx.lineTo(hx - s * 0.72, hy + s * 0.42); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(hx - s * 0.22, hy + s * 0.12); ctx.lineTo(hx - s * 0.42, hy + s * 0.3); ctx.lineTo(hx - s * 0.38, hy + s * 0.5); ctx.stroke();
        /* tail */
        ctx.lineWidth = s * 0.06;
        ctx.beginPath(); ctx.moveTo(hx - s * 0.42, hy - s * 0.08); ctx.quadraticCurveTo(hx - s * 0.72, hy - s * 0.02, hx - s * 0.78, hy + s * 0.26); ctx.stroke();
        /* saddle + rim light */
        ell(ctx, hx - s * 0.02, hy - s * 0.12, s * 0.14, s * 0.06, front ? '#7c2e22' : '#40160f', -0.05);
        ctx.strokeStyle = hi; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(hx + s * 0.3, hy - s * 0.16); ctx.quadraticCurveTo(hx + s * 0.44, hy - s * 0.44, hx + s * 0.56, hy - s * 0.46); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(hx - s * 0.3, hy - s * 0.2); ctx.lineTo(hx + s * 0.1, hy - s * 0.22); ctx.stroke();
      }
      /* canopy: striped cone from apex to rim ellipse */
      const apexY = 452, N = 20;
      for (let i = 0; i < N; i++) {
        const a0 = (i / N) * TAU, a1 = ((i + 1) / N) * TAU;
        const p0 = [cx + Math.cos(a0) * rx, rimY + Math.sin(a0) * ry], p1 = [cx + Math.cos(a1) * rx, rimY + Math.sin(a1) * ry];
        poly2(ctx, [[cx, apexY], p0, p1], i % 2 ? '#0d2329' : '#b7a582');
      }
      /* radial shading + rim glow */
      ctx.save();
      ctx.beginPath(); ctx.moveTo(cx, apexY); ctx.ellipse(cx, rimY, rx, ry, 0, Math.PI, 0, true); ctx.closePath(); ctx.clip();
      ctx.fillStyle = rg(ctx, cx, rimY - 10, 20, rx * 1.05, [[0, 'rgba(255, 190, 116, 0.42)'], [0.5, 'rgba(255, 176, 100, 0.08)'], [1, 'rgba(2, 6, 8, 0.72)']]);
      ctx.fillRect(cx - rx, apexY, rx * 2, rimY + ry - apexY);
      grunge(ctx, cx - rx, apexY, rx * 2, rimY + ry - apexY, { seed: 641, alpha: 0.5, cell: 26, dark: [6, 10, 10], light: [236, 220, 180] });
      ctx.restore();
      /* scalloped valance along the front rim */
      for (let i = 0; i < 20; i++) {
        const x = cx - rx + (i + 0.5) * (rx * 2 / 20), dy = Math.sqrt(Math.max(0, 1 - Math.pow((x - cx) / rx, 2))) * ry;
        ctx.fillStyle = i % 2 ? '#0c2127' : '#9c8c6c';
        ctx.beginPath(); ctx.arc(x, rimY + dy + 2, (rx * 2 / 20) * 0.5, 0, Math.PI, false); ctx.fill();
      }
      /* rim bulbs: mostly warm and alive, a few dead */
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * TAU, bx = cx + Math.cos(a) * rx * 0.99, by = rimY + Math.sin(a) * ry + (Math.sin(a) > 0 ? 12 : 2);
        if (i === 5 || i === 6 || i === 17) { disc(ctx, bx, by, 3, '#1a2224'); continue; }
        glow(ctx, bx, by, 20, [255, 172, 96], 0.5); glow(ctx, bx, by, 7, [255, 236, 200], 0.85); disc(ctx, bx, by, 2.7, '#fff2d6');
      }
      /* finial */
      ctx.fillStyle = '#0c2127'; ctx.fillRect(cx - 4, apexY - 26, 8, 28);
      glow(ctx, cx, apexY - 30, 34, [255, 190, 110], 0.5); disc(ctx, cx, apexY - 30, 4.4, '#fff0cc');
      /* warm shimmer drips on the floor under the rim bulbs */
      shimmer(ctx, { x: cx, y0: 726, y1: 860, w: 300, n: 36, c: [255, 180, 104], a: 0.22, seed: 642, fade: 0.4 });
    })();

    /* --- floor debris over everything */
    (function debris() {
      const r = rng(651);
      /* fallen ceiling panels: landed in a small pile under the broken skylight shafts */
      for (const p of [[600, 828, 92, 26, -0.14], [684, 876, 66, 19, 0.2], [536, 796, 48, 15, 0.3]]) {
        ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(p[3]);
        ctx.fillStyle = 'rgba(3, 7, 9, 0.55)'; ctx.beginPath(); ctx.ellipse(3, p[3] / 2 + 5, p[2] * 0.56, p[3] * 0.55, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#1c3236'; ctx.fillRect(-p[2] / 2, -p[3] / 2, p[2], p[3]);
        ctx.fillStyle = 'rgba(160, 192, 186, 0.26)'; ctx.fillRect(-p[2] / 2, -p[3] / 2, p[2], 2.4);
        ctx.restore();
      }
      papers(ctx, 560, 740, 520, 220, 8, 652, 'rgba(118, 126, 114, 0.32)', 'rgba(3, 7, 9, 0.42)');
      /* glass crumbs under the far shaft */
      shards(ctx, 520, 790, 260, 110, 16, 653, [170, 204, 198]);
      /* long dark drag smear crossing the tiles toward the far doorway */
      ctx.save(); ctx.globalCompositeOperation = 'multiply';
      for (let i = 0; i < 12; i++) { const t = i / 11; soft(ctx, 760 + t * 52, 900 - t * 210, 30 - t * 16, 12 - t * 5, [4, 10, 12], 0.46 - t * 0.28); }
      ctx.restore();
      /* claw scratches dragged along the tile */
      scratches(ctx, 560, 940, 120, -1.18, 9, 4, 655, 'rgba(2, 6, 8, 0.5)', 2);
      handprint(ctx, 432, 806, 10, 0.2, 'rgba(3, 8, 10, 0.55)', 1);
      handprint(ctx, 1268, 792, 9, -0.15, 'rgba(3, 8, 10, 0.45)', 1);
      /* one lost red shoe? no — a dropped camera bag shape */
      ell(ctx, 640, 866, 30, 14, 'rgba(4, 9, 11, 0.85)', -0.2);
      ell(ctx, 640, 860, 26, 12, '#10262c', -0.2);
      for (let i = 0; i < 26; i++) ell(ctx, 520 + r() * 620, 760 + r() * 220, 2 + r() * 4, 1.4 + r() * 2, 'rgba(6, 12, 14, 0.6)');
    })();

    /* dust in the shafts */
    motes(ctx, { n: 80, x: 420, y: 120, w: 460, h: 640, c: [196, 226, 218], a: 0.38, seed: 661, rMin: 0.8, rMax: 3 });
    motes(ctx, { n: 60, x: 860, y: 140, w: 400, h: 600, c: [190, 222, 214], a: 0.3, seed: 662, rMin: 0.8, rMax: 2.8 });
    /* final low haze */
    ctx.fillStyle = lg(ctx, 0, 560, 0, 1000, [[0, 'rgba(30, 70, 74, 0)'], [1, 'rgba(8, 26, 30, 0.5)']]);
    ctx.fillRect(0, 560, W, 440);
  }

  /* ================================= HOSPITAL =============================== */
  /* One-point corridor: peeling green walls, taped door, wheelchair, gurney with a covered shape. */
  function hospital(ctx) {
    const VPX = 800, VPY = 478, FX0 = 672, FX1 = 928, FY0 = 360, FY1 = 566;
    ctx.fillStyle = '#040908'; ctx.fillRect(0, 0, W, H);
    const topL = function (x) { return FY0 * (x / FX0); };
    const botL = function (x) { return FY1 + (H - FY1) * (1 - x / FX0); };
    const wallY = function (x, f) { return lerp(topL(x), botL(x), f); };
    const wallQt = function (x0, x1, f0, f1) {
      return [[x0, wallY(x0, f0)], [x1, wallY(x1, f0)], [x1, wallY(x1, f1)], [x0, wallY(x0, f1)]];
    };

    /* ---------------- ceiling ---------------- */
    ctx.save();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(FX1, FY0); ctx.lineTo(FX0, FY0); ctx.closePath(); ctx.clip();
    ctx.fillStyle = lg(ctx, 0, 0, 0, FY0 + 16, [[0, '#0a1311'], [0.55, '#14231f'], [1, '#1c2f28']]);
    ctx.fillRect(0, 0, W, FY0 + 12);
    for (let i = -10; i <= 10; i++) {
      const xb = VPX + i * 172;
      ctx.strokeStyle = 'rgba(4, 8, 7, 0.55)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(VPX, VPY); ctx.lineTo(xb, -60); ctx.stroke();
    }
    for (const yy of [8, 52, 92, 128, 162, 192, 220, 246, 270, 292, 312, 330, 346]) {
      ctx.strokeStyle = 'rgba(4, 8, 7, 0.55)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy); ctx.stroke();
    }
    grunge(ctx, 0, 0, W, FY0, { seed: 703, alpha: 0.64, cell: 44, cellY: 22, dark: [3, 8, 6], light: [132, 160, 134], lo: 0.4, hi: 0.64 });
    streaks(ctx, 0, 0, W, FY0, { seed: 704, alpha: 0.42, c: [3, 8, 6], cell: 3, cellY: 28, th: 0.54 });
    /* collapsed panel hole, cold sky beyond */
    poly2(ctx, [[296, 76], [424, 50], [472, 120], [432, 182], [330, 172], [264, 130]], '#04090a');
    soft(ctx, 372, 116, 96, 56, [120, 166, 150], 0.35);
    const rr = rng(705);
    for (let i = 0; i < 13; i++) {
      const ang = (i / 13) * TAU + rr() * 0.5, rad = 0.52 + rr() * 0.62;
      const px = 370 + Math.cos(ang) * 104 * rad, py = 114 + Math.sin(ang) * 64 * rad, len = 8 + rr() * 18;
      ctx.fillStyle = 'rgba(146, 174, 152, ' + (0.14 + rr() * 0.3) + ')';
      ctx.beginPath(); ctx.moveTo(px - 6 - rr() * 7, py - 5); ctx.lineTo(px + 6 + rr() * 8, py - 4);
      ctx.lineTo(px + (rr() - 0.5) * 10, py + len); ctx.closePath(); ctx.fill();
    }
    cables(ctx, 312, 84, 296, 126, 3, 56, 'rgba(3, 7, 6, 0.92)', 706);
    cables(ctx, 452, 98, 486, 132, 2, 42, 'rgba(3, 7, 6, 0.9)', 707);
    /* near fluorescent fixture hanging crooked, one chain snapped */
    ctx.save(); ctx.translate(1118, 92); ctx.rotate(0.13);
    ctx.fillStyle = '#0a1412'; ctx.fillRect(-172, -15, 344, 30);
    ctx.fillStyle = '#1e2e29'; ctx.fillRect(-152, -8, 304, 16);
    ctx.fillStyle = 'rgba(160, 182, 158, 0.16)'; ctx.fillRect(-152, -8, 304, 4);
    ctx.restore();
    ctx.strokeStyle = 'rgba(4, 8, 7, 0.92)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(1132, 60); ctx.lineTo(1122, 82); ctx.stroke();
    ctx.strokeStyle = 'rgba(150, 180, 156, 0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(1090, 84); ctx.lineTo(1168, 97); ctx.stroke();
    /* far dead fixture */
    rect(ctx, 768, 324, 64, 8, '#0b1412');
    /* flickering tube (mid-left) — pale sick green */
    ctx.save(); ctx.translate(562, 236); ctx.rotate(-0.02);
    ctx.fillStyle = '#0c1613'; ctx.fillRect(-98, -9, 196, 18);
    ctx.fillStyle = 'rgba(206, 236, 202, 0.95)'; ctx.fillRect(-86, -4, 172, 8);
    ctx.restore();
    glow(ctx, 562, 238, 160, [140, 196, 146], 0.24);
    ctx.restore();
    glow(ctx, 562, 240, 54, [212, 240, 196], 0.5);

    /* ---------------- far wall + double doors ---------------- */
    rect(ctx, FX0, FY0, FX1 - FX0, FY1 - FY0, lg(ctx, 0, FY0, 0, FY1, [[0, '#1c332c'], [0.6, '#152823'], [1, '#0b1714']]));
    grunge(ctx, FX0, FY0, FX1 - FX0, FY1 - FY0, { seed: 711, alpha: 0.56, cell: 20, cellY: 20, dark: [4, 10, 8], light: [118, 150, 130], lo: 0.38, hi: 0.64 });
    streaks(ctx, FX0, FY0, FX1 - FX0, FY1 - FY0, { seed: 712, alpha: 0.5, c: [3, 8, 6], cell: 3.4, cellY: 30, th: 0.52 });
    /* darker opening, doors ajar with a slit of black */
    rect(ctx, 738, 400, 124, 166, '#020605');
    ctx.strokeStyle = 'rgba(120, 154, 134, 0.24)'; ctx.lineWidth = 3; ctx.strokeRect(738, 400, 124, 166);
    /* left leaf */
    poly2(ctx, [[742, 404], [792, 408], [792, 562], [742, 562]], lg(ctx, 742, 0, 792, 0, [[0, '#12221e'], [1, '#1a3029']]));
    ctx.strokeStyle = 'rgba(2, 6, 5, 0.7)'; ctx.lineWidth = 2.4; ctx.strokeRect(750, 420, 32, 62); ctx.strokeRect(750, 494, 32, 56);
    /* right leaf swung slightly in */
    poly2(ctx, [[808, 408], [858, 404], [858, 562], [808, 562]], lg(ctx, 808, 0, 858, 0, [[0, '#1a3029'], [1, '#12221e']]));
    ctx.strokeStyle = 'rgba(2, 6, 5, 0.7)'; ctx.lineWidth = 2.4; ctx.strokeRect(816, 420, 32, 62); ctx.strokeRect(816, 494, 32, 56);
    /* push bars */
    ctx.fillStyle = 'rgba(150, 180, 158, 0.34)'; ctx.fillRect(746, 482, 42, 5); ctx.fillRect(812, 482, 42, 5);
    /* the figure in the slit: too tall for the gap, eyes catching light */
    figure(ctx, 800, 562, 142, 'rgba(2, 5, 5, 0.98)', [196, 242, 228], 0.42);
    glow(ctx, 800, 438, 26, [120, 200, 180], 0.26);
    /* EXIT sign above, only the middle letter alive */
    rect(ctx, 770, 368, 60, 24, '#0a1210');
    ctx.strokeStyle = 'rgba(140, 170, 150, 0.2)'; ctx.lineWidth = 2; ctx.strokeRect(770, 368, 60, 24);
    rect(ctx, 782, 375, 12, 11, 'rgba(20, 32, 28, 0.9)'); rect(ctx, 820, 375, 12, 11, 'rgba(20, 32, 28, 0.9)');
    rect(ctx, 801, 375, 13, 11, '#ff8a5e'); glow(ctx, 807, 380, 44, [255, 108, 66], 0.55); glow(ctx, 807, 380, 14, [255, 200, 160], 0.7);
    /* small ward sign plate on the wall beside the doors, illegible */
    rect(ctx, 690, 420, 30, 13, 'rgba(176, 170, 130, 0.35)');
    /* handprints on the frame glass */
    handprint(ctx, 760, 446, 4.6, 0.1, 'rgba(3, 7, 6, 0.62)', 1);
    handprint(ctx, 840, 432, 4.2, -0.14, 'rgba(3, 7, 6, 0.5)', 1);

    /* ---------------- side walls ---------------- */
    for (const side of [-1, 1]) {
      ctx.save();
      if (side > 0) { ctx.translate(W, 0); ctx.scale(-1, 1); }
      /* base wall */
      ctx.fillStyle = lg(ctx, 0, 0, FX0, 0, [[0, '#14251f'], [0.45, '#1d372f'], [1, '#213c33']]);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(FX0, FY0); ctx.lineTo(FX0, FY1); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
      /* upper wall lighter band + dado rail */
      poly2(ctx, wallQt(0, FX0, 0.0, 0.5), lg(ctx, 0, 0, FX0, 0, [[0, 'rgba(64, 104, 88, 0.32)'], [1, 'rgba(70, 112, 96, 0.24)']]));
      poly2(ctx, wallQt(0, FX0, 0.5, 0.515), 'rgba(170, 198, 172, 0.32)');
      poly2(ctx, wallQt(0, FX0, 0.515, 0.55), 'rgba(4, 10, 8, 0.45)');
      /* wainscot darker below rail */
      poly2(ctx, wallQt(0, FX0, 0.55, 1.0), lg(ctx, 0, 560, FX0, 560, [[0, 'rgba(6, 16, 13, 0.5)'], [1, 'rgba(8, 18, 14, 0.3)']]));

      /* doors + wall content, per side */
      const door = function (x0, x1, fTop, o) {
        o = o || {};
        const q = wallQt(x0, x1, fTop, 0.992);
        poly2(ctx, q, lg(ctx, x0, 0, x1, 0, [[0, o.c0 || '#0d1c18'], [1, o.c1 || '#132720']]));
        stroke2(ctx, [q[0], q[1], q[2], q[3], q[0]], 'rgba(140, 172, 148, 0.3)', 3.4);
        const qi = wallQt(lerp(x0, x1, 0.1), lerp(x0, x1, 0.9), fTop + 0.028, 0.972);
        stroke2(ctx, [qi[0], qi[1], qi[2], qi[3], qi[0]], 'rgba(2, 6, 5, 0.6)', 2.4);
        if (o.win) {
          const w = wallQt(lerp(x0, x1, 0.34), lerp(x0, x1, 0.66), fTop + 0.05, fTop + 0.105);
          poly2(ctx, w, o.win);
          stroke2(ctx, [w[0], w[1], w[2], w[3], w[0]], 'rgba(150, 182, 156, 0.34)', 2.2);
        }
        /* handle */
        const hx = lerp(x0, x1, 0.84), hy = wallY(hx, fTop + (0.992 - fTop) * 0.52);
        disc(ctx, hx, hy, Math.max(2.4, (x1 - x0) * 0.03), 'rgba(178, 170, 130, 0.6)');
        return { x0: x0, x1: x1, q: q };
      };

      if (side < 0) {
        /* --- LEFT WALL --- */
        /* door A near: taped shut, drag smear */
        door(44, 178, 0.24, { win: 'rgba(12, 26, 22, 0.9)' });
        const qa = wallQt(44, 178, 0.24, 0.992);
        tapeX(ctx, (qa[0][0] + qa[2][0]) / 2, (qa[0][1] + qa[2][1]) / 2, 140, 300, 'rgba(190, 168, 98, 0.8)', 0.86);
        handprint(ctx, 120, 560, 13, 0.16, 'rgba(4, 10, 8, 0.6)', 1);
        handprint(ctx, 86, 640, 11, -0.1, 'rgba(4, 10, 8, 0.45)', 1);
        /* door B mid: swing doors + red call lamp */
        door(392, 462, 0.3, { win: 'rgba(26, 48, 40, 0.92)' });
        rect(ctx, 370, wallY(374, 0.29), 12, 30, '#0b1512');
        disc(ctx, 376, wallY(376, 0.31), 5, '#ff6a4e'); glow(ctx, 376, wallY(376, 0.31), 46, [255, 92, 62], 0.6); glow(ctx, 376, wallY(376, 0.31), 16, [255, 190, 150], 0.7);
        /* door C far */
        door(560, 600, 0.34, { win: 'rgba(18, 34, 28, 0.9)' });
        /* handrail along the wall */
        poly2(ctx, wallQt(0, FX0, 0.61, 0.625), 'rgba(160, 180, 130, 0.42)');
        poly2(ctx, wallQt(0, FX0, 0.625, 0.64), 'rgba(3, 8, 6, 0.6)');
        /* peeling plaster + molds */
        peel(ctx, 250, 350, 122, 96, 715, 'rgba(10, 22, 18, 0.9)', 'rgba(170, 190, 160, 0.32)');
        peel(ctx, 505, 330, 70, 56, 716, 'rgba(10, 22, 18, 0.9)', 'rgba(170, 190, 160, 0.3)');
        peel(ctx, 330, 180, 86, 60, 717, 'rgba(10, 22, 18, 0.86)', 'rgba(170, 190, 160, 0.26)');
        peel(ctx, 60, 250, 76, 70, 718, 'rgba(10, 22, 18, 0.86)', 'rgba(170, 190, 160, 0.28)');
        scratches(ctx, 300, 470, 84, 1.9, 11, 4, 719, 'rgba(4, 10, 8, 0.6)', 2.4);
        handprint(ctx, 540, 700, 8, 0.1, 'rgba(4, 10, 8, 0.55)', 1);
        /* grime */
        grunge(ctx, 0, 0, FX0, H, { seed: 721, alpha: 0.6, cell: 30, cellY: 46, dark: [3, 9, 7], light: [128, 160, 134], lo: 0.4, hi: 0.64 });
        streaks(ctx, 0, 0, FX0, 700, { seed: 722, alpha: 0.42, c: [3, 8, 6], cell: 2.4, cellY: 70, th: 0.52 });
        /* mold climbing the baseboard */
        for (let i = 0; i < 16; i++) {
          const mx = 20 + i * 42, my = botL(mx) - 6;
          soft(ctx, mx, my, 46 + (i % 3) * 16, 22 + (i % 2) * 10, [4, 14, 9], 0.5);
        }
      } else {
        /* --- RIGHT WALL --- */
        /* open doorway near: black room, pale eyes, handprint on the jamb */
        (function openDoor() {
          const x0 = 58, x1 = 162, f0 = 0.24, f1 = 0.992;
          const q = wallQt(x0, x1, f0, f1);
          poly2(ctx, q, '#010403');
          /* door leaf folded open against wall */
          const leaf = wallQt(x1 + 6, x1 + 24, f0 + 0.03, f1 - 0.004);
          poly2(ctx, leaf, '#0e1e19'); stroke2(ctx, [leaf[0], leaf[1], leaf[2], leaf[3], leaf[0]], 'rgba(140, 172, 148, 0.28)', 3);
          stroke2(ctx, [q[0], q[1], q[2], q[3], q[0]], 'rgba(150, 182, 158, 0.3)', 4);
          /* eyes in the dark */
          const ex = (q[1][0] + q[2][0]) / 2 + 4, ey = wallY(x0 + 50, 0.52);
          glow(ctx, ex - 6, ey, 20, [170, 226, 210], 0.55); glow(ctx, ex + 6, ey, 20, [170, 226, 210], 0.55);
          disc(ctx, ex - 6, ey, 2.2, 'rgba(226, 252, 240, 0.95)'); disc(ctx, ex + 6, ey, 2.2, 'rgba(226, 252, 240, 0.95)');
          /* cold spill pooling out of the threshold */
          soft(ctx, ex, wallY(x0 + 50, 0.98), 60, 24, [50, 84, 74], 0.34);
          handprint(ctx, x1 + 2, wallY(x1, 0.5), 11, -0.1, 'rgba(4, 10, 8, 0.66)', 1);
        })();
        /* door D closed */
        door(252, 326, 0.31, { win: 'rgba(18, 34, 30, 0.9)' });
        tapeX(ctx, 289, wallY(289, 0.62), 60, 210, 'rgba(190, 168, 98, 0.72)', 0.8);
        handprint(ctx, 262, wallY(262, 0.72), 9, 0.12, 'rgba(4, 10, 8, 0.5)', 1);
        /* door E far */
        door(438, 492, 0.33, { win: 'rgba(14, 28, 24, 0.9)' });
        poly2(ctx, wallQt(0, FX0, 0.61, 0.625), 'rgba(160, 180, 130, 0.42)');
        poly2(ctx, wallQt(0, FX0, 0.625, 0.64), 'rgba(3, 8, 6, 0.6)');
        peel(ctx, 180, 300, 100, 84, 731, 'rgba(10, 22, 18, 0.9)', 'rgba(170, 190, 160, 0.3)');
        peel(ctx, 380, 370, 62, 50, 732, 'rgba(10, 22, 18, 0.88)', 'rgba(170, 190, 160, 0.28)');
        peel(ctx, 520, 300, 70, 56, 733, 'rgba(10, 22, 18, 0.88)', 'rgba(170, 190, 160, 0.24)');
        scratches(ctx, 210, 560, 90, 1.22, 10, 4, 734, 'rgba(4, 10, 8, 0.58)', 2.2);
        grunge(ctx, 0, 0, FX0, H, { seed: 741, alpha: 0.6, cell: 30, cellY: 46, dark: [3, 9, 7], light: [128, 160, 134], lo: 0.4, hi: 0.64 });
        streaks(ctx, 0, 0, FX0, 700, { seed: 742, alpha: 0.42, c: [3, 8, 6], cell: 2.4, cellY: 70, th: 0.52 });
        for (let i = 0; i < 16; i++) {
          const mx = 20 + i * 42, my = botL(mx) - 6;
          soft(ctx, mx, my, 46 + (i % 3) * 16, 22 + (i % 2) * 10, [4, 14, 9], 0.5);
        }
      }
      ctx.restore();
    }

    /* ceiling pipes on the right, converging */
    ctx.save();
    ctx.strokeStyle = 'rgba(8, 16, 13, 0.95)'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(1600, 34); ctx.lineTo(934, 358); ctx.stroke();
    ctx.strokeStyle = 'rgba(96, 128, 108, 0.3)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(1600, 30); ctx.lineTo(934, 355); ctx.stroke();
    ctx.strokeStyle = 'rgba(8, 16, 13, 0.95)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(1600, 70); ctx.lineTo(940, 364); ctx.stroke();
    ctx.restore();

    /* collapsed beam: hangs from the ceiling hole down across the left wall */
    poly2(ctx, [[120, 22], [162, 8], [712, 322], [694, 344]], '#0c1714');
    poly2(ctx, [[120, 22], [162, 8], [430, 166], [404, 184]], 'rgba(120, 150, 130, 0.22)');
    cables(ctx, 430, 168, 380, 60, 2, 30, 'rgba(3, 7, 6, 0.9)', 751);

    /* ---------------- floor ---------------- */
    const floorPoly = [[0, H], [FX0, FY1], [FX1, FY1], [W, H]];
    ctx.save();
    ctx.beginPath(); ctx.moveTo(floorPoly[0][0], floorPoly[0][1]);
    for (let i = 1; i < floorPoly.length; i++) ctx.lineTo(floorPoly[i][0], floorPoly[i][1]);
    ctx.closePath(); ctx.clip();
    ctx.fillStyle = lg(ctx, 0, FY1, 0, H, [[0, '#1b302a'], [0.45, '#122520'], [1, '#08130f']]);
    ctx.fillRect(0, FY1 - 6, W, H - FY1 + 6);
    /* mirror of corridor */
    waterMirror(ctx, { y: FY1, h: H - FY1, srcH: 330, amp: 2.2, freq: 0.14, blur: 4.6, dim: 0.66, sat: 0.95, base: 'rgba(9, 22, 19, 0.6)', seed: 752, phase: 0.7, band: 4 });
    ctx.fillStyle = lg(ctx, 0, FY1, 0, H, [[0, 'rgba(9, 24, 20, 0.16)'], [0.5, 'rgba(6, 18, 15, 0.34)'], [1, 'rgba(3, 10, 8, 0.6)']]);
    ctx.fillRect(0, FY1 - 6, W, H - FY1 + 6);
    /* checker tiles in perspective */
    const rows = [FY1, 588, 618, 656, 704, 766, 846, 950, 1070];
    const bx = [-1700, -700, 40, 560, 960, 1320, 1660, 2040, 2500, 3100, 3900];
    const xAt = function (xb, y) { return VPX + (xb - VPX) * ((y - VPY) / (H - VPY)); };
    for (let ri = 0; ri < rows.length - 1; ri++) {
      const ya = rows[ri], yb = rows[ri + 1];
      for (let ci = 0; ci < bx.length - 1; ci++) {
        const light = (ri + ci) % 2 === 0;
        poly2(ctx, [[xAt(bx[ci], ya), ya], [xAt(bx[ci + 1], ya), ya], [xAt(bx[ci + 1], yb), yb], [xAt(bx[ci], yb), yb]],
          light ? 'rgba(92, 138, 118, 0.2)' : 'rgba(2, 8, 6, 0.22)');
      }
    }
    /* tile joints */
    ctx.strokeStyle = 'rgba(3, 9, 7, 0.5)'; ctx.lineWidth = 2.4;
    for (const yb of rows) { ctx.beginPath(); ctx.moveTo(0, yb); ctx.lineTo(W, yb); ctx.stroke(); }
    for (const xb of bx) { ctx.beginPath(); ctx.moveTo(VPX + (xb - VPX) * 0.14, FY1); ctx.lineTo(xb, H + 40); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(170, 200, 178, 0.07)'; ctx.lineWidth = 1.4;
    for (const yb of rows) { ctx.beginPath(); ctx.moveTo(0, yb + 2.5); ctx.lineTo(W, yb + 2.5); ctx.stroke(); }
    /* light pools mirrored from tube + hole + red lamp */
    soft(ctx, 566, 760, 250, 76, [150, 196, 150], 0.16);
    soft(ctx, 520, 850, 290, 80, [126, 168, 146], 0.15);
    soft(ctx, 320, 760, 140, 60, [255, 104, 72], 0.1);
    /* crack + worn patches */
    crack(ctx, 1040, 720, 300, 8, 'rgba(3, 8, 6, 0.6)', 2);
    grunge(ctx, 0, FY1, W, H - FY1, { seed: 754, alpha: 0.56, cell: 40, cellY: 18, dark: [3, 9, 7], light: [126, 156, 132], lo: 0.36, hi: 0.62 });
    ctx.restore();

    /* ---------------- wheelchair (left, parked by wall) ---------------- */
    (function wheelchair() {
      const cx = 330, gy = 836;
      /* floor contact shadow */
      soft(ctx, cx + 6, gy + 6, 108, 22, [2, 6, 5], 0.6);
      ctx.save(); ctx.translate(cx, gy); ctx.rotate(-0.04);
      /* rear big wheel */
      ctx.strokeStyle = '#0b1512'; ctx.lineWidth = 13; ctx.beginPath(); ctx.arc(0, -74, 66, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(150, 186, 160, 0.4)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -74, 66, -2.5, -0.7); ctx.stroke();
      ctx.strokeStyle = 'rgba(150, 186, 160, 0.24)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -74, 26, 0, TAU); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + 0.15;
        ctx.strokeStyle = 'rgba(130, 164, 142, 0.34)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 26, -74 + Math.sin(a) * 26); ctx.lineTo(Math.cos(a) * 64, -74 + Math.sin(a) * 64); ctx.stroke();
      }
      /* front caster */
      ctx.strokeStyle = '#0c1613'; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(84, -18, 18, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(150, 186, 160, 0.34)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(84, -18, 18, -2, -0.6); ctx.stroke();
      /* fork + frame tubing */
      ctx.strokeStyle = '#162924'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(84, -36); ctx.lineTo(64, -96); ctx.lineTo(0, -100); ctx.lineTo(-40, -60); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(84, -36); ctx.lineTo(96, -104); ctx.stroke();
      /* seat + backrest */
      poly2(ctx, [[-44, -142], [40, -132], [46, -106], [-40, -112]], '#12241f');
      poly2(ctx, [[-44, -142], [40, -132], [40, -126], [-44, -134]], 'rgba(150, 184, 158, 0.36)');
      poly2(ctx, [[-58, -252], [-32, -248], [-34, -138], [-62, -140]], '#0d1c18');
      poly2(ctx, [[-58, -252], [-32, -248], [-32, -242], [-58, -246]], 'rgba(150, 184, 158, 0.36)');
      /* push handles */
      ctx.strokeStyle = '#12241f'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(-56, -248); ctx.lineTo(-84, -256); ctx.stroke();
      /* armrest */
      ctx.strokeStyle = '#16302a'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(-34, -176); ctx.lineTo(34, -166); ctx.stroke();
      /* footplate */
      ctx.strokeStyle = '#12241f'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(92, -40); ctx.lineTo(128, -30); ctx.stroke();
      ctx.restore();
    })();

    /* ---------------- gurney (right) with covered shape ---------------- */
    (function gurney() {
      const cx = 1050, gy = 780;
      soft(ctx, cx + 6, gy + 10, 176, 28, [2, 6, 5], 0.62);
      ctx.save(); ctx.translate(cx, gy); ctx.rotate(0.015);
      /* dark drip below */
      soft(ctx, -20, 18, 90, 16, [3, 8, 6], 0.5);
      /* frame + legs */
      ctx.strokeStyle = '#0f1e1a'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-150, -96); ctx.lineTo(-134, -6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(132, -104); ctx.lineTo(148, -12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-132, -56); ctx.lineTo(140, -60); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-150, -96); ctx.lineTo(136, -102); ctx.stroke();
      /* wheels */
      for (const wx of [-134, 148]) {
        ctx.strokeStyle = '#0b1512'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(wx, -4, 12, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(150, 186, 160, 0.3)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(wx, -4, 12, -2.4, -0.8); ctx.stroke();
      }
      /* mattress */
      poly2(ctx, [[-164, -112], [150, -124], [160, -100], [-154, -90]], '#172d27');
      poly2(ctx, [[-164, -112], [150, -124], [150, -118], [-164, -106]], 'rgba(170, 200, 172, 0.4)');
      /* sheet-covered body: long lumpy mound, pale */
      ctx.save();
      ctx.beginPath(); ctx.moveTo(-150, -100); ctx.quadraticCurveTo(-140, -176, -74, -168);
      ctx.quadraticCurveTo(-30, -204, 20, -172); ctx.quadraticCurveTo(84, -186, 126, -140);
      ctx.quadraticCurveTo(160, -130, 166, -102); ctx.closePath();
      ctx.fillStyle = lg(ctx, -150, -200, 160, -90, [[0, '#6b8072'], [0.45, '#526659'], [1, '#283c33']]);
      ctx.fill();
      ctx.clip();
      /* folds */
      ctx.strokeStyle = 'rgba(20, 36, 30, 0.55)'; ctx.lineWidth = 3;
      for (const fx of [-110, -66, -18, 36, 86, 128]) {
        ctx.beginPath(); ctx.moveTo(fx, -196); ctx.quadraticCurveTo(fx + 16, -150, fx - 6, -96); ctx.stroke();
      }
      /* stains */
      ell(ctx, -40, -150, 28, 19, 'rgba(40, 22, 14, 0.55)');
      ell(ctx, 60, -130, 32, 15, 'rgba(34, 18, 12, 0.5)');
      ell(ctx, 10, -112, 40, 10, 'rgba(22, 34, 28, 0.5)');
      grunge(ctx, -160, -200, 330, 110, { seed: 761, alpha: 0.42, cell: 22, dark: [30, 44, 36], light: [190, 204, 186] });
      ctx.restore();
      /* head shape under the sheet, almost still */
      ell(ctx, -104, -158, 30, 25, '#5f7365');
      ell(ctx, -104, -164, 24, 16, 'rgba(140, 160, 144, 0.35)');
      /* pale hand hanging off the edge, wrist limp */
      ctx.strokeStyle = '#4c6053'; ctx.lineWidth = 12; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(66, -108); ctx.quadraticCurveTo(92, -86, 90, -56); ctx.stroke();
      ell(ctx, 90, -46, 10, 14, '#5f7365', 0.28);
      ctx.strokeStyle = '#56695b'; ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(86 + i * 3, -38); ctx.lineTo(85 + i * 4, -20 - i); ctx.stroke(); }
      ell(ctx, 92, -34, 8, 7, 'rgba(52, 16, 12, 0.62)');
      /* IV pole */
      ctx.strokeStyle = '#162923'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-190, 8); ctx.lineTo(-190, -226); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-190, -226); ctx.lineTo(-164, -236); ctx.stroke();
      poly2(ctx, [[-172, -232], [-154, -238], [-150, -196], [-166, -190]], 'rgba(170, 196, 176, 0.6)');
      ctx.restore();
    })();

    /* ---------------- floor debris ---------------- */
    (function debris() {
      /* fallen ceiling panels: landed below the hole in the ceiling, close to the left wall */
      for (const p of [[430, 852, 104, 28, -0.1], [546, 922, 78, 21, 0.14], [300, 906, 54, 16, 0.2]]) {
        ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(p[3]);
        ctx.fillStyle = 'rgba(2, 6, 5, 0.55)'; ctx.beginPath(); ctx.ellipse(3, 4, p[2] * 0.56, p[3] * 0.56, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#1c2f2a'; ctx.fillRect(-p[2] / 2, -p[3] / 2, p[2], p[3]);
        ctx.fillStyle = 'rgba(160, 190, 166, 0.3)'; ctx.fillRect(-p[2] / 2, -p[3] / 2, p[2], 2.4);
        ctx.restore();
      }
      /* folders scattered across the floor in front of the wheelchair, and a few by the far door */
      papers(ctx, 170, 868, 300, 112, 7, 771, 'rgba(104, 112, 96, 0.32)', 'rgba(2, 6, 5, 0.42)');
      papers(ctx, 600, 590, 340, 110, 4, 773, 'rgba(104, 112, 96, 0.26)', 'rgba(2, 6, 5, 0.36)');
      /* fallen fluorescent tube lying on the tiles + glass around it */
      ctx.save(); ctx.translate(700, 902); ctx.rotate(0.22); ctx.scale(1, 0.55);
      ctx.fillStyle = 'rgba(2, 6, 5, 0.5)'; ell(ctx, 2, 8, 84, 9, 'rgba(2, 6, 5, 0.5)');
      ctx.strokeStyle = 'rgba(200, 224, 204, 0.44)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-72, 0); ctx.lineTo(28, 0); ctx.stroke();
      ctx.strokeStyle = 'rgba(30, 44, 38, 0.9)'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(28, 0); ctx.lineTo(64, 0); ctx.stroke();
      ctx.restore();
      shards(ctx, 610, 880, 210, 90, 18, 772, [184, 212, 192]);
      /* long drag smear from the far doors toward the viewer */
      ctx.save(); ctx.globalCompositeOperation = 'multiply';
      for (let i = 0; i < 16; i++) { const t = i / 15; soft(ctx, 800 + (t - 0.5) * 16, 600 + t * 400, 26 + t * 26, 14 + t * 10, [4, 10, 8], 0.5 - t * 0.16); }
      ctx.restore();
      /* dragging handprints either side of the smear */
      handprint(ctx, 754, 700, 9, 0.1, 'rgba(3, 8, 6, 0.6)', 1);
      handprint(ctx, 846, 760, 11, -0.08, 'rgba(3, 8, 6, 0.52)', 1);
      handprint(ctx, 792, 852, 13, 0.06, 'rgba(3, 8, 6, 0.42)', 1);
      /* wheel tracks from the gurney */
      ctx.strokeStyle = 'rgba(3, 8, 6, 0.42)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(922, 792); ctx.quadraticCurveTo(892, 880, 852, 992); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(1190, 792); ctx.quadraticCurveTo(1160, 884, 1094, 992); ctx.stroke();
    })();

    /* ---------------- beams + haze ---------------- */
    beam(ctx, { x0: 360, y0: 128, x1: 560, y1: 900, w0: 42, w1: 235, c: [152, 196, 170], a: 0.28, midA: 0.4, blur: 15 });
    beam(ctx, { x0: 330, y0: 140, x1: 210, y1: 880, w0: 22, w1: 130, c: [140, 180, 160], a: 0.14, midA: 0.22, blur: 14 });
    beam(ctx, { x0: 562, y0: 250, x1: 620, y1: 780, w0: 28, w1: 195, c: [156, 202, 152], a: 0.13, midA: 0.24, blur: 16 });
    /* red wash from the call lamp on the right */
    soft(ctx, 1220, 520, 200, 240, [220, 80, 54], 0.1);
    motes(ctx, { n: 86, x: 330, y: 140, w: 300, h: 760, c: [198, 226, 202], a: 0.36, seed: 781, rMin: 0.8, rMax: 3 });
    motes(ctx, { n: 46, x: 500, y: 280, w: 220, h: 520, c: [192, 220, 190], a: 0.26, seed: 782, rMin: 0.8, rMax: 2.6 });
    /* floor haze */
    ctx.fillStyle = lg(ctx, 0, 620, 0, H, [[0, 'rgba(14, 40, 32, 0)'], [1, 'rgba(6, 22, 18, 0.46)']]);
    ctx.fillRect(0, 620, W, 380);
  }

  /* ================================= SUBWAY ================================ */
  /* Flooded platform, black water mirror, tunnel mouth with a lamp that should not be there. */
  function subway(ctx) {
    const VPX = 800, VPY = 470, WY = 660;   /* WY = water line */
    ctx.fillStyle = '#04090b'; ctx.fillRect(0, 0, W, H);

    /* ---------------- ceiling vault ---------------- */
    ctx.fillStyle = lg(ctx, 0, 0, 0, 250, [[0, '#050c0e'], [0.6, '#0c181b'], [1, '#142428']]);
    ctx.fillRect(0, 0, W, 250);
    ctx.save(); ctx.strokeStyle = 'rgba(2, 6, 8, 0.8)'; ctx.lineWidth = 7;
    for (let i = -6; i <= 6; i++) {
      ctx.beginPath(); ctx.moveTo(VPX + i * 300, -30); ctx.lineTo(VPX + i * 60, 250); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(120, 148, 144, 0.12)'; ctx.lineWidth = 2.4;
    for (let i = -6; i <= 6; i++) {
      ctx.beginPath(); ctx.moveTo(VPX + i * 300 - 4, -30); ctx.lineTo(VPX + i * 60 - 4, 250); ctx.stroke();
    }
    /* two curved ribs */
    for (const x of [230, 1370]) {
      ctx.strokeStyle = 'rgba(4, 10, 12, 0.9)'; ctx.lineWidth = 16;
      ctx.beginPath(); ctx.moveTo(x - 130, 252); ctx.quadraticCurveTo(x, 120, x + 130, 252); ctx.stroke();
      ctx.strokeStyle = 'rgba(120, 148, 142, 0.16)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - 122, 246); ctx.quadraticCurveTo(x, 118, x + 122, 246); ctx.stroke();
    }
    ctx.restore();
    cables(ctx, 120, 30, 640, 62, 4, 48, 'rgba(2, 6, 8, 0.9)', 801);
    cables(ctx, 980, 40, 1500, 56, 3, 62, 'rgba(2, 6, 8, 0.9)', 802);

    /* ---------------- far tiled wall ---------------- */
    ctx.fillStyle = lg(ctx, 0, 246, 0, WY + 4, [[0, '#31494a'], [0.35, '#48625f'], [0.72, '#3e5856'], [1, '#1e3231']]);
    ctx.fillRect(0, 246, W, WY - 246 + 6);
    /* tile grid */
    ctx.save();
    ctx.strokeStyle = 'rgba(14, 28, 28, 0.5)'; ctx.lineWidth = 2;
    for (let x = 0; x <= W; x += 34) { ctx.beginPath(); ctx.moveTo(x, 248); ctx.lineTo(x, WY + 4); ctx.stroke(); }
    for (let y = 256; y < WY + 4; y += 34) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    /* rust stripe */
    ctx.fillStyle = 'rgba(126, 54, 34, 0.78)'; ctx.fillRect(0, 398, W, 34);
    ctx.fillStyle = 'rgba(2, 8, 9, 0.5)'; ctx.fillRect(0, 432, W, 6);
    ctx.fillStyle = 'rgba(210, 224, 208, 0.2)'; ctx.fillRect(0, 396, W, 4);
    /* individual tile tone variation */
    const r = rng(803);
    for (let i = 0; i < 260; i++) {
      const tx = Math.floor(r() * 47) * 34 + 1, ty = 256 + Math.floor(r() * 11) * 34 + 1;
      ctx.fillStyle = r() < 0.5 ? 'rgba(10, 24, 24, ' + (0.06 + r() * 0.16) + ')' : 'rgba(190, 210, 198, ' + (0.03 + r() * 0.08) + ')';
      ctx.fillRect(tx, ty, 32, 32);
    }
    ctx.restore();
    grunge(ctx, 0, 246, W, WY - 246, { seed: 804, alpha: 0.62, cell: 34, cellY: 34, dark: [4, 12, 13], light: [140, 166, 156], lo: 0.4, hi: 0.66 });
    streaks(ctx, 0, 246, W, WY - 246, { seed: 805, alpha: 0.5, c: [4, 10, 11], cell: 2.6, cellY: 50, th: 0.5 });
    /* grime creeping up from the waterline */
    ctx.fillStyle = lg(ctx, 0, 540, 0, WY, [[0, 'rgba(4, 14, 14, 0)'], [1, 'rgba(4, 14, 14, 0.62)']]);
    ctx.fillRect(0, 540, W, WY - 540);

    /* ---------------- tunnel mouth ---------------- */
    (function tunnel() {
      const cx = 560, R = 178, spring = 472, base = WY + 4;
      const arch = function (cx2, R2, spring2, base2, fill) {
        ctx.beginPath();
        ctx.moveTo(cx2 - R2, base2); ctx.lineTo(cx2 - R2, spring2);
        ctx.arc(cx2, spring2, R2, Math.PI, 0, false);
        ctx.lineTo(cx2 + R2, base2); ctx.closePath();
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      };
      /* outer trim ring */
      arch(cx, R + 20, spring, base, null); ctx.strokeStyle = 'rgba(150, 176, 164, 0.3)'; ctx.lineWidth = 7; ctx.stroke();
      arch(cx, R + 8, spring, base, '#050b0c');
      /* receding rings */
      for (let i = 1; i <= 6; i++) {
        const k = i / 6, R2 = R * (1 - 0.58 * k), cx2 = cx + 34 * k, spring2 = spring + 20 * k, base2 = base - 2 * k;
        arch(cx2, R2, spring2, base2, null);
        ctx.strokeStyle = 'rgba(90, 118, 110, ' + (0.3 - k * 0.2) + ')'; ctx.lineWidth = 3 - k * 1.6; ctx.stroke();
      }
      arch(cx + 22, R * 0.42, spring + 14, base, '#010404');
      /* warm work-lamp deep in the tunnel */
      glow(ctx, 618, 548, 150, [255, 150, 74], 0.34);
      glow(ctx, 618, 548, 42, [255, 190, 110], 0.6);
      disc(ctx, 618, 548, 5, '#fff0cc');
      soft(ctx, 618, 560, 34, 22, [255, 150, 80], 0.34);
      /* one more cold pinprick further in: the train that is not there */
      glow(ctx, 604, 566, 16, [170, 214, 236], 0.5); disc(ctx, 604, 566, 2.2, '#e6f4fa');
      glow(ctx, 612, 566, 16, [170, 214, 236], 0.5); disc(ctx, 612, 566, 2.2, '#e6f4fa');
      /* two short rail stubs at the mouth */
      ctx.strokeStyle = 'rgba(150, 168, 156, 0.42)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(500, base - 2); ctx.lineTo(470, WY + 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(624, base - 2); ctx.lineTo(652, WY + 2); ctx.stroke();
      /* warning sign above the arch */
      rect(ctx, 520, 268, 82, 26, '#0a1416'); ctx.strokeStyle = 'rgba(190, 170, 110, 0.4)'; ctx.lineWidth = 2.4; ctx.strokeRect(520, 268, 82, 26);
      for (let i = 0; i < 3; i++) rect(ctx, 530 + i * 24, 276, 16, 10, 'rgba(190, 172, 112, 0.42)');
      /* drip stains from the arch */
      streaks(ctx, 348, 470, 30, 190, { seed: 811, alpha: 0.5, c: [3, 9, 10], cell: 1.6, cellY: 40, th: 0.4 });
      streaks(ctx, 742, 470, 36, 190, { seed: 812, alpha: 0.5, c: [3, 9, 10], cell: 1.6, cellY: 40, th: 0.4 });
    })();

    /* ---------------- wall dressing: posters, sign, peeling ---------------- */
    for (const p of [[150, 300, 120, 150, 821], [1050, 290, 132, 164, 822], [1256, 304, 110, 140, 823]]) {
      const x = p[0], y = p[1], w = p[2], h = p[3];
      rect(ctx, x - 5, y - 5, w + 10, h + 10, '#0c1618');
      ctx.strokeStyle = 'rgba(160, 184, 172, 0.24)'; ctx.lineWidth = 2.4; ctx.strokeRect(x - 5, y - 5, w + 10, h + 10);
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      rect(ctx, x, y, w, h, lg(ctx, 0, y, 0, y + h, [[0, '#3a5a54'], [0.55, '#6b7d6a'], [1, '#2a3f3c']]));
      /* torn abstract poster shapes */
      poly2(ctx, [[x + w * 0.12, y + h * 0.5], [x + w * 0.52, y + h * 0.2], [x + w * 0.72, y + h * 0.46], [x + w * 0.4, y + h * 0.66]], 'rgba(190, 120, 70, 0.5)');
      poly2(ctx, [[x + w * 0.4, y + h * 0.7], [x + w * 0.86, y + h * 0.52], [x + w * 0.82, y + h * 0.88], [x + w * 0.5, y + h * 0.94]], 'rgba(30, 62, 62, 0.65)');
      /* torn hole: exposed backing board, not a black void */
      peel(ctx, x + w * 0.72, y + h * 0.2, w * 0.42, h * 0.36, p[4], 'rgba(104, 116, 100, 0.55)', 'rgba(200, 210, 190, 0.3)');
      grunge(ctx, x, y, w, h, { seed: p[4] + 1, alpha: 0.5, cell: 16, dark: [10, 18, 18], light: [210, 214, 190] });
      streaks(ctx, x, y, w, h, { seed: p[4] + 2, alpha: 0.4, c: [8, 14, 14], cell: 1.8, cellY: 30, th: 0.46 });
      ctx.restore();
      /* loose corner curling */
      poly2(ctx, [[x + w - 44, y + h - 6], [x + w - 2, y + h - 40], [x + w - 2, y + h + 2]], 'rgba(186, 196, 176, 0.5)');
    }
    /* station name board right of tunnel */
    rect(ctx, 780, 356, 216, 40, '#0a1416');
    ctx.strokeStyle = 'rgba(190, 206, 190, 0.34)'; ctx.lineWidth = 3; ctx.strokeRect(780, 356, 216, 40);
    for (let i = 0; i < 7; i++) rect(ctx, 798 + i * 26, 366, 15, 20, i === 3 ? 'rgba(206, 180, 120, 0.6)' : 'rgba(188, 202, 188, 0.42)');
    /* a small clock, dead, above */
    disc(ctx, 886, 316, 22, '#0b1517'); ctx.strokeStyle = 'rgba(190, 206, 190, 0.42)'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(886, 316, 22, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(190, 206, 190, 0.5)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(886, 316); ctx.lineTo(886, 300); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(886, 316); ctx.lineTo(897, 321); ctx.stroke();
    /* missing tiles: dark patches aligned to the grid, two on the left, one at far right */
    for (const tp of [[102, 460, 3, 2], [1360, 528, 2, 2], [34, 392, 1, 2]]) {
      for (let ci = 0; ci < tp[2]; ci++) for (let ri = 0; ri < tp[3]; ri++) {
        rect(ctx, tp[0] + ci * 34, tp[1] + ri * 34, 32, 32, 'rgba(7, 14, 16, 0.86)');
      }
      ctx.strokeStyle = 'rgba(160, 184, 172, 0.2)'; ctx.lineWidth = 2;
      ctx.strokeRect(tp[0] - 1, tp[1] - 1, tp[2] * 34, tp[3] * 34);
    }
    handprint(ctx, 230, 590, 15, 0.12, 'rgba(3, 8, 9, 0.6)', 1);
    handprint(ctx, 1232, 600, 13, -0.1, 'rgba(3, 8, 9, 0.5)', 1);
    scratches(ctx, 980, 546, 96, 0.24, 12, 4, 833, 'rgba(3, 8, 9, 0.55)', 2.4);

    /* ---------------- columns on the right platform ---------------- */
    (function columns() {
      const cols = [[930, 96, 300], [1090, 72, 314], [1213, 54, 324], [1300, 40, 332]];
      for (let k = cols.length - 1; k >= 0; k--) {
        const x = cols[k][0], w = cols[k][1], top = cols[k][2], bottom = WY + 2;
        ctx.fillStyle = lg(ctx, x - w / 2, 0, x + w / 2, 0, [[0, '#16292a'], [0.35, '#3c5a56'], [0.62, '#5e7a72'], [0.85, '#2c4644'], [1, '#0d1c1d']]);
        ctx.fillRect(x - w / 2, top, w, bottom - top);
        /* rust band */
        ctx.fillStyle = 'rgba(122, 58, 38, 0.8)'; ctx.fillRect(x - w / 2, top + (bottom - top) * 0.34, w, Math.max(8, w * 0.22));
        ctx.fillStyle = 'rgba(2, 8, 9, 0.5)'; ctx.fillRect(x - w / 2, top + (bottom - top) * 0.34 + Math.max(8, w * 0.22), w, 4);
        /* capital + base */
        ctx.fillStyle = '#0e1e20'; ctx.fillRect(x - w * 0.68, top - 6, w * 1.36, 18 + w * 0.14);
        ctx.fillStyle = 'rgba(170, 194, 180, 0.24)'; ctx.fillRect(x - w * 0.68, top - 6, w * 1.36, 3);
        ctx.fillStyle = '#0c1a1c'; ctx.fillRect(x - w * 0.66, bottom - 16 - w * 0.16, w * 1.32, w * 0.2 + 16);
        grunge(ctx, x - w / 2, top, w, bottom - top, { seed: 840 + k, alpha: 0.56, cell: 16, cellY: 28, dark: [4, 10, 11], light: [140, 166, 154] });
        streaks(ctx, x - w / 2, top, w, (bottom - top) * 0.8, { seed: 845 + k, alpha: 0.42, c: [4, 10, 11], cell: 1.6, cellY: 40, th: 0.5 });
      }
      /* sagging cables between columns */
      ctx.strokeStyle = 'rgba(3, 8, 9, 0.9)'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(978, 450); ctx.quadraticCurveTo(1034, 500, 1090, 452); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(1126, 470); ctx.quadraticCurveTo(1170, 512, 1213, 468); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(1240, 480); ctx.quadraticCurveTo(1272, 512, 1300, 478); ctx.stroke();
      /* hanging lamp from a cable, swinging low over the water */
      ctx.beginPath(); ctx.moveTo(1150, 250); ctx.quadraticCurveTo(1136, 330, 1108, 392); ctx.strokeStyle = 'rgba(3, 8, 9, 0.92)'; ctx.lineWidth = 3; ctx.stroke();
      poly2(ctx, [[1088, 388], [1128, 392], [1136, 418], [1080, 414]], '#122426');
      poly2(ctx, [[1088, 390], [1104, 391], [1100, 416], [1082, 414]], 'rgba(180, 200, 186, 0.3)');
      glow(ctx, 1108, 428, 190, [255, 168, 92], 0.3);
      glow(ctx, 1108, 424, 54, [255, 206, 138], 0.64);
      ell(ctx, 1108, 420, 16, 8, '#fff0ce');
    })();

    /* hanging fluorescent near top-right, dark */
    ctx.save(); ctx.translate(1420, 214); ctx.rotate(-0.08);
    ctx.fillStyle = '#0a1315'; ctx.fillRect(-108, -12, 216, 24);
    ctx.fillStyle = '#16282a'; ctx.fillRect(-96, -6, 192, 12);
    ctx.fillStyle = 'rgba(160, 184, 176, 0.14)'; ctx.fillRect(-96, -6, 192, 3);
    /* two hanger rods tying it to the vault */
    ctx.strokeStyle = 'rgba(3, 8, 9, 0.92)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-66, -12); ctx.lineTo(-60, -42); ctx.moveTo(66, -12); ctx.lineTo(60, -46); ctx.stroke();
    ctx.restore();

    /* ---------------- water ---------------- */
    waterMirror(ctx, { y: WY, h: H - WY, srcH: 340, amp: 4.2, freq: 0.105, blur: 3.4, dim: 0.78, sat: 1.05, base: 'rgba(4, 12, 13, 0.62)', seed: 851, phase: 0.9, band: 5 });
    /* darken + deepen with depth */
    ctx.fillStyle = lg(ctx, 0, WY, 0, H, [[0, 'rgba(4, 12, 13, 0.26)'], [0.5, 'rgba(3, 10, 11, 0.48)'], [1, 'rgba(2, 7, 8, 0.78)']]);
    ctx.fillRect(0, WY, W, H - WY);
    /* broken light columns */
    shimmer(ctx, { x: 610, y0: 672, y1: 980, w: 150, n: 64, c: [255, 160, 88], a: 0.34, seed: 852, fade: 0.34 });
    shimmer(ctx, { x: 1108, y0: 668, y1: 990, w: 170, n: 70, c: [255, 176, 100], a: 0.36, seed: 853, fade: 0.3 });
    shimmer(ctx, { x: 560, y0: 668, y1: 760, w: 300, n: 40, c: [170, 210, 200], a: 0.14, seed: 854, fade: 0.5 });
    /* ripple rings (a leak drips) */
    for (const rp of [[300, 780, 1], [1310, 728, 0.7]]) {
      ctx.save(); ctx.strokeStyle = 'rgba(190, 214, 204, 0.14)'; ctx.lineWidth = 1.4;
      for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.ellipse(rp[0], rp[1], i * 24 * rp[2], i * 6.4 * rp[2], 0, 0, TAU); ctx.stroke(); }
      ctx.restore();
    }
    /* shimmer drip line above the big ring */
    ctx.strokeStyle = 'rgba(190, 214, 204, 0.2)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(300, 300); ctx.lineTo(300, 640); ctx.stroke();
    /* scum + floating debris */
    grunge(ctx, 0, WY, W, H - WY, { seed: 855, alpha: 0.5, cell: 46, cellY: 16, dark: [3, 9, 10], light: [110, 142, 134], lo: 0.38, hi: 0.62 });
    ctx.save(); ctx.globalCompositeOperation = 'multiply';
    soft(ctx, 420, 760, 200, 24, [3, 10, 10], 0.5); soft(ctx, 1220, 840, 240, 28, [3, 10, 10], 0.5);
    ctx.restore();
    /* drift litter: a few flat sheets and a half-sunk suitcase, all sitting in the waterline */
    papers(ctx, 560, 716, 420, 150, 6, 856, 'rgba(92, 100, 90, 0.3)', 'rgba(2, 7, 8, 0.42)');
    ctx.save(); ctx.translate(1262, 904); ctx.rotate(0.1); ctx.scale(1, 0.82);
    soft(ctx, 14, 6, 52, 12, [1, 5, 6], 0.5);
    poly2(ctx, [[-44, -26], [32, -36], [42, -2], [-38, 6]], '#132528');
    poly2(ctx, [[-44, -26], [32, -36], [34, -30], [-44, -20]], 'rgba(150, 176, 166, 0.32)');
    ctx.save(); ctx.beginPath(); ctx.rect(-52, -2, 108, 22); ctx.clip();
    ctx.fillStyle = 'rgba(6, 17, 18, 0.88)'; ctx.fillRect(-52, -8, 108, 22);
    ctx.restore();
    ctx.strokeStyle = 'rgba(140, 164, 154, 0.46)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(44, -24); ctx.quadraticCurveTo(62, -20, 58, -6); ctx.stroke();
    ctx.restore();
    /* waterline glint where the case sits */
    ctx.strokeStyle = 'rgba(170, 198, 190, 0.2)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(1262, 900, 54, 8, 0.1, 0, Math.PI); ctx.stroke();
    /* low mist on the waterline */
    ctx.fillStyle = lg(ctx, 0, WY - 22, 0, WY + 56, [[0, 'rgba(150, 178, 168, 0)'], [0.45, 'rgba(140, 170, 160, 0.14)'], [1, 'rgba(60, 90, 86, 0)']]);
    ctx.fillRect(0, WY - 22, W, 78);

    /* ---------------- light wraps ---------------- */
    beam(ctx, { x0: 1108, y0: 426, x1: 1080, y1: 830, w0: 26, w1: 175, c: [255, 176, 100], a: 0.2, midA: 0.3, blur: 16 });
    soft(ctx, 1108, 900, 220, 60, [255, 176, 100], 0.12);
    soft(ctx, 618, 900, 160, 46, [255, 156, 84], 0.1);
    soft(ctx, 610, 560, 160, 100, [255, 156, 84], 0.1);
    motes(ctx, { n: 70, x: 960, y: 440, w: 300, h: 420, c: [255, 214, 160], a: 0.34, seed: 861, rMin: 0.8, rMax: 2.8 });
    motes(ctx, { n: 40, x: 520, y: 480, w: 220, h: 360, c: [255, 206, 150], a: 0.26, seed: 862, rMin: 0.7, rMax: 2.2 });
  }

  /* ================================== MOTEL ================================ */
  /* Roadside motel at last light: half-lit neon, wet lot, drained pool, one room left on. */
  function motel(ctx) {
    const SKY = 560, GY = 640;
    ctx.fillStyle = '#05080f'; ctx.fillRect(0, 0, W, H);

    /* ---------------- dusk sky ---------------- */
    ctx.fillStyle = lg(ctx, 0, 0, 0, SKY, [[0, '#070d1c'], [0.3, '#0e1a30'], [0.55, '#1b2c44'], [0.74, '#33435a'], [0.88, '#6a5660'], [0.96, '#b0714e'], [1, '#7a4a38']]);
    ctx.fillRect(0, 0, W, SKY);
    stars(ctx, 110, 300, 901, 0.7);
    /* thin moon behind haze, upper right */
    glow(ctx, 1310, 150, 150, [180, 196, 220], 0.2);
    disc(ctx, 1310, 150, 24, 'rgba(214, 220, 230, 0.86)');
    disc(ctx, 1319, 144, 20, 'rgba(20, 32, 52, 0.9)');
    /* cloud decks: dark high layer, lit belly near horizon */
    cloudDeck(ctx, { rx: 0, ry: 0, rw: W, rh: 400, res: 3, seed: 902, cell: 120, cellY: 40, oct: 5, warp: 0.8, th: 0.48, soft: 0.24, dark: [7, 12, 24], mid: [22, 34, 52], light: [84, 96, 118], aMax: 0.78, gradA: [1, 0.5] });
    cloudDeck(ctx, { rx: 0, ry: 300, rw: W, rh: 250, res: 3, seed: 903, cell: 90, cellY: 30, oct: 5, warp: 0.7, th: 0.5, soft: 0.16, dark: [62, 46, 54], light: [226, 132, 84], aMax: 0.5, gradA: [0.3, 1], comp: 'screen' });
    /* far ridge */
    poly2(ctx, [[0, 544], [180, 520], [420, 536], [640, 514], [920, 530], [1240, 508], [1600, 526], [1600, 600], [0, 600]], lg(ctx, 0, 510, 0, 600, [[0, '#141f31'], [1, '#0c1320']]));
    const rr0 = rng(904);
    for (let i = 0; i < 26; i++) { const hx = 60 + rr0() * 1480, hy = 536 + rr0() * 16; disc(ctx, hx, hy, 1.2, 'rgba(255, 196, 132, ' + (0.35 + rr0() * 0.4) + ')'); }

    /* ---------------- main block ---------------- */
    const BX0 = 0, BX1 = 1150, BT = 300, BB = GY;
    rect(ctx, BX0, 284, BX1, 18, '#232c40');                              /* roof slab */
    ctx.fillStyle = 'rgba(190, 204, 226, 0.26)'; ctx.fillRect(BX0, 284, BX1, 3);
    ctx.fillStyle = lg(ctx, 0, BT, 0, BB, [[0, '#2a334c'], [0.4, '#232c42'], [0.75, '#18202f'], [1, '#0e1420']]);
    ctx.fillRect(BX0, BT, BX1, BB - BT);
    /* balcony slab + band */
    rect(ctx, 0, 452, BX1, 18, '#1a2234');
    ctx.fillStyle = 'rgba(196, 210, 230, 0.3)'; ctx.fillRect(0, 452, BX1, 3);
    ctx.fillStyle = 'rgba(4, 8, 14, 0.55)'; ctx.fillRect(0, 468, BX1, 5);
    /* dark shadow under balcony on ground floor wall */
    ctx.fillStyle = lg(ctx, 0, 474, 0, 560, [[0, 'rgba(3, 6, 12, 0.72)'], [1, 'rgba(3, 6, 12, 0)']]);
    ctx.fillRect(0, 474, BX1, 96);

    /* room grid: doors + windows + ac sleeves */
    const doorsC = ['#222e3a', '#2c2a34', '#25302e', '#34282a', '#22303c', '#2a2e3c'];
    for (let fl = 0; fl < 2; fl++) {
      const top = fl === 0 ? 348 : 506;
      for (let i = 0; i < 8; i++) {
        const dx = 40 + i * 138, dw = 54, dh = 92;
        /* door */
        rect(ctx, dx, top, dw, dh, doorsC[(i + fl * 2) % 6]);
        ctx.strokeStyle = 'rgba(170, 186, 208, 0.2)'; ctx.lineWidth = 2.4; ctx.strokeRect(dx + 1, top + 1, dw - 2, dh - 2);
        ctx.fillStyle = 'rgba(3, 6, 10, 0.5)'; ctx.fillRect(dx + 3, top + 3, dw - 6, 4);
        disc(ctx, dx + dw - 10, top + dh * 0.52, 3, 'rgba(206, 188, 132, 0.72)');
        /* number plate */
        rect(ctx, dx + dw / 2 - 9, top - 11, 18, 9, 'rgba(12, 18, 26, 0.9)');
        /* window */
        const wx = dx + dw + 12, ww = 62, wy = top + 14, wh = 46;
        const lit = (fl === 0 && i === 4), curtain = (fl === 1 && i === 2);
        rect(ctx, wx, wy, ww, wh, lit ? 'rgba(186, 212, 236, 0.9)' : (curtain ? 'rgba(64, 78, 96, 0.5)' : 'rgba(10, 18, 30, 0.92)'));
        if (lit) {
          /* static snow glow, blinds slats, curtain half drawn */
          ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip();
          const rs = rng(910 + i);
          for (let k = 0; k < 24; k++) rect(ctx, wx + rs() * ww, wy + rs() * wh, 8 + rs() * 14, 2.4, 'rgba(255,255,255,' + (0.1 + rs() * 0.3) + ')');
          rect(ctx, wx, wy, 18, wh, 'rgba(36, 40, 52, 0.85)');
          for (let k = 0; k < 6; k++) rect(ctx, wx, wy + k * 8, ww, 2, 'rgba(8, 12, 20, 0.55)');
          ctx.restore();
          glow(ctx, wx + ww / 2, wy + wh / 2, 110, [150, 190, 230], 0.3);
        } else if (curtain) {
          ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip();
          for (let k = 0; k < 5; k++) { const cxx = wx + 6 + k * 12; poly2(ctx, [[cxx, wy], [cxx + 9, wy], [cxx + 7, wy + wh], [cxx - 2, wy + wh]], 'rgba(92, 108, 122, 0.36)'); }
          ctx.restore();
        }
        ctx.strokeStyle = 'rgba(180, 198, 220, 0.26)'; ctx.lineWidth = 2.6; ctx.strokeRect(wx, wy, ww, wh);
        ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.stroke();
        /* PTAC sleeve under window */
        rect(ctx, wx + 6, wy + wh + 4, ww - 12, 16, '#141c2a');
        ctx.strokeStyle = 'rgba(150, 170, 196, 0.2)'; ctx.lineWidth = 1.6;
        for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(wx + 10, wy + wh + 7 + k * 3.4); ctx.lineTo(wx + ww - 10, wy + wh + 7 + k * 3.4); ctx.stroke(); }
        /* rust weeps under the AC */
        streaks(ctx, wx + 6, wy + wh + 20, ww - 12, 30, { seed: 915 + i + fl * 9, alpha: 0.4, c: [10, 12, 18], cell: 1.4, cellY: 24, th: 0.46 });
      }
    }
    /* door 14 ajar on the upper floor (the room that never checked out) */
    (function ajar() {
      const dx = 40 + 4 * 138, top = 348;
      rect(ctx, dx + 2, top + 2, 22, 90, '#030508');
      glow(ctx, dx + 12, top + 44, 60, [150, 190, 230], 0.22);
      poly2(ctx, [[dx + 24, top + 2], [dx + 54, top + 6], [dx + 54, top + 90], [dx + 24, top + 92]], 'rgba(40, 48, 64, 0.9)');
    })();
    /* stair at the right end of the balcony */
    (function stair() {
      const x0 = 1104, y0 = 470, x1 = 1020, y1 = 640;
      ctx.strokeStyle = '#1b2334'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0 + 20, y0); ctx.lineTo(x1 + 20, y1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x0 + 44, y0); ctx.lineTo(x1 + 44, y1); ctx.stroke();
      ctx.strokeStyle = 'rgba(170, 188, 212, 0.28)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x0 + 16, y0); ctx.lineTo(x1 + 16, y1); ctx.stroke();
      ctx.strokeStyle = 'rgba(10, 16, 26, 0.8)'; ctx.lineWidth = 2.4;
      for (let k = 1; k < 12; k++) { const t = k / 12, px = lerp(x0 + 20, x1 + 20, t), py = lerp(y0, y1, t); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 26, py); ctx.stroke(); }
      /* stair rail */
      ctx.strokeStyle = 'rgba(170, 188, 212, 0.34)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x0 + 22, y0 - 40); ctx.lineTo(x1 + 22, y1 - 40); ctx.stroke();
    })();
    /* the guest on the walkway, between door 13 and 14: drawn before the
       railing and with feet on the slab top (452) so the rail crosses in front */
    figure(ctx, 676, 452, 104, 'rgba(2, 4, 8, 0.96)', [196, 226, 232], 0.34);
    /* balcony railing: top rail + balusters */
    ctx.strokeStyle = '#0e1626'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 392); ctx.lineTo(1100, 392); ctx.stroke();
    ctx.strokeStyle = 'rgba(188, 204, 226, 0.36)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(0, 390.5); ctx.lineTo(1100, 390.5); ctx.stroke();
    ctx.strokeStyle = 'rgba(8, 14, 24, 0.9)'; ctx.lineWidth = 2.2;
    for (let x = 8; x < 1100; x += 21) { ctx.beginPath(); ctx.moveTo(x, 392); ctx.lineTo(x, 452); ctx.stroke(); }
    for (let x = 4; x < 1100; x += 126) { ctx.strokeStyle = 'rgba(10, 16, 26, 0.95)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, 386); ctx.lineTo(x, 452); ctx.stroke(); ctx.strokeStyle = 'rgba(8, 14, 24, 0.9)'; ctx.lineWidth = 2.2; }

    /* ---------------- right wing, receding ---------------- */
    (function wing() {
      const uAt = function (u) { return { x: lerp(1150, 1600, u), top: lerp(300, 372, u), mid: lerp(470, 468, u), bot: lerp(640, 566, u) }; };
      const a = uAt(0), b = uAt(1);
      poly2(ctx, [[a.x, a.top], [b.x, b.top], [b.x, b.bot], [a.x, a.bot]], lg(ctx, 1150, 0, 1600, 0, [[0, '#222b42'], [0.6, '#1b2336'], [1, '#131a29']]));
      /* balcony band */
      poly2(ctx, [[a.x, a.mid], [b.x, b.mid], [b.x, b.mid + 12], [a.x, a.mid + 14]], '#1a2234');
      poly2(ctx, [[a.x, a.mid], [b.x, b.mid], [b.x, b.mid + 3], [a.x, a.mid + 3]], 'rgba(196, 210, 230, 0.28)');
      /* railing along the walkway */
      poly2(ctx, [[a.x, lerp(a.top, a.mid, 0.52)], [b.x, lerp(b.top, b.mid, 0.52)], [b.x, lerp(b.top, b.mid, 0.52) + 3], [a.x, lerp(a.top, a.mid, 0.52) + 3]], 'rgba(12, 18, 30, 0.9)');
      /* doors + windows placed in wall space */
      for (const u of [0.16, 0.42, 0.68]) {
        const p = uAt(u), q = uAt(u + 0.1);
        const tY = lerp(p.top, p.mid, 0.24), bY = p.mid - 4;
        poly2(ctx, [[p.x, tY], [lerp(p.x, q.x, 0.52), lerp(tY, lerp(q.top, q.mid, 0.24), 0.52)], [lerp(p.x, q.x, 0.52), lerp(bY, q.mid - 4, 0.52)], [p.x, bY]], '#202a38');
        ctx.strokeStyle = 'rgba(176, 192, 214, 0.2)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(p.x, tY); ctx.lineTo(p.x, bY); ctx.stroke();
        /* lower floor door */
        const gT = lerp(p.mid, p.bot, 0.2), gB = p.bot - 3;
        poly2(ctx, [[p.x, gT], [lerp(p.x, q.x, 0.5), lerp(gT, lerp(q.mid, q.bot, 0.2), 0.5)], [lerp(p.x, q.x, 0.5), lerp(gB, q.bot - 3, 0.5)], [p.x, gB]], '#182130');
      }
      /* ground wedge so the receding wing base meets the lot, no gap under it */
      poly2(ctx, [[a.x, a.bot], [b.x, b.bot], [b.x, GY + 2], [a.x, GY + 2]], lg(ctx, 1150, 566, 1600, 640, [[0, '#111927'], [0.5, '#0d1420'], [1, '#080d16']]));
      grunge(ctx, 1150, 300, 450, 340, { seed: 921, alpha: 0.52, cell: 26, cellY: 40, dark: [4, 8, 14], light: [106, 124, 148] });
      streaks(ctx, 1150, 300, 450, 330, { seed: 922, alpha: 0.46, c: [4, 8, 14], cell: 2.2, cellY: 60, th: 0.5 });
    })();

    /* ---------------- wall grime, pipes, fixes on the main block ---------------- */
    grunge(ctx, 0, 300, 1150, 340, { seed: 931, alpha: 0.56, cell: 30, cellY: 44, dark: [4, 8, 14], light: [116, 132, 154], lo: 0.4, hi: 0.64 });
    streaks(ctx, 0, 300, 1150, 340, { seed: 932, alpha: 0.5, c: [4, 8, 14], cell: 2.4, cellY: 70, th: 0.5 });
    /* plaster peels sit on the wall band above the upper doors (302..336),
       clear of the doors, windows and number plates */
    peel(ctx, 908, 319, 78, 26, 933, 'rgba(8, 12, 20, 0.9)', 'rgba(170, 188, 210, 0.28)');
    peel(ctx, 380, 319, 70, 26, 934, 'rgba(8, 12, 20, 0.88)', 'rgba(170, 188, 210, 0.26)');
    handprint(ctx, 1104, 560, 11, 0.08, 'rgba(3, 6, 10, 0.62)', 1);
    scratches(ctx, 996, 560, 80, 1.4, 10, 4, 935, 'rgba(3, 6, 10, 0.55)', 2);
    /* drainpipes */
    for (const px of [300, 872, 1142]) {
      ctx.fillStyle = '#0e1622'; ctx.fillRect(px - 4, 302, 8, 336);
      ctx.fillStyle = 'rgba(160, 178, 202, 0.22)'; ctx.fillRect(px - 4, 302, 2, 336);
    }
    /* office: glass door + window, one dead sign band, striped awning */
    (function office() {
      rect(ctx, 26, 486, 210, 38, '#121a28');
      ctx.strokeStyle = 'rgba(190, 204, 224, 0.24)'; ctx.lineWidth = 2.4; ctx.strokeRect(26, 486, 210, 38);
      for (let i = 0; i < 5; i++) rect(ctx, 42 + i * 38, 496, 24, 16, i === 2 ? 'rgba(214, 196, 140, 0.5)' : 'rgba(26, 36, 48, 0.9)');
      /* awning */
      for (let i = 0; i < 14; i++) poly2(ctx, [[20 + i * 16, 530], [36 + i * 16, 530], [40 + i * 16, 560], [24 + i * 16, 560]], i % 2 ? '#5a2a2c' : '#8e8674');
      ctx.fillStyle = 'rgba(3, 6, 10, 0.6)'; ctx.fillRect(24, 560, 214, 6);
      /* window with one dim warm lamp inside */
      rect(ctx, 46, 578, 94, 46, lg(ctx, 0, 578, 0, 624, [[0, 'rgba(120, 86, 48, 0.62)'], [1, 'rgba(42, 30, 18, 0.8)']]));
      ctx.strokeStyle = 'rgba(190, 204, 224, 0.26)'; ctx.lineWidth = 2.4; ctx.strokeRect(46, 578, 94, 46);
      /* glass door */
      rect(ctx, 166, 574, 52, 62, 'rgba(16, 26, 38, 0.94)');
      ctx.strokeStyle = 'rgba(190, 204, 224, 0.26)'; ctx.lineWidth = 2.4; ctx.strokeRect(166, 574, 52, 62);
      soft(ctx, 92, 600, 70, 40, [255, 168, 96], 0.14);
    })();

    /* ---------------- roof sign: MOTEL, half alive ---------------- */
    (function sign() {
      const sx = 356, sy = 176, sw = 428, sh = 84;
      /* frame posts */
      ctx.strokeStyle = '#0d1420'; ctx.lineWidth = 6;
      for (const px of [396, 560, 728]) { ctx.beginPath(); ctx.moveTo(px, sy + sh); ctx.lineTo(px, 300); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(404, 300); ctx.lineTo(548, sy + sh); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(720, 300); ctx.lineTo(576, sy + sh); ctx.stroke();
      /* board */
      rect(ctx, sx, sy, sw, sh, '#080e18');
      ctx.strokeStyle = 'rgba(150, 170, 196, 0.34)'; ctx.lineWidth = 3; ctx.strokeRect(sx, sy, sw, sh);
      ctx.strokeStyle = 'rgba(150, 170, 196, 0.14)'; ctx.lineWidth = 2; ctx.strokeRect(sx + 8, sy + 8, sw - 16, sh - 16);
      /* neon letters, custom stroke glyphs in 52 x 56 boxes */
      const L = {
        M: [[[6, 52], [6, 8], [26, 34], [46, 8], [46, 52]]],
        O: [[[26, 6], [12, 10], [6, 28], [12, 48], [26, 52], [40, 48], [46, 28], [40, 10], [26, 6]]],
        T: [[[2, 8], [50, 8]], [[26, 8], [26, 52]]],
        E: [[[46, 8], [8, 8], [8, 52], [46, 52]], [[8, 30], [38, 30]]],
        L: [[[8, 8], [8, 52], [46, 52]]]
      };
      const word = 'MOTEL', lit = [1, 1, 0.34, 0.08, 0.08];
      for (let i = 0; i < 5; i++) {
        const gx = sx + 44 + i * 72, gy = sy + 16;
        for (const path of L[word[i]]) {
          ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          /* dark tube always visible */
          ctx.strokeStyle = 'rgba(58, 72, 92, 0.75)'; ctx.lineWidth = 8;
          ctx.beginPath(); ctx.moveTo(gx + path[0][0], gy + path[0][1]);
          for (let j = 1; j < path.length; j++) ctx.lineTo(gx + path[j][0], gy + path[j][1]);
          ctx.stroke();
          const k = lit[i];
          if (k > 0.1) {
            const col = i === 2 ? [255, 178, 96] : [255, 74, 96];
            ctx.strokeStyle = rgb(col, k); ctx.lineWidth = 6;
            ctx.beginPath(); ctx.moveTo(gx + path[0][0], gy + path[0][1]);
            for (let j = 1; j < path.length; j++) ctx.lineTo(gx + path[j][0], gy + path[j][1]);
            ctx.stroke();
            ctx.strokeStyle = rgba(255, 236, 230, k * 0.85); ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(gx + path[0][0], gy + path[0][1]);
            for (let j = 1; j < path.length; j++) ctx.lineTo(gx + path[j][0], gy + path[j][1]);
            ctx.stroke();
          }
          ctx.restore();
        }
        if (lit[i] > 0.3) {
          const col = i === 2 ? [255, 170, 92] : [255, 70, 92];
          glow(ctx, gx + 26, gy + 30, 96, col, 0.34 * lit[i]);
          glow(ctx, gx + 26, gy + 30, 34, col, 0.5 * lit[i]);
        }
      }
      soft(ctx, 560, 232, 330, 110, [255, 86, 104], 0.12);
    })();
    /* road sign on a tall pole, right of the lot */
    (function poleSign() {
      ctx.fillStyle = '#0c1320'; ctx.fillRect(1338, 260, 10, 400);
      ctx.fillStyle = 'rgba(170, 188, 212, 0.24)'; ctx.fillRect(1338, 260, 3, 400);
      /* arrow-shaped board */
      poly2(ctx, [[1286, 220], [1400, 220], [1420, 252], [1400, 284], [1286, 284], [1306, 252]], '#0a111c');
      poly2(ctx, [[1286, 220], [1400, 220], [1420, 252], [1400, 284], [1286, 284], [1306, 252]], 'rgba(8, 14, 24, 0.2)', 'rgba(170, 188, 212, 0.34)', 3);
      /* three dead bulb lines, one alive red */
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 6; c++) {
          const bx = 1312 + c * 17, by = 234 + r * 15;
          if (r === 0 && c === 4) { glow(ctx, bx, by, 30, [255, 80, 80], 0.6); disc(ctx, bx, by, 3.4, '#ffd2c2'); }
          else disc(ctx, bx, by, 3, 'rgba(44, 56, 72, 0.9)');
        }
      }
      /* small star on top, broken: only half glows */
      glow(ctx, 1344, 210, 22, [255, 190, 110], 0.34); disc(ctx, 1344, 210, 3, '#ffe4b8');
    })();

    /* ---------------- lot ground ---------------- */
    ctx.fillStyle = lg(ctx, 0, GY, 0, H, [[0, '#1d2536'], [0.4, '#161d2c'], [0.8, '#0d1320'], [1, '#080c15']]);
    ctx.fillRect(0, GY, W, H - GY);
    grunge(ctx, 0, GY, W, H - GY, { seed: 941, alpha: 0.56, cell: 40, cellY: 18, dark: [4, 8, 14], light: [112, 128, 150], lo: 0.38, hi: 0.62 });
    /* parking bay lines in perspective */
    ctx.strokeStyle = 'rgba(176, 184, 190, 0.24)'; ctx.lineWidth = 5;
    for (const xb of [96, 372, 648, 924, 1200, 1476]) {
      ctx.beginPath(); ctx.moveTo(lerp(800, xb, 0.38), 662); ctx.lineTo(xb, 768); ctx.stroke();
    }
    /* crumbly wall base shadow along the motel */
    ctx.fillStyle = lg(ctx, 0, GY - 12, 0, GY + 26, [[0, 'rgba(2, 5, 10, 0.72)'], [1, 'rgba(2, 5, 10, 0)']]);
    ctx.fillRect(0, GY - 12, W, 38);

    /* ---------------- drained pool ---------------- */
    (function pool() {
      /* concrete apron */
      poly2(ctx, [[458, 686], [1224, 686], [1356, 1000], [314, 1000]], lg(ctx, 0, 686, 0, 1000, [[0, '#3c4556'], [0.5, '#2c3444'], [1, '#1b2230']]));
      /* apron grime + cracks ride inside the apron outline so nothing spills
         onto the lot, and both cracks sit on the visible rim, not under the basin */
      ctx.save();
      ctx.beginPath(); ctx.moveTo(458, 686); ctx.lineTo(1224, 686); ctx.lineTo(1356, 1000); ctx.lineTo(314, 1000); ctx.closePath(); ctx.clip();
      grunge(ctx, 310, 686, 1050, 314, { seed: 951, alpha: 0.5, cell: 34, cellY: 20, dark: [8, 12, 20], light: [150, 162, 180], lo: 0.4, hi: 0.64 });
      crack(ctx, 346, 948, 56, 21, 'rgba(4, 8, 14, 0.6)', 1.8);
      crack(ctx, 1250, 902, 130, 22, 'rgba(4, 8, 14, 0.55)', 1.8);
      ctx.restore();
      /* inner basin corners: FL/FR far edge, NL/NR near edge */
      const FLX = 496, FRX = 1198, FARY = 704, FLOOR = 734, NLX = 382, NRX = 1280;
      /* far inner wall: 30 px drop, tiled */
      rect(ctx, FLX, FARY, FRX - FLX, FLOOR - FARY, lg(ctx, 0, FARY, 0, FLOOR, [[0, '#1b3a44'], [1, '#0d2029']]));
      ctx.strokeStyle = 'rgba(3, 8, 12, 0.55)'; ctx.lineWidth = 2;
      for (let x = FLX + 20; x < FRX; x += 28) { ctx.beginPath(); ctx.moveTo(x, FARY); ctx.lineTo(x, FLOOR); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(FLX, FARY + 15); ctx.lineTo(FRX, FARY + 15); ctx.stroke();
      grunge(ctx, FLX, FARY, FRX - FLX, FLOOR - FARY, { seed: 952, alpha: 0.56, cell: 20, dark: [4, 10, 14], light: [110, 150, 156] });
      streaks(ctx, FLX, FARY, FRX - FLX, FLOOR - FARY, { seed: 953, alpha: 0.5, c: [4, 10, 14], cell: 2.4, cellY: 20, th: 0.44 });
      /* basin side walls: thin bands running from the far lip to the near lip */
      poly2(ctx, [[FLX, FLOOR], [FLX, FARY], [NLX, 1000], [NLX + 16, 1000]], 'rgba(22, 46, 56, 0.95)');
      poly2(ctx, [[FRX, FLOOR], [FRX, FARY], [NRX, 1000], [NRX - 16, 1000]], 'rgba(18, 40, 50, 0.95)');
      /* basin floor */
      poly2(ctx, [[FLX, FLOOR], [FRX, FLOOR], [NRX, 1000], [NLX, 1000]], lg(ctx, 0, FLOOR, 0, 1000, [[0, '#1a2a38'], [0.5, '#121e2a'], [1, '#0a121c']]));
      /* basin floor grid: tiles receding to a VP at (840, 610) */
      ctx.save();
      ctx.beginPath(); ctx.moveTo(FLX, FLOOR); ctx.lineTo(FRX, FLOOR); ctx.lineTo(NRX, 1000); ctx.lineTo(NLX, 1000); ctx.closePath(); ctx.clip();
      ctx.strokeStyle = 'rgba(3, 8, 12, 0.45)'; ctx.lineWidth = 2;
      for (const yb of [744, 760, 784, 818, 864, 926]) { ctx.beginPath(); ctx.moveTo(300, yb); ctx.lineTo(1320, yb); ctx.stroke(); }
      const gt = (FLOOR - 610) / (1000 - 610);
      for (const xb of [300, 420, 540, 660, 780, 900, 1020, 1140, 1260, 1380]) {
        ctx.beginPath(); ctx.moveTo(840 + (xb - 840) * gt, FLOOR); ctx.lineTo(xb, 1000); ctx.stroke();
      }
      /* shadowed seams where the side walls meet the floor */
      poly2(ctx, [[FLX + 2, FLOOR], [FLX + 30, FLOOR], [NLX + 38, 1000], [NLX + 16, 1000]], 'rgba(2, 6, 10, 0.42)');
      poly2(ctx, [[FRX - 2, FLOOR], [FRX - 30, FLOOR], [NRX - 38, 1000], [NRX - 16, 1000]], 'rgba(2, 6, 10, 0.42)');
      /* deep-end waterline stain + algae ring */
      ctx.strokeStyle = 'rgba(140, 156, 110, 0.34)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(FLX + 4, FLOOR + 4); ctx.lineTo(FRX - 4, FLOOR + 4); ctx.stroke();
      ctx.strokeStyle = 'rgba(140, 156, 110, 0.18)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(FLX + 2, FLOOR + 12); ctx.lineTo(FRX - 2, FLOOR + 12); ctx.stroke();
      ctx.restore();
      grunge(ctx, 382, 734, 900, 266, { seed: 954, alpha: 0.56, cell: 34, cellY: 20, dark: [4, 8, 12], light: [118, 138, 152], lo: 0.38, hi: 0.62 });
      /* cracks in the plaster floor */
      crack(ctx, 640, 760, 150, 31, 'rgba(3, 7, 11, 0.66)', 2);
      crack(ctx, 1010, 778, 170, 32, 'rgba(3, 7, 11, 0.6)', 1.9);
      crack(ctx, 760, 900, 190, 33, 'rgba(3, 7, 11, 0.6)', 2);
      /* shallow rain puddles + scum on the basin floor */
      for (const pd of [[700, 884, 120, 22, 956], [980, 830, 82, 14, 957], [560, 800, 60, 10, 958]]) {
        ell(ctx, pd[0], pd[1] + 4, pd[2] + 6, pd[3] + 3, 'rgba(2, 6, 10, 0.6)');
        ell(ctx, pd[0], pd[1], pd[2], pd[3], lg(ctx, pd[0] - pd[2], pd[1] - 20, pd[0] + pd[2], pd[1] + 20, [[0, 'rgba(66, 96, 116, 0.86)'], [0.5, 'rgba(36, 58, 78, 0.86)'], [1, 'rgba(18, 32, 46, 0.9)']]));
        ctx.strokeStyle = 'rgba(170, 180, 126, 0.4)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(pd[0], pd[1], pd[2], pd[3], 0, 2.9, 3.8); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(pd[0], pd[1], pd[2], pd[3], 0, 0.3, 0.9); ctx.stroke();
        /* neon glint on the water */
        shimmer(ctx, { x: pd[0] + 8, y0: pd[1] - pd[3] * 0.5, y1: pd[1] + pd[3] * 0.5, w: pd[2] * 0.9, n: 9, c: [255, 92, 110], a: 0.24, seed: pd[4], thick: 1.4 });
      }
      /* drain + hair clog + drag smear into it */
      disc(ctx, 852, 942, 20, '#060c12');
      ctx.strokeStyle = 'rgba(150, 166, 164, 0.3)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(852, 942, 20, 0, TAU); ctx.stroke();
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(852 + i * 6.4, 926); ctx.lineTo(852 + i * 6.4, 958); ctx.stroke(); }
      ctx.save(); ctx.globalCompositeOperation = 'multiply';
      for (let i = 0; i < 10; i++) { const t = i / 9; soft(ctx, 836 + t * 16, 752 + t * 184, 20 + t * 14, 10 + t * 6, [6, 12, 16], 0.42 - t * 0.16); }
      ctx.restore();
      /* ladder at the far wall + handprints */
      ctx.strokeStyle = '#9aa6a6'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (const lx of [706, 754]) { ctx.beginPath(); ctx.moveTo(lx, 698); ctx.lineTo(lx, 786); ctx.stroke(); }
      ctx.lineWidth = 4.4;
      for (const ly of [716, 740, 764]) { ctx.beginPath(); ctx.moveTo(706, ly); ctx.lineTo(754, ly); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(150, 170, 180, 0.5)'; ctx.lineWidth = 2;
      for (const lx of [708, 756]) { ctx.beginPath(); ctx.moveTo(lx, 698); ctx.lineTo(lx, 786); ctx.stroke(); }
      handprint(ctx, 724, 754, 7, 0.1, 'rgba(6, 12, 16, 0.66)', 1);
      handprint(ctx, 766, 776, 6.4, -0.12, 'rgba(6, 12, 16, 0.56)', 1);
      /* diving board stub, broken, pointing in from the right apron */
      poly2(ctx, [[1192, 690], [1286, 676], [1292, 690], [1198, 706]], '#4a5464');
      poly2(ctx, [[1192, 690], [1286, 676], [1288, 682], [1194, 696]], 'rgba(210, 218, 228, 0.3)');
      /* leaves and debris on the basin floor */
      papers(ctx, 560, 860, 320, 110, 5, 959, 'rgba(96, 104, 96, 0.34)', 'rgba(2, 6, 10, 0.4)');
      /* towel hung over the far-right corner lip */
      ctx.save(); ctx.translate(1188, 706);
      poly2(ctx, [[0, 0], [52, -4], [56, 44], [6, 50]], '#8c929a');
      poly2(ctx, [[0, 0], [52, -4], [53, 12], [1, 16]], '#6a3038');
      ell(ctx, 28, 38, 20, 8, 'rgba(30, 16, 18, 0.4)', 0.2);
      ctx.restore();
    })();

    /* broken lounger beside the pool apron */
    (function lounger() {
      ctx.save(); ctx.translate(318, 858); ctx.rotate(-0.1);
      soft(ctx, 6, 16, 70, 14, [2, 5, 10], 0.55);
      ctx.strokeStyle = '#161e2c'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-58, 6); ctx.lineTo(-40, -44); ctx.moveTo(-40, -44); ctx.lineTo(40, -46); ctx.lineTo(54, 10); ctx.stroke();
      poly2(ctx, [[-42, -46], [-4, -48], [-8, -10], [-46, -8]], '#2a3444');
      poly2(ctx, [[-4, -48], [42, -48], [38, -12], [-8, -10]], '#232c3a');
      ctx.strokeStyle = 'rgba(180, 196, 216, 0.26)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-42, -46); ctx.lineTo(-4, -48); ctx.lineTo(42, -48); ctx.stroke();
      /* torn strap */
      ctx.strokeStyle = 'rgba(140, 86, 66, 0.7)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(10, -46); ctx.quadraticCurveTo(26, -10, 16, 22); ctx.stroke();
      ctx.restore();
    })();

    /* ---------------- vending machine at the wing corner ---------------- */
    (function vending() {
      const x = 1238, y = 600, w = 92, h = 250;
      soft(ctx, x + w / 2, y + h + 8, 150, 26, [3, 8, 14], 0.6);
      glow(ctx, x + w / 2, y + h * 0.45, 270, [120, 190, 210], 0.24);
      ctx.fillStyle = lg(ctx, x, 0, x + w, 0, [[0, '#0f1a24'], [0.16, '#22404e'], [0.5, '#2c5462'], [0.86, '#182c36'], [1, '#0a141c']]);
      ctx.fillRect(x, y, w, h);
      /* lit front panel */
      rect(ctx, x + 10, y + 14, w - 20, h * 0.6, lg(ctx, 0, y + 14, 0, y + 14 + h * 0.6, [[0, '#cfe8e6'], [0.5, '#96c8cc'], [1, '#558a94']]));
      /* product rows */
      for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
        const bcx = x + 20 + c * 13.4, bcy = y + 30 + r * 26;
        rect(ctx, bcx, bcy, 8.4, 18, ['rgba(50,76,92,0.8)', 'rgba(120,74,60,0.8)', 'rgba(60,96,70,0.8)', 'rgba(140,132,96,0.8)'][(r + c) % 4]);
        ctx.fillStyle = 'rgba(240, 250, 250, 0.5)'; ctx.fillRect(bcx + 1, bcy + 1, 2, 16);
      }
      /* glass glare */
      poly2(ctx, [[x + 14, y + 14], [x + 34, y + 14], [x + 20, y + 14 + h * 0.6], [x + 10, y + 14 + h * 0.6]], 'rgba(232, 246, 244, 0.3)');
      /* coin panel + dispenser slot */
      rect(ctx, x + 60, y + h * 0.66, 22, 30, '#0c161e');
      disc(ctx, x + 71, y + h * 0.66 + 10, 4, 'rgba(206, 180, 120, 0.7)');
      rect(ctx, x + 16, y + h * 0.78, w - 32, 30, '#060c12');
      ctx.strokeStyle = 'rgba(160, 190, 196, 0.3)'; ctx.lineWidth = 2.2; ctx.strokeRect(x + 16, y + h * 0.78, w - 32, 30);
      /* top cap light strip */
      rect(ctx, x + 8, y + 4, w - 16, 6, 'rgba(170, 224, 226, 0.9)');
      glow(ctx, x + w / 2, y + 6, 60, [160, 220, 224], 0.4);
      /* light pool on the ground */
      soft(ctx, x + w / 2, y + h + 26, 130, 30, [120, 190, 206], 0.2);
      /* bug splatter on the lower panel + grime */
      scratches(ctx, x + 30, y + 210, 30, 1.3, 7, 3, 961, 'rgba(6, 12, 18, 0.6)', 1.6);
    })();

    /* ---------------- lamp posts + light pools ---------------- */
    function lamp(px, baseY, topY, dir) {
      ctx.fillStyle = '#0a111c'; ctx.fillRect(px - 4, topY, 8, baseY - topY);
      ctx.fillStyle = 'rgba(170, 188, 212, 0.22)'; ctx.fillRect(px - 4, topY, 2, baseY - topY);
      ctx.strokeStyle = '#0a111c'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px, topY); ctx.quadraticCurveTo(px + dir * 14, topY - 16, px + dir * 46, topY - 12); ctx.stroke();
      const hx = px + dir * 48, hy = topY - 8;
      poly2(ctx, [[hx - 16, hy - 4], [hx + 16, hy - 4], [hx + 11, hy + 8], [hx - 11, hy + 8]], '#101a26');
      ell(ctx, hx, hy + 9, 9, 4.4, '#ffe6bc');
      glow(ctx, hx, hy + 12, 150, [255, 176, 96], 0.5);
      glow(ctx, hx, hy + 12, 46, [255, 224, 176], 0.7);
      return [hx, hy + 12];
    }
    const l1 = lamp(226, GY, 330, 1);
    const l2 = lamp(1420, 600, 300, -1);
    beam(ctx, { x0: l1[0], y0: l1[1], x1: l1[0] + 30, y1: 830, w0: 18, w1: 190, c: [255, 178, 100], a: 0.2, midA: 0.3, blur: 15 });
    beam(ctx, { x0: l2[0], y0: l2[1], x1: l2[0] - 20, y1: 820, w0: 16, w1: 170, c: [255, 176, 98], a: 0.16, midA: 0.26, blur: 15 });
    /* pools on the lot */
    soft(ctx, l1[0] + 24, 748, 250, 66, [255, 168, 92], 0.2);
    soft(ctx, l2[0] - 20, 760, 220, 60, [255, 166, 92], 0.16);
    /* warm sodium wash spilling onto the motel wall near each lamp */
    soft(ctx, 240, 470, 280, 220, [255, 156, 86], 0.1);
    soft(ctx, 1380, 450, 240, 190, [255, 156, 86], 0.1);

    /* ---------------- cables + birds ---------------- */
    ctx.strokeStyle = 'rgba(4, 8, 14, 0.9)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(140, 300); ctx.quadraticCurveTo(220, 322, 300, 300); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(784, 220); ctx.quadraticCurveTo(1060, 320, 1338, 264); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1060, 330); ctx.quadraticCurveTo(1240, 356, 1420, 330); ctx.stroke();
    /* birds sit on the sag curve: wire y = 330 + 52t(1-t) at x = 1060 + 360t */
    for (const b of [[1090, 336], [1124, 339], [1160, 342]]) {
      ell(ctx, b[0], b[1] - 4, 5.4, 3.4, 'rgba(3, 6, 10, 0.95)');
      ell(ctx, b[0] + 4, b[1] - 7, 2.6, 2.4, 'rgba(3, 6, 10, 0.95)');
      poly2(ctx, [[b[0] - 5, b[1] - 3], [b[0] - 12, b[1] - 1], [b[0] - 5, b[1]], ], 'rgba(3, 6, 10, 0.95)');
    }
    /* dead scrub tree far left on the ridge line */
    (function tree() {
      ctx.save(); ctx.translate(64, 556);
      ctx.strokeStyle = 'rgba(4, 8, 14, 0.92)'; ctx.lineCap = 'round';
      ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(8, -60, -2, -118); ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-1, -86); ctx.quadraticCurveTo(-30, -110, -44, -140); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -104); ctx.quadraticCurveTo(26, -128, 46, -150); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-26, -110); ctx.quadraticCurveTo(-34, -136, -24, -156); ctx.stroke();
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-40, -134); ctx.quadraticCurveTo(-58, -140, -66, -158); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(40, -145); ctx.quadraticCurveTo(58, -150, 66, -166); ctx.stroke();
      ctx.restore();
    })();

    /* ---------------- puddles on the lot, catching neon + sodium ---------------- */
    (function puddles() {
      const set = [[176, 918, 208, 44], [1044, 796, 130, 24], [1436, 892, 168, 34], [742, 690, 96, 17]];
      for (let i = 0; i < set.length; i++) {
        const p = set[i];
        ell(ctx, p[0], p[1] + 5, p[2] + 8, p[3] + 4, 'rgba(2, 5, 10, 0.62)');
        ell(ctx, p[0], p[1], p[2], p[3], lg(ctx, 0, p[1] - 30, 0, p[1] + 30, [[0, 'rgba(40, 62, 88, 0.92)'], [0.5, 'rgba(22, 38, 58, 0.92)'], [1, 'rgba(10, 20, 34, 0.94)']]));
        ctx.strokeStyle = 'rgba(170, 188, 214, 0.26)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(p[0], p[1], p[2] - 2, p[3] - 1, 0, 3.3, 4.1); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(p[0], p[1], p[2] - 2, p[3] - 1, 0, 0.4, 1); ctx.stroke();
      }
      /* reflected lamp + neon columns */
      shimmer(ctx, { x: 200, y0: 890, y1: 946, w: 200, n: 26, c: [255, 176, 100], a: 0.34, seed: 971, thick: 2.6 });
      shimmer(ctx, { x: 150, y0: 942, y1: 958, w: 220, n: 18, c: [255, 84, 104], a: 0.3, seed: 972, thick: 2 });
      shimmer(ctx, { x: 1420, y0: 876, y1: 918, w: 190, n: 22, c: [255, 172, 98], a: 0.3, seed: 973, thick: 2.2 });
      shimmer(ctx, { x: 1044, y0: 786, y1: 810, w: 120, n: 12, c: [130, 196, 208], a: 0.22, seed: 974, thick: 1.6 });
    })();

    /* ---------------- trash, papers, leaves (grounded) ---------------- */
    papers(ctx, 380, 690, 620, 90, 5, 981, 'rgba(104, 110, 104, 0.34)', 'rgba(2, 5, 10, 0.42)');
    (function litter() {
      const r = rng(982);
      for (let i = 0; i < 46; i++) {
        const x = r() * W, y = 680 + Math.pow(r(), 0.8) * 300, s = 2.4 + r() * 4;
        ell(ctx, x, y, s, s * 0.4, r() < 0.5 ? 'rgba(70, 56, 30, 0.7)' : 'rgba(90, 48, 28, 0.62)', r() * TAU);
      }
    })();

    /* ---------------- moths + haze over the lot ---------------- */
    motes(ctx, { n: 60, x: 120, y: 360, w: 260, h: 300, c: [255, 214, 160], a: 0.3, seed: 991, rMin: 0.8, rMax: 2.6 });
    motes(ctx, { n: 46, x: 1300, y: 350, w: 240, h: 280, c: [255, 210, 156], a: 0.28, seed: 992, rMin: 0.8, rMax: 2.4 });
    motes(ctx, { n: 40, x: 1180, y: 640, w: 220, h: 200, c: [150, 214, 224], a: 0.24, seed: 993, rMin: 0.8, rMax: 2.4 });
    soft(ctx, 800, 650, 760, 70, [86, 96, 122], 0.1);
    /* low evening haze at the horizon */
    ctx.fillStyle = lg(ctx, 0, 470, 0, 620, [[0, 'rgba(120, 96, 104, 0)'], [0.6, 'rgba(110, 96, 110, 0.14)'], [1, 'rgba(60, 70, 96, 0)']]);
    ctx.fillRect(0, 470, W, 150);
  }

  /* ================================= QUARRY ================================ */
  /* Open-pit quarry at first light: stepped rock benches, fog pooled in the pit,
     a timbered tunnel mouth with a working lantern, rails running to the near lip. */
  function quarry(ctx) {
    const FLOOR = 846;
    ctx.fillStyle = '#05090e'; ctx.fillRect(0, 0, W, H);

    /* ---------------- cold dawn sky ---------------- */
    ctx.fillStyle = lg(ctx, 0, 0, 0, 380, [[0, '#060b16'], [0.34, '#101c2c'], [0.6, '#263749'], [0.8, '#4a5a68'], [0.93, '#808a90'], [1, '#9ea3a2']]);
    ctx.fillRect(0, 0, W, 380);
    stars(ctx, 64, 190, 1101, 0.55);
    glow(ctx, 1166, 112, 190, [178, 198, 220], 0.22);
    disc(ctx, 1166, 112, 24, 'rgba(212, 222, 232, 0.9)');
    disc(ctx, 1175, 106, 20, 'rgba(13, 23, 37, 0.88)');
    cloudDeck(ctx, { rx: 0, ry: 0, rw: W, rh: 250, res: 3, seed: 1102, cell: 112, cellY: 36, oct: 5, warp: 0.75, th: 0.5, soft: 0.24, dark: [8, 14, 24], mid: [26, 38, 52], light: [96, 106, 118], aMax: 0.76, gradA: [1, 0.45] });
    cloudDeck(ctx, { rx: 0, ry: 190, rw: W, rh: 170, res: 3, seed: 1103, cell: 84, cellY: 28, oct: 5, warp: 0.7, th: 0.52, soft: 0.16, dark: [48, 58, 70], light: [190, 196, 198], aMax: 0.4, gradA: [0.25, 1], comp: 'screen' });

    /* ---------------- distant rim silhouette ---------------- */
    const rim = [[360, 322], [460, 288], [556, 300], [650, 268], [742, 290], [838, 262], [930, 284], [1030, 252], [1128, 276], [1226, 244], [1320, 268], [1418, 240], [1512, 262], [1600, 250], [1600, 380], [360, 380]];
    poly2(ctx, rim, lg(ctx, 0, 240, 0, 380, [[0, '#152130'], [1, '#0c1420']]));
    stroke2(ctx, [[360, 322], [460, 288], [556, 300], [650, 268], [742, 290], [838, 262], [930, 284], [1030, 252], [1128, 276], [1226, 244], [1320, 268], [1418, 240], [1512, 262], [1600, 250]], 'rgba(176, 196, 212, 0.26)', 2.2);
    /* dead snags on the rim: three thin silhouettes */
    (function snags() {
      ctx.save(); ctx.strokeStyle = 'rgba(6, 10, 16, 0.95)'; ctx.lineCap = 'round';
      const st = [[1436, 252, 34], [1242, 268, 24], [1520, 258, 20]];
      for (const t of st) {
        const x = t[0], y = t[1], h = t[2];
        ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y - h); ctx.stroke();
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x - 1, y - h * 0.6); ctx.lineTo(x - 9, y - h * 0.84); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - 1, y - h * 0.72); ctx.lineTo(x + 7, y - h * 0.94); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - 2, y - h * 0.92); ctx.lineTo(x - 6, y - h * 1.08); ctx.stroke();
      }
      ctx.restore();
    })();

    /* ---------------- stepped benches: shadow face then lit ledge ---------------- */
    const BENCH = [
      { t: 322, b: 362 }, { t: 374, b: 428 }, { t: 442, b: 510 },
      { t: 526, b: 606 }, { t: 624, b: 716 }, { t: 734, b: FLOOR }
    ];
    for (let i = 0; i < BENCH.length; i++) {
      const b = BENCH[i];
      /* vertical rock face */
      ctx.fillStyle = lg(ctx, 0, b.t, 0, b.b, [[0, '#141b25'], [0.35, '#28313c'], [0.75, '#222a34'], [1, '#121821']]);
      ctx.fillRect(0, b.t, W, b.b - b.t);
      grunge(ctx, 0, b.t, W, b.b - b.t, { seed: 1110 + i, alpha: 0.56, cell: 34, cellY: 22, dark: [3, 6, 10], light: [128, 140, 152], lo: 0.4, hi: 0.64 });
      streaks(ctx, 0, b.t, W, b.b - b.t, { seed: 1120 + i, alpha: 0.62, c: [4, 7, 12], cell: 1.5, cellY: 70, th: 0.48, g0: 1, g1: 0.55 });
      streaks(ctx, 0, b.t, W, b.b - b.t, { seed: 1130 + i, alpha: 0.3, c: [92, 62, 38], cell: 2.6, cellY: 90, th: 0.62, g0: 0.9, g1: 0.3, comp: 'overlay' });
      /* shadow line thrown by the bench above */
      ctx.fillStyle = lg(ctx, 0, b.t, 0, b.t + 16, [[0, 'rgba(2, 4, 8, 0.62)'], [1, 'rgba(2, 4, 8, 0)']]);
      ctx.fillRect(0, b.t, W, 16);
      /* slim fracture lines down the face */
      const rf = rng(1170 + i);
      for (let k = 0; k < 7; k++) {
        const fx = 60 + rf() * (W - 120), fy = b.t + 6 + rf() * (b.b - b.t - 26), fl = 16 + rf() * 36;
        crack(ctx, fx, fy, fl, 1190 + i * 11 + k, 'rgba(2, 5, 9, 0.5)', 1.5);
      }
      /* lit ledge between this face and the next */
      if (i < BENCH.length - 1) {
        const n = BENCH[i + 1], lh = n.t - b.b;
        ctx.fillStyle = lg(ctx, 0, b.b, 0, n.t, [[0, '#68737f'], [0.4, '#4c5866'], [1, '#2a3440']]);
        ctx.fillRect(0, b.b, W, lh);
        ctx.fillStyle = 'rgba(214, 224, 230, 0.34)'; ctx.fillRect(0, b.b, W, 2.2);
        grunge(ctx, 0, b.b, W, lh, { seed: 1140 + i, alpha: 0.5, cell: 26, cellY: 8, dark: [8, 12, 18], light: [186, 196, 204], lo: 0.42, hi: 0.66 });
        /* talus rubble sitting on the ledge, each with a contact shadow */
        const rr = rng(1150 + i);
        for (let k = 0; k < 10; k++) {
          const rx = 40 + rr() * (W - 80), ry = b.b + 3 + rr() * Math.max(3, lh - 8), rs = 2.6 + rr() * (2 + lh * 0.2);
          ell(ctx, rx + 1.5, ry + rs * 0.5, rs * 1.5, rs * 0.5, 'rgba(2, 5, 9, 0.5)');
          poly2(ctx, [[rx - rs, ry + rs * 0.4], [rx - rs * 0.5, ry - rs * 0.7], [rx + rs * 0.4, ry - rs * 0.6], [rx + rs, ry + rs * 0.45]], rr() < 0.5 ? '#39434f' : '#2c3541');
          ctx.fillStyle = 'rgba(196, 208, 218, 0.22)'; ctx.fillRect(rx - rs * 0.4, ry - rs * 0.6, rs * 0.7, 1.2);
        }
        /* thin rain puddle catching the sky */
        const px = 470 + i * 170, pw = 92 - i * 9;
        ell(ctx, px, b.b + lh * 0.58, pw, Math.max(2, lh * 0.24), 'rgba(122, 142, 158, 0.42)');
        ell(ctx, px - pw * 0.2, b.b + lh * 0.5, pw * 0.5, Math.max(1, lh * 0.1), 'rgba(196, 208, 218, 0.22)');
      }
    }

    /* ---------------- crusher house on the fourth ledge ---------------- */
    (function crusher() {
      const bx = 1268, bw = 204, base = 620, top = 452, skew = 26;
      soft(ctx, bx + bw / 2, base + 4, 150, 12, [2, 5, 9], 0.6);
      /* body */
      poly2(ctx, [[bx, base], [bx, top + skew], [bx + bw, top], [bx + bw, base]], lg(ctx, bx, 0, bx + bw, 0, [[0, '#16202b'], [0.25, '#243240'], [0.6, '#1a2632'], [1, '#0e1620']]));
      /* corrugation ribs */
      ctx.fillStyle = 'rgba(4, 8, 12, 0.42)';
      for (let x = bx + 10; x < bx + bw; x += 12) ctx.fillRect(x, top + 4, 2.4, base - top - 8);
      ctx.fillStyle = 'rgba(150, 170, 188, 0.12)';
      for (let x = bx + 13; x < bx + bw; x += 12) ctx.fillRect(x, top + 10, 1.4, base - top - 18);
      /* roof cap, skewed, cold rim */
      poly2(ctx, [[bx - 10, top + skew + 4], [bx + 6, top + skew - 8], [bx + bw + 4, top - 10], [bx + bw + 14, top + 2]], '#0c141d');
      stroke2(ctx, [[bx - 8, top + skew - 6], [bx + bw + 2, top - 9]], 'rgba(190, 208, 222, 0.34)', 2.2);
      /* broken window, one pane pale with sky */
      rect(ctx, bx + 30, top + 52, 58, 44, '#070d13');
      rect(ctx, bx + 34, top + 56, 24, 36, 'rgba(120, 144, 164, 0.4)');
      poly2(ctx, [[bx + 62, top + 56], [bx + 66, top + 56], [bx + 44, top + 78], [bx + 40, top + 78]], 'rgba(170, 190, 206, 0.22)');
      ctx.strokeStyle = 'rgba(150, 170, 186, 0.28)'; ctx.lineWidth = 2; ctx.strokeRect(bx + 30, top + 52, 58, 44);
      ctx.beginPath(); ctx.moveTo(bx + 59, top + 52); ctx.lineTo(bx + 59, top + 96); ctx.stroke();
      /* second window, boarded */
      rect(ctx, bx + 122, top + 46, 50, 40, '#080e14');
      poly2(ctx, [[bx + 118, top + 50], [bx + 176, top + 44], [bx + 178, top + 52], [bx + 120, top + 58]], '#2c2118');
      poly2(ctx, [[bx + 120, top + 72], [bx + 176, top + 64], [bx + 178, top + 72], [bx + 122, top + 80]], '#2c2118');
      /* door with a dead amber bulb over it */
      rect(ctx, bx + 96, base - 74, 34, 74, '#060b10');
      ctx.strokeStyle = 'rgba(140, 160, 178, 0.26)'; ctx.lineWidth = 2.2; ctx.strokeRect(bx + 96, base - 74, 34, 74);
      disc(ctx, bx + 113, base - 82, 4, 'rgba(190, 148, 84, 0.66)');
      glow(ctx, bx + 113, base - 82, 34, [255, 170, 92], 0.2);
      /* discharge chute on the left wall */
      poly2(ctx, [[bx - 2, top + 108], [bx - 34, top + 130], [bx - 26, top + 146], [bx + 2, top + 132]], '#131c26');
      stroke2(ctx, [[bx - 2, top + 108], [bx - 34, top + 130]], 'rgba(180, 200, 214, 0.24)', 1.8);
      grunge(ctx, bx, top, bw, base - top, { seed: 1201, alpha: 0.56, cell: 22, cellY: 30, dark: [3, 6, 10], light: [128, 146, 162], lo: 0.4, hi: 0.64 });
      streaks(ctx, bx, top, bw, base - top, { seed: 1202, alpha: 0.52, c: [4, 8, 12], cell: 1.8, cellY: 60, th: 0.5 });
      /* base shadow onto the ledge */
      ctx.fillStyle = lg(ctx, 0, base - 2, 0, base + 8, [[0, 'rgba(2, 4, 8, 0.7)'], [1, 'rgba(2, 4, 8, 0)']]);
      ctx.fillRect(bx - 14, base - 2, bw + 28, 10);
    })();

    /* ---------------- conveyor truss down to the hopper ---------------- */
    (function conveyor() {
      /* top end meets the crusher's left wall (x 1268, y 478..620); was 32 px short in open air */
      const x0 = 1270, y0 = 550, x1 = 1012, y1 = 668;
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
      const ux = dx / L, uy = dy / L, px = -uy, py = ux, hw = 13;
      /* truss chords */
      for (const s of [1, -1]) {
        ctx.strokeStyle = '#131c26'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x0 + px * hw * s, y0 + py * hw * s); ctx.lineTo(x1 + px * hw * s, y1 + py * hw * s); ctx.stroke();
        ctx.strokeStyle = 'rgba(176, 196, 212, 0.3)'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(x0 + px * hw * s, y0 + py * hw * s - 2); ctx.lineTo(x1 + px * hw * s, y1 + py * hw * s - 2); ctx.stroke();
      }
      /* lattice */
      ctx.strokeStyle = 'rgba(28, 38, 50, 0.95)'; ctx.lineWidth = 3;
      const seg = 7;
      for (let i = 0; i < seg; i++) {
        const a = i / seg, b = (i + 1) / seg;
        const ax = lerp(x0, x1, a), ay = lerp(y0, y1, a), bx2 = lerp(x0, x1, b), by2 = lerp(y0, y1, b);
        const s = i % 2 ? 1 : -1;
        ctx.beginPath(); ctx.moveTo(ax + px * hw * s, ay + py * hw * s); ctx.lineTo(bx2 - px * hw * s, by2 - py * hw * s); ctx.stroke();
      }
      /* belt: dark strip riding the upper chord + roller ticks */
      ctx.strokeStyle = '#0a1118'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(x0 - px * hw, y0 - py * hw); ctx.lineTo(x1 - px * hw, y1 - py * hw); ctx.stroke();
      ctx.strokeStyle = 'rgba(150, 168, 184, 0.24)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x0 - px * hw, y0 - py * hw - 4); ctx.lineTo(x1 - px * hw, y1 - py * hw - 4); ctx.stroke();
      ctx.strokeStyle = 'rgba(10, 16, 22, 0.9)'; ctx.lineWidth = 2;
      for (let i = 1; i < 16; i++) {
        const t = i / 16, bx2 = lerp(x0, x1, t), by2 = lerp(y0, y1, t);
        ctx.beginPath(); ctx.moveTo(bx2 - px * (hw + 3), by2 - py * (hw + 3) - 5); ctx.lineTo(bx2 + px * (hw + 3), by2 + py * (hw + 3) + 5); ctx.stroke();
      }
      /* support trestles landing on the ledges below */
      for (const sup of [[0.3, 622], [0.68, 730]]) {
        const t = sup[0], gx = lerp(x0, x1, t), gy = lerp(y0, y1, t) + hw, by = sup[1];
        ctx.strokeStyle = '#0e161f'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(gx - 12, gy); ctx.lineTo(gx - 12, by); ctx.moveTo(gx + 12, gy); ctx.lineTo(gx + 12, by); ctx.stroke();
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(gx - 12, gy + 12); ctx.lineTo(gx + 12, by - 16); ctx.moveTo(gx + 12, gy + 12); ctx.lineTo(gx - 12, by - 16); ctx.stroke();
        ell(ctx, gx, by, 26, 4.4, 'rgba(2, 5, 9, 0.55)');
      }
      /* hopper bin on the fifth ledge */
      (function hopper() {
        const hx = 964, hb = 730, ht = 664;
        soft(ctx, hx + 44, hb + 3, 78, 9, [2, 5, 9], 0.6);
        ctx.strokeStyle = '#0e161f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(hx + 12, ht + 26); ctx.lineTo(hx + 12, hb); ctx.moveTo(hx + 76, ht + 26); ctx.lineTo(hx + 76, hb); ctx.stroke();
        poly2(ctx, [[hx, ht], [hx + 92, ht - 6], [hx + 72, ht + 34], [hx + 18, ht + 36]], lg(ctx, hx, ht, hx + 92, ht + 36, [[0, '#38424e'], [0.4, '#232c37'], [1, '#131b25']]));
        poly2(ctx, [[hx, ht], [hx + 92, ht - 6], [hx + 92, ht + 2], [hx, ht + 8]], 'rgba(196, 210, 222, 0.28)');
        grunge(ctx, hx, ht, 94, 38, { seed: 1211, alpha: 0.5, cell: 14, dark: [4, 8, 12], light: [150, 166, 180] });
      })();
    })();

    /* ---------------- pit floor: fog pooled over black water ---------------- */
    ctx.fillStyle = lg(ctx, 0, FLOOR, 0, H, [[0, '#0c131c'], [0.35, '#0a1017'], [1, '#05080d']]);
    ctx.fillRect(0, FLOOR, W, H - FLOOR);
    ctx.save();
    ctx.beginPath(); ctx.ellipse(760, 920, 590, 70, 0, 0, TAU); ctx.clip();
    waterMirror(ctx, { y: FLOOR, h: H - FLOOR, srcH: 190, amp: 2.2, freq: 0.11, blur: 4.4, dim: 0.52, sat: 0.9, base: 'rgba(6, 12, 18, 0.56)', seed: 1161, phase: 0.6, band: 5 });
    ctx.restore();
    ctx.strokeStyle = 'rgba(150, 172, 190, 0.2)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(760, 920, 590, 70, 0, Math.PI * 0.06, Math.PI * 0.94); ctx.stroke();
    /* drifting fog sheets over the water */
    ctx.fillStyle = lg(ctx, 0, FLOOR - 30, 0, FLOOR + 70, [[0, 'rgba(150, 168, 180, 0)'], [0.5, 'rgba(140, 160, 178, 0.22)'], [1, 'rgba(120, 140, 160, 0)']]);
    ctx.fillRect(0, FLOOR - 30, W, 100);
    soft(ctx, 980, 880, 560, 60, [136, 156, 174], 0.2);
    soft(ctx, 520, 916, 380, 54, [128, 148, 166], 0.16);
    soft(ctx, 1320, 952, 360, 50, [120, 140, 158], 0.14);
    /* warm lantern spill glinting on the open water right of the track.
       (x 1045..1195 sits clear of the ballast edge at 972 and inside the pool ellipse) */
    shimmer(ctx, { x: 1120, y0: 902, y1: 962, w: 150, n: 30, c: [255, 176, 100], a: 0.24, seed: 1162, thick: 2.2 });

    /* ---------------- near left wall + mine portal ---------------- */
    const wall = [[0, 16], [208, 42], [356, 70], [468, 126], [522, 208], [506, 300], [470, 382], [452, 520], [442, 660], [450, 822], [468, 1000], [0, 1000]];
    poly2(ctx, wall, lg(ctx, 0, 0, 520, 1000, [[0, '#1b232e'], [0.3, '#232b35'], [0.66, '#1a222c'], [1, '#0d131b']]));
    /* cold rim light on the sky-facing edge of the wall */
    stroke2(ctx, wall.slice(0, 11), 'rgba(170, 190, 208, 0.3)', 2.6);
    /* grime, strata, streaks and cracks all ride inside the wall silhouette:
       the face has a jagged right edge, so an unclipped rect would spill
       grime onto the benches and the dawn sky beside it */
    ctx.save();
    ctx.beginPath(); ctx.moveTo(wall[0][0], wall[0][1]);
    for (let i = 1; i < wall.length; i++) ctx.lineTo(wall[i][0], wall[i][1]);
    ctx.closePath(); ctx.clip();
    grunge(ctx, 0, 0, 540, 1000, { seed: 1231, alpha: 0.62, cell: 40, cellY: 30, dark: [3, 6, 10], light: [132, 144, 156], lo: 0.4, hi: 0.64 });
    /* strata bands across the face */
    ctx.save(); ctx.strokeStyle = 'rgba(3, 6, 10, 0.42)'; ctx.lineWidth = 3;
    for (let k = 0; k < 12; k++) {
      const sy = 60 + k * 78 + Math.sin(k * 1.7) * 10;
      ctx.beginPath(); ctx.moveTo(0, sy);
      ctx.quadraticCurveTo(240, sy + 14 + Math.sin(k) * 12, 520, sy + 26);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(170, 190, 206, 0.08)'; ctx.lineWidth = 2;
    for (let k = 0; k < 12; k++) {
      const sy = 54 + k * 78 + Math.sin(k * 1.7) * 10;
      ctx.beginPath(); ctx.moveTo(0, sy);
      ctx.quadraticCurveTo(240, sy + 14 + Math.sin(k) * 12, 520, sy + 26);
      ctx.stroke();
    }
    ctx.restore();
    streaks(ctx, 0, 0, 520, 1000, { seed: 1232, alpha: 0.55, c: [4, 7, 11], cell: 2.2, cellY: 90, th: 0.5, g0: 0.9, g1: 0.7 });
    streaks(ctx, 0, 60, 520, 940, { seed: 1233, alpha: 0.34, c: [88, 60, 38], cell: 3, cellY: 110, th: 0.6, comp: 'overlay' });
    crack(ctx, 58, 268, 190, 1234, 'rgba(2, 5, 9, 0.6)', 2.4);
    crack(ctx, 436, 250, 150, 1235, 'rgba(2, 5, 9, 0.55)', 2.2);
    ctx.restore();
    /* faint old blast-marks / faded paint band */
    ctx.fillStyle = 'rgba(198, 172, 104, 0.1)'; ctx.fillRect(30, 470, 420, 12);

    (function portal() {
      const ox0 = 92, ox1 = 396, oy0 = 560, ob = 716;
      /* dark opening */
      poly2(ctx, [[ox0, oy0 + 10], [ox0 + 16, oy0], [ox1 - 16, oy0], [ox1, oy0 + 10], [ox1, ob], [ox0, ob]], '#05080c');
      /* interior: receding timber ribs + tunnel floor */
      ctx.save(); ctx.beginPath(); ctx.moveTo(ox0, oy0 + 10); ctx.lineTo(ox0 + 16, oy0); ctx.lineTo(ox1 - 16, oy0); ctx.lineTo(ox1, oy0 + 10); ctx.lineTo(ox1, ob); ctx.lineTo(ox0, ob); ctx.closePath(); ctx.clip();
      poly2(ctx, [[ox0, ob], [ox1, ob], [ox1 - 44, ob - 44], [ox0 + 44, ob - 44]], lg(ctx, 0, ob - 44, 0, ob, [[0, 'rgba(22, 20, 18, 0.6)'], [1, 'rgba(6, 7, 9, 0.9)']]));
      const inner = [[124, 578, 344, 708], [162, 594, 316, 700], [196, 608, 292, 692]];
      for (let i = 0; i < inner.length; i++) {
        const f = inner[i], a = 0.5 - i * 0.14;
        ctx.strokeStyle = 'rgba(72, 56, 42, ' + a + ')'; ctx.lineWidth = 8 - i * 2;
        ctx.beginPath(); ctx.moveTo(f[0] + 6, f[3]); ctx.lineTo(f[0] + 6, f[1]); ctx.lineTo(f[2] - 6, f[1]); ctx.lineTo(f[2] - 6, f[3]); ctx.stroke();
      }
      /* deep pinprick: something warm far inside */
      glow(ctx, 244, 648, 46, [255, 158, 84], 0.26); disc(ctx, 244, 648, 2.6, 'rgba(255, 226, 180, 0.7)');
      /* lantern backwash inside the mouth */
      soft(ctx, 280, 640, 190, 120, [255, 156, 84], 0.2);
      ctx.restore();

      /* outer timber frame: posts, lintel, a diagonal brace */
      const wood = lg(ctx, 0, 520, 0, 720, [[0, '#3b2c1f'], [0.5, '#2a1f16'], [1, '#17110c']]);
      rect(ctx, 64, 536, 44, 184, wood); rect(ctx, 380, 536, 44, 184, wood);
      ctx.fillStyle = 'rgba(230, 200, 160, 0.26)'; ctx.fillRect(64, 536, 4, 184); ctx.fillRect(380, 536, 4, 184);
      rect(ctx, 52, 512, 384, 36, wood);
      ctx.fillStyle = 'rgba(232, 204, 164, 0.32)'; ctx.fillRect(52, 512, 384, 3.4);
      ctx.fillStyle = 'rgba(2, 4, 8, 0.6)'; ctx.fillRect(52, 546, 384, 4);
      /* braces */
      poly2(ctx, [[108, 604], [108, 584], [150, 548], [158, 548]], '#241a12');
      poly2(ctx, [[380, 604], [380, 584], [338, 548], [330, 548]], '#241a12');
      /* wood grain + splits on the lintel */
      ctx.strokeStyle = 'rgba(6, 4, 3, 0.5)'; ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(70 + i * 74, 518 + (i % 2) * 8); ctx.lineTo(140 + i * 74, 517 + ((i + 1) % 2) * 8); ctx.stroke(); }
      grunge(ctx, 52, 512, 384, 208, { seed: 1241, alpha: 0.5, cell: 18, cellY: 22, dark: [4, 4, 5], light: [150, 132, 110] });
      /* bolts on the frame */
      for (const bp of [[70, 526], [86, 526], [398, 526], [414, 526], [80, 566], [406, 566], [80, 700], [406, 700]]) {
        disc(ctx, bp[0], bp[1], 3.2, '#0c0a09'); disc(ctx, bp[0] - 1, bp[1] - 1, 1.4, 'rgba(180, 160, 130, 0.5)');
      }
      /* drips under the lintel ends */
      streaks(ctx, 56, 548, 30, 150, { seed: 1242, alpha: 0.5, c: [3, 5, 8], cell: 1.4, cellY: 40, th: 0.42 });
      streaks(ctx, 424, 548, 28, 160, { seed: 1243, alpha: 0.5, c: [3, 5, 8], cell: 1.4, cellY: 40, th: 0.42 });

      /* hanging lantern under the lintel */
      const lx = 286, ly = 598;
      ctx.strokeStyle = '#0e0c0b'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(lx, 548); ctx.lineTo(lx, ly - 18); ctx.stroke();
      poly2(ctx, [[lx - 15, ly - 18], [lx + 15, ly - 18], [lx + 9, ly - 30], [lx - 9, ly - 30]], '#15100c');
      poly2(ctx, [[lx - 13, ly - 18], [lx + 13, ly - 18], [lx + 17, ly + 14], [lx - 17, ly + 14]], lg(ctx, 0, ly - 18, 0, ly + 14, [[0, '#ffe9c2'], [0.5, '#ffc37a'], [1, '#c07038']]));
      ctx.strokeStyle = '#100c09'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(lx - 8, ly - 18); ctx.lineTo(lx - 9, ly + 14); ctx.moveTo(lx + 8, ly - 18); ctx.lineTo(lx + 9, ly + 14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(lx - 17, ly + 14); ctx.lineTo(lx + 17, ly + 14); ctx.stroke();
      poly2(ctx, [[lx - 12, ly + 16], [lx + 12, ly + 16], [lx + 7, ly + 26], [lx - 7, ly + 26]], '#15100c');
      glow(ctx, lx, ly, 210, [255, 164, 88], 0.4);
      glow(ctx, lx, ly, 56, [255, 214, 156], 0.66);
      soft(ctx, lx, ly + 40, 150, 90, [255, 156, 84], 0.2);
    })();

    /* ---------------- rails, ties, ballast ---------------- */
    const railL = function (t) { return [lerp(164, 668, t), lerp(712, 1000, t)]; };
    const railR = function (t) { return [lerp(324, 1112, t), lerp(712, 1000, t)]; };
    (function track() {
      /* ballast bed */
      poly2(ctx, [[112, 712], [378, 712], [1162, 1000], [604, 1000]], lg(ctx, 0, 712, 0, 1000, [[0, '#1b2027'], [0.5, '#222831'], [1, '#141920']]));
      grunge(ctx, 120, 712, 1020, 288, { seed: 1251, alpha: 0.6, cell: 26, cellY: 14, dark: [4, 6, 10], light: [148, 158, 168], lo: 0.4, hi: 0.64 });
      /* edge falloff so the bed melts into the ground */
      ctx.fillStyle = lg(ctx, 0, 712, 0, 1000, [[0, 'rgba(8, 12, 18, 0)'], [1, 'rgba(8, 12, 18, 0.34)']]);
      ctx.fillRect(110, 712, 1060, 288);
      /* sleepers */
      const NT = 17;
      for (let i = 0; i < NT; i++) {
        const t = 0.015 + (i / (NT - 1)) * 0.965;
        const l = railL(t), r2 = railR(t);
        const ex = (r2[0] - l[0]) * 0.1, th = lerp(5, 17, t);
        const y = l[1];
        soft(ctx, (l[0] + r2[0]) / 2, y + th * 0.7, (r2[0] - l[0]) * 0.62, th * 0.7, [2, 4, 8], 0.5);
        rect(ctx, l[0] - ex, y - th * 0.5, (r2[0] - l[0]) + ex * 2, th, '#1a1411');
        ctx.fillStyle = 'rgba(150, 128, 100, 0.2)'; ctx.fillRect(l[0] - ex, y - th * 0.5, (r2[0] - l[0]) + ex * 2, Math.max(1, th * 0.22));
        ctx.fillStyle = 'rgba(2, 4, 7, 0.5)'; ctx.fillRect(l[0] - ex, y + th * 0.34, (r2[0] - l[0]) + ex * 2, Math.max(1, th * 0.2));
      }
      /* rails: steel quad strips, taller toward camera */
      for (const fn of [railL, railR]) {
        const a = fn(0), b = fn(1);
        const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
        const w0 = 2.4, w1 = 7.4;
        poly2(ctx, [[a[0] + nx * w0, a[1] + ny * w0], [b[0] + nx * w1, b[1] + ny * w1], [b[0] - nx * w1, b[1] - ny * w1], [a[0] - nx * w0, a[1] - ny * w0]],
          lg(ctx, 0, 712, 0, 1000, [[0, '#5c6874'], [0.45, '#8a96a0'], [0.8, '#6d7884'], [1, '#4a545f']]));
        /* rust blush + worn top highlight */
        ctx.strokeStyle = 'rgba(140, 78, 44, 0.34)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(a[0] + nx * w0 * 0.2, a[1] + ny * w0 * 0.2); ctx.lineTo(b[0] + nx * w1 * 0.2, b[1] + ny * w1 * 0.2); ctx.stroke();
        ctx.strokeStyle = 'rgba(226, 234, 240, 0.34)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(a[0] - nx * w0 * 0.5, a[1] - ny * w0 * 0.5); ctx.lineTo(b[0] - nx * w1 * 0.5, b[1] - ny * w1 * 0.5); ctx.stroke();
      }
    })();

    /* ---------------- the mine cart that rolls on its own ---------------- */
    (function cart() {
      const t = 0.30, l = railL(t), r2 = railR(t), cx = (l[0] + r2[0]) / 2, cy = l[1];
      const gauge = r2[0] - l[0];
      const s = gauge / 250;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
      /* contact shadow straight down across the rails and ties */
      ctx.save(); ctx.globalCompositeOperation = 'multiply';
      soft(ctx, 6, 4, 184, 26, [2, 5, 9], 0.82);
      ctx.restore();
      soft(ctx, 4, 2, 150, 16, [2, 4, 8], 0.5);
      /* wheels resting on the rail heads */
      for (const wx of [-126, 126]) {
        disc(ctx, wx, -17, 21, '#0c0f13');
        ctx.strokeStyle = 'rgba(132, 146, 158, 0.6)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(wx, -17, 20, Math.PI * 0.86, Math.PI * 1.6); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 186, 120, 0.3)'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(wx, -17, 19.4, Math.PI * 1.02, Math.PI * 1.36); ctx.stroke();
        disc(ctx, wx, -17, 7, '#1c232c'); disc(ctx, wx - 1.5, -18.5, 2.6, 'rgba(170, 184, 198, 0.5)');
      }
      /* axle / frame */
      rect(ctx, -122, -36, 244, 15, '#12161c');
      ctx.fillStyle = 'rgba(150, 166, 182, 0.22)'; ctx.fillRect(-122, -36, 244, 2.6);
      /* tub body: trapezoid, ribbed, rust gradient */
      const body = [[-116, -32], [-132, -148], [132, -148], [116, -32]];
      poly2(ctx, body, lg(ctx, 0, -148, 0, -32, [[0, '#2a1e17'], [0.35, '#5a3c28'], [0.7, '#3d2a1e'], [1, '#1a1310']]));
      ctx.save(); poly2(ctx, body, '#000'); ctx.clip();
      /* horizontal plate shading via horizontal gradient */
      ctx.fillStyle = lg(ctx, -132, 0, 132, 0, [[0, 'rgba(255, 176, 104, 0.26)'], [0.18, 'rgba(255, 160, 92, 0.1)'], [0.45, 'rgba(0, 0, 0, 0)'], [0.8, 'rgba(0, 0, 0, 0.34)'], [1, 'rgba(0, 0, 0, 0.56)']]);
      ctx.fillRect(-140, -150, 280, 120);
      /* vertical ribs */
      for (let i = 0; i < 6; i++) {
        const rx = -100 + i * 40;
        ctx.fillStyle = 'rgba(4, 5, 8, 0.44)'; ctx.fillRect(rx, -150, 7, 120);
        ctx.fillStyle = 'rgba(232, 196, 152, 0.16)'; ctx.fillRect(rx + 7, -150, 2.4, 120);
      }
      /* rust runs */
      streaks(ctx, -130, -146, 260, 112, { seed: 1271, alpha: 0.5, c: [24, 13, 8], cell: 2.2, cellY: 44, th: 0.52, comp: 'source-over', g0: 0.8, g1: 0.5 });
      grunge(ctx, -132, -148, 264, 118, { seed: 1272, alpha: 0.5, cell: 18, cellY: 14, dark: [10, 6, 4], light: [210, 150, 96], lo: 0.42, hi: 0.68 });
      /* dents + a split seam along the base */
      ctx.strokeStyle = 'rgba(3, 4, 6, 0.6)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-114, -40); ctx.lineTo(114, -40); ctx.stroke();
      ctx.restore();
      /* rim lip */
      poly2(ctx, [[-138, -160], [138, -160], [132, -146], [-132, -146]], lg(ctx, -138, 0, 138, 0, [[0, '#8a5c38'], [0.3, '#6a452c'], [0.7, '#3d281c'], [1, '#22160f']]));
      ctx.fillStyle = 'rgba(255, 214, 168, 0.34)'; ctx.fillRect(-136, -160, 272, 2.6);
      /* ore mound heaped over the rim */
      poly2(ctx, [[-126, -150], [-96, -176], [-58, -196], [-16, -212], [26, -202], [64, -216], [102, -190], [128, -166], [126, -150]], '#1b1613');
      const ore = [[-88, -172, 17], [-52, -194, 14], [-14, -206, 15], [30, -198, 16], [70, -204, 13], [102, -180, 15], [-118, -156, 11], [6, -176, 12], [-62, -166, 10], [56, -174, 11]];
      const ro = rng(1273);
      for (const o of ore) {
        const ox = o[0], oy = o[1], os = o[2];
        poly2(ctx, [[ox - os, oy + os * 0.3], [ox - os * 0.5, oy - os * 0.72], [ox + os * 0.34, oy - os * 0.66], [ox + os, oy + os * 0.24], [ox + os * 0.1, oy + os * 0.6]], ro() < 0.5 ? '#3c4652' : '#4a3426');
        ctx.fillStyle = 'rgba(200, 214, 226, 0.26)';
        ctx.beginPath(); ctx.moveTo(ox - os * 0.5, oy - os * 0.66); ctx.lineTo(ox + os * 0.34, oy - os * 0.6); ctx.lineTo(ox + os * 0.1, oy - os * 0.3); ctx.closePath(); ctx.fill();
      }
      /* warm edge from the lantern: left lip + left wheel + left ore faces */
      ctx.strokeStyle = 'rgba(255, 190, 122, 0.42)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-136, -158); ctx.lineTo(-116, -34); ctx.stroke();
      ctx.beginPath(); ctx.arc(-126, -17, 20.4, Math.PI * 0.9, Math.PI * 1.4); ctx.stroke();
      /* push handle hanging on the right side */
      ctx.strokeStyle = '#161a20'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(128, -138); ctx.lineTo(152, -132); ctx.lineTo(154, -104); ctx.stroke();
      ctx.restore();
    })();

    /* ---------------- foreground lip: rock slab + coiled rope ---------------- */
    (function lip() {
      const rk = [[0, 792], [72, 800], [152, 858], [236, 1000], [0, 1000]];
      poly2(ctx, rk, lg(ctx, 0, 792, 0, 1000, [[0, '#111923'], [0.5, '#0b1118'], [1, '#05080d']]));
      stroke2(ctx, [[0, 792], [72, 800], [152, 858], [236, 1000]], 'rgba(156, 178, 198, 0.3)', 2.4);
      grunge(ctx, 0, 792, 240, 208, { seed: 1281, alpha: 0.55, cell: 26, cellY: 18, dark: [2, 4, 7], light: [120, 136, 150], lo: 0.42, hi: 0.68 });
      crack(ctx, 40, 822, 96, 1282, 'rgba(2, 4, 7, 0.66)', 2);
      /* coiled rope sitting flat on the slab, shadow underneath */
      const rx = 104, ry = 856;
      ell(ctx, rx + 2, ry + 12, 64, 15, 'rgba(2, 4, 7, 0.62)');
      ctx.save(); ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const k = 1 - i * 0.17;
        ctx.strokeStyle = i % 2 ? '#86755a' : '#a08a66'; ctx.lineWidth = 9 - i * 0.9;
        ctx.beginPath(); ctx.ellipse(rx + i * 1.5, ry - i * 2.4, 52 * k, 15 * k, -0.08, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(236, 214, 172, 0.34)'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(rx + i * 1.5, ry - i * 2.4 - 2.2, 52 * k, 15 * k, -0.08, Math.PI * 1.05, Math.PI * 1.8); ctx.stroke();
      }
      /* working end trailing over the lip */
      ctx.strokeStyle = '#94805e'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(rx + 52, ry + 2); ctx.quadraticCurveTo(182, 880, 196, 916); ctx.quadraticCurveTo(206, 944, 222, 976); ctx.stroke();
      ctx.strokeStyle = 'rgba(232, 210, 168, 0.3)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(rx + 52, ry - 1); ctx.quadraticCurveTo(182, 877, 196, 913); ctx.stroke();
      /* frayed end */
      ctx.strokeStyle = '#a08a66'; ctx.lineWidth = 2.2;
      for (const a of [-0.5, -0.15, 0.2, 0.55]) { ctx.beginPath(); ctx.moveTo(222, 976); ctx.lineTo(222 + Math.sin(a) * 22, 976 + Math.cos(a) * 18); ctx.stroke(); }
      ctx.restore();
      /* loose gravel at the slab foot */
      const rg = rng(1283);
      for (let i = 0; i < 8; i++) {
        const gx = 150 + rg() * 130, gy = 960 + rg() * 34, gs = 3 + rg() * 6;
        ell(ctx, gx + 1.5, gy + gs * 0.4, gs * 1.4, gs * 0.5, 'rgba(2, 4, 7, 0.5)');
        poly2(ctx, [[gx - gs, gy + gs * 0.4], [gx - gs * 0.4, gy - gs * 0.6], [gx + gs * 0.5, gy - gs * 0.5], [gx + gs, gy + gs * 0.4]], '#2a333e');
      }
    })();

    /* ---------------- light wraps, dust, haze ---------------- */
    beam(ctx, { x0: 286, y0: 600, x1: 560, y1: 902, w0: 16, w1: 150, c: [255, 176, 100], a: 0.14, midA: 0.26, blur: 16 });
    soft(ctx, 286, 640, 300, 170, [255, 156, 86], 0.14);
    soft(ctx, 430, 810, 240, 80, [255, 168, 96], 0.1);
    motes(ctx, { n: 64, x: 170, y: 560, w: 360, h: 220, c: [255, 210, 156], a: 0.32, seed: 1291, rMin: 0.8, rMax: 2.6 });
    motes(ctx, { n: 30, x: 600, y: 700, w: 620, h: 160, c: [176, 194, 212], a: 0.2, seed: 1292, rMin: 0.7, rMax: 2.2 });
    /* cold haze over the far pit */
    ctx.fillStyle = lg(ctx, 0, 430, 0, 560, [[0, 'rgba(140, 160, 178, 0)'], [0.55, 'rgba(132, 152, 172, 0.12)'], [1, 'rgba(120, 140, 160, 0)']]);
    ctx.fillRect(440, 430, 1160, 130);
  }

  /* ================================ ROOM 13 ================================ */
  /* Motel room 13, one-point interior. TV static is the only real light in the room. */
  function room13(ctx) {
    const VPX = 800, VPY = 470, BX0 = 460, BX1 = 1160, BT = 268, BB = 720;
    ctx.fillStyle = '#07090c'; ctx.fillRect(0, 0, W, H);

    function clipPoly(pts) {
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath(); ctx.clip();
    }
    /* faded sprig wallpaper: stripes + half-drop motif grid */
    function wp(x, y, w, h, seed, k) {
      const r0 = rng(seed);
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      for (let sx = x - 46; sx < x + w + 46; sx += 46) {
        ctx.fillStyle = 'rgba(14, 24, 24, ' + (0.18 * k) + ')'; ctx.fillRect(sx, y, 20, h);
        ctx.fillStyle = 'rgba(198, 188, 142, ' + (0.05 * k) + ')'; ctx.fillRect(sx + 23, y, 2, h);
      }
      const st = 58, rowH = st * 0.8;
      let row = 0;
      for (let gy = 0; gy < h + st; gy += rowH, row++) {
        const shift = (row % 2) ? st * 0.5 : 0;
        for (let gx = x - st; gx < x + w + st; gx += st) {
          const ox = gx + shift, oy = y + gy + 12;
          const a = k * (0.26 + r0() * 0.18);
          ctx.strokeStyle = 'rgba(126, 138, 98, ' + (a * 0.9) + ')'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(ox, oy + 10); ctx.quadraticCurveTo(ox + 4, oy + 2, ox + 1, oy - 8); ctx.stroke();
          ell(ctx, ox - 5, oy + 1, 5, 2.2, 'rgba(116, 132, 96, ' + a + ')', -0.6);
          ell(ctx, ox + 6, oy - 3, 5, 2.2, 'rgba(116, 132, 96, ' + a + ')', 0.6);
          ell(ctx, ox + 1, oy - 9, 3.4, 3.4, 'rgba(158, 104, 96, ' + (a * 1.1) + ')');
          ell(ctx, ox + 1, oy - 9, 1.3, 1.3, 'rgba(206, 172, 120, ' + a + ')');
        }
      }
      ctx.restore();
    }

    /* ---------------- room shell ---------------- */
    poly2(ctx, [[0, 0], [1600, 0], [BX1, BT], [BX0, BT]], lg(ctx, 0, 0, 0, BT, [[0, '#0e1115'], [0.6, '#191d22'], [1, '#22262b']]));
    ctx.save(); clipPoly([[0, 0], [BX0, BT], [BX0, BB], [0, 1000]]);
    rect(ctx, 0, 0, BX0 + 10, 1000, lg(ctx, 0, 0, BX0, 0, [[0, '#16201e'], [0.55, '#1f2a27'], [1, '#0e1514']]));
    wp(0, 0, BX0 + 10, 1000, 1302, 0.9);
    grunge(ctx, 0, 0, BX0 + 10, 1000, { seed: 1311, alpha: 0.58, cell: 34, cellY: 34, dark: [4, 7, 8], light: [128, 140, 132], lo: 0.4, hi: 0.66 });
    streaks(ctx, 0, 0, BX0, 360, { seed: 1312, alpha: 0.5, c: [4, 8, 9], cell: 2.2, cellY: 70, th: 0.5 });
    ctx.restore();
    ctx.save(); clipPoly([[1600, 0], [BX1, BT], [BX1, BB], [1600, 1000]]);
    rect(ctx, BX1 - 10, 0, 450, 1000, lg(ctx, BX1, 0, 1600, 0, [[0, '#101716'], [0.6, '#0a0f10'], [1, '#05080a']]));
    wp(BX1 - 10, 0, 450, 1000, 1303, 0.7);
    grunge(ctx, BX1 - 10, 0, 450, 1000, { seed: 1314, alpha: 0.6, cell: 34, cellY: 34, dark: [3, 5, 7], light: [116, 128, 120], lo: 0.42, hi: 0.68 });
    ctx.restore();
    /* back wall base + wallpaper */
    rect(ctx, BX0, BT, BX1 - BX0, BB - BT, lg(ctx, 0, BT, 0, BB, [[0, '#263636'], [0.45, '#2f3f3b'], [1, '#1e2a28']]));
    wp(BX0, BT, BX1 - BX0, BB - BT, 1304, 1);
    grunge(ctx, BX0, BT, BX1 - BX0, BB - BT, { seed: 1315, alpha: 0.6, cell: 28, cellY: 28, dark: [4, 8, 9], light: [134, 146, 138], lo: 0.4, hi: 0.64 });
    streaks(ctx, BX0, BT, BX1 - BX0, 320, { seed: 1316, alpha: 0.52, c: [4, 8, 10], cell: 2.2, cellY: 70, th: 0.5 });
    /* corners where the walls meet: soft ambient shadow */
    ctx.fillStyle = lg(ctx, BX0, 0, BX0 + 40, 0, [[0, 'rgba(2, 5, 8, 0.6)'], [1, 'rgba(2, 5, 8, 0)']]); ctx.fillRect(BX0, BT, 40, BB - BT);
    ctx.fillStyle = lg(ctx, BX1 - 46, 0, BX1, 0, [[0, 'rgba(2, 5, 8, 0)'], [1, 'rgba(2, 5, 8, 0.66)']]); ctx.fillRect(BX1 - 46, BT, 46, BB - BT);
    ctx.fillStyle = lg(ctx, 0, BT, 0, BT + 34, [[0, 'rgba(2, 5, 8, 0.6)'], [1, 'rgba(2, 5, 8, 0)']]); ctx.fillRect(BX0, BT, BX1 - BX0, 34);

    /* ---------------- ceiling: grime, water rings, dead fan ---------------- */
    grunge(ctx, 0, 0, 1600, BT, { seed: 1321, alpha: 0.6, cell: 44, cellY: 26, dark: [3, 5, 8], light: [128, 136, 140], lo: 0.4, hi: 0.66 });
    (function rings() {
      /* brown leak ring upper right, second smaller one left */
      soft(ctx, 1076, 118, 150, 74, [58, 40, 26], 0.4);
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = 'rgba(84, 56, 32, ' + (0.4 - i * 0.07) + ')'; ctx.lineWidth = 3 - i * 0.4;
        ctx.beginPath(); ctx.ellipse(1076, 118, 132 - i * 24, 62 - i * 11, -0.08, 0, TAU); ctx.stroke();
      }
      ell(ctx, 1076, 118, 36, 16, 'rgba(40, 28, 18, 0.5)', -0.08);
      soft(ctx, 420, 190, 90, 34, [52, 38, 26], 0.34);
      ctx.strokeStyle = 'rgba(84, 58, 36, 0.32)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(420, 190, 72, 26, 0.1, 0, TAU); ctx.stroke();
    })();
    (function fan() {
      /* downrod + motor + sagging blades, dark against the ceiling */
      rect(ctx, 796, 40, 8, 84, '#14171b');
      ctx.fillStyle = 'rgba(160, 174, 186, 0.16)'; ctx.fillRect(796, 40, 2, 84);
      ell(ctx, 800, 132, 30, 14, '#0c0f13');
      ell(ctx, 800, 130, 30, 11, '#161a1f');
      const bladeAng = [0.32, 1.9, 3.5, 4.95];
      for (let i = 0; i < 4; i++) {
        const a = bladeAng[i], droop = i === 2 ? 0.26 : 0.14;
        ctx.save(); ctx.translate(800, 134); ctx.rotate(a);
        ctx.beginPath(); ctx.moveTo(0, -5);
        ctx.quadraticCurveTo(36, -8 - droop * 10, 76 - (i === 2 ? 18 : 0), 4 + droop * 8);
        ctx.quadraticCurveTo(40, 10 + droop * 6, 0, 6); ctx.closePath();
        ctx.fillStyle = '#0b0e12'; ctx.fill();
        ctx.strokeStyle = 'rgba(150, 168, 184, 0.14)'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.restore();
      }
      /* pull chain */
      ctx.strokeStyle = 'rgba(150, 150, 140, 0.5)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(806, 140); ctx.lineTo(808, 196); ctx.stroke();
      disc(ctx, 808, 198, 2.6, 'rgba(176, 164, 128, 0.7)');
    })();

    /* ---------------- baseboards ---------------- */
    poly2(ctx, [[0, 954], [BX0, 700], [BX0, BB], [0, 1000]], '#121817');
    ctx.strokeStyle = 'rgba(170, 186, 176, 0.16)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 954); ctx.lineTo(BX0, 700); ctx.stroke();
    poly2(ctx, [[1600, 956], [BX1, 700], [BX1, BB], [1600, 1000]], '#0a0e10');
    rect(ctx, BX0, 702, BX1 - BX0, 18, '#131a19');
    ctx.fillStyle = 'rgba(176, 192, 182, 0.16)'; ctx.fillRect(BX0, 702, BX1 - BX0, 2);

    /* ---------------- bathroom doorway on the left wall, open, dark ---------------- */
    (function bath() {
      /* trim */
      poly2(ctx, [[78, 216], [342, 300], [342, 800], [78, 954]], '#1c1511');
      ctx.strokeStyle = 'rgba(214, 186, 148, 0.2)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(84, 222); ctx.lineTo(338, 303); ctx.stroke();
      /* opening */
      const op = [[94, 232], [330, 312], [330, 792], [94, 930]];
      poly2(ctx, op, lg(ctx, 0, 300, 0, 930, [[0, '#05090c'], [0.5, '#04080b'], [1, '#010203']]));
      ctx.save(); clipPoly(op);
      /* tiled wall receding inside, barely lit */
      poly2(ctx, [[250, 340], [330, 312], [330, 792], [262, 810]], lg(ctx, 0, 320, 0, 810, [[0, 'rgba(86, 104, 104, 0.5)'], [0.5, 'rgba(58, 74, 76, 0.44)'], [1, 'rgba(16, 24, 26, 0.5)']]));
      ctx.strokeStyle = 'rgba(4, 8, 10, 0.5)'; ctx.lineWidth = 1.6;
      for (let k = 1; k < 6; k++) { const yy = 330 + k * 78; ctx.beginPath(); ctx.moveTo(250, yy); ctx.lineTo(330, yy - 14); ctx.stroke(); }
      for (let k = 1; k < 4; k++) { const xx = 250 + k * 20; ctx.beginPath(); ctx.moveTo(xx, 338); ctx.lineTo(xx, 806); ctx.stroke(); }
      /* mirror edge catching the TV glow */
      poly2(ctx, [[286, 380], [316, 372], [316, 468], [286, 472]], 'rgba(104, 138, 160, 0.34)');
      poly2(ctx, [[292, 384], [302, 382], [298, 466], [290, 468]], 'rgba(176, 206, 226, 0.24)');
      /* shower curtain edge, pale, hanging still */
      poly2(ctx, [[166, 300], [196, 308], [200, 790], [168, 846], [160, 560]], lg(ctx, 0, 300, 0, 846, [[0, 'rgba(128, 136, 134, 0.4)'], [0.6, 'rgba(86, 94, 94, 0.34)'], [1, 'rgba(30, 36, 38, 0.3)']]));
      ctx.strokeStyle = 'rgba(8, 12, 14, 0.5)'; ctx.lineWidth = 2;
      for (const fx of [174, 184, 193]) { ctx.beginPath(); ctx.moveTo(fx, 306); ctx.lineTo(fx + 2, 800); ctx.stroke(); }
      /* floor inside: one wet tile glint */
      poly2(ctx, [[100, 900], [262, 806], [322, 800], [326, 792], [100, 926]], 'rgba(70, 88, 96, 0.34)');
      ell(ctx, 232, 838, 26, 6, 'rgba(150, 180, 198, 0.18)', -0.34);
      ctx.restore();
      /* a dark handprint on the door trim, low */
      handprint(ctx, 330, 672, 12, 0.22, 'rgba(3, 6, 8, 0.66)', 1);
    })();

    /* ---------------- framed print above the TV, knocked crooked ---------------- */
    (function picture() {
      ctx.save(); ctx.translate(556, 396); ctx.rotate(-0.05);
      rect(ctx, -58, -50, 116, 100, '#3a2f1e');
      rect(ctx, -51, -43, 102, 86, '#17120d');
      rect(ctx, -46, -38, 92, 76, lg(ctx, 0, -38, 0, 38, [[0, '#3a4850'], [0.55, '#6a6a5c'], [1, '#3a3228']]));
      poly2(ctx, [[-46, 14], [-16, -6], [8, 10], [26, -2], [46, 16], [46, 38], [-46, 38]], '#283832');
      ell(ctx, 18, -18, 9, 9, 'rgba(206, 168, 108, 0.62)');
      ctx.strokeStyle = 'rgba(214, 224, 228, 0.36)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-46, -10); ctx.lineTo(-8, -2); ctx.lineTo(6, -20); ctx.moveTo(-8, -2); ctx.lineTo(2, 26); ctx.stroke();
      ctx.restore();
    })();
    /* peeled seam on the wall right of the window, clear of the curtain and frame */
    peel(ctx, 1002, 352, 62, 88, 1331, 'rgba(26, 32, 30, 0.94)', 'rgba(168, 174, 148, 0.32)');

    /* ---------------- CRT television on the dresser: the only real light ---------------- */
    (function tv() {
      /* dresser */
      rect(ctx, 472, 596, 176, 122, lg(ctx, 0, 596, 0, 718, [[0, '#33271e'], [0.5, '#261d17'], [1, '#140f0c']]));
      rect(ctx, 466, 588, 188, 12, '#3e3025');
      ctx.fillStyle = 'rgba(214, 190, 158, 0.22)'; ctx.fillRect(466, 588, 188, 2.4);
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = 'rgba(6, 5, 4, 0.6)'; ctx.lineWidth = 2.4; ctx.strokeRect(480, 606 + i * 36, 160, 31);
        disc(ctx, 560, 621 + i * 36, 3.4, 'rgba(188, 164, 120, 0.56)');
      }
      grunge(ctx, 466, 588, 188, 130, { seed: 1341, alpha: 0.52, cell: 20, cellY: 18, dark: [4, 4, 5], light: [146, 132, 114] });
      /* set */
      rect(ctx, 488, 470, 146, 124, '#121519');
      poly2(ctx, [[488, 470], [502, 458], [622, 458], [634, 470]], '#1d2228');
      ctx.strokeStyle = 'rgba(150, 168, 184, 0.24)'; ctx.lineWidth = 2; ctx.strokeRect(489, 471, 144, 122);
      const sx = 500, sy = 484, sw = 108, sh = 88;
      rect(ctx, sx - 3, sy - 3, sw + 6, sh + 6, '#04070c');
      ctx.fillStyle = lg(ctx, sx, sy, sx + sw, sy + sh, [[0, '#587892'], [0.45, '#c0d8ea'], [0.62, '#dcecf8'], [1, '#7090a4']]);
      ctx.fillRect(sx + 2, sy + 2, sw - 4, sh - 4);
      ctx.save(); ctx.beginPath(); ctx.rect(sx + 2, sy + 2, sw - 4, sh - 4); ctx.clip();
      const rs = rng(1343);
      for (let y = sy + 2; y < sy + sh - 2; y += 3) { ctx.fillStyle = 'rgba(8, 16, 26, ' + (0.14 + rs() * 0.2) + ')'; ctx.fillRect(sx + 2, y, sw - 4, 1.3); }
      for (let i = 0; i < 96; i++) { ctx.fillStyle = 'rgba(240, 248, 255, ' + (0.18 + rs() * 0.42) + ')'; ctx.fillRect(sx + 2 + rs() * (sw - 16), sy + 2 + rs() * (sh - 8), 2 + rs() * 10, 1.4); }
      for (let i = 0; i < 28; i++) { ctx.fillStyle = 'rgba(6, 12, 20, ' + (0.16 + rs() * 0.3) + ')'; ctx.fillRect(sx + 2 + rs() * (sw - 24), sy + 2 + rs() * (sh - 6), 4 + rs() * 16, 1.8); }
      /* something in the static that does not resolve */
      soft(ctx, sx + sw * 0.52, sy + sh * 0.6, 24, 30, [24, 42, 60], 0.5);
      soft(ctx, sx + sw * 0.52, sy + sh * 0.32, 12, 14, [24, 42, 60], 0.4);
      /* roll bar */
      ctx.fillStyle = 'rgba(226, 240, 252, 0.24)'; ctx.fillRect(sx + 2, sy + 24, sw - 4, 7);
      ctx.fillStyle = 'rgba(8, 14, 22, 0.28)'; ctx.fillRect(sx + 2, sy + 31, sw - 4, 4);
      ctx.restore();
      /* glass bulge */
      poly2(ctx, [[sx + 6, sy + 6], [sx + 40, sy + 6], [sx + 16, sy + 60], [sx + 6, sy + 70]], 'rgba(236, 246, 255, 0.16)');
      /* bezel: strip, knobs, power LED */
      rect(ctx, 502, 580, 46, 6, 'rgba(150, 160, 170, 0.24)');
      disc(ctx, 602, 583, 4.6, '#1c2228'); disc(ctx, 616, 582, 4.6, '#1c2228');
      disc(ctx, 602, 583, 1.6, 'rgba(190, 204, 216, 0.6)'); disc(ctx, 616, 582, 1.6, 'rgba(190, 204, 216, 0.6)');
      disc(ctx, 492, 582, 2.2, 'rgba(255, 96, 72, 0.9)');
      /* rabbit ears */
      ctx.strokeStyle = '#2a3038'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(556, 458); ctx.lineTo(520, 408); ctx.moveTo(560, 458); ctx.lineTo(608, 396); ctx.stroke();
      disc(ctx, 560, 456, 5, '#1a1f25');
      /* the light it throws */
      glow(ctx, 554, 528, 300, [140, 190, 228], 0.3);
      glow(ctx, 554, 528, 96, [206, 230, 248], 0.34);
      soft(ctx, 610, 190, 320, 120, [118, 168, 208], 0.14);
      soft(ctx, 480, 500, 150, 220, [120, 168, 206], 0.14);
    })();

    /* ---------------- window: torn curtains, night lot outside ---------------- */
    (function win() {
      const wx = 678, wy = 318, ww = 184, wh = 230;
      rect(ctx, wx - 12, wy - 12, ww + 24, wh + 24, '#20262a');
      ctx.fillStyle = lg(ctx, 0, wy, 0, wy + wh, [[0, '#0a1322'], [0.5, '#152a44'], [0.8, '#2e4a66'], [1, '#3c5a70']]);
      ctx.fillRect(wx, wy, ww, wh);
      glow(ctx, wx + 46, wy + 150, 66, [255, 178, 104], 0.5);
      disc(ctx, wx + 46, wy + 150, 3, 'rgba(255, 226, 180, 0.9)');
      poly2(ctx, [[wx, wy + 128], [wx + 52, wy + 122], [wx + 112, wy + 130], [wx + 184, wy + 112], [wx + 184, wy + 146], [wx, wy + 156]], 'rgba(6, 12, 20, 0.86)');
      ctx.strokeStyle = 'rgba(8, 14, 22, 0.9)'; ctx.lineWidth = 3;
      for (const ry of [wy + 166, wy + 186, wy + 206]) { ctx.beginPath(); ctx.moveTo(wx, ry); ctx.lineTo(wx + ww, ry); ctx.stroke(); }
      ctx.lineWidth = 5;
      for (const rx of [wx + 22, wx + 92, wx + 162]) { ctx.beginPath(); ctx.moveTo(rx, wy + 154); ctx.lineTo(rx, wy + wh); ctx.stroke(); }
      streaks(ctx, wx, wy, ww, wh, { seed: 1351, alpha: 0.44, c: [8, 16, 26], cell: 2, cellY: 46, th: 0.5, comp: 'source-over' });
      ctx.fillStyle = '#2c3236';
      ctx.fillRect(wx + ww / 2 - 4, wy, 8, wh); ctx.fillRect(wx, wy + wh * 0.46 - 4, ww, 8);
      ctx.fillStyle = 'rgba(170, 196, 214, 0.2)'; ctx.fillRect(wx + ww / 2 - 4, wy, 2, wh);
      ctx.strokeStyle = '#7e7c6c'; ctx.lineWidth = 8; ctx.strokeRect(wx, wy, ww, wh);
      ctx.strokeStyle = 'rgba(20, 22, 22, 0.8)'; ctx.lineWidth = 2; ctx.strokeRect(wx + 5, wy + 5, ww - 10, wh - 10);
      rect(ctx, wx - 18, wy + wh + 4, ww + 36, 14, '#6d6c60');
      ctx.fillStyle = 'rgba(214, 218, 206, 0.3)'; ctx.fillRect(wx - 18, wy + wh + 4, ww + 36, 2.6);
      ctx.fillStyle = 'rgba(4, 7, 10, 0.6)'; ctx.fillRect(wx - 10, wy + wh + 18, ww + 20, 5);
      /* rod + rings */
      ctx.strokeStyle = '#2a221b'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(wx - 38, wy - 16); ctx.lineTo(wx + ww + 38, wy - 16); ctx.stroke();
      ctx.lineWidth = 2;
      for (let i = 0; i < 10; i++) { ctx.strokeStyle = 'rgba(170, 150, 118, 0.46)'; ctx.beginPath(); ctx.arc(wx - 32 + i * 27, wy - 12, 5, 0, TAU); ctx.stroke(); }
      /* left curtain: hangs short, bottom torn away */
      const cL = [[wx - 36, wy - 12], [wx + 26, wy - 12], [wx + 22, wy + 64], [wx + 28, wy + 120], [wx + 16, wy + 104], [wx + 10, wy + 150], [wx - 2, wy + 122], [wx - 10, wy + 172], [wx - 22, wy + 146], [wx - 34, wy + 96]];
      poly2(ctx, cL, lg(ctx, 0, wy - 12, 0, wy + 172, [[0, '#7a6440'], [0.5, '#98804e'], [1, '#56452e']]));
      ctx.save(); ctx.beginPath(); ctx.moveTo(cL[0][0], cL[0][1]); for (let i = 1; i < cL.length; i++) ctx.lineTo(cL[i][0], cL[i][1]); ctx.closePath(); ctx.clip();
      for (const fx of [-22, -8, 6, 18]) { ctx.strokeStyle = 'rgba(40, 28, 16, 0.42)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(wx + fx, wy - 10); ctx.quadraticCurveTo(wx + fx + 6, wy + 70, wx + fx - 2, wy + 170); ctx.stroke(); ctx.strokeStyle = 'rgba(214, 190, 140, 0.2)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(wx + fx + 5, wy - 10); ctx.quadraticCurveTo(wx + fx + 11, wy + 70, wx + fx + 3, wy + 160); ctx.stroke(); }
      ctx.restore();
      /* right curtain: fuller, still hanging to the sill */
      const cR = [[wx + ww + 38, wy - 12], [wx + ww - 22, wy - 12], [wx + ww - 28, wy + 88], [wx + ww - 20, wy + 150], [wx + ww - 34, wy + 130], [wx + ww - 40, wy + 196], [wx + ww - 56, wy + 170], [wx + ww - 58, wy + 214], [wx + ww - 78, wy + 186], [wx + ww - 84, wy + 208], [wx + ww - 96, wy + 148], [wx + ww - 88, wy + 60]];
      poly2(ctx, cR, lg(ctx, 0, wy - 12, 0, wy + 214, [[0, '#6e5a3a'], [0.45, '#8a7246'], [1, '#4a3b28']]));
      ctx.save(); ctx.beginPath(); ctx.moveTo(cR[0][0], cR[0][1]); for (let i = 1; i < cR.length; i++) ctx.lineTo(cR[i][0], cR[i][1]); ctx.closePath(); ctx.clip();
      for (const fx of [-16, -34, -52, -68]) { ctx.strokeStyle = 'rgba(34, 24, 14, 0.44)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(wx + ww + fx, wy - 10); ctx.quadraticCurveTo(wx + ww + fx - 4, wy + 100, wx + ww + fx + 2, wy + 214); ctx.stroke(); ctx.strokeStyle = 'rgba(210, 186, 136, 0.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(wx + ww + fx + 6, wy - 10); ctx.quadraticCurveTo(wx + ww + fx + 2, wy + 100, wx + ww + fx + 8, wy + 210); ctx.stroke(); }
      ctx.restore();
    })();
    /* window light on the wall around it */
    soft(ctx, 770, 432, 210, 170, [108, 144, 180], 0.14);

    /* ---------------- PTAC unit under the window: base on the floor line (720) ---------------- */
    rect(ctx, 694, 582, 152, 138, lg(ctx, 0, 582, 0, 720, [[0, '#565c64'], [0.4, '#3e444c'], [1, '#22262c']]));
    ctx.fillStyle = 'rgba(206, 214, 220, 0.24)'; ctx.fillRect(694, 582, 152, 3);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = 'rgba(8, 10, 14, 0.66)'; ctx.fillRect(706, 598 + i * 9, 128, 4);
      ctx.fillStyle = 'rgba(170, 182, 192, 0.18)'; ctx.fillRect(706, 602 + i * 9, 128, 1.2);
    }
    rect(ctx, 706, 696, 128, 14, '#15191e');
    ctx.fillStyle = 'rgba(170, 182, 192, 0.2)'; ctx.fillRect(706, 696, 128, 1.6);
    ctx.fillStyle = 'rgba(2, 4, 7, 0.5)'; ctx.fillRect(694, 716, 152, 4);
    grunge(ctx, 694, 582, 152, 138, { seed: 1352, alpha: 0.5, cell: 16, cellY: 14, dark: [4, 6, 8], light: [160, 172, 180] });

    /* ---------------- nightstand + lamp left burning ---------------- */
    (function lamp() {
      rect(ctx, 872, 606, 70, 110, lg(ctx, 0, 606, 0, 716, [[0, '#33271d'], [0.5, '#251c15'], [1, '#120e0b']]));
      rect(ctx, 868, 598, 78, 10, '#3d2f23');
      ctx.fillStyle = 'rgba(216, 192, 158, 0.24)'; ctx.fillRect(868, 598, 78, 2.2);
      ctx.strokeStyle = 'rgba(6, 5, 4, 0.6)'; ctx.lineWidth = 2; ctx.strokeRect(878, 616, 58, 28); ctx.strokeRect(878, 650, 58, 28);
      disc(ctx, 907, 630, 3, 'rgba(190, 166, 122, 0.6)'); disc(ctx, 907, 664, 3, 'rgba(190, 166, 122, 0.6)');
      ell(ctx, 907, 596, 20, 5, '#15110d');
      rect(ctx, 902, 562, 10, 36, '#241c15');
      poly2(ctx, [[880, 566], [934, 566], [946, 520], [868, 520]], lg(ctx, 0, 520, 0, 566, [[0, '#9a7440'], [0.45, '#ffcf8e'], [1, '#c08a4c']]));
      ctx.fillStyle = 'rgba(255, 244, 218, 0.5)'; ctx.fillRect(878, 521, 58, 3);
      ctx.strokeStyle = 'rgba(70, 44, 22, 0.4)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(886, 522); ctx.lineTo(890, 564); ctx.moveTo(906, 522); ctx.lineTo(907, 564); ctx.moveTo(928, 522); ctx.lineTo(924, 564); ctx.stroke();
      ctx.strokeStyle = 'rgba(34, 26, 18, 0.9)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(912, 566); ctx.lineTo(914, 590); ctx.stroke();
      glow(ctx, 906, 544, 150, [255, 170, 96], 0.34);
      glow(ctx, 906, 542, 46, [255, 214, 156], 0.5);
      soft(ctx, 906, 516, 110, 80, [255, 164, 92], 0.16);
      soft(ctx, 906, 606, 84, 26, [255, 164, 92], 0.16);
    })();

    /* ---------------- the bed: unmade, dent still in the mattress ---------------- */
    (function bed() {
      /* headboard */
      poly2(ctx, [[944, 500], [1160, 500], [1160, 606], [944, 606]], lg(ctx, 944, 0, 1160, 0, [[0, '#3a2a1f'], [0.5, '#2c2018'], [1, '#1a120d']]));
      ctx.fillStyle = 'rgba(214, 186, 148, 0.26)'; ctx.fillRect(944, 500, 216, 3.4);
      for (let i = 0; i < 3; i++) { ctx.strokeStyle = 'rgba(6, 5, 4, 0.55)'; ctx.lineWidth = 3; ctx.strokeRect(958 + i * 66, 516, 56, 78); }
      grunge(ctx, 944, 500, 216, 106, { seed: 1361, alpha: 0.5, cell: 18, cellY: 16, dark: [4, 4, 5], light: [150, 132, 110] });
      /* floor shadow under the bed */
      soft(ctx, 1064, 878, 260, 62, [2, 4, 8], 0.66);
      poly2(ctx, [[884, 812], [1284, 804], [1312, 908], [906, 946]], 'rgba(2, 4, 7, 0.6)');
      /* skirt + base */
      poly2(ctx, [[874, 824], [1288, 812], [1292, 896], [880, 936]], lg(ctx, 0, 812, 0, 936, [[0, '#1d1d22'], [1, '#0b0c10']]));
      /* mattress top: sheet */
      const top = [[948, 600], [1152, 600], [1288, 806], [874, 806]];
      poly2(ctx, top, lg(ctx, 0, 600, 0, 806, [[0, '#8e8a86'], [0.45, '#a6a29c'], [1, '#6f6c6c']]));
      ctx.save(); clipPoly([[948, 600], [1152, 600], [1288, 806], [874, 806]]);
      /* sheet wrinkles radiating from the dent, plus stains */
      ctx.strokeStyle = 'rgba(40, 38, 40, 0.3)'; ctx.lineWidth = 2.2;
      for (const wl of [[1000, 640, 960, 690], [1100, 640, 1180, 690], [1040, 652, 1020, 700], [1120, 700, 1230, 760], [960, 700, 910, 760]]) {
        ctx.beginPath(); ctx.moveTo(wl[0], wl[1]); ctx.quadraticCurveTo((wl[0] + wl[2]) / 2 + 14, (wl[1] + wl[3]) / 2, wl[2], wl[3]); ctx.stroke();
      }
      soft(ctx, 1010, 648, 44, 18, [150, 132, 88], 0.3);
      soft(ctx, 1234, 764, 40, 20, [120, 104, 76], 0.3);
      ctx.restore();
      /* pillows: one square, one knocked askew */
      ctx.save(); ctx.translate(1002, 620);
      poly2(ctx, [[-42, -18], [38, -22], [46, 14], [-36, 18]], lg(ctx, 0, -22, 0, 18, [[0, '#c2beb6'], [1, '#8a8680']]));
      poly2(ctx, [[-42, -18], [38, -22], [40, -14], [-40, -10]], 'rgba(240, 238, 230, 0.34)');
      ctx.strokeStyle = 'rgba(40, 38, 40, 0.32)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, -16); ctx.quadraticCurveTo(4, 0, -2, 16); ctx.stroke();
      ctx.restore();
      ctx.save(); ctx.translate(1104, 622); ctx.rotate(0.16);
      poly2(ctx, [[-44, -20], [40, -20], [46, 18], [-38, 20]], lg(ctx, 0, -20, 0, 20, [[0, '#b6b4ae'], [1, '#7c7a76']]));
      poly2(ctx, [[-44, -20], [40, -20], [41, -12], [-42, -12]], 'rgba(238, 234, 226, 0.3)');
      ctx.strokeStyle = 'rgba(36, 34, 36, 0.34)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(8, -18); ctx.quadraticCurveTo(-2, 0, 10, 18); ctx.stroke();
      ctx.restore();
      /* duvet: kicked down, thrown over the near edge, dent where someone lay */
      const duvTop = [[930, 664], [1186, 660], [1288, 806], [874, 806]];
      poly2(ctx, duvTop, lg(ctx, 0, 660, 0, 806, [[0, '#46595c'], [0.5, '#3a4c50'], [1, '#2c3d42']]));
      const duvDrape = [[874, 806], [1288, 806], [1282, 892], [1190, 904], [1080, 886], [966, 918], [900, 926]];
      poly2(ctx, duvDrape, lg(ctx, 0, 806, 0, 926, [[0, '#22343a'], [0.5, '#18272c'], [1, '#0c1519']]));
      /* folds across the duvet top */
      ctx.save(); clipPoly([[874, 660], [1288, 660], [1288, 928], [874, 928]]);
      ctx.strokeStyle = 'rgba(4, 8, 10, 0.46)'; ctx.lineWidth = 4;
      for (const fl of [[966, 668, 930, 800], [1040, 668, 1006, 812], [1106, 664, 1128, 816], [1170, 668, 1224, 806]]) {
        ctx.beginPath(); ctx.moveTo(fl[0], fl[1]); ctx.quadraticCurveTo((fl[0] + fl[2]) / 2 - 12, (fl[1] + fl[3]) / 2, fl[2], fl[3]); ctx.stroke();
        ctx.strokeStyle = 'rgba(176, 200, 198, 0.16)'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(fl[0] + 16, fl[1] + 8); ctx.quadraticCurveTo((fl[0] + fl[2]) / 2 + 4, (fl[1] + fl[3]) / 2, fl[2] + 16, fl[3] - 4); ctx.stroke();
        ctx.strokeStyle = 'rgba(4, 8, 10, 0.46)'; ctx.lineWidth = 4;
      }
      /* drape folds falling to the floor */
      ctx.strokeStyle = 'rgba(2, 5, 7, 0.55)'; ctx.lineWidth = 6;
      for (const dx2 of [912, 986, 1064, 1140, 1214, 1266]) { ctx.beginPath(); ctx.moveTo(dx2, 812); ctx.quadraticCurveTo(dx2 + 10, 866, dx2 - 6, 924); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(150, 176, 178, 0.2)'; ctx.lineWidth = 3;
      for (const dx2 of [932, 1008, 1088, 1164, 1238]) { ctx.beginPath(); ctx.moveTo(dx2, 814); ctx.quadraticCurveTo(dx2 + 8, 862, dx2 - 4, 908); ctx.stroke(); }
      /* body dent: hollow in the mattress, cold light pooling in it */
      ctx.save(); ctx.globalCompositeOperation = 'multiply';
      soft(ctx, 1066, 726, 96, 36, [8, 14, 20], 0.72);
      ctx.restore();
      soft(ctx, 1052, 716, 60, 18, [150, 182, 200], 0.14);
      ctx.restore();
      /* duvet lip highlight along the near edge */
      ctx.strokeStyle = 'rgba(190, 210, 206, 0.26)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(874, 806); ctx.lineTo(1288, 806); ctx.stroke();
      /* TV light raking the left corner of the bed, lamp warming the far edge */
      soft(ctx, 930, 680, 70, 60, [140, 190, 226], 0.16);
      soft(ctx, 960, 620, 56, 34, [255, 176, 104], 0.16);
      /* torn blanket edge near the left corner: pale sheet showing */
      poly2(ctx, [[926, 664], [986, 662], [954, 706], [900, 724]], 'rgba(168, 164, 156, 0.66)');
    })();

    /* ---------------- carpet: pattern in perspective, stains, worn path ---------------- */
    (function carpet() {
      ctx.save(); clipPoly([[BX0, BB], [BX1, BB], [1600, 1000], [0, 1000]]);
      /* trellis lines running to the vanishing point + cross rows widening forward */
      ctx.strokeStyle = 'rgba(120, 116, 110, 0.14)'; ctx.lineWidth = 2;
      for (let i = -12; i <= 12; i++) { ctx.beginPath(); ctx.moveTo(VPX + i * 26, BB); ctx.lineTo(VPX + i * 120, 1000); ctx.stroke(); }
      for (const yb of [734, 756, 788, 832, 888, 956]) { ctx.beginPath(); ctx.moveTo(0, yb); ctx.lineTo(1600, yb); ctx.stroke(); }
      /* carpet mottling + wear path from bed to bathroom */
      grunge(ctx, 0, BB, 1600, 280, { seed: 1371, alpha: 0.6, cell: 46, cellY: 20, dark: [4, 6, 9], light: [140, 142, 144], lo: 0.4, hi: 0.66 });
      soft(ctx, 620, 860, 260, 70, [120, 120, 124], 0.16);
      /* wine-dark stain near the bathroom door + smaller spot by the bed */
      ctx.save(); ctx.globalCompositeOperation = 'multiply';
      soft(ctx, 372, 884, 74, 24, [44, 18, 16], 0.72);
      soft(ctx, 350, 872, 30, 12, [30, 12, 12], 0.6);
      soft(ctx, 836, 902, 48, 16, [34, 22, 18], 0.5);
      soft(ctx, 1246, 950, 120, 26, [4, 7, 10], 0.5);
      ctx.restore();
      ctx.restore();
    })();

    /* ---------------- floor debris: grounded, clumped, with contact shadows ---------------- */
    /* kept left of x 874 so no sheet lands on the duvet drape */
    papers(ctx, 640, 860, 230, 95, 5, 1381, 'rgba(150, 146, 132, 0.5)', 'rgba(4, 6, 9, 0.5)');
    papers(ctx, 250, 892, 190, 70, 3, 1382, 'rgba(132, 130, 120, 0.44)', 'rgba(4, 6, 9, 0.5)');
    shards(ctx, 560, 742, 190, 110, 16, 1383, [176, 200, 216]);
    /* a single lost shoe on its side by the dresser */
    (function shoe() {
      ctx.save(); ctx.translate(598, 852); ctx.rotate(0.34);
      soft(ctx, 4, 10, 40, 9, [2, 4, 7], 0.6);
      poly2(ctx, [[-30, -4], [-18, -24], [10, -26], [22, -10], [38, -6], [36, 6], [-26, 8]], '#1e1814');
      poly2(ctx, [[-30, -4], [-18, -24], [10, -26], [16, -16], [-22, -12]], 'rgba(110, 84, 58, 0.4)');
      ctx.fillStyle = 'rgba(214, 196, 166, 0.24)'; ctx.fillRect(-26, 4, 62, 2);
      ctx.restore();
    })();
    /* dropped remote by the bed */
    (function remote() {
      ctx.save(); ctx.translate(812, 852); ctx.rotate(-0.5);
      soft(ctx, 2, 4, 18, 5, [2, 4, 7], 0.6);
      poly2(ctx, [[-16, -4], [16, -5], [17, 4], [-15, 5]], '#13161a');
      ctx.fillStyle = 'rgba(170, 184, 196, 0.2)'; ctx.fillRect(-14, -4, 28, 1.4);
      for (let i = 0; i < 4; i++) disc(ctx, -10 + i * 6.6, 0, 1.4, 'rgba(150, 158, 164, 0.5)');
      ctx.restore();
    })();

    /* ---------------- light wraps: TV wedge on the floor, dust in the beam ---------------- */
    beam(ctx, { x0: 554, y0: 590, x1: 520, y1: 986, w0: 62, w1: 280, c: [140, 190, 228], a: 0.12, midA: 0.22, blur: 18 });
    soft(ctx, 640, 800, 300, 80, [120, 170, 208], 0.1);
    motes(ctx, { n: 54, x: 470, y: 470, w: 260, h: 330, c: [188, 216, 240], a: 0.26, seed: 1391, rMin: 0.8, rMax: 2.4 });
    motes(ctx, { n: 26, x: 840, y: 520, w: 150, h: 160, c: [255, 212, 158], a: 0.24, seed: 1392, rMin: 0.7, rMax: 2 });
  }

  /* ================================== CTA ================================== */
  /* Rooftop night over the city: four silhouettes at the parapet, one tripod,
     a string of festoon bulbs, wet membrane roof holding every light. */
  function cta(ctx) {
    const PAR = 588, FLOOR = 690;
    ctx.fillStyle = '#04070e'; ctx.fillRect(0, 0, W, H);

    /* ---------------- night sky ---------------- */
    ctx.fillStyle = lg(ctx, 0, 0, 0, PAR, [[0, '#03060d'], [0.35, '#071020'], [0.62, '#0e1c32'], [0.82, '#1a2c46'], [0.94, '#2c3c52'], [1, '#3c4250']]);
    ctx.fillRect(0, 0, W, PAR);
    stars(ctx, 120, 330, 1401, 0.7);
    cloudDeck(ctx, { rx: 0, ry: 0, rw: W, rh: 360, res: 3, seed: 1402, cell: 120, cellY: 40, oct: 5, warp: 0.8, th: 0.52, soft: 0.26, dark: [6, 10, 20], mid: [18, 28, 46], light: [70, 84, 106], aMax: 0.72, gradA: [1, 0.42] });
    cloudDeck(ctx, { rx: 0, ry: 380, rw: W, rh: 210, res: 3, seed: 1403, cell: 88, cellY: 30, oct: 5, warp: 0.7, th: 0.54, soft: 0.18, dark: [40, 38, 46], mid: [96, 74, 66], light: [190, 132, 92], aMax: 0.4, gradA: [0.25, 1], comp: 'screen' });
    /* city glow band above the skyline */
    ctx.fillStyle = lg(ctx, 0, 400, 0, PAR, [[0, 'rgba(255, 170, 100, 0)'], [0.6, 'rgba(228, 142, 92, 0.14)'], [1, 'rgba(255, 170, 110, 0.24)']]);
    ctx.fillRect(0, 400, W, PAR - 400);

    /* ---------------- skyline: far haze layer ---------------- */
    (function farCity() {
      const r1 = rng(1404);
      let x = -20;
      while (x < W) {
        const bw = 40 + r1() * 78, bh = 54 + r1() * 114, ty = 562 - bh;
        rect(ctx, x, ty, bw, bh + 40, '#131f33');
        /* a few hazy windows */
        const n = 2 + Math.floor(r1() * 5);
        for (let i = 0; i < n; i++) { ctx.fillStyle = 'rgba(255, 198, 130, ' + (0.16 + r1() * 0.22) + ')'; ctx.fillRect(x + 6 + r1() * (bw - 14), ty + 8 + r1() * (bh - 16), 4, 5); }
        x += bw + 2 + r1() * 10;
      }
      /* atmospheric veil over the far layer */
      ctx.fillStyle = 'rgba(34, 48, 70, 0.34)'; ctx.fillRect(0, 380, W, 210);
    })();

    /* ---------------- skyline: near layer with lit windows ---------------- */
    (function nearCity() {
      const r2 = rng(1405);
      let x = -30;
      while (x < W) {
        const bw = 54 + r2() * 96, bh = 84 + r2() * 168, ty = 590 - bh;
        rect(ctx, x, ty, bw, bh + 30, '#0a1320');
        if (r2() < 0.5) rect(ctx, x + bw * 0.2, ty - 8, bw * 0.32, 8, '#0a1320');
        if (r2() < 0.36) { rect(ctx, x + bw * 0.64, ty - 28, 3, 28, '#0a1320'); disc(ctx, x + bw * 0.64 + 1.5, ty - 28, 2, 'rgba(255, 96, 80, 0.7)'); }
        /* water tank on a few roofs */
        if (r2() < 0.2) { rect(ctx, x + bw * 0.16, ty - 22, 18, 16, '#0a1320'); rect(ctx, x + bw * 0.16 - 2, ty - 26, 22, 4, '#0a1320'); }
        const cols = Math.floor((bw - 14) / 13), rows = Math.floor((bh - 14) / 16);
        for (let c = 0; c < cols; c++) for (let rr = 0; rr < rows; rr++) {
          if (r2() < 0.24) {
            const warm = r2() < 0.68;
            ctx.fillStyle = warm ? 'rgba(255, 190, 110, ' + (0.32 + r2() * 0.52) + ')' : 'rgba(150, 200, 230, ' + (0.22 + r2() * 0.4) + ')';
            ctx.fillRect(x + 8 + c * 13, ty + 12 + rr * 16, 6, 8);
          }
        }
        x += bw + 4 + r2() * 16;
      }
      /* the tall tower right of centre with a red beacon */
      const tw = 94, tx = 1152, tt = 198;
      rect(ctx, tx, tt, tw, PAR - tt + 20, '#0a1320');
      poly2(ctx, [[tx - 4, tt], [tx + 22, tt - 24], [tx + tw - 22, tt - 24], [tx + tw + 4, tt]], '#0a1320');
      rect(ctx, tx + tw / 2 - 3, tt - 68, 6, 46, '#0a1320');
      for (let rr = 0; rr < 9; rr++) {
        ctx.fillStyle = rr % 3 === 0 ? 'rgba(150, 200, 230, 0.34)' : 'rgba(255, 190, 110, 0.3)';
        ctx.fillRect(tx + 12 + (rr % 2) * 42, tt + 26 + rr * 40, 26, 5);
      }
      /* rim of city glow along roof edges of the near towers */
      const r3 = rng(1406);
      for (let i = 0; i < 16; i++) {
        const lx = r3() * W, lw = 30 + r3() * 70, ly = 590 - (70 + r3() * 190);
        ctx.fillStyle = 'rgba(120, 150, 186, 0.16)'; ctx.fillRect(lx, ly, lw, 1.6);
      }
      /* beacon */
      glow(ctx, tx + tw / 2, tt - 68, 96, [255, 70, 54], 0.44);
      glow(ctx, tx + tw / 2, tt - 68, 26, [255, 130, 100], 0.8);
      disc(ctx, tx + tw / 2, tt - 68, 4.4, '#ffe0d2');
      soft(ctx, tx + tw / 2, tt - 70, 190, 60, [255, 80, 60], 0.1);
      /* low band of street haze at the tower base */
      ctx.fillStyle = lg(ctx, 0, 500, 0, PAR, [[0, 'rgba(255, 168, 104, 0)'], [1, 'rgba(255, 168, 104, 0.16)']]);
      ctx.fillRect(0, 500, W, PAR - 500);
    })();

    /* ---------------- parapet: coping cap, face, grime ---------------- */
    rect(ctx, 0, PAR, W, 20, '#26303c');
    ctx.fillStyle = 'rgba(196, 212, 228, 0.36)'; ctx.fillRect(0, PAR, W, 3);
    ctx.fillStyle = 'rgba(4, 7, 12, 0.5)'; ctx.fillRect(0, PAR + 18, W, 4);
    ctx.fillStyle = lg(ctx, 0, PAR + 20, 0, FLOOR + 4, [[0, '#1c2533'], [0.4, '#18202c'], [1, '#0e141e']]);
    ctx.fillRect(0, PAR + 20, W, FLOOR + 4 - PAR - 20);
    grunge(ctx, 0, PAR + 20, W, 86, { seed: 1411, alpha: 0.6, cell: 30, cellY: 18, dark: [4, 6, 10], light: [132, 146, 160], lo: 0.4, hi: 0.64 });
    streaks(ctx, 0, PAR + 20, W, 84, { seed: 1412, alpha: 0.5, c: [4, 7, 11], cell: 2.2, cellY: 60, th: 0.5 });
    /* warm kiss from the city on the cap */
    ctx.fillStyle = lg(ctx, 0, PAR, W, PAR, [[0, 'rgba(255, 176, 110, 0.1)'], [0.5, 'rgba(255, 176, 110, 0.24)'], [1, 'rgba(255, 176, 110, 0.12)']]);
    ctx.fillRect(0, PAR, W, 3.4);
    /* chipped coping */
    for (const cp of [[214, 16], [806, 12], [1298, 18], [1506, 10]]) {
      ctx.fillStyle = '#0c121b'; ctx.fillRect(cp[0], PAR, cp[1], 6);
      ctx.fillStyle = 'rgba(196, 212, 228, 0.2)'; ctx.fillRect(cp[0] + 2, PAR + 6, cp[1] - 4, 1.4);
    }

    /* ---------------- wet roof floor ---------------- */
    ctx.fillStyle = lg(ctx, 0, FLOOR, 0, H, [[0, '#16202e'], [0.3, '#101927'], [0.65, '#0a111c'], [1, '#05080f']]);
    ctx.fillRect(0, FLOOR, W, H - FLOOR);
    /* shadow of the parapet on the roof */
    ctx.fillStyle = lg(ctx, 0, FLOOR, 0, FLOOR + 26, [[0, 'rgba(2, 4, 8, 0.66)'], [1, 'rgba(2, 4, 8, 0)']]);
    ctx.fillRect(0, FLOOR, W, 26);
    grunge(ctx, 0, FLOOR, W, H - FLOOR, { seed: 1413, alpha: 0.58, cell: 46, cellY: 18, dark: [3, 5, 9], light: [120, 138, 158], lo: 0.4, hi: 0.64 });
    /* membrane seams: long roof rolls with a faint stitch ridge */
    for (const sy of [724, 776, 846, 932]) {
      ctx.fillStyle = 'rgba(2, 4, 8, 0.5)'; ctx.fillRect(0, sy, W, 3);
      ctx.fillStyle = 'rgba(150, 172, 196, 0.14)'; ctx.fillRect(0, sy + 3, W, 1.6);
    }
    for (const sx of [330, 940, 1330]) {
      ctx.fillStyle = 'rgba(2, 4, 8, 0.4)'; ctx.fillRect(sx, FLOOR, 3, H - FLOOR);
    }
    /* ---- puddles: mirrors of the skyline + bulbs ---- */
    (function puddles() {
      const set = [[760, 908, 318, 44, 21], [384, 822, 122, 20, 22], [1346, 936, 190, 26, 23], [1126, 790, 86, 13, 24]];
      for (let i = 0; i < set.length; i++) {
        const p = set[i];
        /* damp ring + dark basin edge */
        ell(ctx, p[0], p[1] + 4, p[2] + 12, p[3] + 6, 'rgba(2, 4, 8, 0.5)');
        ctx.save();
        ctx.beginPath(); ctx.ellipse(p[0], p[1], p[2], p[3], 0, 0, TAU); ctx.clip();
        ctx.fillStyle = lg(ctx, 0, p[1] - p[3], 0, p[1] + p[3], [[0, 'rgba(28, 44, 68, 0.94)'], [0.42, 'rgba(14, 26, 44, 0.94)'], [1, 'rgba(5, 10, 18, 0.96)']]);
        ctx.fillRect(p[0] - p[2], p[1] - p[3], p[2] * 2, p[3] * 2);
        /* city smear: window glints mirrored horizontally */
        const rp = rng(1420 + i);
        for (let k = 0; k < 26; k++) {
          const gx = p[0] + (rp() - 0.5) * p[2] * 1.7, gy = p[1] + (rp() - 0.5) * p[3] * 1.2;
          ctx.fillStyle = rp() < 0.6 ? 'rgba(255, 186, 108, ' + (0.14 + rp() * 0.24) + ')' : 'rgba(140, 190, 224, ' + (0.1 + rp() * 0.2) + ')';
          ctx.fillRect(gx, gy, 4 + rp() * 14, 1.6);
        }
        ctx.restore();
        /* water rim highlights */
        ctx.strokeStyle = 'rgba(176, 198, 220, 0.26)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(p[0], p[1], p[2] - 2, p[3] - 1, 0, 3.3, 4.1); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(p[0], p[1], p[2] - 2, p[3] - 1, 0, 0.35, 0.95); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 180, 110, 0.2)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(p[0], p[1], p[2] - 3, p[3] - 2, 0, 5.2, 5.8); ctx.stroke();
      }
      /* reflections of the light sources on wet ground */
      shimmer(ctx, { x: 760, y0: 878, y1: 946, w: 300, n: 28, c: [255, 182, 108], a: 0.3, seed: 1431, thick: 2.6 });
      shimmer(ctx, { x: 330, y0: 906, y1: 962, w: 190, n: 18, c: [255, 180, 106], a: 0.24, seed: 1432, thick: 2.2 });
      shimmer(ctx, { x: 1230, y0: 820, y1: 900, w: 150, n: 16, c: [255, 120, 96], a: 0.24, seed: 1433, thick: 2 });
      shimmer(ctx, { x: 1180, y0: 950, y1: 992, w: 230, n: 22, c: [255, 178, 106], a: 0.26, seed: 1434, thick: 2.4 });
      shimmer(ctx, { x: 520, y0: 752, y1: 792, w: 160, n: 12, c: [150, 194, 226], a: 0.18, seed: 1435, thick: 1.6 });
    })();

    /* ---------------- roof plant: AC condenser bottom-left ---------------- */
    (function ac() {
      const x = 30, y = 744, w = 222, h = 168;
      soft(ctx, x + w / 2 + 6, y + h + 6, w * 0.62, 22, [1, 3, 6], 0.7);
      /* curb */
      rect(ctx, x + 8, y + h - 12, w - 16, 22, '#0a0f16');
      /* top face, seen slightly from above */
      poly2(ctx, [[x + 6, y - 14], [x + w - 10, y - 14], [x + w, y], [x, y]], lg(ctx, 0, y - 14, 0, y, [[0, '#2a3644'], [1, '#18222e']]));
      ctx.fillStyle = 'rgba(186, 206, 224, 0.28)'; ctx.fillRect(x + 8, y - 14, w - 20, 2.2);
      /* front face */
      rect(ctx, x, y, w, h, lg(ctx, x, 0, x + w, 0, [[0, '#1a2634'], [0.4, '#22303f'], [0.8, '#111a25'], [1, '#0a1018']]));
      /* fan shroud + grille */
      disc(ctx, x + 84, y + 76, 58, '#0c131c');
      ctx.strokeStyle = 'rgba(150, 172, 194, 0.3)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x + 84, y + 76, 58, 0, TAU); ctx.stroke();
      for (let i = 1; i <= 4; i++) { ctx.strokeStyle = 'rgba(140, 162, 184, ' + (0.22 - i * 0.03) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + 84, y + 76, 58 - i * 12, 0, TAU); ctx.stroke(); }
      /* blades behind the grille */
      ctx.save(); ctx.translate(x + 84, y + 76);
      for (let i = 0; i < 5; i++) { ctx.rotate(TAU / 5); ell(ctx, 22, 0, 22, 8, 'rgba(32, 44, 56, 0.9)', 0.5); }
      disc(ctx, 0, 0, 9, '#1a2632'); ctx.restore();
      /* louvre slots on the right third */
      for (let i = 0; i < 9; i++) { ctx.fillStyle = 'rgba(4, 7, 11, 0.7)'; ctx.fillRect(x + 162, y + 26 + i * 13, 44, 5); ctx.fillStyle = 'rgba(150, 172, 194, 0.16)'; ctx.fillRect(x + 162, y + 31 + i * 13, 44, 1.4); }
      /* badge + rivets */
      rect(ctx, x + 16, y + 140, 34, 10, 'rgba(150, 168, 186, 0.2)');
      ctx.fillStyle = 'rgba(170, 190, 208, 0.30)';
      for (const rv of [[12, 12], [w - 12, 12], [12, h - 22], [w - 12, h - 22]]) disc(ctx, x + rv[0], y + rv[1], 2.4, 'rgba(170, 190, 208, 0.3)');
      grunge(ctx, x, y, w, h, { seed: 1441, alpha: 0.56, cell: 24, cellY: 20, dark: [3, 5, 9], light: [128, 144, 160], lo: 0.4, hi: 0.64 });
      streaks(ctx, x, y, w, h, { seed: 1442, alpha: 0.5, c: [4, 6, 10], cell: 1.8, cellY: 50, th: 0.5 });
      /* warm rim from the string lights on the top-right edge */
      ctx.strokeStyle = 'rgba(255, 184, 112, 0.3)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x + w - 2, y + 2); ctx.lineTo(x + w - 2, y + 28); ctx.stroke();
    })();

    /* ---------------- vent pipes + festoon masts ---------------- */
    (function vents() {
      /* mushroom vent, far right; the second festoon span ties to its neck */
      const vx = 1404;
      soft(ctx, vx + 6, 766, 60, 12, [1, 3, 6], 0.66);
      rect(ctx, vx - 10, 744, 46, 24, '#0e1620');
      ctx.fillStyle = lg(ctx, vx - 14, 0, vx + 30, 0, [[0, '#101923'], [0.35, '#2c3a4a'], [0.6, '#1c2836'], [1, '#0b111a']]);
      ctx.fillRect(vx - 14, 492, 44, 262);
      ctx.fillStyle = 'rgba(176, 200, 222, 0.26)'; ctx.fillRect(vx - 14, 492, 4, 262);
      /* seams */
      for (const sy of [560, 632, 704]) { ctx.fillStyle = 'rgba(4, 7, 11, 0.55)'; ctx.fillRect(vx - 14, sy, 44, 3); }
      /* cap */
      poly2(ctx, [[vx - 26, 492], [vx + 30, 486], [vx + 22, 470], [vx - 18, 474]], '#243444');
      ell(ctx, vx + 2, 474, 34, 9, '#2e4052');
      ctx.strokeStyle = 'rgba(196, 216, 234, 0.34)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(vx + 2, 472, 34, 9, 0, 3.4, 4.9); ctx.stroke();
      grunge(ctx, vx - 14, 492, 44, 262, { seed: 1451, alpha: 0.56, cell: 14, cellY: 30, dark: [4, 6, 10], light: [130, 148, 166] });
      streaks(ctx, vx - 14, 492, 44, 240, { seed: 1452, alpha: 0.5, c: [4, 6, 10], cell: 1.4, cellY: 44, th: 0.46 });
      /* smaller stub stack + a vent cowl, mid-right */
      soft(ctx, 1268, 706, 34, 8, [1, 3, 6], 0.6);
      rect(ctx, 1254, 598, 26, 106, lg(ctx, 1254, 0, 1280, 0, [[0, '#121b26'], [0.4, '#2a3949'], [1, '#0c131c']]));
      poly2(ctx, [[1246, 598], [1288, 592], [1282, 580], [1252, 584]], '#22303e');
      ctx.fillStyle = 'rgba(176, 200, 222, 0.22)'; ctx.fillRect(1254, 598, 3, 106);
      /* left mast, foreground-left: conduit pole with a bracket and a guy cable */
      soft(ctx, 96, 782, 30, 8, [1, 3, 6], 0.64);
      ctx.fillStyle = lg(ctx, 78, 0, 98, 0, [[0, '#0c121a'], [0.4, '#2a3644'], [1, '#0a0f16']]);
      ctx.fillRect(78, 250, 16, 532);
      rect(ctx, 70, 770, 32, 14, '#0c121a');
      /* bracket at the top */
      poly2(ctx, [[76, 268], [104, 268], [104, 276], [76, 276]], '#1c2732');
      disc(ctx, 96, 262, 5, '#0c121a'); disc(ctx, 96, 262, 2, 'rgba(190, 204, 218, 0.6)');
      /* small junction box halfway */
      rect(ctx, 86, 520, 22, 34, '#0e151e'); ctx.strokeStyle = 'rgba(150, 170, 192, 0.26)'; ctx.lineWidth = 1.6; ctx.strokeRect(86, 520, 22, 34);
      /* guy wire to the roof */
      ctx.strokeStyle = 'rgba(6, 9, 14, 0.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(84, 420); ctx.lineTo(20, 772); ctx.stroke();
      /* right mast: slim pole rising behind the vent */
      soft(ctx, 1485, 748, 26, 7, [1, 3, 6], 0.6);
      ctx.fillStyle = '#0b1119'; ctx.fillRect(1480, 316, 8, 430);
      ctx.fillStyle = 'rgba(166, 190, 214, 0.22)'; ctx.fillRect(1480, 316, 2, 430);
      ctx.fillStyle = '#0b1119'; ctx.fillRect(1474, 310, 20, 8);
    })();

    /* ---------------- tripod + camera, backpack at its feet ---------------- */
    (function camera() {
      const cx = 892, headY = 508, footY = 786;
      soft(ctx, cx + 6, footY + 4, 106, 18, [1, 3, 6], 0.7);
      /* legs */
      ctx.strokeStyle = '#0a0f16'; ctx.lineCap = 'round';
      for (const dx of [-52, 8, 58]) {
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(cx, headY + 44); ctx.lineTo(cx + dx, footY); ctx.stroke();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(150, 174, 198, 0.24)';
        ctx.beginPath(); ctx.moveTo(cx + dx * 0.06, headY + 52); ctx.lineTo(cx + dx * 0.92, footY - 8); ctx.stroke();
        ctx.strokeStyle = '#0a0f16';
      }
      /* centre column + spreader */
      ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(cx, headY + 40); ctx.lineTo(cx, headY + 78); ctx.stroke();
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 30, footY - 70); ctx.lineTo(cx + 36, footY - 62); ctx.stroke();
      /* head + camera body, lens pointing left at the city */
      rect(ctx, cx - 14, headY + 20, 30, 22, '#0d141c');
      rect(ctx, cx - 46, headY - 8, 76, 40, '#0c1119');
      poly2(ctx, [[cx - 46, headY - 8], [cx - 36, headY - 18], [cx + 20, headY - 18], [cx + 30, headY - 8]], '#161e28');
      /* lens barrel */
      rect(ctx, cx - 86, headY + 2, 42, 20, '#060a10');
      rect(ctx, cx - 92, headY + 5, 8, 14, '#111922');
      ctx.fillStyle = 'rgba(176, 200, 222, 0.3)'; ctx.fillRect(cx - 46, headY - 8, 76, 2);
      /* rear screen folding out, dim blue */
      poly2(ctx, [[cx + 30, headY - 6], [cx + 52, headY - 14], [cx + 52, headY + 16], [cx + 30, headY + 22]], '#0c131c');
      poly2(ctx, [[cx + 33, headY - 3], [cx + 49, headY - 9], [cx + 49, headY + 12], [cx + 33, headY + 17]], 'rgba(120, 170, 208, 0.5)');
      /* rec lamp */
      glow(ctx, cx - 30, headY - 12, 16, [255, 70, 56], 0.6); disc(ctx, cx - 30, headY - 12, 2.6, '#ffd0c4');
      /* carry handle */
      ctx.strokeStyle = '#121a24'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx - 26, headY - 18); ctx.quadraticCurveTo(cx - 8, headY - 32, cx + 8, headY - 18); ctx.stroke();
      /* backpack leaning against the left leg, grounded */
      soft(ctx, 812, 782, 54, 12, [1, 3, 6], 0.66);
      ctx.save(); ctx.translate(800, 778); ctx.rotate(-0.08);
      poly2(ctx, [[-36, 0], [-40, -56], [-28, -92], [10, -98], [34, -82], [40, -30], [34, 0]], lg(ctx, -40, 0, 40, 0, [[0, '#16202a'], [0.45, '#243240'], [1, '#0c121a']]));
      poly2(ctx, [[-26, -6], [-28, -54], [4, -58], [26, -50], [28, -8], [2, 2]], '#1c2834');
      ctx.strokeStyle = 'rgba(170, 192, 214, 0.22)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-28, -56); ctx.lineTo(-28, -84); ctx.quadraticCurveTo(-10, -98, 12, -88); ctx.stroke();
      /* strap trailing onto the roof */
      ctx.strokeStyle = '#0e151e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(34, -14); ctx.quadraticCurveTo(66, -2, 74, 12); ctx.stroke();
      ctx.restore();
    })();

    /* ---------------- the four at the parapet, seen from behind ---------------- */
    function person(x, foot, h, hair, lean, arm, rimK) {
      const ink = '#04070c';
      const sw = h * 0.118, hw = h * 0.054;
      ctx.save(); ctx.translate(x, foot); ctx.rotate(lean || 0);
      soft(ctx, 3, 2, sw * 2.4, 11, [1, 3, 6], 0.72);
      ctx.fillStyle = ink;
      /* legs + shoes */
      poly2(ctx, [[-sw * 0.54, -h * 0.47], [-sw * 0.08, -h * 0.47], [-sw * 0.16, 0], [-sw * 0.64, 0]], ink);
      poly2(ctx, [[sw * 0.1, -h * 0.47], [sw * 0.54, -h * 0.47], [sw * 0.66, 0], [sw * 0.2, 0]], ink);
      ell(ctx, -sw * 0.44, -2, sw * 0.36, 5.4, ink); ell(ctx, sw * 0.46, -2, sw * 0.36, 5.4, ink);
      /* torso */
      ctx.beginPath();
      ctx.moveTo(-sw * 0.96, -h * 0.755);
      ctx.quadraticCurveTo(-sw * 0.34, -h * 0.828, -sw * 0.1, -h * 0.82);
      ctx.lineTo(sw * 0.1, -h * 0.82);
      ctx.quadraticCurveTo(sw * 0.34, -h * 0.828, sw * 0.96, -h * 0.755);
      ctx.lineTo(sw * 0.8, -h * 0.45);
      ctx.lineTo(-sw * 0.8, -h * 0.45);
      ctx.closePath(); ctx.fill();
      /* arms */
      ctx.strokeStyle = ink; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (arm === 'pockets') {
        ctx.lineWidth = h * 0.072;
        ctx.beginPath(); ctx.moveTo(-sw * 0.86, -h * 0.72); ctx.quadraticCurveTo(-sw * 1.06, -h * 0.58, -sw * 0.74, -h * 0.48); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(sw * 0.86, -h * 0.72); ctx.quadraticCurveTo(sw * 1.06, -h * 0.58, sw * 0.74, -h * 0.48); ctx.stroke();
      } else if (arm === 'phone') {
        ctx.lineWidth = h * 0.072;
        ctx.beginPath(); ctx.moveTo(-sw * 0.86, -h * 0.72); ctx.quadraticCurveTo(-sw * 1.04, -h * 0.58, -sw * 0.74, -h * 0.48); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(sw * 0.84, -h * 0.72); ctx.lineTo(sw * 1.28, -h * 0.8); ctx.lineTo(sw * 1.38, -h * 1.0); ctx.stroke();
        /* phone held up: small cool rectangle, faint screen bloom */
        ctx.save(); ctx.translate(sw * 1.4, -h * 1.06); ctx.rotate(0.12);
        rect(ctx, -6, -12, 12, 22, '#0a0f16');
        rect(ctx, -4.4, -10.4, 8.8, 18, 'rgba(150, 196, 230, 0.62)');
        glow(ctx, 0, -2, 26, [140, 190, 230], 0.4);
        ctx.restore();
      } else { /* arm -> on parapet edge, elbow out */
        ctx.lineWidth = h * 0.072;
        ctx.beginPath(); ctx.moveTo(-sw * 0.86, -h * 0.72); ctx.quadraticCurveTo(-sw * 1.04, -h * 0.58, -sw * 0.74, -h * 0.48); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(sw * 0.84, -h * 0.72); ctx.lineTo(sw * 1.24, -h * 0.6); ctx.lineTo(sw * 1.16, -h * 0.46); ctx.stroke();
      }
      /* neck + head */
      const hy = -h * 0.885;
      ctx.fillStyle = ink;
      rect(ctx, -sw * 0.2, -h * 0.84, sw * 0.4, h * 0.05, ink);
      ell(ctx, 0, hy, hw * 0.92, hw, ink);
      if (hair === 'bun') {
        ell(ctx, sw * 0.34, hy - hw * 0.78, hw * 0.62, hw * 0.62, ink);
        ell(ctx, -sw * 0.06, hy - hw * 0.28, hw * 1.02, hw * 0.86, ink);
        ell(ctx, sw * 0.2, hy + hw * 0.4, hw * 0.4, hw * 0.9, ink, 0.3);
      } else if (hair === 'hood') {
        ctx.beginPath();
        ctx.moveTo(-hw * 1.24, hy + hw * 0.9);
        ctx.quadraticCurveTo(-hw * 1.5, hy - hw * 1.5, 0, hy - hw * 1.72);
        ctx.quadraticCurveTo(hw * 1.5, hy - hw * 1.5, hw * 1.24, hy + hw * 0.9);
        ctx.quadraticCurveTo(hw * 0.6, hy + hw * 1.2, 0, hy + hw * 1.1);
        ctx.quadraticCurveTo(-hw * 0.6, hy + hw * 1.2, -hw * 1.24, hy + hw * 0.9);
        ctx.fill();
      } else if (hair === 'cap') {
        ell(ctx, 0, hy - hw * 0.42, hw * 1.04, hw * 0.72, ink);
        poly2(ctx, [[hw * 0.2, hy - hw * 0.42], [hw * 1.76, hy - hw * 0.3], [hw * 1.7, hy - hw * 0.16], [hw * 0.2, hy - hw * 0.22]], ink);
      } else {
        ell(ctx, 0, hy - hw * 0.3, hw * 1.02, hw * 0.82, ink);
        ell(ctx, -sw * 0.14, hy - hw * 0.9, hw * 0.46, hw * 0.4, ink, -0.4);
      }
      /* rim light: warm from the city glow, cool from the bulbs */
      const rk = rimK === undefined ? 1 : rimK;
      ctx.strokeStyle = 'rgba(255, 182, 112, ' + (0.3 * rk) + ')'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, hy, hw * 1.02, Math.PI * 1.12, Math.PI * 1.86); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-sw * 0.9, -h * 0.75); ctx.quadraticCurveTo(0, -h * 0.835, sw * 0.9, -h * 0.75); ctx.stroke();
      ctx.strokeStyle = 'rgba(140, 190, 228, ' + (0.24 * rk) + ')'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, hy, hw * 1.02, Math.PI * 1.02, Math.PI * 1.32); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-sw * 0.92, -h * 0.72); ctx.lineTo(-sw * 0.62, -h * 0.49); ctx.stroke();
      /* backpack hump on the last one */
      if (hair === 'cap') {
        ell(ctx, -sw * 0.26, -h * 0.63, sw * 0.62, h * 0.1, ink, -0.1);
        ctx.strokeStyle = 'rgba(255, 182, 112, ' + (0.22 * rk) + ')'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(-sw * 0.26, -h * 0.63, sw * 0.62, h * 0.1, -0.1, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
      }
      ctx.restore();
    }
    person(292, 712, 156, 'bun', -0.035, 'phone', 1);
    person(392, 714, 176, 'hood', 0.02, 'pockets', 1);
    person(486, 716, 166, 'short', -0.03, 'pockets', 0.9);
    person(596, 710, 180, 'cap', 0.015, 'edge', 1);

    /* ---------------- work light on a stand, aimed at the group ---------------- */
    (function worklight() {
      const x = 1176, baseY = 804, topY = 544;
      soft(ctx, x + 4, baseY + 4, 62, 12, [1, 3, 6], 0.7);
      /* tripod feet + pole */
      ctx.strokeStyle = '#0a0f16'; ctx.lineCap = 'round';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x, baseY - 54); ctx.lineTo(x - 34, baseY); ctx.moveTo(x, baseY - 54); ctx.lineTo(x + 30, baseY); ctx.moveTo(x, baseY - 54); ctx.lineTo(x - 4, baseY + 2); ctx.stroke();
      ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, baseY - 50); ctx.lineTo(x, topY + 34); ctx.stroke();
      ctx.strokeStyle = 'rgba(170, 194, 216, 0.24)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(x - 1.6, baseY - 50); ctx.lineTo(x - 1.6, topY + 36); ctx.stroke();
      /* lamp head, tilted down-left: black housing, blazing face */
      ctx.save(); ctx.translate(x, topY); ctx.rotate(-0.2);
      poly2(ctx, [[-4, -6], [18, -22], [76, -12], [66, 30], [12, 38], [-2, 22]], '#0c1219');
      /* the glowing face, seen edge-on */
      poly2(ctx, [[-4, -6], [-16, -16], [-22, 26], [-2, 22]], '#fff0d2');
      poly2(ctx, [[-16, -16], [-22, 26], [-18, 28], [-11, -13]], '#ffe0ae');
      ctx.strokeStyle = 'rgba(12, 18, 25, 0.9)'; ctx.lineWidth = 3;
      for (const fy of [-8, 4, 16]) { ctx.beginPath(); ctx.moveTo(-4, fy); ctx.lineTo(12, fy - 6); ctx.stroke(); }
      ctx.restore();
      /* halo + spill */
      glow(ctx, x - 18, topY + 4, 240, [255, 194, 128], 0.4);
      glow(ctx, x - 18, topY + 4, 70, [255, 228, 186], 0.66);
      soft(ctx, x - 70, topY + 60, 170, 130, [255, 180, 110], 0.16);
      /* pool on the roof between stand and group */
      soft(ctx, 820, 760, 380, 66, [255, 178, 108], 0.2);
      soft(ctx, 640, 728, 240, 44, [255, 184, 116], 0.14);
      /* power lead snaking off to the AC unit */
      ctx.strokeStyle = '#070b11'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x, baseY + 2); ctx.bezierCurveTo(1040, 880, 760, 842, 520, 902); ctx.bezierCurveTo(420, 922, 340, 908, 252, 894); ctx.stroke();
      ctx.strokeStyle = 'rgba(150, 172, 194, 0.14)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x, baseY); ctx.bezierCurveTo(1040, 878, 760, 840, 520, 900); ctx.stroke();
    })();

    /* ---------------- festoon string: two spans of warm bulbs ---------------- */
    (function festoon() {
      /* one continuous span mast to mast (a mid-air junction needed a pole that
         isn't there). mid x 790 is the control x, so x(t) is linear in t and
         the drop-lamp at 794 lands on the low point of the same curve. */
      const spans = [
        { a: [96, 262], b: [1484, 316], sag: 98, n: 30, seed: 1461 }
      ];
      for (const sp of spans) {
        const mx = (sp.a[0] + sp.b[0]) / 2, my = (sp.a[1] + sp.b[1]) / 2 + sp.sag;
        /* wire */
        ctx.strokeStyle = '#05080d'; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.moveTo(sp.a[0], sp.a[1]); ctx.quadraticCurveTo(mx, my, sp.b[0], sp.b[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(150, 176, 200, 0.16)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(sp.a[0], sp.a[1] - 1.6); ctx.quadraticCurveTo(mx, my - 1.6, sp.b[0], sp.b[1] - 1.6); ctx.stroke();
        /* bulbs */
        const r = rng(sp.seed);
        for (let i = 1; i < sp.n; i++) {
          const t = i / sp.n, u = 1 - t;
          const bx = u * u * sp.a[0] + 2 * u * t * mx + t * t * sp.b[0];
          const by = u * u * sp.a[1] + 2 * u * t * my + t * t * sp.b[1];
          const dead = (i === 5 || i === 11 || i === 13 || i === 22);
          const sw = 1.6 + r() * 0.8;
          /* socket */
          rect(ctx, bx - 2.6, by - 1, 5.2, 6, '#0a0e14');
          if (dead) {
            ell(ctx, bx, by + 11, 5.4 * sw, 7.4 * sw, 'rgba(30, 36, 44, 0.96)');
            ctx.strokeStyle = 'rgba(150, 170, 190, 0.24)'; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.ellipse(bx - 2, by + 8, 2, 3.4, 0.4, 0, TAU); ctx.stroke();
          } else {
            const aa = 0.78 + r() * 0.22;
            glow(ctx, bx, by + 12, 46, [255, 178, 100], 0.5 * aa);
            glow(ctx, bx, by + 12, 18, [255, 214, 156], 0.66 * aa);
            ell(ctx, bx, by + 11.4, 5.6 * sw, 7.8 * sw, '#ffcf8a');
            ell(ctx, bx - 1.4 * sw, by + 9.6, 1.8 * sw, 2.6 * sw, 'rgba(255, 248, 232, 0.9)');
            /* filament hint */
            ctx.strokeStyle = 'rgba(255, 152, 76, 0.7)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(bx - 1.6, by + 11); ctx.lineTo(bx, by + 13.4); ctx.lineTo(bx + 1.6, by + 11); ctx.stroke();
          }
        }
      }
      /* drop cord from the span junction (794, 338) with a bare bulb, like a lantern over the camera */
      ctx.strokeStyle = '#05080d'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(794, 338); ctx.lineTo(794, 404); ctx.stroke();
      glow(ctx, 794, 418, 70, [255, 178, 100], 0.46);
      ell(ctx, 794, 416, 7.4, 10, '#ffd496');
      ell(ctx, 792, 413, 2.2, 3.2, 'rgba(255, 248, 234, 0.9)');
      rect(ctx, 790, 402, 8, 6, '#0a0e14');
    })();

    /* ---------------- cables across the roof ---------------- */
    cables(ctx, 90, 540, 265, 590, 3, 42, 'rgba(5, 8, 13, 0.9)', 1471);
    ctx.strokeStyle = 'rgba(5, 8, 13, 0.92)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(1268, 604); ctx.quadraticCurveTo(1380, 642, 1484, 560); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1484, 470); ctx.quadraticCurveTo(1310, 512, 1178, 560); ctx.stroke();

    /* ---------------- light wraps, dust, haze ---------------- */
    beam(ctx, { x0: 1158, y0: 548, x1: 520, y1: 742, w0: 14, w1: 220, c: [255, 190, 124], a: 0.14, midA: 0.24, blur: 18 });
    soft(ctx, 880, 580, 420, 160, [255, 172, 104], 0.08);
    motes(ctx, { n: 56, x: 900, y: 560, w: 300, h: 240, c: [255, 214, 168], a: 0.3, seed: 1481, rMin: 0.8, rMax: 2.6 });
    motes(ctx, { n: 40, x: 260, y: 420, w: 340, h: 300, c: [190, 210, 232], a: 0.2, seed: 1482, rMin: 0.8, rMax: 2.4 });
    motes(ctx, { n: 34, x: 620, y: 330, w: 520, h: 230, c: [255, 206, 150], a: 0.24, seed: 1483, rMin: 0.7, rMax: 2.2 });
    /* low ground haze over the wet roof */
    ctx.fillStyle = lg(ctx, 0, 690, 0, 800, [[0, 'rgba(110, 124, 150, 0.14)'], [1, 'rgba(80, 96, 124, 0)']]);
    ctx.fillRect(0, 690, W, 110);
  }

  /* ======================================================================== */
  /*                               FILM FINISH                                */
  /* ======================================================================== */
  const CINE = {
    hero: { bloom: 0.2, wide: 0.18, hal: 0.46, th: 162, con: 1.13, pivot: 0.34, sha: [6, 19, 24], shA: 0.22, hia: [255, 196, 132], hiA: 0.1, vig: 0.62, grain: 10, ca: 0.95, sat: 1.07, seed: 41, bGain: 1.25 },
    waterpark: { bloom: 0.2, wide: 0.18, hal: 0.5, th: 156, con: 1.12, pivot: 0.34, sha: [8, 19, 16], shA: 0.2, hia: [255, 178, 110], hiA: 0.12, vig: 0.62, grain: 10, ca: 0.95, sat: 1.09, seed: 43, bGain: 1.25 },
    mall: { bloom: 0.22, wide: 0.2, hal: 0.5, th: 158, con: 1.12, pivot: 0.34, sha: [6, 20, 24], shA: 0.22, hia: [255, 190, 122], hiA: 0.1, vig: 0.64, grain: 10, ca: 0.95, sat: 1.08, seed: 47, bGain: 1.25 },
    hospital: { bloom: 0.22, wide: 0.2, hal: 0.44, th: 156, con: 1.14, pivot: 0.34, sha: [5, 20, 16], shA: 0.24, hia: [255, 190, 122], hiA: 0.09, vig: 0.66, grain: 10, ca: 0.95, sat: 1.05, seed: 53, bGain: 1.25 },
    subway: { bloom: 0.24, wide: 0.22, hal: 0.48, th: 158, con: 1.13, pivot: 0.34, sha: [5, 18, 22], shA: 0.24, hia: [255, 184, 116], hiA: 0.11, vig: 0.66, grain: 10, ca: 0.95, sat: 1.07, seed: 59, bGain: 1.28 },
    motel: { bloom: 0.22, wide: 0.2, hal: 0.46, th: 156, con: 1.13, pivot: 0.34, sha: [8, 14, 28], shA: 0.22, hia: [255, 176, 100], hiA: 0.11, vig: 0.64, grain: 10, ca: 0.95, sat: 1.06, seed: 61, bGain: 1.25 },
    quarry: { bloom: 0.22, wide: 0.2, hal: 0.42, th: 160, con: 1.14, pivot: 0.33, sha: [7, 14, 24], shA: 0.24, hia: [255, 178, 106], hiA: 0.1, vig: 0.66, grain: 10, ca: 0.95, sat: 1.03, seed: 67, bGain: 1.25 },
    room13: { bloom: 0.22, wide: 0.2, hal: 0.46, th: 152, con: 1.14, pivot: 0.33, sha: [6, 14, 26], shA: 0.26, hia: [255, 178, 110], hiA: 0.09, vig: 0.68, grain: 10, ca: 0.95, sat: 1.04, seed: 71, bGain: 1.25 },
    cta: { bloom: 0.24, wide: 0.22, hal: 0.5, th: 154, con: 1.13, pivot: 0.33, sha: [6, 12, 26], shA: 0.24, hia: [255, 178, 106], hiA: 0.12, vig: 0.64, grain: 10, ca: 0.95, sat: 1.06, seed: 73, bGain: 1.28 }
  };

  function gradePass(ctx, p) {
    const img = ctx.getImageData(0, 0, CW, CH), d = img.data;
    const src = new Uint8ClampedArray(d);
    const con = p.con || 1.08, piv = (p.pivot === undefined ? 0.38 : p.pivot) * 255;
    const lut = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) {
      let v = (i - piv) * con + piv;
      lut[i] = clamp(v, 0, 255);
    }
    const sh = p.sha || [8, 20, 24], shA = p.shA === undefined ? 0.16 : p.shA;
    const hi = p.hia || [255, 200, 140], hiA = p.hiA === undefined ? 0.1 : p.hiA;
    const satK = p.sat === undefined ? 1.05 : p.sat;
    const vig = p.vig === undefined ? 0.5 : p.vig;
    const grain = p.grain === undefined ? 9 : p.grain;
    const ca = p.ca === undefined ? 1.2 : p.ca;
    const cx = CW / 2, cy = CH / 2, nrm = 1 / Math.hypot(cx, cy);
    const seed = p.seed || 7;
    let i = 0;
    for (let y = 0; y < CH; y++) {
      const dyr = y - cy;
      for (let x = 0; x < CW; x++) {
        const dxr = x - cx;
        const r2 = (dxr * dxr + dyr * dyr) * nrm * nrm;
        let sr, sg = src[i + 1], sb;
        if (ca > 0 && r2 > 0.03) {
          const off = ca * r2 * 3.1 * OUT_S * (dxr >= 0 ? 1 : -1);
          const rx = clamp(Math.round(x + off), 0, CW - 1);
          const bx = clamp(Math.round(x - off), 0, CW - 1);
          sr = src[(y * CW + rx) * 4]; sb = src[(y * CW + bx) * 4 + 2];
        } else { sr = src[i]; sb = src[i + 2]; }
        let r = lut[sr], g = lut[sg], b = lut[sb];
        const l = r * 0.2126 + g * 0.7152 + b * 0.0722;
        r = l + (r - l) * satK; g = l + (g - l) * satK; b = l + (b - l) * satK;
        const ls = l * (1 / 255);
        const wS = (1 - ls) * (1 - ls) * shA, wH = ls * ls * hiA;
        r += (sh[0] - l) * wS + (hi[0] - l) * wH;
        g += (sh[1] - l) * wS + (hi[1] - l) * wH;
        b += (sh[2] - l) * wS + (hi[2] - l) * wH;
        const vf = 1 - vig * Math.pow(r2, 1.4);
        let hs = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed * 1442695041) | 0;
        hs = Math.imul(hs ^ (hs >>> 13), 1274126177);
        const gr = (((hs ^ (hs >>> 16)) >>> 0) / 4294967296 - 0.5) * grain * (1.22 - ls * 0.55);
        d[i] = r * vf + gr; d[i + 1] = g * vf + gr; d[i + 2] = b * vf + gr * 0.92;
        i += 4;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function cinePost(ctx, name) {
    const p = CINE[name] || CINE.hero;
    const src = ctx.canvas;
    const b1 = scv('cb1', 400, 250), b2 = scv('cb2', 200, 125), bh = scv('cbh', 200, 125);
    const x1 = b1.getContext('2d'), x2 = b2.getContext('2d'), xh = bh.getContext('2d');
    x1.setTransform(1, 0, 0, 1, 0, 0); x1.globalCompositeOperation = 'source-over'; x1.globalAlpha = 1; x1.filter = 'none';
    x1.clearRect(0, 0, 400, 250);
    x1.filter = 'brightness(' + (p.bGain || 1.25) + ') saturate(' + (p.bSat || 1.15) + ') blur(1.5px)';
    x1.drawImage(src, 0, 0, 400, 250);
    x1.filter = 'none';
    x2.setTransform(1, 0, 0, 1, 0, 0); x2.clearRect(0, 0, 200, 125);
    x2.filter = 'brightness(1.22) blur(2px)';
    x2.drawImage(b1, 0, 0, 200, 125);
    x2.filter = 'none';
    xh.clearRect(0, 0, 200, 125);
    xh.drawImage(b1, 0, 0, 200, 125);
    try {
      const id = xh.getImageData(0, 0, 200, 125), d = id.data, th = p.th || 165;
      for (let i = 0; i < d.length; i += 4) {
        const l = d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722;
        const a = clamp((l - th) * 3.2, 0, 255);
        d[i] = 255; d[i + 1] = 108; d[i + 2] = 56; d[i + 3] = a;
      }
      xh.putImageData(id, 0, 0);
    } catch (e) {}
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'screen';
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = p.bloom === undefined ? 0.2 : p.bloom; ctx.drawImage(b1, 0, 0, CW, CH);
    ctx.globalAlpha = p.wide === undefined ? 0.18 : p.wide; ctx.drawImage(b2, 0, 0, CW, CH);
    ctx.globalAlpha = p.hal === undefined ? 0.42 : p.hal; ctx.drawImage(bh, 0, 0, CW, CH);
    ctx.restore();
    try { gradePass(ctx, p); } catch (e) {}
  }

  /* ================================= API ================================== */
  const painters = { hero: hero, waterpark: waterpark, mall: mall, hospital: hospital, subway: subway, motel: motel, quarry: quarry, room13: room13, cta: cta };
  const STORE_PREFIX = 'ttl.scene.v4.';
  const LEGACY_KEY = 'ttl.scenes.v3';
  const cache = {};
  function validStill(v) {
    return typeof v === 'string' && v.indexOf('data:image/') === 0 && v.length > 1024 && v.length < 900000;
  }
  /* stills are deterministic: keep finished frames on the machine so return
     visits paint instantly. one localStorage key per scene so a single paint
     never rewrites the whole blob, and a quota hit only evicts older scenes */
  (function loadCache() {
    try { window.localStorage.removeItem(LEGACY_KEY); } catch (e) {}
    Object.keys(painters).forEach(function (k) {
      try {
        const v = window.localStorage.getItem(STORE_PREFIX + k);
        if (validStill(v)) cache[k] = v;
      } catch (e) {}
    });
  })();
  function saveStill(name) {
    const v = cache[name];
    if (!validStill(v)) return;
    try { window.localStorage.setItem(STORE_PREFIX + name, v); return; } catch (e) {}
    const keys = Object.keys(cache).filter(function (k) { return k !== name; });
    for (let i = 0; i < keys.length; i++) {
      try { window.localStorage.removeItem(STORE_PREFIX + keys[i]); } catch (e2) {}
      delete cache[keys[i]];
      try { window.localStorage.setItem(STORE_PREFIX + name, v); return; } catch (e3) {}
    }
  }
  function paintNamed(name, url) {
    if (!url) return;
    const nodes = document.querySelectorAll('[data-scene="' + name + '"]');
    for (let i = 0; i < nodes.length; i++) nodes[i].style.backgroundImage = 'url("' + url + '")';
  }
  let _cv = null;
  let _out = null;
  function encodeStill() {
    const ow = Math.round(W * OUT_S), oh = Math.round(H * OUT_S);
    if (!_out) { _out = document.createElement('canvas'); _out.width = ow; _out.height = oh; }
    const o = _out.getContext('2d');
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.globalAlpha = 1; o.globalCompositeOperation = 'source-over'; o.filter = 'none';
    o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high';
    o.clearRect(0, 0, ow, oh);
    o.drawImage(_cv, 0, 0, _cv.width, _cv.height, 0, 0, ow, oh);
    let u = '';
    try { u = _out.toDataURL('image/webp', 0.82); } catch (e) {}
    if (!u || u.indexOf('data:image/webp') !== 0) {
      try { u = _out.toDataURL('image/jpeg', 0.86); } catch (e2) { u = ''; }
    }
    return u;
  }
  function get(name) {
    if (!painters[name]) return OLD.get(name);
    if (cache[name]) return cache[name];
    if (!_cv) { _cv = document.createElement('canvas'); _cv.width = CW; _cv.height = CH; }
    const ctx = _cv.getContext('2d');
    ctx.setTransform(OUT_S, 0, 0, OUT_S, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
    ctx.clearRect(0, 0, W, H);
    try {
      painters[name](ctx);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
      cinePost(ctx, name);
    } catch (e) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.filter = 'none';
      ctx.fillStyle = '#0b141b'; ctx.fillRect(0, 0, CW, CH);
      if (window.console && console.error) console.error('cine scene failed: ' + name, e);
    }
    const url = encodeStill();
    if (url && url.indexOf('data:image/') === 0) {
      cache[name] = url;
      saveStill(name);
      paintNamed(name, url);
    }
    return url;
  }
  function dataUrlCss(name) { return 'url("' + get(name) + '")'; }
  function paintEl(el) {
    const n = el.getAttribute('data-scene');
    if (!n || !painters[n]) return;
    const url = get(n);
    if (url) el.style.backgroundImage = 'url("' + url + '")';
  }
  /* serial paint queue: one scene per idle tick so a burst of cards never stalls
     the main thread; no scroll deferral, so an image never lags a gesture */
  const q = [];
  let pumping = false;
  let lastScrollAt = 0;
  window.addEventListener('scroll', function () { lastScrollAt = performance.now(); }, { passive: true });
  function enqueue(el) {
    if (!el || el.__q) return;
    el.__q = true; q.push(el); pump();
  }
  function pump() {
    if (pumping || !q.length) return;
    pumping = true;
    const run = function () {
      const el = q.shift();
      if (el) { el.__q = false; paintEl(el); }
      pumping = false;
      if (q.length) setTimeout(pump, 90);
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 420 });
    else setTimeout(run, 16);
  }
  /* deferred assign for cards that want a scene by name (feed posts etc.) */
  const aq = [];
  let aBusy = false;
  function assign(el, name) {
    if (!el) return;
    if (!painters[name]) { el.style.backgroundImage = OLD.dataUrlCss(name); return; }
    if (cache[name]) { el.style.backgroundImage = 'url("' + cache[name] + '")'; return; }
    aq.push([el, name]); pumpAssign();
  }
  function pumpAssign() {
    if (aBusy || !aq.length) return;
    aBusy = true;
    const run = function () {
      const it = aq.shift();
      if (it) {
        const url = get(it[1]);
        if (url) it[0].style.backgroundImage = 'url("' + url + '")';
      }
      aBusy = false;
      if (aq.length) setTimeout(pumpAssign, 90);
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 420 });
    else setTimeout(run, 16);
  }
  const io = (typeof IntersectionObserver !== 'undefined') ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { io.unobserve(en.target); enqueue(en.target); }
    });
  }, { rootMargin: '900px 0px' }) : null;
  function apply(root) {
    root = root || document;
    const list = [];
    if (root.nodeType === 1 && root.matches && root.matches('[data-scene]:not([data-painted])')) list.push(root);
    if (root.querySelectorAll) {
      const found = root.querySelectorAll('[data-scene]:not([data-painted])');
      for (let i = 0; i < found.length; i++) list.push(found[i]);
    }
    list.forEach(function (el) {
      const name = el.getAttribute('data-scene');
      if (!painters[name]) {
        el.setAttribute('data-painted', '1');
        if (OLD.paintEl) OLD.paintEl(el);
        return;
      }
      el.setAttribute('data-painted', '1');
      if (cache[name]) el.style.backgroundImage = 'url("' + cache[name] + '")';
      else if (io) io.observe(el);
      else enqueue(el);
    });
  }
  /* boot paints the hero first so the gate reveal never waits on the other
     eight. the rest warm in idle slices once the visitor is inside */
  const PREGEN = ['hero', 'waterpark', 'mall', 'hospital', 'subway', 'motel', 'quarry', 'room13', 'cta'];
  let pregenBusy = false;
  function pregen(onStep, onReady) {
    if (pregenBusy) return;
    pregenBusy = true;
    function report(done) {
      if (!onStep) return;
      try { onStep(done, 1); } catch (e) {}
    }
    function ready() {
      pregenBusy = false;
      report(1);
      if (onReady) { try { onReady(); } catch (e) {} }
    }
    if (cache.hero) { ready(); return; }
    report(0);
    setTimeout(function () {
      get('hero');
      ready();
    }, 24);
  }
  let prewarmBusy = false;
  function prewarm() {
    if (prewarmBusy) return;
    prewarmBusy = true;
    const queue = PREGEN.filter(function (n) { return painters[n] && n !== 'hero' && !cache[n]; });
    function next() {
      if (!queue.length) { prewarmBusy = false; return; }
      const run = function () {
        if (!queue.length) { prewarmBusy = false; return; }
        if (performance.now() - lastScrollAt < 320) { setTimeout(next, 360); return; }
        const name = queue.shift();
        if (name && !cache[name]) get(name);
        next();
      };
      if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 900 });
      else setTimeout(run, 80);
    }
    next();
  }
  TTL.Scenes = { get: get, dataUrlCss: dataUrlCss, apply: apply, paintEl: paintEl, assign: assign, pregen: pregen, prewarm: prewarm, names: Object.keys(painters) };
})();
