/* ==========================================================================
   THRU THE LENS — procedural scene paintings (v2)
   No image files. 1600 x 1000 film stills painted on Canvas 2D:
   pinhole-projected architecture, layered atmosphere, light bloom,
   reflections, grain and grade baked in.
   Public API: TTL.Scenes = { get, dataUrlCss, apply, names }
   ========================================================================== */
(function () {
  'use strict';
  const TTL = (window.TTL = window.TTL || {});
  const W = 1600, H = 1000;
  const TAU = Math.PI * 2;

  /* ----------------------------- rand + colour ---------------------------- */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rgb(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : a) + ')'; }
  function rgba(r, g, b, a) { return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')'; }
  function mixc(c1, c2, t) { return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)]; }
  function shade(c, k) { return [clamp(c[0] * k, 0, 255), clamp(c[1] * k, 0, 255), clamp(c[2] * k, 0, 255)]; }

  /* ------------------------------- gradients ------------------------------ */
  function lg(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }
  function rg(ctx, x, y, r0, r1, stops) {
    const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
    for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }
  function sky(ctx, stops, y0, y1) {
    ctx.fillStyle = lg(ctx, 0, y0 === undefined ? 0 : y0, 0, y1 === undefined ? H : y1, stops);
    ctx.fillRect(0, 0, W, H);
  }
  function rect(ctx, x, y, w, h, fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
  function poly2(ctx, pts, fill, stroke, lw) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
  }
  function disc(ctx, x, y, r, fill) {
    if (r <= 0) return;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill();
  }
  function ell(ctx, x, y, rx, ry, fill, rot) {
    ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }
  function stroke2(ctx, pts, stroke, lw, cap) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineCap = cap || 'butt'; ctx.lineJoin = 'round'; ctx.stroke();
  }
  /* additive light blob */
  function glow(ctx, x, y, r, c, a) {
    if (r <= 0 || a <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rg(ctx, x, y, 0, r, [[0, rgb(c, a)], [0.25, rgb(c, a * 0.55)], [0.55, rgb(c, a * 0.18)], [1, rgb(c, 0)]]);
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }
  /* light cone / shaft from a point toward a direction */
  function shaft(ctx, pts, c, a0, a1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
    const x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    ctx.fillStyle = lg(ctx, x0, y0, x1, y1, [[0, rgb(c, a0)], [0.6, rgb(c, a0 * 0.45)], [1, rgb(c, a1)]]);
    poly2(ctx, pts, ctx.fillStyle);
    ctx.restore();
  }
  function stars(ctx, n, yMax, seed, alpha) {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = r() * W, y = r() * yMax, m = r();
      const rad = 0.5 + m * m * 1.5;
      disc(ctx, x, y, rad, rgba(255, 240, 220, alpha * (0.25 + 0.75 * m)));
      if (m > 0.93) glow(ctx, x, y, 7 + m * 8, [255, 232, 200], 0.22);
    }
  }
  function noiseTile(seed) {
    const c = document.createElement('canvas'); c.width = c.height = 220;
    const x = c.getContext('2d'); const id = x.createImageData(220, 220); const d = id.data; const r = rng(seed || 5);
    for (let i = 0; i < d.length; i += 4) {
      const v = 128 + (r() - 0.5) * 150;
      d[i] = d[i + 1] = d[i + 2] = clamp(v, 0, 255); d[i + 3] = 26;
    }
    x.putImageData(id, 0, 0);
    return c;
  }
  let _tile = null;
  function grain(ctx, alpha) {
    if (!_tile) _tile = noiseTile(11);
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 0.55 : alpha;
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = ctx.createPattern(_tile, 'repeat');
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  function vignette(ctx, strength, inner) {
    ctx.fillStyle = rg(ctx, W * 0.5, H * 0.46, H * (inner || 0.42), W * 0.78, [[0, 'rgba(0,0,0,0)'], [0.62, 'rgba(0,0,0,' + (strength * 0.38) + ')'], [1, 'rgba(0,0,0,' + strength + ')']]);
    ctx.fillRect(0, 0, W, H);
  }
  function finish(ctx, opt) {
    opt = opt || {};
    if (opt.top !== false) {
      ctx.fillStyle = lg(ctx, 0, 0, 0, opt.topH || 170, [[0, 'rgba(4,6,9,' + (opt.topA === undefined ? 0.5 : opt.topA) + ')'], [1, 'rgba(4,6,9,0)']]);
      ctx.fillRect(0, 0, W, opt.topH || 170);
    }
    if (opt.bot !== false) {
      ctx.fillStyle = lg(ctx, 0, H - (opt.botH || 230), 0, H, [[0, 'rgba(4,6,9,0)'], [1, 'rgba(4,6,9,' + (opt.botA === undefined ? 0.82 : opt.botA) + ')']]);
      ctx.fillRect(0, H - (opt.botH || 230), W, opt.botH || 230);
    }
    grain(ctx, opt.grain === undefined ? 0.5 : opt.grain);
    vignette(ctx, opt.vig === undefined ? 0.58 : opt.vig, opt.vigIn);
  }

  /* ----------------------------- 3D projection ---------------------------- */
  function makeCam(cx, cy, cz, yawDeg, pitchDeg, focal) {
    const yaw = (yawDeg || 0) * Math.PI / 180, pitch = (pitchDeg || 0) * Math.PI / 180;
    const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    return function (x, y, z) {
      const dx = x - cx, dy = y - cy, dz = z - cz;
      const x1 = dx * cyw - dz * syw;
      const z1 = dx * syw + dz * cyw;
      const y1 = dy * cp - z1 * sp;
      const z2 = dy * sp + z1 * cp;
      if (z2 <= 0.06) return null;
      const s = focal / z2;
      return { x: W * 0.5 + x1 * s, y: H * 0.5 - y1 * s, z: z2, s: s };
    };
  }
  /* projected polygon from 3D points; returns false if any point is behind the camera */
  function p3(ctx, cam, pts, fill, stroke, lw) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const p = cam(pts[i][0], pts[i][1], pts[i][2]);
      if (!p) return false;
      out.push(p);
    }
    ctx.beginPath(); ctx.moveTo(out[0].x, out[0].y);
    for (let i = 1; i < out.length; i++) ctx.lineTo(out[i].x, out[i].y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
    return true;
  }
  function l3(ctx, cam, a, b, stroke, lw) {
    const p = cam(a[0], a[1], a[2]), q = cam(b[0], b[1], b[2]);
    if (!p || !q) return;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
    ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke();
  }
  function box3(ctx, cam, x0, x1, y0, y1, z0, z1, top, side, front, edge) {
    /* back, sides, top, front — painter order is caller's job for overlap; returns nothing */
    if (side) p3(ctx, cam, [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], side, edge, 1);
    if (side) p3(ctx, cam, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], side, edge, 1);
    if (top) p3(ctx, cam, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], top, edge, 1);
    if (front) p3(ctx, cam, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], front, edge, 1);
  }

  /* -------------------------- silhouettes / nature ------------------------ */
  function ridge(ctx, y, amp, seed, color, rough) {
    const r = rng(seed), pts = [[0, H]];
    let yy = y;
    for (let x = 0; x <= W + 20; x += 26) {
      yy = y + Math.sin(x * 0.004 + seed) * amp * 0.5 + (r() - 0.5) * amp * (rough || 0.55);
      pts.push([x, yy]);
    }
    pts.push([W, H]);
    poly2(ctx, pts, color);
  }
  function palm(ctx, x, base, h, lean, color, seed) {
    const r = rng(seed || 3);
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      pts.push([x + lean * t * t * h * 0.22 + Math.sin(t * 3 + seed) * 5, base - h * t]);
    }
    ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < 8; i++) {
      ctx.lineWidth = lerp(h * 0.052, h * 0.022, i / 8);
      ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i + 1][0], pts[i + 1][1]); ctx.stroke();
    }
    const tx = pts[8][0], ty = pts[8][1], n = 9;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * 0.94 + (i / (n - 1)) * Math.PI * 0.88 + (r() - 0.5) * 0.1;
      const len = h * (0.34 + r() * 0.16);
      const ex = tx + Math.cos(a) * len, ey = ty + Math.sin(a) * len * 0.62 + len * 0.34;
      const mx = tx + Math.cos(a) * len * 0.55, my = ty + Math.sin(a) * len * 0.62 - len * 0.16;
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, h * 0.017); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
      /* leaflets */
      for (let k = 1; k <= 7; k++) {
        const t = k / 8;
        const bx = lerp(tx, mx, t) * (1 - t) + lerp(mx, ex, t) * t + (lerp(lerp(tx, mx, t), lerp(mx, ex, t), t) - (lerp(tx, mx, t) * (1 - t) + lerp(mx, ex, t) * t)) * 0;
        const px = (1 - t) * (1 - t) * tx + 2 * (1 - t) * t * mx + t * t * ex;
        const py = (1 - t) * (1 - t) * ty + 2 * (1 - t) * t * my + t * t * ey;
        const ll = len * 0.2 * (1 - t * 0.55);
        ctx.lineWidth = Math.max(1.4, h * 0.011);
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - ll * 0.25, py + ll); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + ll * 0.3, py + ll * 0.85); ctx.stroke();
        void bx;
      }
    }
  }
  function pole(ctx, x, top, base, color, lw, cross) {
    ctx.strokeStyle = color; ctx.lineCap = 'butt';
    ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x, top); ctx.stroke();
    if (cross) {
      ctx.lineWidth = lw * 0.7;
      ctx.beginPath(); ctx.moveTo(x - cross, top + 26); ctx.lineTo(x + cross, top + 26); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - cross * 0.7, top + 52); ctx.lineTo(x + cross * 0.7, top + 52); ctx.stroke();
    }
  }
  function wire(ctx, x0, y0, x1, y1, sag, color, lw) {
    ctx.strokeStyle = color; ctx.lineWidth = lw || 1.4;
    ctx.beginPath(); ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1); ctx.stroke();
  }
  /* festoon string: sagging wire with bulbs, a few dead so it reads salvaged not CGI */
  function festoon(ctx, x0, y0, x1, y1, sag, n, c, seed, lit) {
    const r = rng(seed || 3);
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + sag;
    ctx.strokeStyle = 'rgba(8,12,18,0.78)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
    for (let i = 1; i < n; i++) {
      const t = i / n, u = 1 - t;
      const bx = u * u * x0 + 2 * u * t * mx + t * t * x1;
      const by = u * u * y0 + 2 * u * t * my + t * t * y1;
      ctx.strokeStyle = 'rgba(8,12,18,0.85)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by + 7); ctx.stroke();
      if (r() < (lit === undefined ? 0.82 : lit)) {
        glow(ctx, bx, by + 11, 26, c, 0.52);
        glow(ctx, bx, by + 11, 8, [255, 238, 204], 0.8);
        disc(ctx, bx, by + 11, 3.2, '#fff4dc');
      } else disc(ctx, bx, by + 11, 3, 'rgba(26,30,36,0.92)');
    }
  }
  function birds(ctx, x, y, n, color, seed) {
    const r = rng(seed || 9);
    ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < n; i++) {
      const bx = x + (r() - 0.5) * 240, by = y + (r() - 0.5) * 90, s = 5 + r() * 7;
      ctx.lineWidth = 1.4 + r();
      ctx.beginPath(); ctx.moveTo(bx - s, by + s * 0.2); ctx.quadraticCurveTo(bx - s * 0.4, by - s * 0.55, bx, by); ctx.quadraticCurveTo(bx + s * 0.4, by - s * 0.55, bx + s, by + s * 0.2); ctx.stroke();
    }
  }
  function grass(ctx, x0, x1, base, n, hMin, hMax, color, seed) {
    const r = rng(seed || 4);
    ctx.strokeStyle = color; ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = lerp(x0, x1, r());
      const h = lerp(hMin, hMax, r() * r());
      ctx.lineWidth = 1.2 + r() * 2.2;
      ctx.beginPath(); ctx.moveTo(x, base + r() * 14);
      ctx.quadraticCurveTo(x + (r() - 0.5) * 16, base - h * 0.6, x + (r() - 0.42) * h * 0.5, base - h); ctx.stroke();
    }
  }

  /* ------------------------------ extra helpers --------------------------- */
  function rrect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  function soft(ctx, x, y, rx, ry, c, a) {
    if (a <= 0 || rx <= 0 || ry <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, rgb(c, a)); g.addColorStop(0.5, rgb(c, a * 0.42)); g.addColorStop(1, rgb(c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill(); ctx.restore();
  }
  function bez(p0, p1, p2, p3, t) {
    const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
  }
  function bezPts(p0, p1, p2, p3, n) {
    const out = [];
    for (let i = 0; i <= n; i++) out.push(bez(p0, p1, p2, p3, i / n));
    return out;
  }
  /* thick stroked polyline whose width tapers; optional offset highlight and cross ribs */
  function ribbon(ctx, pts, w0, w1, fill, hi, sgn, ribs, ribC) {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < pts.length - 1; i++) {
      const t = i / (pts.length - 1);
      ctx.strokeStyle = fill; ctx.lineWidth = lerp(w0, w1, t);
      ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i + 1][0], pts[i + 1][1]); ctx.stroke();
    }
    if (hi) {
      for (let i = 0; i < pts.length - 1; i++) {
        const t = i / (pts.length - 1), w = lerp(w0, w1, t);
        const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dy) || 1;
        const ox = (-dy / l) * w * 0.26 * (sgn || 1), oy = (dx / l) * w * 0.26 * (sgn || 1);
        ctx.strokeStyle = hi; ctx.lineWidth = Math.max(1.6, w * 0.2);
        ctx.beginPath(); ctx.moveTo(pts[i][0] + ox, pts[i][1] + oy); ctx.lineTo(pts[i + 1][0] + ox, pts[i + 1][1] + oy); ctx.stroke();
      }
    }
    if (ribs && ribC) {
      for (let i = 2; i < pts.length - 2; i += ribs) {
        const t = i / (pts.length - 1), w = lerp(w0, w1, t) * 0.46;
        const dx = pts[i + 1][0] - pts[i - 1][0], dy = pts[i + 1][1] - pts[i - 1][1], l = Math.hypot(dx, dy) || 1;
        ctx.strokeStyle = ribC; ctx.lineWidth = Math.max(1.2, w * 0.1);
        ctx.beginPath(); ctx.moveTo(pts[i][0] - (dy / l) * w, pts[i][1] + (dx / l) * w); ctx.lineTo(pts[i][0] + (dy / l) * w, pts[i][1] - (dx / l) * w); ctx.stroke();
      }
    }
    ctx.restore();
  }
  function ferris(ctx, cx, cy, r, color, seed, n) {
    const N = n || 16, rnd = rng(seed || 7);
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    /* support A-frame behind the wheel */
    ctx.lineWidth = r * 0.05;
    ctx.beginPath(); ctx.moveTo(cx - r * 0.46, cy + r * 1.42); ctx.lineTo(cx, cy); ctx.lineTo(cx + r * 0.46, cy + r * 1.42); ctx.stroke();
    ctx.lineWidth = r * 0.016;
    ctx.beginPath(); ctx.moveTo(cx - r * 0.27, cy + r * 0.84); ctx.lineTo(cx + r * 0.27, cy + r * 0.84); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - r * 0.36, cy + r * 1.12); ctx.lineTo(cx + r * 0.36, cy + r * 1.12); ctx.stroke();
    /* rims */
    ctx.lineWidth = Math.max(2, r * 0.036); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
    ctx.lineWidth = Math.max(1.5, r * 0.018); ctx.beginPath(); ctx.arc(cx, cy, r * 0.9, 0, TAU); ctx.stroke();
    /* spokes */
    ctx.lineWidth = Math.max(1.1, r * 0.008);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU + 0.1;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * 0.07, cy + Math.sin(a) * r * 0.07);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke();
    }
    /* zig-zag bracing between rims */
    ctx.lineWidth = Math.max(0.9, r * 0.006);
    ctx.beginPath();
    for (let i = 0; i <= N * 2; i++) {
      const a = (i / (N * 2)) * TAU + 0.1, rr = r * (i % 2 ? 0.9 : 1);
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.stroke();
    /* hub */
    disc(ctx, cx, cy, r * 0.06, color);
    /* gondolas */
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU + 0.1;
      const gx = cx + Math.cos(a) * r * 0.94, gy = cy + Math.sin(a) * r * 0.94;
      const gw = r * (0.06 + rnd() * 0.012), gh = r * 0.085;
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.2, r * 0.01);
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + gh * 0.7); ctx.stroke();
      rrect(ctx, gx - gw, gy + gh * 0.7, gw * 2, gh * 1.2, gw * 0.4); ctx.fill();
    }
    ctx.restore();
  }
  function wtower(ctx, x, base, w, h, color) {
    ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'butt';
    ctx.lineWidth = Math.max(2, w * 0.06);
    ctx.beginPath(); ctx.moveTo(x - w * 0.42, base); ctx.lineTo(x - w * 0.2, base - h * 0.55); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + w * 0.42, base); ctx.lineTo(x + w * 0.2, base - h * 0.55); ctx.stroke();
    ctx.lineWidth = Math.max(1, w * 0.035);
    ctx.beginPath(); ctx.moveTo(x - w * 0.34, base - h * 0.16); ctx.lineTo(x + w * 0.32, base - h * 0.42); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + w * 0.34, base - h * 0.16); ctx.lineTo(x - w * 0.32, base - h * 0.42); ctx.stroke();
    /* tank */
    const ty = base - h * 0.9;
    ctx.fillRect(x - w * 0.55, ty, w * 1.1, h * 0.4);
    ctx.beginPath(); ctx.moveTo(x - w * 0.55, ty); ctx.lineTo(x + w * 0.55, ty); ctx.lineTo(x, ty - h * 0.2); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - w * 0.55, ty + h * 0.4); ctx.lineTo(x + w * 0.55, ty + h * 0.4); ctx.lineTo(x, ty + h * 0.5); ctx.closePath(); ctx.fill();
    ctx.fillRect(x - w * 0.02, ty - h * 0.32, Math.max(1.5, w * 0.04), h * 0.14);
    ctx.restore();
  }

  /* ================================= HERO ================================= */
  /* Water park at first light — overcast, fog sitting on the water, dead ferris wheel. */
  function hero(ctx) {
    /* overcast sky: cold slate with one pale hole in the cloud */
    ctx.fillStyle = lg(ctx, 0, 0, 0, 780, [
      [0, '#05060f'], [0.14, '#0c1028'], [0.3, '#1c2552'], [0.44, '#2e4578'],
      [0.56, '#4d6f95'], [0.66, '#7d9fb2'], [0.74, '#b6c9cf'], [0.8, '#1b2430'], [1, '#070c14']
    ]);
    ctx.fillRect(0, 0, W, H);
    const sx = 1052, sy = 548;
    /* dead afterglow: corpse-green left of the cloud hole, one ember smear on the right horizon */
    glow(ctx, 300, 606, 460, [64, 122, 104], 0.2);
    glow(ctx, 1340, 596, 420, [150, 54, 46], 0.16);
    glow(ctx, sx, sy, 560, [110, 186, 178], 0.26);
    glow(ctx, sx, sy, 240, [196, 240, 234], 0.46);
    disc(ctx, sx, sy, 44, 'rgba(232,248,244,0.9)');
    glow(ctx, sx, sy, 110, [214, 255, 246], 0.6);
    /* cloud bank: heavy bodies, pale torn undersides */
    const cr = rng(41);
    for (let i = 0; i < 30; i++) {
      const cy = 96 + cr() * 400, cx = cr() * W, rx = 170 + cr() * 400, ry = 10 + cr() * 28;
      const dark = mixc([12, 24, 33], [64, 82, 92], clamp((cy - 96) / 400, 0, 1));
      soft(ctx, cx, cy, rx, ry, dark, 0.46 + cr() * 0.26);
      if (cy > 300) soft(ctx, cx, cy + ry * 0.8, rx * 0.82, ry * 0.5, [168, 194, 196], 0.16 + cr() * 0.14);
    }
    soft(ctx, sx - 60, 512, 460, 20, [176, 202, 202], 0.3);
    soft(ctx, sx + 160, 458, 330, 13, [156, 184, 188], 0.22);
    /* far ridge + water tower */
    ridge(ctx, 598, 26, 12, '#0e1a21', 0.5);
    wtower(ctx, 772, 604, 60, 100, '#0b151b');
    /* ferris wheel, left, gone to rust — nine cages, three bulbs still burning, one bad */
    glow(ctx, 338, 380, 380, [90, 140, 132], 0.1);
    ferris(ctx, 338, 368, 190, '#0a1018', 5, 16);
    const bulbs = [
      [-2.5, '#ffb45e', [255, 176, 94]], [-1.82, null, null], [-1.1, null, null],
      [-0.44, '#ff4d40', [255, 80, 64]], [0.36, null, null], [1.02, '#ffb45e', [255, 176, 94]],
      [1.66, null, null], [2.32, null, null], [2.86, null, null]
    ];
    bulbs.forEach(function (b, i) {
      const bx = 338 + Math.cos(b[0]) * 190, by = 368 + Math.sin(b[0]) * 190;
      if (!b[2]) { disc(ctx, bx, by, 2.6, 'rgba(12,18,22,0.92)'); return; }
      glow(ctx, bx, by, 28 + (i % 3) * 8, b[2], 0.55);
      disc(ctx, bx, by, 2.8, b[1]);
    });
    /* horizon fog */
    ctx.fillStyle = lg(ctx, 0, 468, 0, 650, [[0, 'rgba(160,188,190,0)'], [0.5, 'rgba(160,188,190,0.26)'], [1, 'rgba(14,20,24,0)']]);
    ctx.fillRect(0, 468, W, 182);
    /* mid palms behind the pool deck */
    palm(ctx, 616, 660, 250, -0.25, '#091318', 11);
    palm(ctx, 1446, 660, 300, 0.3, '#091318', 13);
    /* ---- slide tower (right) ---- */
    const dk = '#091318', dk2 = '#0d1c24';
    ctx.strokeStyle = dk; ctx.fillStyle = dk; ctx.lineCap = 'butt';
    [[1070, 300, 1044, 652], [1246, 300, 1278, 652], [1128, 252, 1112, 652], [1204, 252, 1220, 652]].forEach(function (l, i) {
      ctx.lineWidth = i < 2 ? 11 : 8; ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke();
    });
    ctx.lineWidth = 3.4;
    for (let y = 336; y < 630; y += 60) {
      const t = (y - 300) / 352;
      ctx.beginPath(); ctx.moveTo(lerp(1070, 1044, t), y); ctx.lineTo(lerp(1246, 1278, t), y + 38); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(lerp(1246, 1278, t), y); ctx.lineTo(lerp(1070, 1044, t), y + 38); ctx.stroke();
    }
    /* platform, roof, ladder */
    poly2(ctx, [[1024, 294], [1280, 294], [1264, 322], [1040, 322]], dk2);
    poly2(ctx, [[1006, 204], [1296, 204], [1252, 246], [1050, 246]], dk);
    ctx.fillRect(1050, 242, 8, 56); ctx.fillRect(1262, 242, 8, 56);
    ctx.lineWidth = 2.6; ctx.strokeStyle = dk;
    ctx.beginPath(); ctx.moveTo(1126, 322); ctx.lineTo(1126, 650); ctx.moveTo(1140, 322); ctx.lineTo(1140, 650); ctx.stroke();
    for (let y = 334; y < 646; y += 20) { ctx.beginPath(); ctx.moveTo(1126, y); ctx.lineTo(1140, y); ctx.stroke(); }
    /* helix tube wrapping the tower — sun-bleached plastic, cold rim light */
    const hp = [];
    for (let a = -Math.PI * 0.5; a < Math.PI * 4.3; a += 0.16) {
      hp.push([1166 + Math.cos(a) * 106, 276 + Math.sin(a) * 27 + (a + Math.PI * 0.5) * 27.5]);
    }
    ribbon(ctx, hp, 36, 34, '#27414b', 'rgba(198,226,224,0.6)', -1, 4, 'rgba(4,10,14,0.55)');
    ribbon(ctx, hp, 9, 9, 'rgba(7,15,20,0.55)', null, 1, 0, null);
    /* open flume sweeping left into the pool */
    const fl = bezPts([1030, 356], [890, 300], [1040, 500], [856, 520], 16)
      .concat(bezPts([856, 520], [770, 534], [760, 596], [706, 640], [856, 520], 12).slice(1));
    ribbon(ctx, fl, 50, 40, '#1f353c', 'rgba(170,198,192,0.6)', -1, 3, 'rgba(4,10,14,0.55)');
    ribbon(ctx, fl, 14, 12, 'rgba(8,17,22,0.55)', null, 1, 0, null);
    [[930, 522, 656], [828, 566, 656], [760, 600, 652]].forEach(function (s) {
      ctx.strokeStyle = dk; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[2]); ctx.stroke();
      ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(s[0] - 22, s[2] - 4); ctx.lineTo(s[0] + 22, s[2] + 4); ctx.stroke();
    });
    /* ---- pool ---- */
    ctx.fillStyle = '#121619'; ctx.fillRect(0, 630, W, H - 630);
    /* far deck rail */
    poly2(ctx, [[-10, 648], [380, 634], [820, 638], [W * 0.62, 648], [W + 10, 632], [W + 10, 668], [-10, 674]], '#14181b');
    /* water: flat grey mirror, darkening toward the camera */
    poly2(ctx, [[-10, 668], [W * 0.3, 658], [W * 0.62, 662], [W + 10, 660], [W + 10, H + 10], [-10, H + 10]],
      lg(ctx, 0, 656, 0, H, [[0, '#5a6b68'], [0.1, '#3a4c4e'], [0.3, '#1f3238'], [0.57, '#0f2026'], [0.83, '#08141a'], [1, '#050d11']]));
    /* reflected pale hole in the cloud */
    for (let i = 0; i < 34; i++) {
      const y = 668 + i * 10, w = 34 + i * 5.4;
      soft(ctx, sx + Math.sin(i * 1.63) * (6 + i * 0.7), y, w, 4 + i * 0.42, [196, 222, 222], 0.34 * (1 - i / 40));
      if (i % 2 === 0) ell(ctx, sx + Math.sin(i * 2.3) * (18 + i * 1.4), y, w * 0.55, 1.4 + i * 0.05, 'rgba(214,236,234,' + (0.3 * (1 - i / 40)).toFixed(3) + ')');
    }
    /* reflected ferris ghost */
    ctx.save(); ctx.globalAlpha = 0.16; ctx.strokeStyle = '#040a0e'; ctx.lineWidth = 5;
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(340, 884 + k * 9, 150 - k * 14, 30 - k * 3, 0, Math.PI, TAU); ctx.stroke(); }
    ctx.restore();
    /* colour of the wheel bulbs bleeding down into the pool */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    bulbs.forEach(function (b, i) {
      if (!b[2]) return;
      const bx = 338 + Math.cos(b[0]) * 190;
      for (let k = 0; k < 3; k++) soft(ctx, bx + Math.sin(i * 2.1 + k) * 9, 700 + i * 10 + k * 26, 14 - k * 3, 16, b[2], 0.24 - k * 0.06);
    });
    ctx.restore();
    /* ripple texture */
    const rr = rng(19);
    for (let i = 0; i < 90; i++) {
      const y = 676 + rr() * 320, x = rr() * W, l = 18 + rr() * 90;
      const lit = Math.abs(x - sx) < 240 + (y - 660);
      ctx.strokeStyle = lit ? 'rgba(200,226,224,' + (0.05 + rr() * 0.12).toFixed(3) + ')' : 'rgba(6,15,20,' + (0.12 + rr() * 0.22).toFixed(3) + ')';
      ctx.lineWidth = 1 + rr() * 2.2; ctx.beginPath(); ctx.moveTo(x - l / 2, y); ctx.lineTo(x + l / 2, y); ctx.stroke();
    }
    /* pool lamp, tungsten still warm, doubling in the water */
    pole(ctx, 892, 468, 664, '#081116', 6, 22);
    glow(ctx, 882, 476, 118, [255, 178, 96], 0.72); disc(ctx, 882, 476, 6, '#fff0d2');
    soft(ctx, 884, 688, 120, 26, [255, 176, 96], 0.22);
    for (let k = 0; k < 5; k++) ell(ctx, 882 + Math.sin(k * 1.9) * 7, 676 + k * 14, 46 - k * 6, 1.6 + k * 0.3, 'rgba(255,206,146,' + (0.34 - k * 0.05).toFixed(2) + ')');
    pole(ctx, 562, 500, 664, '#081116', 5, 18);
    /* palms in front, flume-side + edges */
    palm(ctx, 128, 1010, 580, -0.55, '#040b0e', 3);
    palm(ctx, 1502, 1010, 620, 0.5, '#040b0e', 8);
    palm(ctx, 722, 690, 170, 0.35, '#061012', 17);
    /* deck + reeds at bottom */
    poly2(ctx, [[-10, 962], [420, 950], [980, 962], [1300, 944], [W + 10, 956], [W + 10, H + 10], [-10, H + 10]], '#050c10');
    grass(ctx, 0, W, 968, 90, 18, 74, 'rgba(5,12,15,0.95)', 31);
    /* birds */
    birds(ctx, 930, 306, 7, '#0b181e', 5);
    /* fog rolling low across the pool floor */
    soft(ctx, 420, 720, 520, 90, [150, 178, 180], 0.1);
    soft(ctx, 1220, 690, 420, 70, [150, 178, 180], 0.08);
    finish(ctx, { topA: 0.42, botA: 0.86, topH: 160, botH: 250, grain: 0.56, vig: 0.66, vigIn: 0.46 });
  }

  /* rich film grade applied to every painting — one roll of film, each site its own hue */
  /* dead-stock grade: bleach-bypass chroma, cold green shadow mass, ember only where light already is */
  const GRADES = {
    hero: { sat: 0.14, cast: '#2a4e54', castA: 0.13, top: 'rgba(84, 160, 142, 0.26)', bot: 'rgba(122, 44, 46, 0.18)', accent: 'rgba(150, 226, 200, 0.10)', ax: 0.62, ay: 0.55 },
    waterpark: { sat: 0.16, cast: '#2a4a4a', castA: 0.12, top: 'rgba(120, 164, 148, 0.24)', bot: 'rgba(140, 42, 40, 0.22)', accent: 'rgba(255, 168, 92, 0.12)', ax: 0.24, ay: 0.5 },
    mall: { sat: 0.14, cast: '#25474c', castA: 0.13, top: 'rgba(84, 170, 170, 0.22)', bot: 'rgba(18, 28, 44, 0.34)', accent: 'rgba(255, 170, 92, 0.12)', ax: 0.62, ay: 0.6 },
    hospital: { sat: 0.2, cast: '#2a5a4c', castA: 0.12, top: 'rgba(110, 214, 164, 0.22)', bot: 'rgba(130, 74, 38, 0.22)', accent: 'rgba(190, 250, 210, 0.1)', ax: 0.66, ay: 0.3 },
    subway: { sat: 0.16, cast: '#23485a', castA: 0.13, top: 'rgba(80, 134, 160, 0.22)', bot: 'rgba(150, 58, 40, 0.22)', accent: 'rgba(255, 164, 96, 0.1)', ax: 0.56, ay: 0.56 },
    motel: { sat: 0.16, cast: '#2c3850', castA: 0.12, top: 'rgba(84, 108, 152, 0.22)', bot: 'rgba(152, 66, 54, 0.22)', accent: 'rgba(255, 92, 100, 0.1)', ax: 0.2, ay: 0.5 },
    quarry: { sat: 0.14, cast: '#254858', castA: 0.12, top: 'rgba(92, 144, 168, 0.22)', bot: 'rgba(138, 88, 56, 0.2)', accent: 'rgba(180, 222, 240, 0.1)', ax: 0.66, ay: 0.24 },
    room13: { sat: 0.18, cast: '#1e544e', castA: 0.13, top: 'rgba(68, 190, 158, 0.22)', bot: 'rgba(150, 40, 48, 0.24)', accent: 'rgba(255, 90, 96, 0.1)', ax: 0.5, ay: 0.8 },
    cta: { sat: 0.16, cast: '#2a3c56', castA: 0.12, top: 'rgba(100, 124, 168, 0.24)', bot: 'rgba(150, 68, 48, 0.22)', accent: 'rgba(255, 176, 104, 0.1)', ax: 0.4, ay: 0.4 }
  };
  function filmGrade(ctx, name) {
    const g = GRADES[name] || GRADES.hero;
    ctx.save();
    /* 1. saturation lift: pure-hue fill blended in 'saturation' raises chroma, keeps hue + lightness */
    ctx.globalCompositeOperation = 'saturation';
    ctx.globalAlpha = g.sat;
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(0, 0, W, H);
    /* 2. light hue cast so every site sits on the same tape stock */
    ctx.globalCompositeOperation = 'color';
    ctx.globalAlpha = g.castA;
    ctx.fillStyle = g.cast;
    ctx.fillRect(0, 0, W, H);
    /* 3. split tone: one colour pouring from the top corner, its counter-tone from the far corner */
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = 1;
    const s = ctx.createLinearGradient(0, 0, W * 0.32, H);
    s.addColorStop(0, g.top); s.addColorStop(0.52, 'rgba(0,0,0,0)'); s.addColorStop(1, g.bot);
    ctx.fillStyle = s; ctx.fillRect(0, 0, W, H);
    /* 4. accent glow pooling where the light lives in the frame */
    ctx.globalCompositeOperation = 'screen';
    const ax = g.ax * W, ay = g.ay * H;
    const a = ctx.createRadialGradient(ax, ay, 0, ax, ay, W * 0.66);
    a.addColorStop(0, g.accent); a.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = a; ctx.fillRect(0, 0, W, H);
    /* 5. soft cinematic edge */
    ctx.globalCompositeOperation = 'source-over';
    const v = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.42, W / 2, H * 0.5, H * 1.05);
    v.addColorStop(0, 'rgba(3,5,8,0)'); v.addColorStop(1, 'rgba(3,5,8,0.5)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  /* =============================== WATERPARK ============================== */
  /* Late afternoon, drained pool, lazy-river tube wrapping the tower. */
  function waterpark(ctx) {
    /* storm dusk: graphite cloud deck, a sick green rot at the horizon, one dying ember of sun */
    ctx.fillStyle = lg(ctx, 0, 0, 0, 560, [[0, '#04070a'], [0.24, '#0a1214'], [0.46, '#14201f'], [0.64, '#22302c'], [0.8, '#3a4438'], [0.92, '#6e5f44'], [1, '#9a7448']]);
    ctx.fillRect(0, 0, W, 560);
    soft(ctx, 1140, 190, 520, 110, [64, 128, 124], 0.14);
    glow(ctx, 336, 446, 460, [255, 128, 62], 0.32);
    glow(ctx, 336, 446, 150, [255, 168, 96], 0.28);
    const cr = rng(77);
    for (let i = 0; i < 22; i++) {
      const cy = 36 + cr() * 300, cx = cr() * W, rx = 150 + cr() * 340, ry = 12 + cr() * 28;
      soft(ctx, cx, cy, rx, ry, [10, 16, 18], 0.28 + cr() * 0.2);
      soft(ctx, cx + 24 * (cr() - 0.5), cy + ry * 1.05, rx * 0.82, ry * 0.52, [150, 172, 150], 0.08 + cr() * 0.08);
    }
    /* the sun is a smear of ember behind the cloud band, not a disc */
    soft(ctx, 336, 452, 90, 20, [255, 176, 104], 0.5);
    soft(ctx, 336, 448, 220, 34, [30, 24, 18], 0.4);
    soft(ctx, 480, 470, 160, 18, [22, 20, 16], 0.38);
    /* far treeline, drowned in fog */
    ridge(ctx, 486, 32, 21, '#1c2624', 0.62);
    ridge(ctx, 504, 18, 22, '#111a19', 0.58);
    ctx.fillStyle = lg(ctx, 0, 430, 0, 560, [[0, 'rgba(140,156,140,0)'], [0.55, 'rgba(140,156,140,0.16)'], [1, 'rgba(140,156,140,0)']]);
    ctx.fillRect(0, 430, W, 130);
    pole(ctx, 560, 336, 516, 'rgba(6,10,12,0.82)', 4, 20);
    pole(ctx, 742, 356, 518, 'rgba(6,10,12,0.74)', 3, 14);
    wire(ctx, 560, 358, 742, 374, 16, 'rgba(6,10,12,0.6)', 1.2);
    festoon(ctx, 560, 358, 742, 374, 18, 7, [255, 176, 96], 5, 0.85);

    /* ---------- snack bar (left) ---------- */
    poly2(ctx, [[40, 432], [420, 428], [438, 604], [22, 604]], lg(ctx, 0, 428, 0, 604, [[0, '#83715c'], [0.6, '#6a5c4c'], [1, '#463f37']]));
    poly2(ctx, [[26, 414], [434, 410], [428, 434], [32, 438]], '#95816a');
    /* roof sign frame with blank panels */
    poly2(ctx, [[120, 360], [356, 366], [352, 412], [124, 408]], '#2c3536');
    ctx.save(); ctx.translate(148, 372); ctx.rotate(0.012);
    poly2(ctx, [[0, 0], [176, 0], [172, 28], [4, 28]], '#cdbfa3');
    for (let i = 0; i < 5; i++) rect(ctx, 16 + i * 32, 8, 18, 12, i === 2 ? '#b0613e' : '#4b5c5c');
    ctx.restore();
    /* awning, weathered stripes */
    const st = 12, aw0 = 64, aw1 = 420;
    for (let i = 0; i < st; i++) {
      const xa = lerp(aw0, aw1, i / st), xb = lerp(aw0, aw1, (i + 1) / st);
      const c = i % 2 ? '#d7c9ad' : '#9a4631';
      poly2(ctx, [[xa, 470], [xb, 470], [xb + 10, 516], [xa + 10, 516]], c);
      ctx.beginPath(); ctx.arc((xa + xb) / 2 + 10, 516, (xb - xa) / 2, 0, Math.PI); ctx.fillStyle = c; ctx.fill();
      ctx.fillStyle = 'rgba(30,24,20,0.14)'; ctx.fillRect(xa, 470, (xb - xa) * 0.4, 46);
    }
    /* serving window */
    rect(ctx, 120, 520, 196, 56, '#131c20');
    rect(ctx, 112, 574, 214, 9, '#8f7f69');
    ctx.strokeStyle = 'rgba(200,190,168,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(120, 520, 196, 56);
    ctx.beginPath(); ctx.moveTo(218, 520); ctx.lineTo(218, 576); ctx.stroke();
    /* menu board, lit from a gooseneck lamp so the brushed panels catch warm light */
    rect(ctx, 336, 486, 78, 96, '#1f2624');
    ctx.fillStyle = rg(ctx, 374, 520, 4, 90, [[0, 'rgba(255,196,120,0.34)'], [1, 'rgba(255,196,120,0)']]);
    ctx.fillRect(336, 486, 78, 96);
    for (let i = 0; i < 6; i++) rect(ctx, 346, 498 + i * 13, 40 + (i % 3) * 6, 3, 'rgba(214,202,174,0.55)');
    ctx.strokeStyle = '#26221e'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(374, 486); ctx.lineTo(374, 470); ctx.quadraticCurveTo(374, 460, 362, 462); ctx.stroke();
    ell(ctx, 360, 466, 12, 6, '#2a2622', -0.5);
    glow(ctx, 358, 474, 96, [255, 186, 102], 0.7);
    glow(ctx, 358, 472, 22, [255, 236, 196], 0.95);
    disc(ctx, 358, 472, 4, '#fff2d2');
    /* marquee bulbs on the roof sign frame */
    for (let i = 0; i < 11; i++) {
      const bx = 124 + i * 22.6, by = 360 + i * 0.55 + 4;
      if (i === 4 || i === 9) { disc(ctx, bx, by, 3, 'rgba(30,34,36,0.9)'); continue; }
      glow(ctx, bx, by, 20, [255, 190, 112], 0.45); disc(ctx, bx, by, 3, '#ffe9c4');
    }
    /* string from the pole to the sign, and pole to tower roof */
    festoon(ctx, 560, 344, 356, 382, 26, 8, [255, 170, 110], 9, 0.8);
    festoon(ctx, 742, 366, 962, 190, 30, 9, [255, 186, 120], 12, 0.8);
    /* weeds along the base */
    grass(ctx, 20, 440, 602, 46, 12, 46, '#3b4a38', 6);

    /* ---------- deck ---------- */
    ctx.fillStyle = lg(ctx, 0, 560, 0, 668, [[0, '#5f5a4e'], [0.5, '#4c4a41'], [1, '#2e2d28']]);
    ctx.fillRect(0, 560, W, 108);
    ctx.strokeStyle = 'rgba(40,38,34,0.3)'; ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) { const x = 440 + i * 190; ctx.beginPath(); ctx.moveTo(x, 562); ctx.lineTo(lerp(x, 800, 0.22), 660); ctx.stroke(); }
    /* chain-link fence, left of deck */
    ctx.strokeStyle = 'rgba(38,44,44,0.75)'; ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) { const x = 452 + i * 74; ctx.beginPath(); ctx.moveTo(x, 528); ctx.lineTo(x, 648); ctx.stroke(); }
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const x0 = 452 + i * 74, x1 = x0 + 74;
      for (let k = 0; k < 6; k++) {
        ctx.beginPath(); ctx.moveTo(x0, 534 + k * 19); ctx.lineTo(x1, 544 + k * 19); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x0, 544 + k * 19); ctx.lineTo(x1, 534 + k * 19); ctx.stroke();
      }
    }
    ctx.beginPath(); ctx.moveTo(448, 532); ctx.lineTo(752, 540); ctx.strokeStyle = 'rgba(38,44,44,0.8)'; ctx.lineWidth = 4; ctx.stroke();

    /* ---------- slide tower (right) ---------- */
    const tc = '#22383a', tcL = '#4a6661', rust = '#7a3f28', cream = '#9c947c';
    /* straight speed slide from platform down left into the pool */
    const sp = bezPts([1066, 228], [980, 300], [930, 470], [884, 652], 14);
    ribbon(ctx, sp, 42, 40, '#343b3a', 'rgba(200,174,128,0.6)', 1, 3, 'rgba(14,20,22,0.5)');
    ribbon(ctx, sp, 12, 12, 'rgba(14,22,26,0.45)', null, 1, 0, null);
    /* legs */
    ctx.strokeStyle = tc; ctx.lineCap = 'butt';
    [[1032, 280, 1004, 664], [1284, 280, 1316, 664], [1088, 210, 1070, 664], [1226, 210, 1246, 664]].forEach(function (l, i) {
      ctx.lineWidth = i < 2 ? 13 : 9; ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke();
      ctx.strokeStyle = tcL; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(l[0] - 4, l[1]); ctx.lineTo(l[2] - 4, l[3]); ctx.stroke();
      ctx.strokeStyle = tc;
    });
    ctx.lineWidth = 4; ctx.strokeStyle = tc;
    for (let y = 330; y < 640; y += 62) {
      const t = (y - 280) / 384;
      ctx.beginPath(); ctx.moveTo(lerp(1032, 1004, t), y); ctx.lineTo(lerp(1284, 1316, t), y + 42); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(lerp(1284, 1316, t), y); ctx.lineTo(lerp(1032, 1004, t), y + 42); ctx.stroke();
    }
    /* platform + roof */
    poly2(ctx, [[984, 274], [1336, 274], [1312, 304], [1006, 304]], '#22363c');
    poly2(ctx, [[962, 176], [1352, 176], [1300, 218], [1012, 218]], '#2b444a');
    poly2(ctx, [[1012, 218], [1300, 218], [1300, 228], [1012, 228]], cream);
    ctx.fillStyle = tc; ctx.fillRect(1014, 214, 9, 64); ctx.fillRect(1290, 214, 9, 64);
    /* rust streaks */
    [[1060, 232, 6, 90], [1150, 220, 4, 130], [1244, 226, 7, 80]].forEach(function (r) { rect(ctx, r[0], r[1], r[2], r[3], 'rgba(138,74,46,0.45)'); });
    /* ladder */
    ctx.strokeStyle = '#2a3a3e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(1160, 304); ctx.lineTo(1160, 660); ctx.moveTo(1176, 304); ctx.lineTo(1176, 660); ctx.stroke();
    for (let y = 318; y < 656; y += 22) { ctx.beginPath(); ctx.moveTo(1160, y); ctx.lineTo(1176, y); ctx.stroke(); }
    /* spiral tube wrapping the tower */
    const hp = [];
    for (let a = -Math.PI * 0.52; a < Math.PI * 4.4; a += 0.15) {
      hp.push([1182 + Math.cos(a) * 132, 250 + Math.sin(a) * 34 + (a + Math.PI * 0.52) * 29.2]);
    }
    ribbon(ctx, hp, 44, 42, '#274447', tcL, -1, 4, 'rgba(8,16,20,0.5)');
    ribbon(ctx, hp, 12, 11, 'rgba(215,205,178,0.55)', null, 1, 0, null);
    /* ribs of rust */
    [[1090, 320], [1228, 366], [1062, 452], [1262, 520], [1140, 600], [1296, 636]].forEach(function (p, i) { ell(ctx, p[0], p[1], 16 + (i % 2) * 8, 5, 'rgba(138,74,46,0.5)', 0.3); });

    /* ---------- dry pool ---------- */
    /* far coping */
    poly2(ctx, [[-10, 648], [W * 0.3, 634], [W * 0.7, 634], [W + 10, 650], [W + 10, 674], [W * 0.7, 658], [W * 0.3, 658], [-10, 672]], '#625d4f');
    /* basin floor */
    poly2(ctx, [[-10, 670], [W * 0.3, 658], [W * 0.7, 658], [W + 10, 672], [W + 10, H + 10], [-10, H + 10]],
      lg(ctx, 0, 658, 0, H, [[0, '#5c6a66'], [0.22, '#48585a'], [0.55, '#33464c'], [0.85, '#243539'], [1, '#1a282c']]));
    /* far wall face + tile band */
    poly2(ctx, [[-10, 670], [W * 0.3, 658], [W * 0.7, 658], [W + 10, 672], [W + 10, 716], [W * 0.7, 700], [W * 0.3, 700], [-10, 714]], lg(ctx, 0, 658, 0, 716, [[0, '#3f4e50'], [1, '#2b3a3f']]));
    poly2(ctx, [[-10, 682], [W * 0.3, 669], [W * 0.7, 669], [W + 10, 684], [W + 10, 696], [W * 0.7, 683], [W * 0.3, 683], [-10, 696]], 'rgba(98,128,128,0.75)');
    ctx.strokeStyle = 'rgba(40,58,62,0.4)'; ctx.lineWidth = 1.2;
    for (let i = 0; i < 40; i++) { const x = i * 42 - 10; const t = x / W; ctx.beginPath(); ctx.moveTo(lerp(x, 800, 0.18), 682 - t + 0.01 * 0); ctx.lineTo(lerp(x, 800, 0.18), 696); ctx.stroke(); }
    rect(ctx, 0, 700, W, 6, 'rgba(30,40,42,0.35)');
    /* lane lines converging to the far wall */
    const lanes = [-10, 268, 512, 800, 1088, 1332, W + 10];
    lanes.forEach(function (xn, i) {
      const xf = 800 + (xn - 800) * 0.42;
      ctx.strokeStyle = 'rgba(38,58,70,0.55)'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(xf, 702); ctx.lineTo(xn, H + 8); ctx.stroke();
      /* T end caps */
      ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(xf - 16, 706); ctx.lineTo(xf + 16, 706); ctx.stroke();
      void i;
    });
    /* floor seams + cracks */
    const fr = rng(9);
    for (let i = 0; i < 5; i++) {
      const y = 742 + i * 54;
      ctx.strokeStyle = 'rgba(30,44,48,0.28)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y + fr() * 6 - 3); ctx.stroke();
    }
    for (let c = 0; c < 4; c++) {
      let x = 160 + fr() * 1280, y = 720 + fr() * 240;
      ctx.strokeStyle = 'rgba(24,34,38,0.5)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 7; k++) { x += (fr() - 0.5) * 70; y += 12 + fr() * 26; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    /* drain + ripples (the anomaly) */
    ell(ctx, 792, 902, 44, 20, 'rgba(18,28,32,0.8)');
    ell(ctx, 792, 898, 34, 14, 'rgba(52,68,72,0.9)');
    for (let k = 0; k < 5; k++) { ctx.strokeStyle = 'rgba(190,210,205,0.3)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(768 + k * 10, 890); ctx.lineTo(770 + k * 10, 906); ctx.stroke(); }
    for (let k = 0; k < 5; k++) {
      ctx.strokeStyle = 'rgba(226,236,228,' + (0.42 - k * 0.075).toFixed(3) + ')'; ctx.lineWidth = 2.2 - k * 0.25;
      ctx.beginPath(); ctx.ellipse(960, 780, 26 + k * 23, 9 + k * 8.4, -0.06, 0, TAU); ctx.stroke();
    }
    soft(ctx, 960, 774, 16, 8, [240, 244, 232], 0.55);
    /* puddles catching the warm sky */
    [[408, 826, 120, 24], [1216, 764, 96, 18], [1090, 920, 140, 26], [640, 950, 110, 20]].forEach(function (p) {
      ell(ctx, p[0], p[1], p[2], p[3], 'rgba(206,190,156,0.34)');
      ell(ctx, p[0] - p[2] * 0.12, p[1] - p[3] * 0.2, p[2] * 0.6, p[3] * 0.42, 'rgba(255,226,178,0.4)');
    });
    /* leaves + scraps */
    for (let i = 0; i < 34; i++) {
      const x = fr() * W, y = 716 + fr() * 280;
      ell(ctx, x, y, 3 + fr() * 6, 1.4 + fr() * 2.2, 'rgba(' + (60 + fr() * 40 | 0) + ',' + (46 + fr() * 20 | 0) + ',28,0.65)', fr() * 3);
    }
    /* ladder at far wall, left of centre */
    ctx.strokeStyle = '#c4c9c0'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    [606, 652].forEach(function (x) {
      ctx.beginPath(); ctx.moveTo(x, 640); ctx.quadraticCurveTo(x, 620, x - 14, 622); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, 640); ctx.lineTo(x, 792); ctx.stroke();
    });
    ctx.lineWidth = 4;
    for (let y = 672; y < 790; y += 32) { ctx.beginPath(); ctx.moveTo(606, y); ctx.lineTo(652, y); ctx.stroke(); }
    /* deflated tube slide slumped in the floor */
    const df = bezPts([1010, 934], [1090, 872], [1190, 960], [1300, 884], 18);
    ribbon(ctx, df, 52, 34, '#7e4a39', 'rgba(236,206,164,0.55)', -1, 3, 'rgba(24,20,18,0.4)');
    ribbon(ctx, df.slice(3, 14), 34, 28, '#405d62', 'rgba(236,206,164,0.5)', -1, 2, 'rgba(24,20,18,0.4)');
    /* roots + grass cracking the near corners */
    grass(ctx, -10, 190, 1006, 50, 30, 132, '#2d3d33', 14);
    grass(ctx, 1420, 1610, 1006, 46, 26, 118, '#33443a', 15);
    grass(ctx, 900, 1010, 664, 14, 12, 34, '#4a5a48', 16);
    /* warm wash from the low sun */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = lg(ctx, 0, 0, 760, 620, [[0, 'rgba(255,176,110,0.16)'], [0.5, 'rgba(255,170,110,0.05)'], [1, 'rgba(255,170,110,0)']]);
    ctx.fillRect(0, 0, W, H); ctx.restore();
    birds(ctx, 612, 250, 5, 'rgba(30,42,44,0.6)', 4);
    finish(ctx, { topA: 0.26, botA: 0.62, topH: 130, botH: 200, grain: 0.48, vig: 0.54, vigIn: 0.5 });
  }

  /* ================================= MALL ================================= */
  /* Atrium under a broken skylight: two floors, light shafts, escalator, carousel lit bulb-ring. */
  function mall(ctx) {
    const VPX = 800, VPY = 520;
    ctx.fillStyle = '#0a1114'; ctx.fillRect(0, 0, W, H);

    /* ---------- ceiling + skylight grid ---------- */
    const f0 = 250; /* far edge y */
    ctx.fillStyle = '#101a1e'; ctx.fillRect(0, 0, W, f0 + 4);
    function ceilX(y) { return lerp(-240, 560, (y + 110) / (f0 + 110)); }
    const rows = [-110, -34, 36, 96, 146, 186, 216, 238, 250];
    const rnd = rng(31);
    /* glass panes */
    for (let r = 0; r < rows.length - 1; r++) {
      const ya = rows[r], yb = rows[r + 1];
      const xa0 = ceilX(ya), xa1 = W - ceilX(ya), xb0 = ceilX(yb), xb1 = W - ceilX(yb);
      const cols = 9;
      for (let c = 0; c < cols; c++) {
        const u0 = c / cols, u1 = (c + 1) / cols;
        const p = [[lerp(xa0, xa1, u0), ya], [lerp(xa0, xa1, u1), ya], [lerp(xb0, xb1, u1), yb], [lerp(xb0, xb1, u0), yb]];
        const cy = (ya + yb) / 2, cx = (p[0][0] + p[1][0] + p[2][0] + p[3][0]) / 4;
        const b = clamp(1 - Math.abs(cx - 800) / 760, 0, 1) * clamp((cy + 60) / 320, 0.35, 1);
        const broken = rnd() < 0.16;
        const tint = broken ? mixc([42, 58, 62], [120, 148, 150], b * 0.5)
          : mixc(mixc([70, 96, 102], [150, 180, 180], b), [206, 226, 222], b * 0.55 * clamp((cy - 120) / 160, 0, 1));
        poly2(ctx, p, rgb(tint), null, 0);
        if (rnd() < 0.22) poly2(ctx, p, 'rgba(16,26,28,0.35)');
      }
    }
    /* rib lines: longitudinal */
    ctx.strokeStyle = '#0c1519'; ctx.lineWidth = 9;
    const ribNear = [-240, -96, 48, 192, 336, 480, 624, 800, 976, 1120, 1264, 1408, 1552, 1696, 1840];
    ribNear.forEach(function (xn) {
      const xf = 800 + (xn - 800) * 0.24;
      ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(xn, -110); ctx.lineTo(xf, f0); ctx.stroke();
    });
    /* cross ribs */
    rows.forEach(function (y, i) {
      ctx.lineWidth = i === rows.length - 1 ? 16 : 5 + (1 - i / rows.length) * 6;
      ctx.beginPath(); ctx.moveTo(ceilX(y), y); ctx.lineTo(W - ceilX(y), y); ctx.stroke();
    });
    /* spine truss down the centre */
    ctx.strokeStyle = '#0a1215'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(800, -110); ctx.lineTo(800, f0); ctx.stroke();
    /* far ceiling beam */
    rubberRect(ctx, 544, f0 - 2, 512, 22, '#0f191d');

    /* ---------- far wall ---------- */
    ctx.fillStyle = lg(ctx, 0, f0 + 18, 0, 680, [[0, '#2c4047'], [0.45, '#1f3239'], [1, '#14242a']]);
    ctx.fillRect(556, f0 + 18, 488, 420);
    /* far shopfronts */
    rect(ctx, 590, 560, 190, 108, '#0d171a'); rect(ctx, 820, 556, 180, 112, '#0d171a');
    rect(ctx, 606, 590, 66, 78, 'rgba(96,128,132,0.22)'); rect(ctx, 700, 590, 66, 78, 'rgba(96,128,132,0.14)');
    rect(ctx, 840, 586, 64, 82, 'rgba(96,128,132,0.18)'); rect(ctx, 926, 586, 58, 82, 'rgba(96,128,132,0.1)');
    rect(ctx, 612, 470, 150, 30, 'rgba(160,132,86,0.35)'); rect(ctx, 842, 466, 140, 32, 'rgba(160,132,86,0.28)');
    /* far gallery rail */
    rect(ctx, 560, 420, 480, 8, '#3a545b');
    for (let x = 566; x < 1040; x += 18) rect(ctx, x, 428, 3, 26, 'rgba(84,116,120,0.55)');
    rect(ctx, 560, 452, 480, 6, '#24373d');

    /* ---------- floor ---------- */
    ctx.fillStyle = lg(ctx, 0, 668, 0, H, [[0, '#2c3f45'], [0.35, '#1c2b31'], [0.8, '#111b20'], [1, '#0b1317']]);
    poly2(ctx, [[-160, 1080], [1760, 1080], [1040, 670], [560, 670]], lg(ctx, 0, 670, 0, H, [[0, '#2d4046'], [0.4, '#1b2a30'], [1, '#0c1418']]));
    /* tile grid */
    const frows = [670, 682, 700, 728, 768, 824, 900, 996, 1090];
    ctx.strokeStyle = 'rgba(160,190,188,0.1)'; ctx.lineWidth = 1.4;
    frows.forEach(function (y) { const k = (y - 670) / 420; const xl = lerp(560, -160, k), xr = 1600 - xl; ctx.beginPath(); ctx.moveTo(xl, y); ctx.lineTo(xr, y); ctx.stroke(); });
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath(); ctx.moveTo(800 + i * 60, 670); ctx.lineTo(800 + i * 290, 1090); ctx.stroke();
    }
    /* missing tiles / dark patches */
    const tr = rng(53);
    for (let i = 0; i < 26; i++) {
      const k = tr(), y = 676 + k * k * 400, x = 200 + tr() * 1200;
      ell(ctx, x, y, 20 + tr() * 90 * (0.3 + k), 4 + tr() * 14 * (0.3 + k), 'rgba(8,14,17,' + (0.25 + tr() * 0.25).toFixed(2) + ')');
    }
    /* pools of skylight reflected on the floor */
    [[500, 800, 210, 46], [905, 760, 250, 52], [1260, 812, 190, 42], [690, 940, 300, 60]].forEach(function (p) {
      soft(ctx, p[0], p[1], p[2], p[3], [150, 190, 190], 0.2);
      soft(ctx, p[0], p[1], p[2] * 0.5, p[3] * 0.5, [206, 226, 220], 0.2);
    });

    /* ---------- side walls, two storeys (mirrored) ---------- */
    function side(sign) {
      ctx.save();
      ctx.translate(800, 0); ctx.scale(sign, 1); ctx.translate(-800, 0);
      /* wall surface */
      poly2(ctx, [[-40, -140], [560, f0], [560, 670], [-40, 1080]], lg(ctx, 0, 0, 620, 520, [[0, '#131f24'], [0.5, '#0f1a1f'], [1, '#0a1317']]));
      /* depth list far -> near */
      const ds = [9, 5.2, 3.2, 2.05, 1.35, 0.9, 0.6, 0.4, 0.26, 0.16, 0.07];
      function ff(d) { return 1 / (1 + 2.9 * d); }
      /* shop fronts between columns, far to near */
      for (let i = 0; i < ds.length - 1; i++) {
        const fa = ff(ds[i]), fb = ff(ds[i + 1]);
        const xa = 800 - 770 * fa, xb = 800 - 770 * fb;
        const yaG = 520 - 372 * fa, ybG = 520 - 372 * fb;   /* gallery floor edge */
        const yaB = 520 + 500 * fa, ybB = 520 + 500 * fb;   /* wall base */
        /* ground floor shop opening */
        const gx0 = lerp(xa, xb, 0.14), gx1 = lerp(xa, xb, 0.86);
        poly2(ctx, [[gx0, lerp(yaG, ybG, 0.18)], [gx1, lerp(yaG, ybG, 0.86)], [gx1, lerp(yaB, ybB, 0.86)], [gx0, lerp(yaB, ybB, 0.18)]], '#091115');
        /* faded sign band above opening */
        poly2(ctx, [[gx0, lerp(yaG, ybG, 0.06)], [gx1, lerp(yaG, ybG, 0.6)], [gx1, lerp(yaG, ybG, 0.7)], [gx0, lerp(yaG, ybG, 0.12)]],
          i % 3 === 0 ? 'rgba(150,116,72,0.34)' : i % 3 === 1 ? 'rgba(72,112,114,0.32)' : 'rgba(120,72,60,0.3)');
        /* shutter slats hint on some */
        if (i % 2 === 0) {
          ctx.strokeStyle = 'rgba(120,150,150,0.12)'; ctx.lineWidth = 1;
          for (let k = 1; k < 6; k++) {
            const t = k / 6;
            ctx.beginPath(); ctx.moveTo(gx0, lerp(lerp(yaG, ybG, 0.2), lerp(yaB, ybB, 0.2), t)); ctx.lineTo(gx1, lerp(lerp(yaG, ybG, 0.86), lerp(yaB, ybB, 0.86), t)); ctx.stroke();
          }
        }
        /* upper floor shop */
        const uyA = 520 - 640 * fa, uyB = 520 - 640 * fb;
        poly2(ctx, [[gx0, lerp(uyA, uyB, 0.18)], [gx1, lerp(uyA, uyB, 0.86)], [gx1, lerp(uyA, uyB, 0.86) + (yaG - uyA) * 0.92 + 8], [gx0, lerp(uyA, uyB, 0.18) + (yaG - uyA) * 0.92 + 8]], '#0a1317');
      }
      /* escalator, left side only */
      if (sign === 1) {
        const ex0 = 90, ey0 = 985, ex1 = 540, ey1 = 392;
        poly2(ctx, [[ex0, ey0], [ex0 + 96, ey0 + 6], [ex1 + 22, ey1 + 20], [ex1 - 56, ey1 - 2]], '#16262c');
        /* steps */
        ctx.strokeStyle = 'rgba(146,178,176,0.3)'; ctx.lineWidth = 2;
        const n = 22;
        for (let k = 1; k < n; k++) {
          const t = k / n;
          const sx0 = lerp(ex0, ex1 - 56, t), sy0 = lerp(ey0, ey1 - 2, t);
          const sx1 = lerp(ex0 + 96, ex1 + 22, t), sy1 = lerp(ey0 + 6, ey1 + 20, t);
          ctx.beginPath(); ctx.moveTo(sx0, sy0 + 3); ctx.lineTo(sx1, sy1 + 3); ctx.stroke();
        }
        /* balustrades */
        ctx.strokeStyle = '#31494f'; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ex0 - 6, ey0 - 46); ctx.lineTo(ex1 - 62, ey1 - 48); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ex0 + 104, ey0 - 36); ctx.lineTo(ex1 + 26, ey1 - 30); ctx.stroke();
        ctx.strokeStyle = 'rgba(150,186,186,0.34)'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(ex0 - 6, ey0 - 48); ctx.lineTo(ex1 - 62, ey1 - 50); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ex0 + 104, ey0 - 38); ctx.lineTo(ex1 + 26, ey1 - 32); ctx.stroke();
        /* glass side panels */
        poly2(ctx, [[ex0, ey0], [ex1 - 56, ey1 - 2], [ex1 - 62, ey1 - 40], [ex0 - 6, ey0 - 40]], 'rgba(120,160,162,0.12)');
      }
      /* columns + gallery slab + balustrade, far to near */
      for (let i = 0; i < ds.length; i++) {
        const f = ff(ds[i]);
        const xc = 800 - 770 * f, hw = 6 + 46 * f;
        const yTop = 520 - 660 * f, yGal = 520 - 372 * f, yBase = 520 + 500 * f;
        /* column shaft */
        const cg = lg(ctx, xc - hw, 0, xc + hw, 0, [[0, '#0d171b'], [0.45, '#2b4046'], [0.7, '#33494f'], [1, '#101b1f']]);
        poly2(ctx, [[xc - hw, yTop], [xc + hw, yTop], [xc + hw, yBase], [xc - hw, yBase]], cg);
        /* capital + base blocks */
        const ch = 10 + 26 * f;
        poly2(ctx, [[xc - hw * 1.3, yTop], [xc + hw * 1.3, yTop], [xc + hw * 1.3, yTop + ch], [xc - hw * 1.3, yTop + ch]], '#22363c');
        poly2(ctx, [[xc - hw * 1.25, yBase - ch * 0.7], [xc + hw * 1.25, yBase - ch * 0.7], [xc + hw * 1.25, yBase], [xc - hw * 1.25, yBase]], '#1c2e34');
        /* gallery slab between this column and the next nearer one (drawn once, from far column to near column) */
        if (i < ds.length - 1) {
          const fn = ff(ds[i + 1]);
          const xn = 800 - 770 * fn, yGn = 520 - 372 * fn;
          const th0 = 5 + 30 * f, th1 = 5 + 30 * fn;
          poly2(ctx, [[xc, yGal], [xn, yGn], [xn, yGn + th1], [xc, yGal + th0]], lg(ctx, 0, yGal, 0, yGal + th0 + 4, [[0, '#3a545a'], [0.3, '#24393f'], [1, '#0e191d']]));
          /* balustrade */
          const rh0 = 8 + 55 * f, rh1 = 8 + 55 * fn;
          poly2(ctx, [[xc, yGal - rh0], [xn, yGn - rh1], [xn, yGn - rh1 + 5 + 7 * fn], [xc, yGal - rh0 + 5 + 7 * f]], '#43626a');
          ctx.strokeStyle = 'rgba(134,168,170,' + (0.14 + 0.26 * f).toFixed(2) + ')'; ctx.lineWidth = Math.max(1, 1 + 2.4 * f);
          const nb = 7;
          for (let k = 1; k < nb; k++) {
            const t = k / nb, bx = lerp(xc, xn, t), by = lerp(yGal, yGn, t), rh = lerp(rh0, rh1, t);
            ctx.beginPath(); ctx.moveTo(bx, by - rh + 4); ctx.lineTo(bx, by); ctx.stroke();
          }
        }
      }
      ctx.restore();
    }
    side(1); side(-1);

    /* ---------- light shafts from the skylight ---------- */
    function shaftBeam(x, y, w, dx, dy, a) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createLinearGradient(x, y, x + dx, y + dy);
      gr.addColorStop(0, 'rgba(190,222,220,' + a + ')'); gr.addColorStop(0.55, 'rgba(170,206,204,' + (a * 0.45) + ')'); gr.addColorStop(1, 'rgba(170,206,204,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y); ctx.lineTo(x + dx + w * 1.15, y + dy); ctx.lineTo(x + dx - w * 1.15, y + dy); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    shaftBeam(560, 96, 96, 120, 730, 0.15);
    shaftBeam(880, 60, 120, 30, 760, 0.17);
    shaftBeam(1200, 126, 110, -90, 730, 0.13);
    /* dust motes inside the light */
    const dr = rng(88);
    for (let i = 0; i < 110; i++) {
      const x = 470 + dr() * 780, y = 200 + dr() * 560, r = 0.7 + dr() * 1.6;
      disc(ctx, x, y, r, 'rgba(220,236,230,' + (0.08 + dr() * 0.26).toFixed(3) + ')');
    }

    /* ---------- hanging vines from the gallery ---------- */
    const vr = rng(64);
    for (let i = 0; i < 22; i++) {
      const side = i % 2 ? 1 : -1;
      const d = 0.22 + vr() * 2.2, f = 1 / (1 + 2.9 * d);
      const x = 800 + side * (770 * f) * (0.94 - vr() * 0.08);
      const y = 520 - 372 * f + (10 + 30 * f), len = (30 + vr() * 130) * (0.5 + f);
      ctx.strokeStyle = 'rgba(42,66,50,' + (0.5 + vr() * 0.4).toFixed(2) + ')'; ctx.lineWidth = 1.2 + vr() * 2;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (vr() - 0.5) * 26, y + len * 0.5, x + (vr() - 0.5) * 40, y + len); ctx.stroke();
      for (let k = 0; k < 4; k++) {
        const t = 0.3 + k * 0.16, lx = x + (vr() - 0.5) * 26 * t, ly = y + len * t;
        ell(ctx, lx, ly, 4 + vr() * 5, 2 + vr() * 2.4, 'rgba(46,74,54,0.7)', vr() * 3);
      }
    }

    /* ---------- carousel ---------- */
    const cx = 936, baseY = 806, rx = 212, ry = 54;
    /* contact shadow */
    ell(ctx, cx + 14, baseY + 16, rx * 1.12, ry * 0.72, 'rgba(4,8,10,0.6)');
    /* platform drum */
    ctx.fillStyle = lg(ctx, 0, baseY - 10, 0, baseY + 42, [[0, '#2f4a4e'], [0.6, '#1c2e32'], [1, '#0e191c']]);
    ctx.beginPath(); ctx.ellipse(cx, baseY, rx, ry, 0, 0, Math.PI); ctx.lineTo(cx - rx, baseY - 12); ctx.ellipse(cx, baseY - 12, rx, ry, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill();
    ell(ctx, cx, baseY - 12, rx, ry, '#3a5a5e');
    ell(ctx, cx, baseY - 14, rx * 0.94, ry * 0.9, lg(ctx, 0, baseY - 70, 0, baseY + 40, [[0, '#1d3034'], [1, '#2c4448']]));
    /* decorative rim band */
    ctx.strokeStyle = 'rgba(198,154,74,0.55)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(cx, baseY - 12, rx, ry, 0, 0, TAU); ctx.stroke();
    /* back poles + horses */
    const poles = [-2.55, -1.9, -1.25, -0.6, 0.05, 0.68, 1.3, 1.95, 2.6];
    const canopyY = 548, apexY = 420;
    const rnd2 = rng(17);
    function horse(px, py, s, coat, saddle, rim) {
      /* side-view carousel horse, facing left, top-lit by the canopy bulbs */
      ctx.save(); ctx.translate(px, py); ctx.scale(s, s);
      /* contact shadow under the barrel */
      soft(ctx, 0, 42, 44, 9, [6, 12, 14], 0.55);
      ctx.fillStyle = coat;
      ell(ctx, 0, 0, 38, 17, coat, -0.06);              /* barrel */
      ell(ctx, -24, -12, 15, 13, coat, 0.5);            /* chest/neck base */
      poly2(ctx, [[-34, -14], [-44, -42], [-35, -48], [-22, -22]], coat);   /* neck */
      poly2(ctx, [[-48, -50], [-30, -50], [-27, -40], [-45, -38]], coat);   /* head */
      ell(ctx, -34, -52, 7, 5, coat, -0.4);             /* ear */
      poly2(ctx, [[-42, -50], [-48, -47], [-40, -43]], coat);                /* muzzle */
      /* legs */
      ribbon(ctx, [[-26, 8], [-40, 26], [-30, 40]], 11, 5, coat, null, 1, 0, null);
      ribbon(ctx, [[24, 8], [38, 22], [26, 38]], 11, 5, coat, null, 1, 0, null);
      /* tail */
      ctx.strokeStyle = coat; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(34, -4); ctx.quadraticCurveTo(56, 2, 50, 26); ctx.stroke();
      /* saddle blanket */
      ell(ctx, 2, -8, 17, 11, saddle, 0.1);
      rect(ctx, -4, -19, 12, 7, saddle);
      /* shadow side: belly + underside thrown into cool shade */
      soft(ctx, 4, 16, 40, 10, [8, 22, 30], 0.42);
      soft(ctx, 10, 4, 30, 14, [10, 24, 30], 0.26);
      /* rim light along the spine and poll, straight from the bulbs above */
      if (rim) {
        ctx.strokeStyle = rim; ctx.lineCap = 'round';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.ellipse(0, 0, 38, 17, -0.06, Math.PI * 1.06, Math.PI * 1.88); ctx.stroke();
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-42, -40); ctx.lineTo(-35, -47); ctx.lineTo(-30, -48); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-47, -50); ctx.lineTo(-34, -50); ctx.stroke();
        ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(20, -14); ctx.lineTo(36, -9); ctx.stroke();
      }
      /* decorative breast collar + rosette */
      ctx.strokeStyle = 'rgba(206,164,84,0.85)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-28, -18); ctx.lineTo(-16, 2); ctx.stroke();
      disc(ctx, -22, -8, 3.4, '#e2bc6c');
      ctx.restore();
    }
    function poleAt(a, y0, y1, w, col) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * rx * 0.86, y0 + Math.sin(a) * 30); ctx.lineTo(cx + Math.cos(a) * rx * 0.86, y1 + Math.sin(a) * ry * 0.8); ctx.stroke();
    }
    /* poles behind horses (first half + back) */
    /* interior wash: warm light pooling under the canopy, cooling toward the deck */
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, canopyY + 10, rx * 0.99, baseY - canopyY - 20, 0, Math.PI, 0, true); ctx.closePath(); ctx.clip();
    ctx.fillStyle = rg(ctx, cx, canopyY + 8, 40, rx * 1.15, [[0, 'rgba(255,178,92,0.3)'], [0.42, 'rgba(255,150,86,0.13)'], [0.78, 'rgba(40,70,90,0.1)'], [1, 'rgba(10,24,34,0.42)']]);
    ctx.fillRect(cx - rx, canopyY, rx * 2, baseY - canopyY + 40);
    ctx.restore();
    poles.forEach(function (a) {
      if (Math.sin(a) < 0.15) poleAt(a, canopyY + 6, baseY - 16, 5, 'rgba(206,178,112,0.82)');
    });
    /* back horses (faded, further, higher) */
    const coats = ['#d9cfb8', '#b98a55', '#8b9ea1', '#c7b28e', '#6e8589', '#d4c4a2'];
    const saddles = ['#8f3f2f', '#2c565a', '#b0833c', '#4e3a5a'];
    poles.forEach(function (a, i) {
      const px = cx + Math.cos(a) * rx * 0.84, py = canopyY + 84 + Math.sin(a) * 44 + (i % 2) * 26 - (i % 3 === 1 ? 30 : 0);
      const front = Math.sin(a) >= 0.1;
      if (!front) {
        ctx.save(); ctx.globalAlpha = 0.86;
        horse(px, py, 0.86, coats[i % coats.length], saddles[i % saddles.length], 'rgba(255,206,142,0.4)');
        ctx.restore();
      }
    });
    /* centre drum column with mirror panels */
    const colG = lg(ctx, cx - 34, 0, cx + 34, 0, [[0, '#22383c'], [0.5, '#528086'], [1, '#1b2e32']]);
    rect(ctx, cx - 32, canopyY + 4, 64, baseY - canopyY - 20, colG);
    for (let k = 0; k < 4; k++) {
      rrect(ctx, cx - 24 + (k % 2) * 26, canopyY + 26 + Math.floor(k / 2) * 106, 22, 86, 5);
      ctx.fillStyle = 'rgba(170,202,198,0.2)'; ctx.fill();
      ctx.strokeStyle = 'rgba(198,154,74,0.5)'; ctx.lineWidth = 2; ctx.stroke();
    }
    /* front poles + front horses */
    poles.forEach(function (a, i) {
      const px = cx + Math.cos(a) * rx * 0.86, py = canopyY + 108 + Math.sin(a) * 46 + (i % 2) * 30;
      if (Math.sin(a) >= 0.15) {
        horse(px, py, 1.02, coats[(i + 3) % coats.length], saddles[(i + 1) % saddles.length], 'rgba(255,224,164,0.7)');
      }
    });
    poles.forEach(function (a) {
      if (Math.sin(a) >= 0.15) {
        poleAt(a, canopyY + 4, baseY - 10, 6, 'rgba(226,198,132,0.92)');
        /* brass collar where the pole meets the deck */
        const px = cx + Math.cos(a) * rx * 0.86, py = baseY - 10 + Math.sin(a) * ry * 0.8;
        ell(ctx, px, py, 9, 4, '#c69a4a', 0);
      }
    });
    /* canopy: scalloped valance, striped cone, finial */
    const canopyFront = canopyY + 14;
    ctx.fillStyle = lg(ctx, 0, canopyY - 8, 0, canopyY + 34, [[0, '#2f5054'], [1, '#16282c']]);
    ctx.beginPath(); ctx.ellipse(cx, canopyY, rx * 1.02, ry * 0.92, 0, 0, Math.PI); ctx.lineTo(cx - rx * 1.02, canopyY - 8); ctx.ellipse(cx, canopyY - 8, rx * 1.02, ry * 0.92, 0, Math.PI, 0, false); ctx.closePath(); ctx.fill();
    ell(ctx, cx, canopyY - 8, rx * 1.02, ry * 0.92, '#223a3e');
    /* cone segments */
    const segs = 12;
    for (let i = 0; i < segs; i++) {
      const a0 = Math.PI + (i / segs) * Math.PI, a1 = Math.PI + ((i + 1) / segs) * Math.PI;
      const p0 = [cx + Math.cos(a0) * rx, canopyY - 10 + Math.sin(a0) * ry * 0.9];
      const p1 = [cx + Math.cos(a1) * rx, canopyY - 10 + Math.sin(a1) * ry * 0.9];
      poly2(ctx, [[cx, apexY], p1, p0], i % 2 ? '#2d4f53' : '#c7b691');
    }
    /* ribs + shade */
    ctx.strokeStyle = 'rgba(10,20,22,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i <= segs; i++) {
      const a = Math.PI + (i / segs) * Math.PI;
      ctx.beginPath(); ctx.moveTo(cx, apexY); ctx.lineTo(cx + Math.cos(a) * rx, canopyY - 10 + Math.sin(a) * ry * 0.9); ctx.stroke();
    }
    poly2(ctx, [[cx, apexY], [cx - rx, canopyY - 10], [cx - rx * 0.2, canopyY - 10]], 'rgba(6,12,14,0.34)');
    /* finial */
    rect(ctx, cx - 6, apexY - 40, 12, 42, '#c69a4a');
    disc(ctx, cx, apexY - 46, 12, '#d9b062');
    /* valance scallops along the front rim, each scallop lit from inside */
    const scR = rx * 0.075;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI;
      const vx = cx - Math.cos(a) * rx * 1.0, vy = canopyY - 8 + Math.sin(a) * ry * 0.92 + 10;
      ctx.fillStyle = i % 2 ? '#2c5054' : '#c4b08b';
      ctx.beginPath(); ctx.arc(vx, vy, scR, 0, Math.PI); ctx.fill();
      /* warm bounce on the underside of each scallop */
      const g2 = ctx.createRadialGradient(vx, vy + scR, 0, vx, vy + scR, scR * 1.25);
      g2.addColorStop(0, 'rgba(255,186,104,0.26)'); g2.addColorStop(1, 'rgba(255,186,104,0)');
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.arc(vx, vy, scR, 0, Math.PI); ctx.fill();
    }
    /* underside of canopy catching the bulbs */
    soft(ctx, cx, canopyY + 26, rx * 0.86, 46, [255, 168, 88], 0.2);
    /* marquee: every scallop tip carries a bulb, two of them dead */
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI;
      const vx = cx - Math.cos(a) * rx * 1.0, vy = canopyY - 8 + Math.sin(a) * ry * 0.92 + 10 + scR - 2;
      if (i === 6 || i === 13) { disc(ctx, vx, vy, 3.2, 'rgba(34,38,42,0.95)'); continue; }
      glow(ctx, vx, vy, 20, [255, 176, 96], 0.42);
      glow(ctx, vx, vy, 7, [255, 240, 206], 0.85);
      disc(ctx, vx, vy, 3.1, '#fff4d8');
    }
    /* second string around the platform drum */
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI;
      const vx = cx - Math.cos(a) * rx * 0.97, vy = baseY - 12 + Math.sin(a) * ry * 0.96 + 9;
      if (i === 4 || i === 10) continue;
      glow(ctx, vx, vy, 16, [255, 168, 96], 0.34);
      disc(ctx, vx, vy, 2.6, '#ffeccb');
    }
    /* finial lamp: one steady warm light crowning the cone */
    glow(ctx, cx, apexY - 46, 50, [255, 190, 110], 0.42);
    glow(ctx, cx, apexY - 46, 16, [255, 238, 204], 0.85);
    disc(ctx, cx, apexY - 46, 5, '#fff3d6');
    /* wide spill from the whole canopy onto the air below it */
    glow(ctx, cx, canopyY + 60, 300, [255, 150, 80], 0.08);
    /* reflection of carousel + bulbs on the polished mall floor */
    soft(ctx, cx, baseY + 44, rx * 1.16, 30, [12, 22, 24], 0.5);
    const flr = rng(29);
    for (let k = 0; k < 15; k++) {
      const t = (k / 14) * 2 - 1;
      const fx = cx + t * rx * 0.92 + (flr() - 0.5) * 16;
      const fy = baseY + 34 + Math.abs(t) * 14 + flr() * 10;
      const w = 12 + (1 - Math.abs(t)) * 16;
      soft(ctx, fx, fy, w, 5, [255, 182, 104], 0.34 - Math.abs(t) * 0.16);
      for (let j = 1; j < 4; j++) soft(ctx, fx + (flr() - 0.5) * 6, fy + j * 15, w * (1 - j * 0.2), 6, [255, 182, 104], (0.2 - j * 0.05) * (1 - Math.abs(t) * 0.4));
    }
    /* column shafts of reflection */
    soft(ctx, cx - 30, baseY + 62, 24, 44, [255, 170, 96], 0.1);
    soft(ctx, cx + 46, baseY + 62, 24, 44, [255, 170, 96], 0.1);

    /* ---------- foreground clutter ---------- */
    /* dead planter, left corner */
    poly2(ctx, [[96, 900], [320, 892], [336, 1010], [76, 1010]], '#131d20');
    poly2(ctx, [[84, 896], [330, 888], [322, 916], [92, 926]], '#22363a');
    ctx.strokeStyle = '#2e3a2c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    [[180, 902, 150, 700], [220, 900, 246, 676], [260, 898, 300, 760]].forEach(function (b) {
      ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.quadraticCurveTo((b[0] + b[2]) / 2 - 20, (b[1] + b[3]) / 2, b[2], b[3]); ctx.stroke();
    });
    ctx.lineWidth = 3;
    [[150, 700, 70, 742], [150, 700, 196, 650], [150, 700, 96, 646], [246, 676, 310, 644], [246, 676, 214, 610], [246, 676, 360, 700], [300, 760, 380, 730], [300, 760, 330, 806]].forEach(function (b) {
      ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.quadraticCurveTo((b[0] + b[2]) / 2, (b[1] + b[3]) / 2 - 14, b[2], b[3]); ctx.stroke();
    });
    /* fallen ceiling panel + debris, bottom right */
    poly2(ctx, [[1260, 962], [1420, 934], [1530, 978], [1372, 1006]], '#c3c9c0');
    poly2(ctx, [[1284, 964], [1408, 942], [1486, 972], [1352, 992]], '#8e9994');
    for (let i = 0; i < 16; i++) {
      const x = 1180 + vr() * 360, y = 920 + vr() * 76;
      ell(ctx, x, y, 4 + vr() * 10, 2 + vr() * 3, 'rgba(190,198,188,' + (0.25 + vr() * 0.4).toFixed(2) + ')', vr() * 3);
    }
    /* pigeons */
    [[640, 356, 0.9], [694, 330, 0.7], [712, 380, 0.8]].forEach(function (b) {
      const s = b[2];
      ell(ctx, b[0], b[1], 13 * s, 7 * s, '#0b1417', -0.1);
      disc(ctx, b[0] - 13 * s, b[1] - 4 * s, 4.2 * s, '#0b1417');
      ell(ctx, b[0] + 12 * s, b[1] + 1, 8 * s, 3.4 * s, '#0b1417', 0.3);
      ctx.strokeStyle = 'rgba(190,205,200,0.16)'; ctx.lineWidth = 2; ctx.beginPath();
      ctx.moveTo(b[0] - 22 * s, b[1] + 2 * s); ctx.quadraticCurveTo(b[0] - 4 * s, b[1] - 12 * s, b[0] + 10 * s, b[1] - 6 * s); ctx.stroke();
    });

    /* bottom + top grade */
    ctx.fillStyle = lg(ctx, 0, 0, 0, 180, [[0, 'rgba(4,8,10,0.55)'], [1, 'rgba(4,8,10,0)']]);
    ctx.fillRect(0, 0, W, 180);
    ctx.fillStyle = lg(ctx, 0, H - 240, 0, H, [[0, 'rgba(4,8,10,0)'], [1, 'rgba(4,8,10,0.86)']]);
    ctx.fillRect(0, H - 240, W, 240);
    /* cold beam overlay on the carousel */
    shaftBeam(642, 150, 190, 250, 640, 0.06);
    grain(ctx, 0.5);
    vignette(ctx, 0.62, 0.44);
  }
  function rubberRect(ctx, x, y, w, h, fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }

  /* ================================ HOSPITAL =============================== */
  /* One-point corridor: wainscot walls, dead and living fluorescents, gurney, wheelchair. */
  function hospital(ctx) {
    const VX = 800, VY = 500, D = 8;
    const S = function (d) { return 1 / (1 + d); };
    const XL = function (d) { return VX - 900 * S(d); };
    const XR = function (d) { return VX + 900 * S(d); };
    const YF = function (d) { return VY + 620 * S(d); };
    const YC = function (d) { return VY - 560 * S(d); };
    const yOn = function (d, t) { return lerp(YC(d), YF(d), t); };
    const P = function (u, t, d) { return [VX + u * 900 * S(d), yOn(d, t)]; };
    const sF = S(D);
    const fx0 = XL(D), fx1 = XR(D), fy0 = YC(D), fy1 = YF(D);
    ctx.fillStyle = '#090e0d'; ctx.fillRect(0, 0, W, H);

    /* ---------- far end wall ---------- */
    poly2(ctx, [[fx0, fy0], [fx1, fy0], [fx1, fy1], [fx0, fy1]], lg(ctx, 0, fy0, 0, fy1, [[0, '#3c4c44'], [0.55, '#5a6a5e'], [1, '#3a4941']]));
    poly2(ctx, [[fx0, yOn(D, 0.61)], [fx1, yOn(D, 0.61)], [fx1, fy1], [fx0, fy1]], '#364a42');
    rect(ctx, fx0, yOn(D, 0.61) - 2, fx1 - fx0, 3, 'rgba(160,188,168,0.5)');
    rect(ctx, 760, 466, 80, fy1 - 466, '#25322d');
    rect(ctx, 766, 470, 68, fy1 - 470, '#080d0c');
    rect(ctx, 828, 474, 7, fy1 - 480, 'rgba(214,236,218,0.65)');
    glow(ctx, 832, (474 + fy1) / 2, 54, [190, 226, 200], 0.4);
    rect(ctx, 776, 447, 48, 13, '#16231e');
    glow(ctx, 800, 453, 44, [110, 232, 168], 0.45);
    disc(ctx, 800, 453, 3, '#c8ffe0');
    soft(ctx, 720, 520, 16, 40, [20, 30, 26], 0.35);
    soft(ctx, 884, 510, 12, 52, [20, 30, 26], 0.3);

    /* ---------- ceiling ---------- */
    poly2(ctx, [[XL(0), YC(0)], [XR(0), YC(0)], [XR(D), YC(D)], [XL(D), YC(D)]], lg(ctx, 0, 0, 0, 460, [[0, '#151f1c'], [0.45, '#202b25'], [1, '#151e1a']]));
    const dLines = [0, 0.35, 0.75, 1.2, 1.7, 2.3, 3.0, 3.8, 4.8, 6.0, 8];
    ctx.strokeStyle = 'rgba(8,14,12,0.55)'; ctx.lineWidth = 2;
    dLines.forEach(function (d) { ctx.beginPath(); ctx.moveTo(XL(d), YC(d)); ctx.lineTo(XR(d), YC(d)); ctx.stroke(); });
    for (let u = -0.8; u <= 0.81; u += 0.2) {
      ctx.beginPath(); ctx.moveTo(VX + u * 900, YC(0)); ctx.lineTo(VX + u * 900 * sF, YC(D)); ctx.stroke();
    }
    /* missing tiles + dangling cable */
    [[-0.6, -0.4, 1.45, 1.95], [0.4, 0.6, 2.7, 3.15], [-0.2, 0.0, 4.4, 4.9]].forEach(function (m) {
      const a = P(m[0], 0, m[2]), b = P(m[1], 0, m[2]), c = P(m[1], 0, m[3]), e = P(m[0], 0, m[3]);
      poly2(ctx, [a, b, c, e], '#070b0a');
    });
    ctx.strokeStyle = '#0a100e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(702, 232);
    ctx.quadraticCurveTo(716, 262, 708, 286); ctx.stroke();
    /* ceiling fixtures */
    function fixture(dc, len, mode) {
      const q = [P(-0.24, 0, dc - len), P(0.24, 0, dc - len), P(0.24, 0, dc + len), P(-0.24, 0, dc + len)];
      poly2(ctx, q, mode ? '#e9f4e3' : '#39443e', '#0e1512', 3);
      if (mode) {
        const c = P(0, 0, dc);
        glow(ctx, c[0], c[1], 120 * S(dc) + 60, [200, 236, 208], 0.34);
        /* fixture thickness / louver bar */
        ctx.strokeStyle = 'rgba(120,150,130,0.5)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); ctx.lineTo(q[1][0], q[1][1]); ctx.stroke();
      }
    }
    fixture(0.95, 0.24, 0);
    fixture(1.75, 0.2, 1);
    fixture(2.75, 0.2, 1);
    fixture(3.9, 0.2, 1);
    fixture(5.25, 0.2, 1);
    fixture(6.8, 0.18, 1);

    /* ---------- floor ---------- */
    poly2(ctx, [[XL(0), YF(0)], [XR(0), YF(0)], [XR(D), YF(D)], [XL(D), YF(D)]], lg(ctx, 0, 520, 0, H, [[0, '#34453f'], [0.3, '#253631'], [0.7, '#1a2724'], [1, '#0f1917']]));
    /* checker vinyl tiles */
    const tr = rng(29);
    for (let i = 0; i < dLines.length - 1; i++) {
      for (let k = 0; k < 8; k++) {
        const u0 = -1 + k * 0.25, u1 = u0 + 0.25, d0 = dLines[i], d1 = dLines[i + 1];
        const darkTile = (i + k) % 2 === 0;
        const q = [P(u0, 1, d0), P(u1, 1, d0), P(u1, 1, d1), P(u0, 1, d1)];
        if (darkTile) poly2(ctx, q, 'rgba(8,14,13,0.24)');
        else if (tr() < 0.4) poly2(ctx, q, 'rgba(190,200,176,0.05)');
        if (tr() < 0.2) poly2(ctx, q, 'rgba(90,112,98,0.14)');
      }
    }
    /* light pools on the floor under living fixtures */
    [1.75, 2.75, 3.9, 5.25, 6.8].forEach(function (dc) {
      const y = YF(dc);
      soft(ctx, 800, y + 8, 300 * S(dc) + 30, 70 * S(dc) + 8, [176, 216, 190], 0.24);
      soft(ctx, 800, y + 2, 150 * S(dc) + 12, 30 * S(dc) + 4, [226, 244, 224], 0.3);
    });
    /* stains, scuffs, papers */
    [[540, 820, 150, 44], [980, 900, 190, 50], [1160, 760, 120, 30], [720, 660, 90, 20]].forEach(function (p) {
      soft(ctx, p[0], p[1], p[2], p[3], [6, 12, 11], 0.5);
    });
    const papers = [[560, 896, 30, 0.5], [700, 940, 24, -0.3], [1020, 884, 22, 0.8], [902, 760, 14, 0.2], [470, 968, 26, -0.6], [1230, 812, 15, 0.4]];
    papers.forEach(function (p) {
      ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(p[3]);
      poly2(ctx, [[-p[2], -p[2] * 0.42], [p[2], -p[2] * 0.46], [p[2] * 1.05, p[2] * 0.38], [-p[2] * 0.96, p[2] * 0.44]], 'rgba(206,208,190,0.68)');
      ctx.restore();
    });
    /* wheelchair tyre tracks curving in */
    ctx.strokeStyle = 'rgba(6,10,10,0.4)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(180, 1000); ctx.quadraticCurveTo(430, 900, 620, 800); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(230, 1000); ctx.quadraticCurveTo(470, 912, 648, 806); ctx.stroke();

    /* ---------- walls ---------- */
    function wall(sign, dark, doors) {
      ctx.save();
      if (sign < 0) { ctx.translate(VX, 0); ctx.scale(-1, 1); ctx.translate(-VX, 0); }
      const yR = function (d) { return yOn(d, 0.61); };
      const up = dark ? ['#75735f', '#65665a', '#4a544c', '#37433e'] : ['#b3a88d', '#9b937c', '#6f776a', '#4b5951'];
      poly2(ctx, [[XL(0), YC(0)], [XL(D), YC(D)], [XL(D), yR(D)], [XL(0), yR(0)]], lg(ctx, XL(0), 0, XL(D), 0, [[0, up[0]], [0.4, up[1]], [0.78, up[2]], [1, up[3]]]));
      const wc = dark ? ['#3d5851', '#314740', '#22332e'] : ['#5f8178', '#4f6f66', '#38514a'];
      poly2(ctx, [[XL(0), yR(0)], [XL(D), yR(D)], [XL(D), YF(D)], [XL(0), YF(0)]], lg(ctx, XL(0), 0, XL(D), 0, [[0, wc[0]], [0.5, wc[1]], [1, wc[2]]]));
      /* wainscot grout */
      ctx.strokeStyle = 'rgba(10,22,20,0.28)'; ctx.lineWidth = 1.4;
      [0.73, 0.87].forEach(function (t) { ctx.beginPath(); ctx.moveTo(XL(0), yOn(0, t)); ctx.lineTo(XL(D), yOn(D, t)); ctx.stroke(); });
      for (let d = 0.14; d < D; d += 0.3) { ctx.beginPath(); ctx.moveTo(XL(d), yOn(d, 0.61)); ctx.lineTo(XL(d), yOn(d, 1)); ctx.stroke(); }
      /* ceiling shadow + drips + peeled patches */
      poly2(ctx, [[XL(0), YC(0)], [XL(D), YC(D)], [XL(D), yOn(D, 0.1)], [XL(0), yOn(0, 0.1)]], lg(ctx, XL(0), 0, XL(D), 0, [[0, 'rgba(8,14,12,0.5)'], [1, 'rgba(8,14,12,0.2)']]));
      const wr = rng(sign > 0 ? 71 : 73);
      for (let i = 0; i < 16; i++) {
        const d = 0.3 + wr() * 6.5, w = 6 + wr() * 26 * S(d) * 3, x = XL(d);
        soft(ctx, x, yOn(d, 0.12 + wr() * 0.3), w, 30 * S(d) + 4, [40, 44, 34], 0.2 + wr() * 0.18);
      }
      /* rail */
      const rail = [];
      for (let i = 0; i <= 14; i++) { const d = (i / 14) * D; rail.push([XL(d), yR(d) - 4 * S(d) - 1]); }
      for (let i = 14; i >= 0; i--) { const d = (i / 14) * D; rail.push([XL(d), yR(d) + 5 * S(d) + 2]); }
      poly2(ctx, rail, dark ? '#4e6359' : '#8fae9f');
      ctx.strokeStyle = 'rgba(10,20,18,0.4)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(XL(D), yR(D) + 3); ctx.lineTo(XL(0.01), yR(0.01) + 3); ctx.stroke();
      /* doors */
      doors.forEach(function (dd) {
        const d0 = dd[0], d1 = dd[1], kind = dd[2];
        const x0 = XL(d0), x1 = XL(d1), t0 = 0.2;
        poly2(ctx, [[x0, yOn(d0, t0)], [x1, yOn(d1, t0)], [x1, YF(d1) - 2], [x0, YF(d0) - 2]], dark ? '#5c5f53' : '#7c7a66');
        const ix0 = lerp(x0, x1, 0.13), ix1 = lerp(x0, x1, 0.87);
        const slab = kind === 'open' ? '#070c0c' : (kind === 'ajar' ? '#141d1c' : (dd[3] || '#48605d'));
        poly2(ctx, [[ix0, yOn(d0, t0 + 0.025)], [ix1, yOn(d1, t0 + 0.025)], [ix1, YF(d1) - 5], [ix0, YF(d0) - 5]], slab);
        if (kind === 'win' || kind === 'ajar') {
          const wx0 = lerp(x0, x1, 0.27), wx1 = lerp(x0, x1, 0.73);
          poly2(ctx, [[wx0, yOn(d0, 0.29)], [wx1, yOn(d1, 0.29)], [wx1, yOn(d1, 0.44)], [wx0, yOn(d0, 0.44)]], kind === 'ajar' ? '#0a1111' : '#131e1d');
          ctx.strokeStyle = 'rgba(170,196,182,0.25)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(lerp(wx0, wx1, 0.5), yOn(d0, 0.29)); ctx.lineTo(lerp(wx0, wx1, 0.5), yOn(d1, 0.44)); ctx.stroke();
        }
        if (kind === 'closed' || kind === 'win') {
          /* lower panel groove + handle */
          const gy = lerp(yOn(d0, 0.58), YF(d0), 0.5);
          ctx.strokeStyle = 'rgba(10,18,16,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(lerp(ix0, ix1, 0.14), lerp(yOn(d0, 0.5), YF(d0), 0.25), (ix1 - ix0) * 0.72, (YF(d0) - yOn(d0, 0.5)) * 0.42);
          disc(ctx, lerp(ix1, ix0, 0.14), lerp(yOn(d0, 0.2), YF(d0), 0.62), Math.max(1.5, 4.5 * S(d0)), '#1a2422');
          void gy;
        }
        /* number plate */
        rect(ctx, lerp(x0, x1, 0.36), yOn(d0, 0.135), Math.max(4, (x1 - x0) * 0.3), Math.max(3, 14 * S(d0) * 2.2), 'rgba(214,208,186,0.55)');
      });
      ctx.restore();
    }
    wall(1, false, [[0.42, 1.1, 'open'], [1.75, 2.2, 'win', '#46605c'], [2.7, 3.02, 'closed', '#3f5652'], [3.5, 3.76, 'win', '#506660'], [4.25, 4.46, 'closed', '#3c514d'], [4.9, 5.08, 'win'], [5.5, 5.65, 'closed'], [6.0, 6.12, 'closed']]);
    wall(-1, true, [[0.85, 1.4, 'closed', '#4d4a3c'], [2.15, 2.55, 'ajar'], [3.05, 3.34, 'win', '#3f5652'], [3.85, 4.1, 'closed', '#3d4f48'], [4.5, 4.7, 'win'], [5.02, 5.18, 'closed'], [5.46, 5.6, 'closed'], [5.95, 6.06, 'win']]);

    /* ---------- daylight window, right wall + shaft ---------- */
    const wd0 = 0.34, wd1 = 0.92, wt0 = 0.1, wt1 = 0.46;
    const wp = [[XR(wd0), yOn(wd0, wt0)], [XR(wd1), yOn(wd1, wt0)], [XR(wd1), yOn(wd1, wt1)], [XR(wd0), yOn(wd0, wt1)]];
    /* sun shaft to the floor, additive */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = lg(ctx, 1320, 200, 620, 900, [[0, 'rgba(224,228,200,0.22)'], [0.6, 'rgba(224,228,200,0.08)'], [1, 'rgba(224,228,200,0)']]);
    poly2(ctx, [[wp[1][0], wp[1][1]], [wp[0][0], wp[0][1]], [800, 930], [470, 866]], ctx.fillStyle);
    ctx.restore();
    poly2(ctx, wp, lg(ctx, XR(wd1), wp[1][1], XR(wd0), wp[3][1], [[0, '#cfe7da'], [0.5, '#b5d4c8'], [1, '#8fb2a6']]));
    /* frame + mullions + rust */
    ctx.strokeStyle = '#3c4a42'; ctx.lineWidth = 7; ctx.beginPath();
    ctx.moveTo(wp[0][0], wp[0][1]); ctx.lineTo(wp[1][0], wp[1][1]); ctx.lineTo(wp[2][0], wp[2][1]); ctx.lineTo(wp[3][0], wp[3][1]); ctx.closePath(); ctx.stroke();
    ctx.lineWidth = 4;
    [[0.33, null], [0.66, null]].forEach(function (m) {
      const a = [lerp(wp[1][0], wp[0][0], m[0]), lerp(wp[1][1], wp[0][1], m[0])];
      const b = [lerp(wp[2][0], wp[3][0], m[0]), lerp(wp[2][1], wp[3][1], m[0])];
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    });
    ctx.beginPath(); ctx.moveTo(lerp(wp[0][0], wp[3][0], 0.5), lerp(wp[0][1], wp[3][1], 0.5)); ctx.lineTo(lerp(wp[1][0], wp[2][0], 0.5), lerp(wp[1][1], wp[2][1], 0.5)); ctx.stroke();
    poly2(ctx, [[lerp(wp[1][0], wp[2][0], 0.02), lerp(wp[1][1], wp[2][1], 0.02)], [lerp(wp[1][0], wp[2][0], 0.34), lerp(wp[1][1], wp[2][1], 0.34)], [lerp(wp[1][0], wp[2][0], 0.34), lerp(wp[1][1], wp[2][1], 0.6)], [lerp(wp[1][0], wp[2][0], 0.02), lerp(wp[1][1], wp[2][1], 0.6)]], 'rgba(20,28,26,0.55)');
    /* sun patch on floor */
    soft(ctx, 660, 890, 210, 56, [226, 222, 184], 0.24);
    const dr = rng(43);
    for (let i = 0; i < 46; i++) {
      const t = dr();
      disc(ctx, lerp(1290, 640, t) + (dr() - 0.5) * 160, lerp(260, 880, t) + (dr() - 0.5) * 60, 0.8 + dr() * 1.7, 'rgba(236,234,204,' + (0.12 + dr() * 0.3).toFixed(3) + ')');
    }

    /* ---------- gurney, right side ---------- */
    function G(u, t, d) { return P(u, t, d); }
    const gu0 = 0.56, gu1 = 0.86, gd0 = 1.12, gd1 = 1.62;
    /* legs + casters */
    [[gu0, gd0], [gu1, gd0], [gu0, gd1], [gu1, gd1]].forEach(function (l) {
      const a = G(l[0], 0.62, l[1]), b = G(l[0], 0.93, l[1]);
      ctx.strokeStyle = '#111918'; ctx.lineWidth = Math.max(2, 8 * S(l[1])); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      disc(ctx, b[0], b[1] + 3, Math.max(2, 12 * S(l[1])), '#0c1212');
    });
    /* frame side rail */
    ctx.strokeStyle = '#25322f'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(G(gu1, 0.6, gd0)[0], G(gu1, 0.6, gd0)[1]); ctx.lineTo(G(gu1, 0.6, gd1)[0], G(gu1, 0.6, gd1)[1]); ctx.stroke();
    /* mattress top + side */
    poly2(ctx, [G(gu0, 0.56, gd1), G(gu1, 0.56, gd1), G(gu1, 0.56, gd0), G(gu0, 0.56, gd0)], '#93a79c');
    poly2(ctx, [G(gu0, 0.56, gd0), G(gu1, 0.56, gd0), G(gu1, 0.62, gd0), G(gu0, 0.62, gd0)], '#5d7169');
    /* pillow near end */
    poly2(ctx, [G(gu0 + 0.04, 0.515, gd0 + 0.06), G(gu1 - 0.06, 0.515, gd0 + 0.06), G(gu1 - 0.05, 0.535, gd0 + 0.24), G(gu0 + 0.03, 0.535, gd0 + 0.24)], '#c9cfc0');
    /* rumpled sheet hanging over the side */
    const sh = bezPts(G(gu0 + 0.02, 0.6, gd1 - 0.06), G(gu0 + 0.06, 0.72, gd1), 0, 0, 1);
    void sh;
    poly2(ctx, [G(gu0, 0.58, gd1 - 0.04), G(gu0, 0.58, gd0 + 0.1), G(gu0 + 0.05, 0.76, gd0 + 0.1), G(gu0 + 0.09, 0.74, gd0 + 0.3), G(gu0 + 0.04, 0.8, gd1 - 0.05)], 'rgba(156,170,158,0.78)');

    /* ---------- wheelchair, foreground left ---------- */
    (function () {
      const wx = 446, wy = 796, r = 66;
      /* floor shadow */
      ell(ctx, wx + 20, wy + r + 14, 132, 26, 'rgba(3,8,8,0.62)');
      /* frame back + seat */
      ctx.strokeStyle = '#243230'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(wx - 46, wy - 136); ctx.lineTo(wx - 14, wy - 10); ctx.lineTo(wx + 84, wy + 4); ctx.stroke();
      poly2(ctx, [[wx - 56, wy - 140], [wx - 22, wy - 146], [wx - 6, wy - 62], [wx - 40, wy - 54]], '#22322f');
      poly2(ctx, [[wx - 10, wy - 36], [wx + 96, wy - 20], [wx + 92, wy + 2], [wx - 14, wy - 12]], '#2d403d');
      /* armrest */
      ctx.strokeStyle = '#1a2725'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(wx - 30, wy - 74); ctx.lineTo(wx + 62, wy - 58); ctx.stroke();
      ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(wx + 58, wy - 56); ctx.lineTo(wx + 66, wy - 6); ctx.stroke();
      /* front caster */
      ctx.strokeStyle = '#1c2927'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(wx + 88, wy - 4); ctx.lineTo(wx + 108, wy + 62); ctx.stroke();
      disc(ctx, wx + 104, wy + 76, 19, '#0b1211');
      disc(ctx, wx + 104, wy + 76, 9, '#33423f');
      /* big wheel */
      ctx.strokeStyle = '#0b1211'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(wx, wy, r, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(140,164,152,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(wx, wy, r - 7, -2.2, -0.6); ctx.stroke();
      ctx.strokeStyle = '#2a3835'; ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        ctx.beginPath(); ctx.moveTo(wx + Math.cos(a) * 10, wy + Math.sin(a) * 10); ctx.lineTo(wx + Math.cos(a) * (r - 8), wy + Math.sin(a) * (r - 8)); ctx.stroke();
      }
      disc(ctx, wx, wy, 11, '#4a5c57');
      /* handles */
      ctx.strokeStyle = '#0d1514'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(wx - 50, wy - 136); ctx.lineTo(wx - 72, wy - 150); ctx.stroke();
    })();

    /* ---------- IV stand ---------- */
    const ix = 1060, iy = 702;
    ell(ctx, ix - 12, iy + 2, 54, 12, 'rgba(4,9,9,0.55)');
    ctx.strokeStyle = '#455652'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ix, iy - 150); ctx.lineTo(ix, iy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ix, iy - 8); ctx.lineTo(ix - 34, iy + 4); ctx.moveTo(ix, iy - 8); ctx.lineTo(ix + 34, iy + 2); ctx.moveTo(ix, iy - 8); ctx.lineTo(ix + 4, iy + 10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ix - 22, iy - 150); ctx.lineTo(ix + 22, iy - 150); ctx.stroke();
    /* bag */
    ctx.fillStyle = 'rgba(190,214,200,0.5)'; rrect(ctx, ix + 10, iy - 144, 20, 40, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(220,236,226,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(ix + 20, iy - 104); ctx.quadraticCurveTo(ix + 30, iy - 80, ix + 12, iy - 52); ctx.stroke();

    /* ---------- foreground falloff + atmosphere ---------- */
    glow(ctx, 800, 520, 300, [150, 200, 176], 0.12);
    ctx.fillStyle = lg(ctx, 0, 0, 0, 150, [[0, 'rgba(4,8,7,0.62)'], [1, 'rgba(4,8,7,0)']]);
    ctx.fillRect(0, 0, W, 150);
    ctx.fillStyle = lg(ctx, 0, H - 220, 0, H, [[0, 'rgba(4,8,7,0)'], [1, 'rgba(4,8,7,0.8)']]);
    ctx.fillRect(0, H - 220, W, 220);
    grain(ctx, 0.52);
    vignette(ctx, 0.62, 0.42);
  }

  /* ================================ SUBWAY ================================= */
  /* Flooded platform, tiled colonnade, tunnel mouth with one signal and one distant headlight. */
  function subway(ctx) {
    const VX = 900, VY = 505, D = 7;
    const S = function (d) { return 1 / (1 + d); };
    const pj = function (X, Y, d) { const s = S(d); return [VX + X * s, VY + Y * s]; };
    const sF = S(D);
    ctx.fillStyle = '#070f11'; ctx.fillRect(0, 0, W, H);

    /* ---------- ceiling plane ---------- */
    poly2(ctx, [pj(-1150, -520, 0), pj(1150, -520, 0), pj(1150, -520, D), pj(-1150, -520, D)],
      lg(ctx, 0, 0, 0, 450, [[0, '#0a1517'], [0.55, '#12262a'], [1, '#0d1c1f']]));
    /* vault ribs */
    for (let X = -1000; X <= 1000; X += 250) {
      ctx.strokeStyle = 'rgba(4,10,11,0.7)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(VX + X, VY - 520); ctx.lineTo(VX + X * sF, VY - 520 * sF); ctx.stroke();
    }
    /* cross beams */
    [0.5, 1.25, 2.35, 3.9, 5.6].forEach(function (d, i) {
      const a = pj(-1150, -520, d), b = pj(1150, -520, d), c = pj(1150, -470, d), e = pj(-1150, -470, d);
      poly2(ctx, [a, b, c, e], i < 2 ? '#0a1416' : '#0c181a', 'rgba(20,40,42,0.5)', 1);
      const lw = pj(-1150, -470, d), rw = pj(1150, -470, d);
      ctx.strokeStyle = 'rgba(70,110,110,0.3)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(e[0], e[1]); ctx.lineTo(c[0], c[1]); ctx.stroke();
      void lw; void rw;
    });

    /* ---------- tunnel portal at far end ---------- */
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(760, 578); ctx.lineTo(760, 500);
    ctx.quadraticCurveTo(774, 442, 900, 438);
    ctx.quadraticCurveTo(1026, 442, 1040, 500);
    ctx.lineTo(1040, 578); ctx.closePath();
    ctx.fillStyle = lg(ctx, 0, 438, 0, 578, [[0, '#122528'], [0.5, '#081314'], [1, '#040a0b']]);
    ctx.fill();
    ctx.restore();
    /* signal + far headlight inside the mouth */
    glow(ctx, 846, 470, 46, [255, 70, 60], 0.5); disc(ctx, 846, 470, 3.2, '#ff8a7a');
    glow(ctx, 912, 532, 120, [255, 190, 120], 0.38);
    glow(ctx, 912, 532, 26, [255, 236, 200], 0.9); disc(ctx, 912, 532, 3, '#fff2d8');
    /* tunnel rim highlight */
    ctx.strokeStyle = 'rgba(120,160,158,0.25)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(762, 560); ctx.lineTo(762, 500); ctx.quadraticCurveTo(778, 444, 900, 440); ctx.stroke();

    /* ---------- left wall: tiles, name band ---------- */
    const lwQ = [pj(-1150, -520, 0), pj(-1150, -520, D), pj(-1150, 470, D), pj(-1150, 470, 0)];
    poly2(ctx, lwQ, lg(ctx, -250, 0, 760, 0, [[0, '#1a3338'], [0.35, '#244549'], [0.75, '#173136'], [1, '#102327']]));
    ctx.save();
    ctx.beginPath(); ctx.moveTo(lwQ[0][0], lwQ[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(lwQ[i][0], lwQ[i][1]); ctx.closePath(); ctx.clip();
    /* colour accents on some tiles */
    const dArr = [0, 0.16, 0.34, 0.55, 0.8, 1.1, 1.48, 1.95, 2.55, 3.3, 4.3, 5.6, 8];
    const wr = rng(23);
    for (let i = 0; i < dArr.length - 1; i++) {
      for (let Y = -520; Y < 470; Y += 88) {
        if (wr() < 0.14) {
          const q = [pj(-1150, Y, dArr[i]), pj(-1150, Y, dArr[i + 1]), pj(-1150, Y + 88, dArr[i + 1]), pj(-1150, Y + 88, dArr[i])];
          poly2(ctx, q, wr() < 0.5 ? 'rgba(196,150,84,0.22)' : 'rgba(214,206,182,0.14)');
        }
      }
    }
    /* grout */
    ctx.strokeStyle = 'rgba(6,16,17,0.55)'; ctx.lineWidth = 1.6;
    for (let Y = -520; Y <= 470; Y += 88) { const a = pj(-1150, Y, 0), b = pj(-1150, Y, D); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    dArr.forEach(function (d) { const a = pj(-1150, -520, d), b = pj(-1150, 470, d); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); });
    /* name band along the wall */
    const nb = [pj(-1150, -206, 0.28), pj(-1150, -206, D), pj(-1150, -96, D), pj(-1150, -96, 0.28)];
    poly2(ctx, nb, 'rgba(196,186,158,0.86)');
    [pj(-1150, -200, 0.28), pj(-1150, -200, D), pj(-1150, -102, D), pj(-1150, -102, 0.28)].forEach(function (p, i, arr) {
      if (i === 0) { ctx.strokeStyle = 'rgba(24,40,40,0.8)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(arr[0][0], arr[0][1]); ctx.lineTo(arr[1][0], arr[1][1]); ctx.stroke(); ctx.beginPath(); ctx.moveTo(arr[3][0], arr[3][1]); ctx.lineTo(arr[2][0], arr[2][1]); ctx.stroke(); }
    });
    /* big block letters, worn */
    for (let k = 0; k < 8; k++) {
      const d0 = 0.5 + k * 0.62, d1 = d0 + 0.4;
      if (d1 > 5.2) break;
      const a = pj(-1150, -182, d0), b = pj(-1150, -182, d1), c = pj(-1150, -122, d1), e = pj(-1150, -122, d0);
      poly2(ctx, [a, b, c, e], 'rgba(24,70,72,' + (0.62 + wr() * 0.2).toFixed(2) + ')');
      if (k % 3 === 1) poly2(ctx, [pj(-1150, -182, d0), pj(-1150, -182, d1), pj(-1150, -160, d1), pj(-1150, -160, d0)], 'rgba(196,186,158,0.9)');
    }
    /* dado + grime bottom */
    poly2(ctx, [pj(-1150, 300, 0), pj(-1150, 300, D), pj(-1150, 470, D), pj(-1150, 470, 0)], 'rgba(6,18,20,0.34)');
    poly2(ctx, [pj(-1150, 410, 0), pj(-1150, 410, D), pj(-1150, 470, D), pj(-1150, 470, 0)], 'rgba(8,22,20,0.5)');
    ctx.restore();
    ctx.fillStyle = lg(ctx, 0, 0, 0, 420, [[0, 'rgba(4,10,11,0.6)'], [0.5, 'rgba(4,10,11,0.12)'], [1, 'rgba(4,10,11,0)']]);
    ctx.fillRect(0, 0, 860, 420);

    /* ---------- right wall (opposite side) ---------- */
    const rwQ = [pj(1150, -520, 0.25), pj(1150, -520, D), pj(1150, 560, D), pj(1150, 560, 0.25)];
    poly2(ctx, rwQ, lg(ctx, 1040, 0, 1820, 0, [[0, '#143034'], [0.4, '#1e4044'], [0.8, '#132a2e'], [1, '#0c1c1f']]));
    ctx.save();
    ctx.beginPath(); ctx.moveTo(rwQ[0][0], rwQ[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(rwQ[i][0], rwQ[i][1]); ctx.closePath(); ctx.clip();
    ctx.strokeStyle = 'rgba(6,16,17,0.55)'; ctx.lineWidth = 2;
    for (let Y = -520; Y <= 560; Y += 88) { const a = pj(1150, Y, 0.25), b = pj(1150, Y, D); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    [0.25, 0.45, 0.7, 1.0, 1.4, 1.9, 2.6, 3.5, 4.7, 6.2, 8].forEach(function (d) { const a = pj(1150, -520, d), b = pj(1150, 560, d); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); });
    /* name band */
    poly2(ctx, [pj(1150, -224, 0.5), pj(1150, -224, D), pj(1150, -110, D), pj(1150, -110, 0.5)], 'rgba(190,180,152,0.72)');
    for (let k = 0; k < 7; k++) {
      const d0 = 0.72 + k * 0.7, d1 = d0 + 0.46;
      if (d1 > 6) break;
      poly2(ctx, [pj(1150, -200, d0), pj(1150, -200, d1), pj(1150, -136, d1), pj(1150, -136, d0)], 'rgba(22,66,68,' + (0.55 + wr() * 0.2).toFixed(2) + ')');
    }
    /* dim backlit ad panel */
    const ad = [pj(1150, -372, 0.86), pj(1150, -372, 1.5), pj(1150, -176, 1.5), pj(1150, -176, 0.86)];
    poly2(ctx, ad, 'rgba(170,208,198,0.5)', 'rgba(14,30,32,0.9)', 5);
    poly2(ctx, [pj(1150, -332, 0.95), pj(1150, -332, 1.42), pj(1150, -250, 1.42), pj(1150, -250, 0.95)], 'rgba(46,96,98,0.62)');
    poly2(ctx, [pj(1150, -236, 0.95), pj(1150, -236, 1.3), pj(1150, -204, 1.3), pj(1150, -204, 0.95)], 'rgba(46,96,98,0.5)');
    const adc = pj(1150, -274, 1.18);
    glow(ctx, adc[0], adc[1], 150, [170, 214, 204], 0.22);
    /* waterline + grime */
    poly2(ctx, [pj(1150, 430, 0.25), pj(1150, 430, D), pj(1150, 560, D), pj(1150, 560, 0.25)], 'rgba(5,16,16,0.55)');
    ctx.fillStyle = lg(ctx, 1040, 0, 1760, 0, [[0, 'rgba(4,10,11,0)'], [1, 'rgba(4,10,11,0.5)']]);
    ctx.fillRect(1040, 0, 760, 700);
    ctx.restore();
    ctx.strokeStyle = 'rgba(150,186,180,0.22)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(rwQ[0][0], rwQ[0][1] + 4); ctx.lineTo(rwQ[1][0], rwQ[1][1] + 4); ctx.stroke();

    /* ---------- platform ---------- */
    poly2(ctx, [pj(-1150, 470, 0), pj(-260, 470, 0), pj(-260, 470, D), pj(-1150, 470, D)],
      lg(ctx, 0, 560, 0, 1000, [[0, '#2a3e40'], [0.35, '#35494b'], [0.75, '#2a3a3c'], [1, '#18292b']]));
    /* paving grid */
    ctx.strokeStyle = 'rgba(8,16,17,0.5)'; ctx.lineWidth = 1.6;
    for (let X = -1150; X <= -200; X += 148) { const a = pj(X, 470, 0), b = pj(X, 470, D); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    dArr.forEach(function (d) { const a = pj(-1150, 470, d), b = pj(-260, 470, d); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); });
    /* worn yellow line at the edge */
    const yl = [pj(-326, 470, 0), pj(-266, 470, 0), pj(-266, 470, D), pj(-326, 470, D)];
    poly2(ctx, yl, 'rgba(196,150,62,0.8)');
    for (let k = 0; k < 14; k++) {
      const d = k * 0.5 + wr() * 0.2;
      poly2(ctx, [pj(-326, 470, d), pj(-266, 470, d + 0.12 * wr()), pj(-266, 470, d + 0.2), pj(-326, 470, d + 0.24)], 'rgba(26,40,40,0.7)');
    }
    /* wet patches catching light */
    [[pj(-700, 470, 1.0), 130, 30], [pj(-520, 470, 2.3), 80, 18], [pj(-860, 470, 0.6), 170, 36], [pj(-420, 470, 3.6), 50, 12]].forEach(function (p) {
      soft(ctx, p[0][0], p[0][1], p[1], p[2], [150, 200, 190], 0.18);
    });
    /* papers + leaves on the platform */
    for (let i = 0; i < 22; i++) {
      const d = 0.35 + wr() * 4.2, X = -1130 + wr() * 840, p = pj(X, 470, d), s = (10 + wr() * 16) * S(d);
      ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(wr() * 3.1); ctx.scale(1, 0.36);
      ell(ctx, 0, 0, s, s * 0.7, wr() < 0.4 ? 'rgba(206,206,188,0.55)' : 'rgba(36,52,44,0.6)');
      ctx.restore();
    }

    /* ---------- platform face ---------- */
    poly2(ctx, [pj(-260, 470, 0), pj(-260, 470, D), pj(-260, 560, D), pj(-260, 560, 0)], lg(ctx, 0, 560, 0, 1000, [[0, '#1b2c2e'], [1, '#0c1719']]));
    ctx.strokeStyle = 'rgba(160,190,180,0.22)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(pj(-260, 470, 0)[0], pj(-260, 470, 0)[1]); ctx.lineTo(pj(-260, 470, D)[0], pj(-260, 470, D)[1]); ctx.stroke();
    for (let k = 1; k < 8; k++) { const d = k * 0.42; const a = pj(-260, 474, d), b = pj(-260, 556, d); ctx.strokeStyle = 'rgba(6,12,13,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }

    /* ---------- flooded track bed ---------- */
    poly2(ctx, [pj(-260, 560, 0), pj(-260, 560, D), pj(1150, 560, D), pj(1150, 560, 0.25), pj(1150, 560, 0)],
      lg(ctx, 0, 570, 0, 1010, [[0, '#2c5c5e'], [0.16, '#1d4448'], [0.45, '#10292e'], [0.8, '#081a1e'], [1, '#051215']]));
    /* reflected fixture streaks */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    [[712, 690, 46, 120, [196, 236, 222]], [760, 742, 34, 96, [186, 230, 214]], [806, 650, 22, 60, [186, 230, 214]], [1160, 900, 60, 150, [120, 190, 184]]].forEach(function (s) {
      soft(ctx, s[0], s[1], s[2], s[3], s[4], 0.34);
      soft(ctx, s[0], s[1], s[2] * 0.35, s[3] * 0.6, s[4], 0.34);
    });
    /* headlight + signal reflection */
    for (let k = 0; k < 12; k++) {
      soft(ctx, 910 + Math.sin(k * 1.4) * (2 + k * 0.7), 594 + k * 11, 26 - k * 1.2, 5, [255, 190, 120], 0.42 * (1 - k / 14));
    }
    for (let k = 0; k < 6; k++) soft(ctx, 846 + Math.sin(k * 2.1) * 3, 590 + k * 9, 9 - k, 3, [255, 96, 80], 0.34 * (1 - k / 8));
    ctx.restore();
    /* ripple lines across the water */
    for (let i = 0; i < 150; i++) {
      const k = wr(), y = 582 + k * 418 + wr() * 20, x = 640 + wr() * 960;
      if (x < 640 + (y - 575) * 2.7 - 60) continue;
      const l = (16 + wr() * 90) * (0.35 + k * 1.22);
      ctx.strokeStyle = wr() < 0.55 ? 'rgba(150,206,198,' + (0.05 + wr() * 0.16).toFixed(3) + ')' : 'rgba(4,12,15,' + (0.16 + wr() * 0.3).toFixed(3) + ')';
      ctx.lineWidth = 1 + wr() * 2.2 * (0.4 + k);
      ctx.beginPath(); ctx.moveTo(x - l / 2, y); ctx.quadraticCurveTo(x, y - 2 - wr() * 3, x + l / 2, y); ctx.stroke();
    }
    /* ripples around a floating can + floating debris */
    [[1230, 880, 0.7], [1120, 792, 0.5]].forEach(function (o, oi) {
      for (let k = 0; k < 4; k++) {
        ctx.strokeStyle = 'rgba(190,228,218,' + (0.3 - k * 0.06).toFixed(3) + ')'; ctx.lineWidth = 1.6 - k * 0.25;
        ctx.beginPath(); ctx.ellipse(o[0], o[1], (16 + k * 20) * o[2] * 1.8, (5 + k * 6) * o[2], 0, 0, TAU); ctx.stroke();
      }
    });
    ell(ctx, 1230, 878, 15, 7, '#b8b29a', -0.2); rect(ctx, 1222, 872, 16, 5, '#8d8a76');
    ell(ctx, 1118, 790, 18, 5, 'rgba(214,212,196,0.72)', 0.14); ell(ctx, 1076, 962, 30, 6, 'rgba(196,196,180,0.5)', -0.1);
    /* half-submerged trolley silhouette near right wall */
    (function () {
      const t = pj(760, 560, 1.15);
      ctx.save(); ctx.translate(t[0], t[1]); ctx.scale(S(1.15) * 1.5, S(1.15) * 1.5);
      ctx.strokeStyle = 'rgba(12,24,26,0.9)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-40, -34); ctx.lineTo(-34, 2); ctx.lineTo(34, 6); ctx.lineTo(42, -30); ctx.closePath(); ctx.stroke();
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-32 + i * 18, -30); ctx.lineTo(-30 + i * 18, 2); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-44, -36); ctx.lineTo(-58, -48); ctx.stroke();
      disc(ctx, -24, 8, 5, 'rgba(8,16,18,0.9)'); disc(ctx, 28, 10, 5, 'rgba(8,16,18,0.9)');
      ctx.restore();
    })();
    /* gentle waterline glow where wall meets water */
    ctx.fillStyle = lg(ctx, 0, 566, 0, 592, [[0, 'rgba(150,200,190,0.2)'], [1, 'rgba(150,200,190,0)']]);
    ctx.fillRect(860, 566, 620, 26);

    /* ---------- ceiling fixtures ---------- */
    function tube(dc, mode) {
      const q = [pj(-600, -512, dc - 0.16), pj(-300, -512, dc - 0.16), pj(-300, -512, dc + 0.16), pj(-600, -512, dc + 0.16)];
      poly2(ctx, q, mode ? '#dff5ea' : '#2c3c3e', '#081113', 2.5);
      const c = pj(-450, -512, dc);
      /* hangers */
      ctx.strokeStyle = 'rgba(8,16,18,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); ctx.lineTo(q[0][0], q[0][1] - 8 * S(dc) * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(q[1][0], q[1][1]); ctx.lineTo(q[1][0], q[1][1] - 8 * S(dc) * 2); ctx.stroke();
      if (mode) {
        glow(ctx, c[0], c[1], 190 * S(dc) + 30, [176, 232, 214], 0.34);
        glow(ctx, c[0], c[1], 70 * S(dc) + 12, [226, 248, 236], 0.55);
      }
      return c;
    }
    tube(0.55, 0);
    const litA = tube(1.22, 1);
    const litB = tube(2.45, 1);
    tube(4.1, 1);
    tube(6.0, 1);
    void litA; void litB;

    /* hanging station sign boards */
    function sign(d0, d1, X0, X1, Y0, Y1, rows) {
      const a = pj(X0, Y0, d0), b = pj(X1, Y0, d0), c = pj(X1, Y1, d0), e = pj(X0, Y1, d0);
      ctx.strokeStyle = 'rgba(8,14,16,0.9)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0], a[1] - 14 * S(d0)); ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0], b[1] - 14 * S(d0)); ctx.stroke();
      poly2(ctx, [a, b, c, e], '#cfc5a8', '#1a2a2c', 3);
      for (let r = 0; r < rows; r++) {
        const yy = lerp(Y0, Y1, 0.22 + r * 0.56), xx0 = lerp(X0, X1, 0.1), xx1 = lerp(X0, X1, 0.86 - r * 0.2);
        poly2(ctx, [pj(xx0, yy, d0), pj(xx1, yy, d0), pj(xx1, yy + 22, d0), pj(xx0, yy + 22, d0)], rows > 1 ? '#22484a' : '#1c3e40');
      }
      void d1;
    }
    sign(1.62, 1.7, -760, -230, -430, -348, 1);
    sign(3.1, 3.16, -740, -300, -412, -352, 2);

    /* ---------- columns on the platform edge (far to near) ---------- */
    [5.0, 3.1, 1.85, 0.95, 0.32].forEach(function (d) {
      const s = S(d), xc = VX - 320 * s, hw = 46 * s;
      const yT = VY - 520 * s, yB = VY + 470 * s;
      /* body */
      ctx.fillStyle = lg(ctx, xc - hw, 0, xc + hw, 0, [[0, '#10262a'], [0.35, '#2b4f54'], [0.6, '#37616a'], [0.85, '#1d3a3f'], [1, '#0c1d21']]);
      ctx.fillRect(xc - hw, yT, hw * 2, yB - yT);
      /* tile courses */
      ctx.strokeStyle = 'rgba(6,14,16,0.5)'; ctx.lineWidth = Math.max(1, 2 * s + 0.5);
      for (let Y = -440; Y < 460; Y += 82) { const y = VY + Y * s; ctx.beginPath(); ctx.moveTo(xc - hw, y); ctx.lineTo(xc + hw, y); ctx.stroke(); }
      /* cream name band */
      const by0 = VY - 210 * s, by1 = VY - 128 * s;
      ctx.fillStyle = 'rgba(198,188,160,0.85)'; ctx.fillRect(xc - hw, by0, hw * 2, by1 - by0);
      ctx.fillStyle = 'rgba(28,72,74,0.8)'; ctx.fillRect(xc - hw * 0.6, by0 + (by1 - by0) * 0.28, hw * 1.2, (by1 - by0) * 0.42);
      /* shadow side + highlight */
      ctx.fillStyle = lg(ctx, xc - hw, 0, xc + hw, 0, [[0, 'rgba(2,8,9,0.62)'], [0.45, 'rgba(2,8,9,0)'], [1, 'rgba(2,8,9,0.5)']]);
      ctx.fillRect(xc - hw, yT, hw * 2, yB - yT);
      ctx.fillStyle = 'rgba(150,206,198,0.16)'; ctx.fillRect(xc - hw * 0.42, yT, hw * 0.26, yB - yT);
      /* base + capital */
      ctx.fillStyle = '#0e1f22'; ctx.fillRect(xc - hw * 1.16, yB - 46 * s, hw * 2.32, 46 * s);
      ctx.fillStyle = '#1b363b'; ctx.fillRect(xc - hw * 1.2, yT, hw * 2.4, 44 * s);
      ctx.fillStyle = 'rgba(170,214,204,0.2)'; ctx.fillRect(xc - hw * 1.2, yT, hw * 2.4, 5 * s);
    });

    /* ---------- platform furniture: benches ---------- */
    function bench(d0, d1) {
      const a = pj(-1140, 392, d0), b = pj(-970, 392, d0), c = pj(-970, 392, d1), e = pj(-1140, 392, d1);
      /* legs */
      ctx.strokeStyle = '#0c181a'; ctx.lineWidth = Math.max(2, 16 * S(d0));
      [[-1140, d0], [-970, d0], [-1140, d1], [-970, d1]].forEach(function (l) { const p = pj(l[0], 392, l[1]); const q = pj(l[0], 470, l[1]); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); });
      /* back */
      poly2(ctx, [pj(-1140, 300, d0), pj(-1140, 300, d1), pj(-1140, 392, d1), pj(-1140, 392, d0)], '#1e373c');
      for (let k = 1; k < 4; k++) { const Y = 300 + k * 23; ctx.strokeStyle = 'rgba(6,14,16,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(pj(-1140, Y, d0)[0], pj(-1140, Y, d0)[1]); ctx.lineTo(pj(-1140, Y, d1)[0], pj(-1140, Y, d1)[1]); ctx.stroke(); }
      /* seat slats */
      poly2(ctx, [a, b, c, e], '#2b4a50');
      for (let k = 1; k < 4; k++) {
        const Y = 392 + k * 14;
        ctx.strokeStyle = 'rgba(6,14,16,0.45)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(pj(-1140, Y, d0)[0], pj(-1140, Y, d0)[1]); ctx.lineTo(pj(-970, Y, d0)[0], pj(-970, Y, d0)[1]); ctx.stroke();
      }
      poly2(ctx, [pj(-1140, 442, d0), pj(-970, 442, d0), pj(-970, 442, d1), pj(-1140, 442, d1)], 'rgba(8,18,20,0.6)');
    }
    bench(1.0, 1.62);
    bench(2.85, 3.22);
    bench(5.1, 5.3);

    /* ---------- atmosphere ---------- */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = lg(ctx, 0, 420, 0, 620, [[0, 'rgba(120,180,170,0)'], [0.6, 'rgba(110,170,160,0.1)'], [1, 'rgba(110,170,160,0)']]);
    ctx.fillRect(600, 420, 900, 200);
    ctx.restore();
    /* drifting mist low over the water */
    soft(ctx, 1100, 610, 460, 46, [130, 180, 172], 0.16);
    soft(ctx, 820, 590, 300, 26, [130, 180, 172], 0.14);
    ctx.fillStyle = lg(ctx, 0, 0, 0, 140, [[0, 'rgba(3,8,9,0.62)'], [1, 'rgba(3,8,9,0)']]);
    ctx.fillRect(0, 0, W, 140);
    ctx.fillStyle = lg(ctx, 0, H - 200, 0, H, [[0, 'rgba(3,8,9,0)'], [1, 'rgba(3,8,9,0.82)']]);
    ctx.fillRect(0, H - 200, W, 200);
    grain(ctx, 0.52);
    vignette(ctx, 0.62, 0.44);
  }

  /* ================================= MOTEL ================================= */
  /* Night wing, balcony rail, vertical neon, cyan pool, one TV-lit window. */
  function motel(ctx) {
    const xL = -40, xR = 1640, basL = 880, basR = 752, rooL = 92, rooR = 352;
    const fx = function (u) { return xL + (xR - xL) * (u / (0.56 + 0.44 * u)); };
    const fyb = function (x) { return lerp(basL, basR, (x - xL) / (xR - xL)); };
    const fyr = function (x) { return lerp(rooL, rooR, (x - xL) / (xR - xL)); };
    const fy = function (x, t) { return lerp(fyb(x), fyr(x), t); };
    const Y = function (u, t) { return fy(fx(u), t); };
    const q = function (u0, u1, t0, t1) {
      const a = fx(u0), b = fx(u1);
      return [[a, fy(a, t0)], [b, fy(b, t0)], [b, fy(b, t1)], [a, fy(a, t1)]];
    };

    /* ---------- sky ---------- */
    ctx.fillStyle = lg(ctx, 0, 0, 0, 780, [[0, '#030711'], [0.3, '#07101f'], [0.58, '#0d1c33'], [0.82, '#172c46'], [1, '#20364f']]);
    ctx.fillRect(0, 0, W, H);
    stars(ctx, 130, 640, 21, 0.72);
    const mr = rng(14);
    for (let i = 0; i < 12; i++) {
      const cy = 90 + mr() * 420, cx = mr() * W, rx = 180 + mr() * 320, ry = 8 + mr() * 20;
      soft(ctx, cx, cy, rx, ry, [16, 28, 48], 0.5);
      soft(ctx, cx - 20, cy - ry * 0.6, rx * 0.7, ry * 0.5, [70, 96, 130], 0.14);
    }
    /* moon */
    glow(ctx, 1352, 122, 240, [190, 210, 230], 0.22);
    disc(ctx, 1352, 122, 34, '#e6ead6');
    disc(ctx, 1342, 114, 7, 'rgba(160,172,160,0.5)');
    disc(ctx, 1362, 132, 5, 'rgba(160,172,160,0.42)');
    disc(ctx, 1358, 106, 3.5, 'rgba(160,172,160,0.4)');
    soft(ctx, 1330, 128, 70, 12, [24, 40, 62], 0.55);
    /* town glow on the horizon, right */
    soft(ctx, 1180, 720, 520, 90, [120, 80, 76], 0.34);
    for (let i = 0; i < 26; i++) { const x = 900 + mr() * 700, y = 690 + mr() * 34; disc(ctx, x, y, 0.9 + mr() * 1.4, 'rgba(255,196,120,' + (0.3 + mr() * 0.5).toFixed(2) + ')'); }
    ridge(ctx, 706, 26, 6, '#08111c', 0.5);

    /* ---------- wall base ---------- */
    poly2(ctx, [[xL, fy(xL, 0)], [xR, fy(xR, 0)], [xR, fy(xR, 1)], [xL, fy(xL, 1)]], lg(ctx, 0, 100, 0, 880, [[0, '#1b2639'], [0.4, '#151f30'], [0.75, '#101927'], [1, '#0c1420']]));
    /* stucco stains + vertical grime */
    const br = rng(53);
    for (let i = 0; i < 26; i++) {
      const u = br(), x = fx(u), t = 0.1 + br() * 0.75, y = fy(x, t);
      soft(ctx, x, y, 14 + br() * 40, 20 + br() * 44, [6, 10, 16], 0.3 + br() * 0.2);
    }

    /* ---------- bays ---------- */
    const doorCols = ['#2c3f48', '#45302a', '#32433d', '#4a4034', '#283741', '#3d2f2c', '#283c40', '#3f3d33'];
    const bayR = rng(37);
    function frame(u0, u1, t0, t1, col, lw) {
      const p = q(u0, u1, t0, t1);
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
      ctx.moveTo(p[0][0], p[0][1]); ctx.lineTo(p[3][0], p[3][1]); ctx.lineTo(p[2][0], p[2][1]); ctx.lineTo(p[1][0], p[1][1]); ctx.lineTo(p[0][0], p[0][1]); ctx.stroke();
    }
    function winPane(u0, u1, t0, t1, litHint) {
      const p = q(u0, u1, t0, t1);
      poly2(ctx, p, lg(ctx, p[0][0], 0, p[1][0], 0, [[0, '#0a131b'], [0.55, '#0e1b26'], [1, '#091119']]));
      /* curtain shapes + faint glass sheen */
      if (litHint) {
        poly2(ctx, q(u0, lerp(u0, u1, 0.34), t0, t1), 'rgba(128,132,124,0.2)');
        poly2(ctx, q(lerp(u0, u1, 0.68), u1, t0, t1), 'rgba(128,132,124,0.16)');
      }
      ctx.strokeStyle = 'rgba(150,176,190,0.16)'; ctx.lineWidth = 2;
      const a = q(lerp(u0, u1, 0.12), lerp(u0, u1, 0.2), lerp(t0, t1, 0.06), lerp(t0, t1, 0.94));
      ctx.beginPath(); ctx.moveTo(a[3][0], a[3][1]); ctx.lineTo(a[0][0], a[0][1]); ctx.stroke();
      /* mullion */
      ctx.strokeStyle = '#0a131b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo((p[0][0] + p[1][0]) / 2, p[0][1]); ctx.lineTo((p[3][0] + p[2][0]) / 2, p[3][1]); ctx.stroke();
      frame(u0, u1, t0, t1, 'rgba(8,13,20,0.9)', 4);
    }
    for (let i = 0; i < 7; i++) {
      const u0 = i / 7, u1 = (i + 1) / 7;
      /* ground door */
      poly2(ctx, q(lerp(u0, u1, 0.13), lerp(u0, u1, 0.43), 0.10, 0.395), doorCols[i % doorCols.length]);
      poly2(ctx, q(lerp(u0, u1, 0.15), lerp(u0, u1, 0.41), 0.12, 0.19), 'rgba(8,14,20,0.5)');
      poly2(ctx, q(lerp(u0, u1, 0.15), lerp(u0, u1, 0.41), 0.22, 0.37), 'rgba(8,14,20,0.3)');
      disc(ctx, fx(lerp(u0, u1, 0.39)), Y(lerp(u0, u1, 0.39), 0.27), 3.5, 'rgba(196,180,140,0.7)');
      frame(lerp(u0, u1, 0.13), lerp(u0, u1, 0.43), 0.10, 0.395, 'rgba(7,11,17,0.9)', 4);
      /* ground window */
      winPane(lerp(u0, u1, 0.56), lerp(u0, u1, 0.88), 0.16, 0.36, bayR() < 0.4);
      /* upper door */
      poly2(ctx, q(lerp(u0, u1, 0.12), lerp(u0, u1, 0.40), 0.47, 0.835), doorCols[(i + 3) % doorCols.length]);
      poly2(ctx, q(lerp(u0, u1, 0.14), lerp(u0, u1, 0.38), 0.49, 0.57), 'rgba(8,14,20,0.5)');
      frame(lerp(u0, u1, 0.12), lerp(u0, u1, 0.40), 0.47, 0.835, 'rgba(7,11,17,0.9)', 3.5);
      /* upper window (bay 5 is room 13, painted after rails glow) */
      if (i !== 5) winPane(lerp(u0, u1, 0.53), lerp(u0, u1, 0.89), 0.535, 0.80, bayR() < 0.4);
      /* number plates */
      const npx = fx(lerp(u0, u1, 0.47)), npy = Y(lerp(u0, u1, 0.47), 0.14);
      rect(ctx, npx, npy, 14 - i * 0.8, 9 - i * 0.4, 'rgba(214,204,176,0.6)');
    }
    /* wall bulkhead lamps: two living, the rest dead */
    [[1.6 / 7, 0.215, 1], [4.55 / 7, 0.60, 0.75]].forEach(function (l) {
      const x = fx(l[0]), y = Y(l[0], l[1]);
      rrect(ctx, x - 8, y - 5, 16, 10, 3); ctx.fillStyle = '#1a222c'; ctx.fill();
      disc(ctx, x, y + 1, 3.4, l[2] === 1 ? '#ffe2ae' : 'rgba(180,150,110,0.8)');
      glow(ctx, x, y, 64 * l[2] + 22, [255, 190, 110], 0.55 * l[2]);
      soft(ctx, x, y + 56, 60, 70, [255, 176, 100], 0.13 * l[2]);
    });

    /* ---------- balcony slab, rail, posts ---------- */
    poly2(ctx, q(0, 1, 0.415, 0.47), lg(ctx, 0, 380, 0, 800, [[0, '#1b2a3a'], [1, '#0e1826']]));
    ctx.strokeStyle = 'rgba(110,140,160,0.42)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(fx(0), Y(0, 0.415)); ctx.lineTo(fx(1), Y(1, 0.415)); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(fx(0), Y(0, 0.47)); ctx.lineTo(fx(1), Y(1, 0.47)); ctx.stroke();
    /* balusters */
    const rr = rng(71);
    ctx.strokeStyle = 'rgba(58,80,98,0.9)'; ctx.lineWidth = 2.2; ctx.beginPath();
    for (let u = 0.012; u < 0.995; u += 0.0072) {
      if (rr() < 0.055) continue;
      ctx.moveTo(fx(u), Y(u, 0.468)); ctx.lineTo(fx(u), Y(u, 0.575));
    }
    ctx.stroke();
    /* top rail */
    const railPts = [];
    for (let k = 0; k <= 24; k++) { const u = k / 24; railPts.push([fx(u), Y(u, 0.575)]); }
    stroke2(ctx, railPts, '#3c556b', 5);
    stroke2(ctx, railPts.map(function (p) { return [p[0], p[1] - 2]; }), 'rgba(130,160,180,0.4)', 1.6);
    /* posts at bay joints */
    for (let i = 0; i <= 7; i++) {
      const u = i / 7, x = fx(u);
      poly2(ctx, [[x - 9, fy(x, 0.44)], [x + 9, fy(x, 0.44)], [x + 12, fy(x, 0.01)], [x - 12, fy(x, 0.01)]], '#0d1725');
      ctx.strokeStyle = 'rgba(90,120,140,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 6, fy(x, 0.44)); ctx.lineTo(x - 8, fy(x, 0.02)); ctx.stroke();
      /* post cap */
      rect(ctx, x - 11, fy(x, 0.44) - 4, 22, 6, '#1c2c3c');
    }

    /* ---------- roof band + rooftop clutter ---------- */
    poly2(ctx, q(0, 1, 0.9, 1.0), lg(ctx, 0, 60, 0, 360, [[0, '#0c1420'], [1, '#162335']]));
    ctx.strokeStyle = 'rgba(120,150,175,0.5)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(fx(0), Y(0, 0.9)); ctx.lineTo(fx(1), Y(1, 0.9)); ctx.stroke();
    ctx.strokeStyle = 'rgba(150,180,200,0.36)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(fx(0), Y(0, 1)); ctx.lineTo(fx(1), Y(1, 1)); ctx.stroke();
    /* water tank + AC boxes on the roofline */
    (function () {
      const bx = 760, by = fy(bx, 1) - 2;
      rect(ctx, bx, by - 44, 66, 44, '#0a121d'); rect(ctx, bx + 10, by - 62, 46, 20, '#0d1622');
      ctx.fillStyle = '#0a121d'; ctx.fillRect(bx + 12, by - 12, 6, 14); ctx.fillRect(bx + 48, by - 12, 6, 14);
      const ax = 1080, ay = fy(ax, 1) - 2;
      rect(ctx, ax, ay - 26, 54, 26, '#0b1320'); rect(ctx, ax + 8, ay - 36, 20, 10, '#101a28');
    })();

    /* ---------- room 13 window, lit by the TV ---------- */
    (function () {
      const a = fx(0.714 + 0.53 / 7), b = fx(0.714 + 0.89 / 7);
      const yt0 = Y(0.714 + 0.6 / 7, 0.535), yt1 = Y(0.714 + 0.8 / 7, 0.535);
      const yb0 = Y(0.714 + 0.6 / 7, 0.80), yb1 = Y(0.714 + 0.8 / 7, 0.80);
      const lit = [[a, yb0], [b, yb1], [b, yt1], [a, yt0]];
      poly2(ctx, lit, lg(ctx, a, 0, b, 0, [[0, '#a9d6e4'], [0.4, '#e6f5f3'], [0.75, '#c2e4ee'], [1, '#8fc3d8']]));
      /* curtains half drawn */
      poly2(ctx, [[a, yb0], [lerp(a, b, 0.24), lerp(yb0, yb1, 0.24)], [lerp(a, b, 0.17), lerp(yt0, yt1, 0.17)], [a, yt0]], 'rgba(18,42,58,0.86)');
      poly2(ctx, [[b, yb1], [lerp(a, b, 0.78), lerp(yb0, yb1, 0.78)], [lerp(a, b, 0.84), lerp(yt0, yt1, 0.84)], [b, yt1]], 'rgba(18,42,58,0.86)');
      /* TV shapes behind the glass */
      poly2(ctx, [[lerp(a, b, 0.32), lerp(yb0, yt0, 0.34)], [lerp(a, b, 0.63), lerp(yb0, yt0, 0.34)], [lerp(a, b, 0.63), lerp(yb0, yt0, 0.72)], [lerp(a, b, 0.32), lerp(yb0, yt0, 0.72)]], 'rgba(246,255,252,0.6)');
      poly2(ctx, [[lerp(a, b, 0.36), lerp(yb0, yt0, 0.58)], [lerp(a, b, 0.58), lerp(yb0, yt0, 0.58)], [lerp(a, b, 0.58), lerp(yb0, yt0, 0.7)], [lerp(a, b, 0.36), lerp(yb0, yt0, 0.7)]], 'rgba(80,130,150,0.4)');
      /* mullion + frame */
      ctx.strokeStyle = '#0a131c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo((a + b) / 2, yt0 + 2); ctx.lineTo((a + b) / 2, yb0 - 2); ctx.stroke();
      frame(0.714 + 0.53 / 7, 0.714 + 0.89 / 7, 0.535, 0.80, 'rgba(6,10,16,0.95)', 5);
      const cx = (a + b) / 2, cy = (yt0 + yb0) / 2 + 6;
      glow(ctx, cx, cy, 190, [150, 206, 228], 0.42);
      glow(ctx, cx, cy, 70, [226, 246, 248], 0.5);
      soft(ctx, cx, yb0 + 34, 130, 34, [150, 214, 232], 0.34);
      soft(ctx, cx, Y(0.795, 0.47), 150, 18, [150, 214, 232], 0.22);
    })();

    /* cyan spill on the lower-left wall + coral spill from the sign */
    soft(ctx, 150, 690, 340, 300, [40, 170, 200], 0.2);
    soft(ctx, 210, 560, 280, 300, [255, 90, 84], 0.12);
    soft(ctx, 1200, 760, 420, 200, [120, 170, 200], 0.08);

    /* ---------- ground: asphalt lot ---------- */
    poly2(ctx, [[xL, fy(xL, 0)], [xR, fy(xR, 0)], [xR, H + 10], [xL, H + 10]], lg(ctx, 0, 740, 0, H, [[0, '#182636'], [0.35, '#101a27'], [0.75, '#0a111a'], [1, '#060a11']]));
    /* light spill on the lot below the lit window and lamp */
    soft(ctx, 1190, 800, 230, 46, [140, 190, 210], 0.24);
    soft(ctx, 640, 810, 170, 34, [255, 186, 110], 0.2);
    /* faded parking bay lines */
    ctx.strokeStyle = 'rgba(190,186,160,0.24)'; ctx.lineWidth = 5;
    [[820, 1010, 900, 780], [980, 1010, 1000, 786], [1140, 1010, 1090, 790], [1300, 1010, 1180, 792], [1470, 1010, 1280, 792], [640, 1010, 790, 778]].forEach(function (l) {
      ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke();
    });
    /* puddles */
    [[880, 920, 130, 22], [1230, 880, 100, 16], [1420, 960, 150, 24], [700, 860, 70, 12]].forEach(function (p) {
      ell(ctx, p[0], p[1], p[2], p[3], 'rgba(6,12,20,0.62)');
      soft(ctx, p[0] - p[2] * 0.15, p[1] - p[3] * 0.2, p[2] * 0.6, p[3] * 0.5, [90, 150, 180], 0.2);
    });

    /* ---------- pool deck + glowing pool (bottom left) ---------- */
    const deck = [[-40, 772], [300, 748], [590, 792], [760, 880], [820, 1020], [-40, 1020]];
    poly2(ctx, deck, lg(ctx, 0, 750, 0, 1010, [[0, '#1c3442'], [0.4, '#142836'], [1, '#0b1622']]));
    /* deck joints */
    ctx.strokeStyle = 'rgba(6,14,20,0.45)'; ctx.lineWidth = 2;
    [[0, 850, 760, 812], [0, 930, 800, 880], [240, 760, 320, 1010], [520, 786, 610, 1010]].forEach(function (l) {
      ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke();
    });
    const pool = [[-40, 806], [140, 786], [420, 796], [566, 850], [614, 1020], [-40, 1020]];
    /* rim */
    poly2(ctx, [[-40, 792], [150, 772], [440, 784], [592, 842], [648, 1020], [-40, 1020]], '#2b4f5c');
    poly2(ctx, pool, rg(ctx, 240, 892, 20, 520, [[0, '#b6fbf2'], [0.18, '#6fe2e6'], [0.46, '#28a8c4'], [0.78, '#0d6784'], [1, '#063b52']]));
    /* interior glow + ripple lines */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    soft(ctx, 250, 900, 300, 120, [90, 230, 236], 0.36);
    soft(ctx, 210, 880, 130, 50, [210, 252, 246], 0.4);
    ctx.restore();
    const pr = rng(61);
    for (let i = 0; i < 34; i++) {
      const t = pr(), y = 804 + t * 200, x = 20 + pr() * 520 * (0.3 + t * 0.72), l = 18 + pr() * 70 * (0.4 + t);
      ctx.strokeStyle = 'rgba(220,252,246,' + (0.1 + pr() * 0.26).toFixed(3) + ')'; ctx.lineWidth = 1.3 + pr() * 2;
      ctx.beginPath(); ctx.moveTo(x - l / 2, y); ctx.quadraticCurveTo(x, y - 3 - pr() * 3, x + l / 2, y); ctx.stroke();
    }
    /* caustic network */
    ctx.strokeStyle = 'rgba(200,250,246,0.2)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 12; i++) {
      const x = 40 + pr() * 480, y = 830 + pr() * 160;
      ctx.beginPath(); ctx.ellipse(x, y, 18 + pr() * 32, 5 + pr() * 9, pr() * 2, 0, TAU); ctx.stroke();
    }
    /* reflected neon + window in the water */
    soft(ctx, 200, 960, 34, 70, [255, 96, 88], 0.3);
    soft(ctx, 420, 930, 40, 62, [160, 220, 238], 0.22);
    /* pool ladder */
    ctx.strokeStyle = '#aebfc4'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    [[544, 828, 566, 950], [572, 838, 596, 958]].forEach(function (l) { ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.quadraticCurveTo(l[0] + 2, l[1] - 18, l[0] - 12, l[1] - 16); ctx.stroke(); ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke(); });
    ctx.lineWidth = 4; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(548 + k * 9, 858 + k * 26); ctx.lineTo(576 + k * 9, 866 + k * 26); ctx.stroke(); }
    /* pool glow lifting the deck */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    soft(ctx, 250, 860, 460, 190, [40, 180, 210], 0.2);
    ctx.restore();

    /* ---------- vertical neon sign ---------- */
    /* pole + braces */
    rect(ctx, 150, 452, 12, fy(156, 0.95) - 452 + 16, '#080d15');
    ctx.strokeStyle = '#080d15'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(156, 470); ctx.lineTo(236, fy(236, 0.9)); ctx.stroke();
    /* panel */
    rrect(ctx, 92, 56, 128, 408, 16); ctx.fillStyle = 'rgba(8,11,18,0.94)'; ctx.fill();
    ctx.save(); ctx.shadowColor = '#ff5a52'; ctx.shadowBlur = 16; ctx.strokeStyle = '#ff5a52'; ctx.lineWidth = 3.5;
    rrect(ctx, 100, 64, 112, 392, 12); ctx.stroke(); ctx.restore();
    glow(ctx, 156, 250, 300, [255, 84, 76], 0.26);
    /* letters M O T E L drawn as tube strokes */
    const LET = {
      M: [[[0, 1], [0, 0], [0.5, 0.62], [1, 0], [1, 1]]],
      O: [[[0.5, 0], [0.14, 0.14], [0, 0.5], [0.14, 0.86], [0.5, 1], [0.86, 0.86], [1, 0.5], [0.86, 0.14], [0.5, 0]]],
      T: [[[0, 0], [1, 0]], [[0.5, 0], [0.5, 1]]],
      E: [[[1, 0], [0, 0], [0, 1], [1, 1]], [[0, 0.5], [0.72, 0.5]]],
      L: [[[0, 0], [0, 1], [1, 1]]]
    };
    function tubeLetter(ch, cx, y, w, h, col, lw) {
      const defs = LET[ch];
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      defs.forEach(function (pass) {
        [['#ff5a52', lw, 22], ['#ffb0a0', lw * 0.5, 6], ['#fff0e8', lw * 0.24, 0]].forEach(function (st) {
          ctx.strokeStyle = st[0]; ctx.lineWidth = st[1]; ctx.shadowColor = st[0]; ctx.shadowBlur = st[2];
          ctx.beginPath(); ctx.moveTo(cx - w / 2 + pass[0][0] * w, y + pass[0][1] * h);
          for (let i = 1; i < pass.length; i++) ctx.lineTo(cx - w / 2 + pass[i][0] * w, y + pass[i][1] * h);
          ctx.stroke();
        });
      });
      ctx.restore();
    }
    ['M', 'O', 'T', 'E', 'L'].forEach(function (ch, i) {
      tubeLetter(ch, 156, 88 + i * 72, 58, 46, '#ff5a52', 6);
    });
    /* arrow under the word */
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.shadowColor = '#63dbe6'; ctx.shadowBlur = 14;
    ctx.strokeStyle = '#63dbe6'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(156, 448); ctx.lineTo(128, 448); ctx.lineTo(156, 474); ctx.lineTo(184, 448); ctx.closePath(); ctx.stroke();
    ctx.restore();
    glow(ctx, 156, 460, 46, [90, 220, 230], 0.3);
    /* under-glow on the wall behind the sign */
    soft(ctx, 210, 250, 160, 220, [255, 86, 80], 0.14);

    /* ---------- utility pole + wires (right foreground) ---------- */
    ctx.fillStyle = '#050a11'; ctx.fillRect(1524, 24, 14, 920);
    ctx.fillRect(1450, 138, 152, 9); ctx.fillRect(1470, 186, 108, 7);
    for (let i = 0; i < 3; i++) rect(ctx, 1456 + i * 66, 124, 8, 14, '#0b131d');
    ctx.strokeStyle = '#050a11'; ctx.lineWidth = 3.2;
    [[1462, 140, 900, 300], [1470, 150, 900, 356], [1528, 148, 900, 250], [1536, 190, 900, 330], [1560, 142, 1710, 220]].forEach(function (w, i) {
      ctx.beginPath(); ctx.moveTo(w[0], w[1]); ctx.quadraticCurveTo((w[0] + w[2]) / 2, w[3] + 46, w[2], w[3] + (i % 2) * 20); ctx.stroke();
    });

    /* ---------- foreground scrub + grade ---------- */
    grass(ctx, 1300, 1610, 1012, 60, 24, 110, '#050b0c', 27);
    grass(ctx, -10, 120, 1012, 26, 20, 88, '#050b0c', 28);
    /* faint sign reflection sheen on puddle */
    soft(ctx, 156, 880, 30, 60, [255, 90, 84], 0.16);
    ctx.fillStyle = lg(ctx, 0, 0, 0, 150, [[0, 'rgba(3,6,11,0.5)'], [1, 'rgba(3,6,11,0)']]);
    ctx.fillRect(0, 0, W, 150);
    ctx.fillStyle = lg(ctx, 0, H - 210, 0, H, [[0, 'rgba(3,6,11,0)'], [1, 'rgba(3,6,11,0.8)']]);
    ctx.fillRect(0, H - 210, W, 210);
    grain(ctx, 0.55);
    vignette(ctx, 0.6, 0.46);
  }

  /* ================================= QUARRY ================================ */
  /* Blue-hour open pit: terraced benches, flooded bottom, conveyor, crusher, shaft portal under a headframe. */
  function quarry(ctx) {
    ctx.fillStyle = lg(ctx, 0, 0, 0, 640, [[0, '#040a15'], [0.28, '#0a1a30'], [0.56, '#16304c'], [0.8, '#294964'], [1, '#3c5a70']]);
    ctx.fillRect(0, 0, W, H);
    stars(ctx, 110, 420, 31, 0.72);
    const mx = 1126, my = 196;
    glow(ctx, mx, my, 440, [150, 190, 220], 0.24);
    glow(ctx, mx, my, 150, [200, 224, 236], 0.42);
    disc(ctx, mx, my, 50, '#dfe8e4');
    disc(ctx, mx - 14, my - 12, 10, 'rgba(150,168,172,0.5)');
    disc(ctx, mx + 12, my + 8, 14, 'rgba(150,168,172,0.36)');
    disc(ctx, mx + 2, my - 24, 6, 'rgba(150,168,172,0.4)');
    const cr = rng(12);
    for (let i = 0; i < 18; i++) {
      const y = 70 + cr() * 380, x = cr() * W, rx = 160 + cr() * 330, ry = 8 + cr() * 20;
      soft(ctx, x, y, rx, ry, [20, 40, 62], 0.46);
      soft(ctx, x - 30, y + ry * 0.7, rx * 0.7, ry * 0.6, [120, 150, 176], 0.13);
    }
    soft(ctx, mx - 110, my + 26, 250, 12, [22, 42, 64], 0.62);
    soft(ctx, mx + 90, my - 30, 190, 9, [30, 52, 74], 0.5);
    ridge(ctx, 470, 36, 33, '#1b3044', 0.55);
    ridge(ctx, 492, 24, 34, '#152739', 0.5);
    /* pines on the far crest */
    function fir(x, base, h, col) {
      ctx.fillStyle = col;
      for (let k = 0; k < 4; k++) {
        const ty = base - h * (0.18 + k * 0.22), w = h * (0.34 - k * 0.065), yy = base - h * (k * 0.24);
        poly2(ctx, [[x - w, yy], [x + w, yy], [x, ty - h * 0.1]], col);
      }
      ctx.fillRect(x - 2, base - 2, 4, h * 0.12);
    }
    [[54, 492, 58], [96, 494, 40], [140, 492, 72], [190, 496, 46], [232, 492, 60], [300, 494, 38], [1420, 494, 44], [1470, 492, 66], [1524, 494, 50], [1580, 492, 74]].forEach(function (t) { fir(t[0], t[1], t[2], '#122438'); });

    /* pit ground + terraces */
    ctx.fillStyle = lg(ctx, 0, 470, 0, H, [[0, '#14283a'], [0.4, '#0d1d2b'], [1, '#07111a']]);
    ctx.fillRect(0, 470, W, H - 470);
    function arcBand(yb, sag, thick, seed, lip, face) {
      const top = [], bot = [];
      for (let x = -20; x <= W + 20; x += 40) {
        const k = 1 - Math.pow((x - 800) / 920, 2);
        const y = yb + sag * Math.max(-0.08, k) + Math.sin(x * 0.012 + seed) * 5 + Math.sin(x * 0.0032 + seed * 2) * 8;
        top.push([x, y]); bot.push([x, y + thick]);
      }
      poly2(ctx, top.concat(bot.slice().reverse()), face);
      /* rock strata inside the face */
      for (let r = 1; r <= 2; r++) {
        ctx.strokeStyle = 'rgba(5,11,17,' + (0.34 - r * 0.08) + ')'; ctx.lineWidth = 2;
        ctx.beginPath();
        top.forEach(function (p, i) { const y = p[1] + thick * (r * 0.31) + Math.sin(i * 0.7 + seed) * 3; if (i) ctx.lineTo(p[0], y); else ctx.moveTo(p[0], y); });
        ctx.stroke();
      }
      ctx.strokeStyle = lip; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.beginPath();
      top.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
      ctx.stroke();
      ctx.strokeStyle = 'rgba(210,228,236,0.22)'; ctx.lineWidth = 1.6; ctx.beginPath();
      top.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1] - 3); else ctx.moveTo(p[0], p[1] - 3); });
      ctx.stroke();
    }
    arcBand(498, 18, 46, 1, '#4b667d', '#223b50');
    arcBand(538, 42, 60, 2.3, '#405c74', '#1c3448');
    arcBand(594, 62, 74, 4.1, '#37536b', '#162c40');
    arcBand(664, 88, 92, 5.6, '#2e495f', '#112435');
    arcBand(748, 112, 116, 7.2, '#263f54', '#0d1c2a');
    arcBand(844, 136, 160, 8.8, '#20374a', '#0a1621');

    /* ---------- flooded pit bottom ---------- */
    const lake = [[296, 764], [400, 706], [620, 678], [860, 674], [1080, 696], [1236, 744], [1318, 810], [1176, 858], [880, 872], [560, 866], [372, 830]];
    poly2(ctx, lake, lg(ctx, 0, 674, 0, 872, [[0, '#6c8ea6'], [0.22, '#4f7591'], [0.55, '#2f506c'], [0.82, '#1d3750'], [1, '#122638']]));
    /* bank highlight */
    ctx.strokeStyle = 'rgba(150,186,204,0.4)'; ctx.lineWidth = 3; ctx.beginPath();
    lake.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
    ctx.stroke();
    /* moon track + ripples */
    for (let i = 0; i < 18; i++) {
      soft(ctx, 1108 + Math.sin(i * 1.3) * (4 + i), 698 + i * 9, 28 + i * 2.2, 4.5 + i * 0.3, [206, 228, 234], 0.34 * (1 - i / 22));
    }
    const rq = rng(47);
    for (let i = 0; i < 46; i++) {
      const t = rq(), y = 690 + t * 170, x = 360 + rq() * 900 * (0.5 + t * 0.5), l = (16 + rq() * 60) * (0.5 + t);
      ctx.strokeStyle = rq() < 0.5 ? 'rgba(200,226,236,' + (0.08 + rq() * 0.18).toFixed(3) + ')' : 'rgba(8,20,32,' + (0.14 + rq() * 0.22).toFixed(3) + ')';
      ctx.lineWidth = 1.2 + rq() * 1.8; ctx.beginPath(); ctx.moveTo(x - l / 2, y); ctx.lineTo(x + l / 2, y); ctx.stroke();
    }
    /* low mist over the water */
    soft(ctx, 760, 690, 420, 34, [150, 184, 204], 0.16);
    soft(ctx, 980, 730, 360, 26, [150, 184, 204], 0.12);

    /* ---------- shaft portal + headframe (centre) ---------- */
    /* ledge */
    poly2(ctx, [[640, 486], [1000, 474], [1012, 560], [622, 574]], '#0c1925');
    ctx.strokeStyle = 'rgba(98,134,158,0.4)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(640, 486); ctx.lineTo(1000, 474); ctx.stroke();
    /* stone portal surround */
    poly2(ctx, [[782, 404], [888, 400], [894, 500], [776, 504]], '#213443');
    ctx.save();
    ctx.beginPath(); ctx.moveTo(800, 500); ctx.lineTo(800, 438); ctx.quadraticCurveTo(804, 416, 832, 414); ctx.quadraticCurveTo(860, 416, 864, 438); ctx.lineTo(864, 500); ctx.closePath();
    ctx.fillStyle = lg(ctx, 0, 414, 0, 500, [[0, '#0c1620'], [0.5, '#04090d'], [1, '#020507']]); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(150,182,198,0.32)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(798, 500); ctx.lineTo(798, 438); ctx.quadraticCurveTo(802, 414, 832, 412); ctx.quadraticCurveTo(862, 414, 866, 438); ctx.lineTo(866, 500); ctx.stroke();
    /* timber sets inside the mouth */
    ctx.strokeStyle = 'rgba(84,58,40,0.85)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(796, 470); ctx.lineTo(868, 470); ctx.stroke();
    ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(804, 470); ctx.lineTo(804, 500); ctx.moveTo(860, 470); ctx.lineTo(860, 500); ctx.stroke();
    /* hanging lamp */
    glow(ctx, 796, 430, 56, [255, 176, 96], 0.6);
    disc(ctx, 796, 430, 3.6, '#ffe6b8');
    soft(ctx, 796, 470, 30, 24, [255, 170, 90], 0.16);
    /* headframe above */
    ctx.strokeStyle = '#0b1723'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(792, 404); ctx.lineTo(834, 300); ctx.lineTo(880, 402); ctx.stroke();
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(806, 370); ctx.lineTo(866, 370); ctx.moveTo(798, 392); ctx.lineTo(872, 392); ctx.moveTo(814, 344); ctx.lineTo(855, 344); ctx.moveTo(800, 390); ctx.lineTo(858, 346); ctx.moveTo(866, 392); ctx.lineTo(812, 346); ctx.stroke();
    /* sheave wheel + cable */
    ctx.strokeStyle = '#0c1926'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(834, 296, 22, 0, TAU); ctx.stroke();
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ctx.beginPath(); ctx.moveTo(834, 296); ctx.lineTo(834 + Math.cos(a) * 21, 296 + Math.sin(a) * 21); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(120,156,180,0.5)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(834, 318); ctx.lineTo(834, 424); ctx.stroke();
    soft(ctx, 790, 300, 26, 70, [255, 176, 96], 0.08);
    /* short rails + cart on the ledge */
    ctx.strokeStyle = 'rgba(128,92,64,0.6)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(790, 502); ctx.lineTo(676, 540); ctx.moveTo(812, 508); ctx.lineTo(706, 550); ctx.stroke();
    ctx.lineWidth = 2;
    for (let k = 0; k < 7; k++) { const x = 784 - k * 17, y = 504 + k * 6.6; ctx.beginPath(); ctx.moveTo(x, y - 3); ctx.lineTo(x + 18, y + 8); ctx.stroke(); }
    poly2(ctx, [[664, 524], [716, 512], [722, 540], [670, 552]], '#070f17');
    disc(ctx, 678, 552, 6, '#0a141d'); disc(ctx, 710, 545, 6, '#0a141d');
    ctx.strokeStyle = 'rgba(126,160,182,0.4)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(664, 524); ctx.lineTo(716, 512); ctx.stroke();

    /* ---------- crusher house (right) ---------- */
    /* base terrace shelf */
    poly2(ctx, [[1050, 486], [1384, 468], [1404, 566], [1040, 580]], '#0b1621');
    ctx.strokeStyle = 'rgba(96,130,154,0.36)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(1050, 486); ctx.lineTo(1384, 468); ctx.stroke();
    /* hopper */
    poly2(ctx, [[1068, 384], [1128, 366], [1128, 440], [1088, 456]], '#132433');
    /* tower body */
    poly2(ctx, [[1128, 336], [1272, 328], [1278, 492], [1128, 498]], lg(ctx, 0, 330, 0, 500, [[0, '#16293a'], [0.5, '#101f2d'], [1, '#0a141f']]));
    /* corrugation */
    ctx.strokeStyle = 'rgba(4,10,16,0.36)'; ctx.lineWidth = 2;
    for (let x = 1140; x < 1274; x += 11) { ctx.beginPath(); ctx.moveTo(x, 338 - (x - 1128) * 0.05); ctx.lineTo(x, 494 - (x - 1128) * 0.04); ctx.stroke(); }
    /* roof */
    poly2(ctx, [[1112, 336], [1140, 300], [1262, 294], [1288, 326]], '#0e1d2b');
    ctx.strokeStyle = 'rgba(120,156,180,0.4)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(1140, 300); ctx.lineTo(1262, 294); ctx.stroke();
    /* stack + beacon */
    rect(ctx, 1232, 232, 18, 66, '#0d1a27');
    disc(ctx, 1241, 230, 3.4, '#ff6a5a'); glow(ctx, 1241, 230, 30, [255, 90, 80], 0.55);
    /* chute pipe */
    poly2(ctx, [[1104, 420], [1150, 408], [1150, 428], [1112, 442]], '#0e1b28');
    /* lit window + dim window */
    rect(ctx, 1196, 398, 20, 18, '#ffcf8e');
    glow(ctx, 1206, 407, 46, [255, 180, 96], 0.62);
    soft(ctx, 1206, 470, 40, 24, [255, 170, 90], 0.22);
    rect(ctx, 1162, 400, 14, 14, 'rgba(190,140,90,0.5)');
    /* ladder */
    ctx.strokeStyle = 'rgba(8,15,22,0.9)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(1138, 360); ctx.lineTo(1138, 492); ctx.moveTo(1150, 358); ctx.lineTo(1150, 492); ctx.stroke();
    for (let k = 0; k < 9; k++) { ctx.beginPath(); ctx.moveTo(1138, 372 + k * 13); ctx.lineTo(1150, 372 + k * 13); ctx.stroke(); }
    /* support struts */
    ctx.strokeStyle = '#0a1520'; ctx.lineWidth = 6;
    [[1128, 496, 1104, 566], [1276, 490, 1310, 560], [1196, 496, 1196, 566]].forEach(function (l) { ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke(); });

    /* ---------- conveyor trestle ---------- */
    (function () {
      const a = [1128, 446], b = [604, 672];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, nx = -uy, ny = ux;
      const A = [], B = [];
      for (let k = 0; k <= 20; k++) {
        const t = k / 20, x = a[0] + dx * t, y = a[1] + dy * t;
        A.push([x + nx * 12, y + ny * 12]); B.push([x - nx * 12, y - ny * 12]);
      }
      /* chords */
      ctx.strokeStyle = '#0b1622'; ctx.lineCap = 'round'; ctx.lineWidth = 5;
      stroke2(ctx, A, '#0b1622', 5); stroke2(ctx, B, '#0b1622', 5);
      stroke2(ctx, A.map(function (p) { return [p[0], p[1] - 2]; }), 'rgba(120,156,180,0.42)', 1.8);
      /* web */
      ctx.beginPath();
      for (let k = 0; k < 20; k++) { ctx.moveTo(A[k][0], A[k][1]); ctx.lineTo(B[k + 1][0], B[k + 1][1]); ctx.lineTo(A[k + 1][0], A[k + 1][1]); }
      ctx.strokeStyle = '#0b1622'; ctx.lineWidth = 2.4; ctx.stroke();
      /* legs */
      [[1064, 640], [950, 682], [840, 722], [726, 762]].forEach(function (s, i) {
        const t = (s[0] - a[0]) / dx, x = a[0] + dx * t, y = a[1] + dy * t;
        ctx.strokeStyle = '#0a141f'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(x - 10, y + 4); ctx.lineTo(s[0] - 20, s[1]); ctx.moveTo(x + 10, y + 4); ctx.lineTo(s[0] + 22, s[1]); ctx.stroke();
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(x - 10, y + 4); ctx.lineTo(s[0] + 22, s[1]); ctx.moveTo(x + 10, y + 4); ctx.lineTo(s[0] - 20, s[1]); ctx.stroke();
        /* footing */
        rect(ctx, s[0] - 26, s[1] - 3, 52, 8, '#081019');
        void i;
      });
    })();
    /* small far lights */
    disc(ctx, 1010, 506, 2, 'rgba(255,196,130,0.85)'); glow(ctx, 1010, 506, 16, [255, 180, 100], 0.4);

    /* ---------- foreground rock masses + dead tree ---------- */
    const lrock = [[-20, 548], [82, 534], [172, 588], [244, 662], [300, 762], [420, 850], [468, 1020], [-20, 1020]];
    poly2(ctx, lrock, lg(ctx, 0, 540, 300, 1000, [[0, '#132434'], [0.5, '#0b1825'], [1, '#060d15']]));
    ctx.strokeStyle = 'rgba(104,140,164,0.42)'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-20, 548); ctx.lineTo(82, 534); ctx.lineTo(172, 588); ctx.lineTo(244, 662); ctx.stroke();
    const rrock = [[1620, 592], [1528, 580], [1448, 640], [1398, 732], [1310, 828], [1280, 1020], [1620, 1020]];
    poly2(ctx, rrock, lg(ctx, 1620, 580, 1300, 1000, [[0, '#112232'], [0.5, '#0a1724'], [1, '#060d15']]));
    ctx.strokeStyle = 'rgba(104,140,164,0.42)'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(1620, 592); ctx.lineTo(1528, 580); ctx.lineTo(1448, 640); ctx.lineTo(1398, 732); ctx.stroke();
    /* rock cracks */
    const kr = rng(15);
    for (let i = 0; i < 14; i++) {
      const left = i % 2 === 0, x = left ? 20 + kr() * 300 : 1340 + kr() * 240, y = 640 + kr() * 300;
      ctx.strokeStyle = 'rgba(4,9,14,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (kr() - 0.5) * 60, y + 20 + kr() * 46); ctx.stroke();
    }
    /* dead tree, left foreground */
    ctx.strokeStyle = '#050b12'; ctx.lineCap = 'round';
    function branch(x, y, a, len, w, depth) {
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
      if (depth <= 0) return;
      branch(x2, y2, a - 0.42 - kr() * 0.3, len * 0.68, w * 0.62, depth - 1);
      branch(x2, y2, a + 0.36 + kr() * 0.32, len * 0.62, w * 0.58, depth - 1);
      if (depth > 2) branch(x + (x2 - x) * 0.4, y + (y2 - y) * 0.4, a - 0.9, len * 0.5, w * 0.42, depth - 2);
    }
    branch(150, 1010, -1.42, 190, 17, 4);
    branch(196, 1010, -1.2, 130, 11, 3);

    /* ---------- mist layers + grade ---------- */
    soft(ctx, 560, 610, 520, 36, [150, 184, 204], 0.13);
    soft(ctx, 1160, 590, 380, 30, [150, 184, 204], 0.12);
    soft(ctx, 820, 930, 760, 70, [16, 32, 46], 0.5);
    grass(ctx, 420, 640, 1008, 34, 14, 62, 'rgba(5,11,16,0.95)', 41);
    grass(ctx, 1080, 1300, 1008, 34, 14, 58, 'rgba(5,11,16,0.95)', 42);
    ctx.fillStyle = lg(ctx, 0, 0, 0, 150, [[0, 'rgba(3,7,13,0.5)'], [1, 'rgba(3,7,13,0)']]);
    ctx.fillRect(0, 0, W, 150);
    ctx.fillStyle = lg(ctx, 0, H - 200, 0, H, [[0, 'rgba(3,7,13,0)'], [1, 'rgba(3,7,13,0.78)']]);
    ctx.fillRect(0, H - 200, W, 200);
    grain(ctx, 0.54);
    vignette(ctx, 0.62, 0.44);
  }

  /* ================================ ROOM 13 ================================ */
  /* Dark motel room, a console TV pouring static light, a handprint that should not be there. */
  function room13(ctx) {
    const wallX = 1074;
    rect(ctx, 0, 0, W, H, '#050b11');
    /* ---------- back wall + wallpaper ---------- */
    poly2(ctx, [[0, 0], [wallX, 0], [wallX, 722], [0, 722]], lg(ctx, 0, 0, 0, 722, [[0, '#0c1820'], [0.45, '#11212a'], [1, '#0a141b']]));
    for (let x = 0; x < wallX; x += 47) {
      rect(ctx, x, 0, 19, 722, 'rgba(34,62,68,0.22)');
      rect(ctx, x + 28, 0, 2, 722, 'rgba(8,16,22,0.4)');
    }
    for (let row = 0; row < 9; row++) {
      for (let x = 30; x < wallX; x += 94) {
        ctx.save(); ctx.translate(x + (row % 2 ? 47 : 0), 46 + row * 84); ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = 'rgba(84,122,122,0.2)'; ctx.lineWidth = 2; ctx.strokeRect(-12, -12, 24, 24);
        disc(ctx, 0, 0, 3.2, 'rgba(130,156,146,0.22)');
        ctx.restore();
      }
    }
    /* water stains + drips */
    const sr = rng(27);
    for (let i = 0; i < 16; i++) {
      const x = sr() * wallX, y = 90 + sr() * 470;
      soft(ctx, x, y, 30 + sr() * 60, 40 + sr() * 80, [6, 12, 16], 0.24 + sr() * 0.2);
    }
    [[640, 60, 5, 200], [700, 90, 3, 140], [436, 40, 4, 110]].forEach(function (d) {
      rect(ctx, d[0], d[1], d[2], d[3], 'rgba(40,52,48,0.22)'); ell(ctx, d[0] + 2, d[1] + d[3], 6, 9, 'rgba(40,52,48,0.22)');
    });
    /* peeling paper, top right of back wall */
    poly2(ctx, [[860, 96], [936, 84], [1030, 108], [1042, 190], [1004, 236], [972, 312], [912, 342], [860, 292], [892, 230], [862, 168]], 'rgba(96,98,86,0.5)');
    poly2(ctx, [[886, 132], [958, 122], [1012, 148], [996, 214], [940, 250], [896, 226], [912, 176]], 'rgba(128,124,106,0.34)');
    ctx.strokeStyle = 'rgba(16,24,26,0.5)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(860, 96); ctx.lineTo(892, 168); ctx.lineTo(862, 230); ctx.stroke();

    /* ---------- right return wall + window ---------- */
    poly2(ctx, [[wallX, 0], [W, 24], [W, 760], [wallX, 722]], lg(ctx, wallX, 0, W, 0, [[0, '#13232c'], [0.5, '#0e1b23'], [1, '#08121a']]));
    rect(ctx, wallX - 3, 0, 6, 722, 'rgba(2,6,10,0.6)');
    /* window glass */
    const gl = [[1206, 172], [1506, 140], [1506, 486], [1206, 520]];
    poly2(ctx, gl, lg(ctx, 1206, 140, 1506, 520, [[0, '#27496a'], [0.45, '#183452'], [1, '#0d2034']]));
    ctx.save();
    ctx.beginPath(); ctx.moveTo(gl[0][0], gl[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(gl[i][0], gl[i][1]); ctx.closePath(); ctx.clip();
    /* roofscape outside + a few far lights */
    poly2(ctx, [[1190, 460], [1268, 424], [1310, 442], [1384, 396], [1448, 424], [1520, 402], [1520, 530], [1190, 530]], 'rgba(6,15,26,0.9)');
    for (let i = 0; i < 7; i++) disc(ctx, 1236 + sr() * 240, 448 + sr() * 26, 1.6 + sr(), 'rgba(255,196,120,' + (0.4 + sr() * 0.4).toFixed(2) + ')');
    soft(ctx, 1350, 470, 150, 40, [150, 150, 130], 0.14);
    /* glass sheen */
    poly2(ctx, [[1250, 150], [1300, 150], [1236, 522], [1196, 522]], 'rgba(160,200,220,0.08)');
    poly2(ctx, [[1370, 140], [1392, 140], [1316, 512], [1296, 512]], 'rgba(160,200,220,0.06)');
    ctx.restore();
    /* frame, mullions, sill */
    ctx.strokeStyle = '#0a131a'; ctx.lineWidth = 9; ctx.beginPath();
    ctx.moveTo(gl[0][0], gl[0][1]); ctx.lineTo(gl[1][0], gl[1][1]); ctx.lineTo(gl[2][0], gl[2][1]); ctx.lineTo(gl[3][0], gl[3][1]); ctx.closePath(); ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(1352, 154); ctx.lineTo(1352, 502); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1216, 340); ctx.lineTo(1502, 312); ctx.stroke();
    poly2(ctx, [[1196, 522], [1518, 486], [1518, 502], [1196, 540]], '#1c2c36');
    /* curtains: dusty rose, heavy folds */
    function curtain(pts, folds) {
      poly2(ctx, pts, lg(ctx, pts[0][0], 0, pts[1][0], 0, [[0, '#2c1f29'], [0.5, '#3d2933'], [1, '#22161f']]));
      ctx.strokeStyle = 'rgba(12,8,12,0.5)'; ctx.lineWidth = 3;
      folds.forEach(function (f) { ctx.beginPath(); ctx.moveTo(f[0], f[1]); ctx.quadraticCurveTo((f[0] + f[2]) / 2 + 8, (f[1] + f[3]) / 2, f[2], f[3]); ctx.stroke(); });
      ctx.strokeStyle = 'rgba(120,150,164,0.16)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[2][0], pts[2][1]); ctx.stroke();
    }
    curtain([[1128, 150], [1292, 166], [1274, 544], [1122, 556]], [[1160, 180, 1152, 540], [1198, 184, 1196, 532], [1240, 184, 1248, 526]]);
    curtain([[1418, 154], [1562, 136], [1582, 506], [1436, 498]], [[1450, 170, 1464, 490], [1494, 166, 1508, 488], [1536, 158, 1552, 494]]);
    rect(ctx, 1112, 146, 466, 7, '#0a1218');
    disc(ctx, 1112, 149, 8, '#16242c'); disc(ctx, 1578, 140, 8, '#16242c');
    /* cool window spill on right wall */
    soft(ctx, 1356, 500, 200, 100, [110, 160, 190], 0.16);

    /* ---------- floor + carpet ---------- */
    poly2(ctx, [[0, 720], [wallX, 722], [W, 760], [W, H], [0, H]], lg(ctx, 0, 720, 0, H, [[0, '#16242c'], [0.35, '#101b22'], [1, '#070c11']]));
    ctx.strokeStyle = 'rgba(150,116,92,0.11)'; ctx.lineWidth = 3;
    for (let x = -240; x < W + 240; x += 130) {
      ctx.beginPath(); ctx.moveTo(x, 722); ctx.lineTo(x - 190, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, 722); ctx.lineTo(x + 190, H); ctx.stroke();
    }
    for (let y = 742; y < H; y += 44) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    for (let i = 0; i < 10; i++) soft(ctx, 120 + sr() * 1300, 780 + sr() * 200, 60 + sr() * 80, 14 + sr() * 14, [6, 10, 14], 0.5);

    /* ---------- armchair silhouette, left foreground ---------- */
    poly2(ctx, [[-20, 812], [66, 764], [176, 772], [246, 834], [284, 1020], [-20, 1020]], '#04090e');
    ctx.strokeStyle = 'rgba(110,168,186,0.34)'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(66, 764); ctx.lineTo(176, 772); ctx.lineTo(246, 834); ctx.lineTo(276, 980); ctx.stroke();
    ctx.strokeStyle = 'rgba(4,8,12,0.8)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(96, 800); ctx.quadraticCurveTo(150, 900, 120, 1020); ctx.stroke();

    /* ---------- wall clock + crooked frame ---------- */
    /* stopped clock */
    const ckx = 468, cky = 178;
    disc(ctx, ckx, cky, 44, '#0d161c');
    disc(ctx, ckx, cky, 36, lg(ctx, 0, cky - 36, 0, cky + 36, [[0, '#8f9b94'], [1, '#5c6a66']]));
    ctx.strokeStyle = '#10191f'; ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ctx.beginPath(); ctx.moveTo(ckx + Math.cos(a) * 29, cky + Math.sin(a) * 29); ctx.lineTo(ckx + Math.cos(a) * 34, cky + Math.sin(a) * 34); ctx.stroke(); }
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ckx, cky); ctx.lineTo(ckx + 2, cky - 24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ckx, cky); ctx.lineTo(ckx - 19, cky + 6); ctx.stroke();
    ctx.strokeStyle = 'rgba(12,22,26,0.5)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(ckx + 14, cky - 30); ctx.lineTo(ckx - 4, cky + 12); ctx.lineTo(ckx + 8, cky + 32); ctx.stroke();
    soft(ctx, ckx - 18, cky - 22, 12, 6, [220, 236, 232], 0.25);
    /* crooked framed print */
    ctx.save(); ctx.translate(286, 250); ctx.rotate(-0.045);
    rect(ctx, -96, -76, 192, 152, '#170f0c'); rect(ctx, -84, -64, 168, 128, '#1d2f38');
    poly2(ctx, [[-84, 34], [-30, -12], [6, 18], [44, -30], [84, 6], [84, 64], [-84, 64]], '#0c1820');
    disc(ctx, 34, -34, 10, 'rgba(190,206,196,0.4)');
    rect(ctx, -84, -64, 168, 128, 'rgba(160,190,196,0.06)');
    ctx.restore();
    /* cobweb, top-left corner */
    ctx.strokeStyle = 'rgba(150,180,188,0.14)'; ctx.lineWidth = 1.4;
    [[0, 0, 110, 60], [0, 0, 64, 96], [0, 0, 30, 120], [40, 22, 48, 70], [74, 40, 86, 92], [24, 52, 56, 40]].forEach(function (l) { ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.quadraticCurveTo((l[0] + l[2]) / 2 + 8, (l[1] + l[3]) / 2 - 4, l[2], l[3]); ctx.stroke(); });

    /* ---------- dresser ---------- */
    /* shadow behind */
    soft(ctx, 790, 760, 300, 70, [2, 5, 8], 0.6);
    poly2(ctx, [[520, 600], [1036, 596], [1018, 624], [540, 628]], lg(ctx, 0, 596, 0, 628, [[0, '#4a3529'], [1, '#33231b']]));
    poly2(ctx, [[540, 628], [1018, 624], [1016, 806], [550, 806]], lg(ctx, 0, 628, 0, 806, [[0, '#3c2a1f'], [0.5, '#2a1c15'], [1, '#160e0a']]));
    /* wood grain */
    for (let i = 0; i < 22; i++) {
      const x = 552 + sr() * 452; rect(ctx, x, 630 + sr() * 20, 2, 140 + sr() * 30, 'rgba(10,6,4,' + (0.16 + sr() * 0.14).toFixed(2) + ')');
    }
    /* drawers */
    [630, 688, 746].forEach(function (y) {
      poly2(ctx, [[560, y], [1000, y - 2], [996, y + 48], [564, y + 48]], '#241812');
      ctx.strokeStyle = 'rgba(96,68,48,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(560, y); ctx.lineTo(1000, y - 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(6,4,3,0.7)'; ctx.beginPath(); ctx.moveTo(564, y + 49); ctx.lineTo(996, y + 49); ctx.stroke();
      /* handle */
      ctx.fillStyle = '#0d0b0a'; rrect(ctx, 736, y + 18, 90, 11, 5); ctx.fill();
      ctx.strokeStyle = 'rgba(150,120,80,0.55)'; ctx.lineWidth = 2; rrect(ctx, 738, y + 19, 86, 9, 4); ctx.stroke();
    });
    /* base shadow + legs */
    rect(ctx, 550, 806, 14, 26, '#0d0806'); rect(ctx, 1002, 802, 14, 26, '#0d0806');
    soft(ctx, 790, 842, 250, 20, [2, 5, 8], 0.7);

    /* ---------- things on the dresser ---------- */
    /* lamp, dead */
    disc(ctx, 584, 596, 26, '#15181c'); ell(ctx, 584, 592, 26, 8, '#232a2e');
    rect(ctx, 581, 486, 6, 104, '#1c2226');
    poly2(ctx, [[548, 492], [622, 492], [606, 438], [564, 438]], lg(ctx, 0, 438, 0, 492, [[0, '#3a2c33'], [1, '#241a20']]));
    ctx.strokeStyle = 'rgba(140,190,204,0.28)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(564, 438); ctx.lineTo(548, 492); ctx.stroke();
    /* tape stack */
    [0, 1, 2].forEach(function (k) { rrect(ctx, 604, 574 - k * 9, 46, 9, 2); ctx.fillStyle = k % 2 ? '#151d22' : '#202b30'; ctx.fill(); rect(ctx, 612, 577 - k * 9, 18, 3, 'rgba(190,196,176,0.5)'); });
    /* rotary phone, left front */
    poly2(ctx, [[546, 600], [610, 600], [604, 576], [552, 576]], '#10171c');
    poly2(ctx, [[544, 574], [612, 574], [606, 562], [550, 562]], '#1a2429');
    ctx.strokeStyle = 'rgba(150,196,206,0.3)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(550, 562); ctx.lineTo(606, 562); ctx.stroke();
    disc(ctx, 578, 588, 8, '#0a1014'); disc(ctx, 578, 588, 4.6, '#243138');

    /* ---------- the television ---------- */
    /* body */
    rrect(ctx, 630, 386, 350, 212, 16); ctx.fillStyle = lg(ctx, 0, 386, 0, 598, [[0, '#43423e'], [0.4, '#2a2c2e'], [1, '#14181c']]); ctx.fill();
    ctx.strokeStyle = 'rgba(150,186,196,0.3)'; ctx.lineWidth = 2.5; rrect(ctx, 631, 387, 348, 210, 15); ctx.stroke();
    /* bezel */
    rrect(ctx, 652, 402, 306, 172, 22); ctx.fillStyle = '#080d10'; ctx.fill();
    ctx.strokeStyle = 'rgba(90,120,128,0.3)'; ctx.lineWidth = 2; rrect(ctx, 654, 404, 302, 168, 20); ctx.stroke();
    /* screen: static, ghost shape, handprint */
    ctx.save();
    rrect(ctx, 668, 416, 274, 144, 16); ctx.clip();
    ctx.fillStyle = rg(ctx, 805, 488, 16, 210, [[0, '#f8fefb'], [0.4, '#cdeef0'], [0.72, '#86ccd4'], [1, '#3a8c9c']]);
    ctx.fillRect(668, 416, 274, 144);
    /* ghost doorway reflected in the static */
    ctx.fillStyle = 'rgba(26,60,72,0.3)';
    ctx.beginPath(); ctx.moveTo(760, 560); ctx.lineTo(760, 486); ctx.quadraticCurveTo(766, 452, 798, 450); ctx.quadraticCurveTo(830, 452, 836, 486); ctx.lineTo(836, 560); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(240,252,250,0.3)'; ctx.fillRect(764, 512, 8, 48);
    const tfr = rng(91);
    /* rolling bands */
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(668, 448 + tfr() * 10, 274, 20);
    ctx.fillStyle = 'rgba(10,34,44,0.26)'; ctx.fillRect(668, 496 + tfr() * 12, 274, 13);
    /* scanlines + noise */
    for (let y = 416; y < 560; y += 3.4) {
      ctx.fillStyle = 'rgba(8,26,34,' + (0.05 + tfr() * 0.14).toFixed(3) + ')'; ctx.fillRect(668, y, 274, 1.5);
      if (tfr() < 0.42) { ctx.fillStyle = 'rgba(255,255,255,' + (0.25 + tfr() * 0.5).toFixed(2) + ')'; ctx.fillRect(668 + tfr() * 230, y, 12 + tfr() * 70, 1.1); }
    }
    for (let i = 0; i < 340; i++) {
      ctx.fillStyle = tfr() < 0.5 ? 'rgba(255,255,255,' + (0.16 + tfr() * 0.5).toFixed(2) + ')' : 'rgba(10,40,50,' + (0.16 + tfr() * 0.4).toFixed(2) + ')';
      ctx.fillRect(668 + tfr() * 272, 416 + tfr() * 142, 1 + tfr() * 3, 1.1);
    }
    /* faint handprint pressed from the inside */
    ctx.fillStyle = 'rgba(18,52,64,0.34)';
    ell(ctx, 866, 512, 19, 21, ctx.fillStyle, -0.08);
    ell(ctx, 840, 486, 5.2, 15, ctx.fillStyle, -0.4);
    ell(ctx, 853, 476, 5.4, 17, ctx.fillStyle, -0.18);
    ell(ctx, 867, 471, 5.4, 18, ctx.fillStyle, -0.02);
    ell(ctx, 881, 475, 5.2, 16, ctx.fillStyle, 0.16);
    ell(ctx, 892, 502, 5.4, 13, ctx.fillStyle, 0.86);
    /* glass sheen */
    poly2(ctx, [[690, 416], [742, 416], [686, 560], [650, 560]], 'rgba(255,255,255,0.07)');
    ctx.restore();
    rrect(ctx, 668, 416, 274, 144, 16); ctx.strokeStyle = 'rgba(226,246,248,0.5)'; ctx.lineWidth = 2; ctx.stroke();
    /* speaker strip + LED */
    rect(ctx, 668, 578, 190, 14, '#0c1216');
    for (let x = 676; x < 852; x += 7) rect(ctx, x, 581, 3, 8, 'rgba(70,90,96,0.6)');
    glow(ctx, 944, 585, 14, [255, 90, 70], 0.7); disc(ctx, 944, 585, 2.6, '#ffb4a4');
    /* knobs */
    disc(ctx, 918, 585, 5, '#0d1317'); disc(ctx, 932, 585, 5, '#0d1317');
    /* rabbit ears */
    ctx.strokeStyle = '#59666c'; ctx.lineCap = 'round'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(800, 386); ctx.lineTo(694, 262); ctx.moveTo(800, 386); ctx.lineTo(916, 244); ctx.stroke();
    disc(ctx, 800, 386, 9, '#1a2226');
    ctx.strokeStyle = 'rgba(170,214,226,0.5)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(798, 382); ctx.lineTo(694, 262); ctx.stroke();
    disc(ctx, 694, 262, 5, '#7fa0a8'); disc(ctx, 916, 244, 5, '#7fa0a8');

    /* ---------- TV light: halo, shafts, pools ---------- */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    soft(ctx, 805, 488, 560, 470, [104, 186, 206], 0.34);
    soft(ctx, 805, 488, 250, 200, [190, 230, 236], 0.34);
    ctx.fillStyle = lg(ctx, 0, 416, 0, 1000, [[0, 'rgba(150,214,226,0.2)'], [0.55, 'rgba(140,204,218,0.08)'], [1, 'rgba(140,204,218,0)']]);
    poly2(ctx, [[668, 416], [942, 416], [1220, 1000], [318, 1000]], ctx.fillStyle);
    soft(ctx, 730, 896, 370, 74, [128, 198, 216], 0.3);
    soft(ctx, 800, 608, 230, 22, [140, 206, 222], 0.34);
    ctx.restore();
    /* sharp light band on dresser front + floor */
    poly2(ctx, [[560, 630], [1000, 628], [996, 680], [564, 680]], lg(ctx, 0, 630, 0, 680, [[0, 'rgba(130,196,214,0.2)'], [1, 'rgba(130,196,214,0)']]));

    /* ---------- bed, right foreground ---------- */
    poly2(ctx, [[1104, 1020], [1120, 868], [1210, 790], [1390, 758], [1640, 730], [1640, 1020]],
      lg(ctx, 1300, 760, 1400, 1020, [[0, '#2c3d4c'], [0.35, '#33283a'], [0.75, '#1d1626'], [1, '#110e18']]));
    /* blanket folds catching TV blue */
    ctx.strokeStyle = 'rgba(140,190,206,0.34)'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    [[1120, 868, 1226, 800, 1340, 786], [1180, 900, 1300, 842, 1470, 828], [1120, 950, 1250, 906, 1420, 900]].forEach(function (f) {
      ctx.beginPath(); ctx.moveTo(f[0], f[1]); ctx.quadraticCurveTo(f[2], f[3], f[4], f[5]); ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(8,10,18,0.5)'; ctx.lineWidth = 5;
    [[1160, 1020, 1260, 890, 1470, 850], [1290, 1020, 1380, 930, 1620, 900]].forEach(function (f) {
      ctx.beginPath(); ctx.moveTo(f[0], f[1]); ctx.quadraticCurveTo(f[2], f[3], f[4], f[5]); ctx.stroke();
    });
    /* zigzag spread pattern */
    ctx.strokeStyle = 'rgba(160,120,150,0.2)'; ctx.lineWidth = 3;
    for (let x = 1220; x < 1620; x += 54) { ctx.beginPath(); ctx.moveTo(x, 830); ctx.lineTo(x + 27, 862); ctx.lineTo(x, 894); ctx.stroke(); }
    /* pillow */
    ctx.save(); ctx.translate(1440, 760); ctx.rotate(-0.16);
    rrect(ctx, -110, -46, 220, 92, 34); ctx.fillStyle = lg(ctx, 0, -46, 0, 46, [[0, '#7d8c98'], [0.4, '#4d5464'], [1, '#2a2636']]); ctx.fill();
    ctx.strokeStyle = 'rgba(190,222,232,0.48)'; ctx.lineWidth = 3; rrect(ctx, -110, -46, 220, 92, 34); ctx.stroke();
    ctx.restore();
    /* light edge where bed meets dark floor */
    soft(ctx, 1150, 900, 130, 110, [110, 170, 190], 0.16);

    /* ---------- cables + power strip ---------- */
    ctx.strokeStyle = '#05090d'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(980, 590); ctx.quadraticCurveTo(1034, 620, 1012, 700); ctx.quadraticCurveTo(994, 760, 900, 790); ctx.quadraticCurveTo(760, 836, 640, 846); ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(640, 846); ctx.quadraticCurveTo(560, 858, 520, 836); ctx.stroke();
    /* power strip */
    rrect(ctx, 470, 832, 84, 22, 5); ctx.fillStyle = '#161e22'; ctx.fill();
    ctx.strokeStyle = 'rgba(140,190,204,0.32)'; ctx.lineWidth = 1.6; rrect(ctx, 470, 832, 84, 22, 5); ctx.stroke();
    glow(ctx, 486, 843, 14, [255, 90, 70], 0.75); disc(ctx, 486, 843, 2.4, '#ffc0b2');
    /* cord running up toward wall socket */
    ctx.strokeStyle = '#05090d'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(552, 842); ctx.quadraticCurveTo(720, 870, 980, 830); ctx.stroke();

    /* ---------- foreground + grade ---------- */
    ctx.fillStyle = lg(ctx, 0, 0, 0, 150, [[0, 'rgba(3,7,11,0.6)'], [1, 'rgba(3,7,11,0)']]);
    ctx.fillRect(0, 0, W, 150);
    ctx.fillStyle = lg(ctx, 0, H - 190, 0, H, [[0, 'rgba(3,7,11,0)'], [1, 'rgba(3,7,11,0.72)']]);
    ctx.fillRect(0, H - 190, W, 190);
    grain(ctx, 0.56);
    vignette(ctx, 0.62, 0.42);
  }

  /* ================================== CTA ================================== */
  /* Blue hour on the roof: skyline, string lights, four silhouettes and a camera on sticks. */
  function cta(ctx) {
    ctx.fillStyle = lg(ctx, 0, 0, 0, 820, [[0, '#040a1a'], [0.24, '#091832'], [0.48, '#132e50'], [0.68, '#274b70'], [0.82, '#5d667c'], [0.9, '#b0715e'], [0.96, '#e0965f'], [1, '#c98058']]);
    ctx.fillRect(0, 0, W, H);
    stars(ctx, 95, 330, 45, 0.62);
    const cr = rng(57);
    for (let i = 0; i < 16; i++) {
      const y = 130 + cr() * 430, x = cr() * W, rx = 180 + cr() * 360, ry = 7 + cr() * 16;
      soft(ctx, x, y, rx, ry, [16, 32, 58], 0.5);
      if (y > 330) soft(ctx, x, y + ry * 0.8, rx * 0.82, ry * 0.55, [244, 150, 100], 0.24);
    }
    soft(ctx, 1200, 610, 720, 170, [255, 150, 96], 0.36);
    soft(ctx, 300, 610, 520, 140, [120, 140, 180], 0.2);

    /* ---------- skyline, far layer ---------- */
    const r2 = rng(101);
    for (let x = -30; x < W + 30;) {
      const w = 30 + r2() * 76, h = 34 + r2() * 128;
      rect(ctx, x, 652 - h, w, h + 20, 'rgba(38,66,94,0.82)');
      if (r2() < 0.22) rect(ctx, x + w * 0.42, 652 - h - 18, 3, 18, 'rgba(38,66,94,0.82)');
      x += w + r2() * 10;
    }
    /* haze between layers */
    ctx.fillStyle = lg(ctx, 0, 470, 0, 700, [[0, 'rgba(190,120,100,0)'], [0.6, 'rgba(170,110,100,0.18)'], [1, 'rgba(40,62,92,0.05)']]);
    ctx.fillRect(0, 470, W, 230);

    /* ---------- skyline, mid layer with windows ---------- */
    const r3 = rng(202);
    const towers = [];
    for (let x = -40; x < W + 40;) {
      const w = 54 + r3() * 110, h = 100 + r3() * 210;
      towers.push([x, w, h]);
      x += w + 4 + r3() * 22;
    }
    towers.forEach(function (t) {
      const x = t[0], w = t[1], h = t[2], top = 742 - h;
      rect(ctx, x, top, w, h + 20, lg(ctx, 0, top, 0, 760, [[0, '#132d46'], [1, '#0b1e32']]));
      /* roof lip */
      rect(ctx, x + w * 0.3, top - 6, w * 0.4, 7, '#0f253b');
      /* windows */
      const cols = Math.floor(w / 15), rows = Math.floor(h / 19);
      for (let c = 0; c < cols; c++) {
        for (let rw = 0; rw < rows; rw++) {
          const p = r3();
          if (p < 0.2) {
            const col = p < 0.05 ? 'rgba(150,212,232,0.6)' : (p < 0.15 ? 'rgba(255,200,130,0.72)' : 'rgba(255,176,110,0.45)');
            rect(ctx, x + 6 + c * 15, top + 10 + rw * 19, 6, 9, col);
          }
        }
      }
      /* antennas on some roofs */
      if (r3() < 0.34) {
        const ax = x + w * (0.3 + r3() * 0.4);
        rect(ctx, ax, top - 34, 3, 34, '#0e2338');
        disc(ctx, ax + 1.5, top - 35, 2.4, '#ff6a5a'); glow(ctx, ax + 1.5, top - 35, 16, [255, 90, 80], 0.55);
      }
    });
    /* broadcast tower, right of centre */
    (function () {
      const tx = 1188, base = 742, top = 336;
      ctx.strokeStyle = '#0e2237'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tx - 16, base); ctx.lineTo(tx, top); ctx.lineTo(tx + 16, base); ctx.stroke();
      ctx.lineWidth = 2.4;
      for (let k = 0; k < 7; k++) {
        const y = base - 40 - k * 52, w = 12 - k * 1.2;
        ctx.beginPath(); ctx.moveTo(tx - w, y); ctx.lineTo(tx + w, y - 26); ctx.moveTo(tx + w, y); ctx.lineTo(tx - w, y - 26); ctx.stroke();
      }
      rect(ctx, tx - 1.5, top - 46, 3, 48, '#0e2237');
      disc(ctx, tx, top - 48, 3, '#ff6a5a'); glow(ctx, tx, top - 48, 24, [255, 90, 80], 0.6);
    })();
    /* construction crane, left */
    (function () {
      ctx.strokeStyle = '#0c2035'; ctx.lineCap = 'butt';
      ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(330, 700); ctx.lineTo(330, 386); ctx.stroke();
      ctx.lineWidth = 2.4;
      for (let y = 392; y < 700; y += 22) { ctx.beginPath(); ctx.moveTo(326, y); ctx.lineTo(334, y + 11); ctx.lineTo(326, y + 11); ctx.lineTo(334, y); ctx.stroke(); }
      ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(230, 392); ctx.lineTo(520, 392); ctx.stroke();
      ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(330, 356); ctx.lineTo(520, 392); ctx.moveTo(330, 356); ctx.lineTo(250, 392); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(330, 386); ctx.lineTo(330, 356); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(470, 394); ctx.lineTo(470, 500); ctx.stroke();
      rect(ctx, 462, 500, 16, 10, '#0c2035');
    })();
    /* water tower on a right-hand roof */
    wtower(ctx, 1462, 686, 92, 156, '#0e2237');
    rect(ctx, 1340, 686, 150, 74, '#0c1e33');

    /* ---------- our roof ---------- */
    /* parapet coping + face */
    poly2(ctx, [[-20, 782], [W + 20, 754], [W + 20, 774], [-20, 802]], '#1d3a58');
    ctx.strokeStyle = 'rgba(255,176,116,0.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-20, 782); ctx.lineTo(W + 20, 754); ctx.stroke();
    poly2(ctx, [[-20, 802], [W + 20, 774], [W + 20, 808], [-20, 836]], lg(ctx, 0, 780, 0, 836, [[0, '#0d1d31'], [1, '#081524']]));
    ctx.strokeStyle = 'rgba(6,12,22,0.6)'; ctx.lineWidth = 2;
    for (let x = 40; x < W; x += 96) { const t = x / W; ctx.beginPath(); ctx.moveTo(x, 800 - t * 26); ctx.lineTo(x, 834 - t * 26); ctx.stroke(); }
    /* roof surface */
    poly2(ctx, [[-20, 808], [W + 20, 780], [W + 20, H + 10], [-20, H + 10]], lg(ctx, 0, 790, 0, H, [[0, '#12283f'], [0.3, '#0c1c2f'], [0.7, '#07121f'], [1, '#040b13']]));
    /* tar seams + gravel strip at the wall */
    ctx.strokeStyle = 'rgba(4,10,18,0.45)'; ctx.lineWidth = 2;
    for (let k = 0; k < 5; k++) { const y = 838 + k * 38; ctx.beginPath(); ctx.moveTo(0, y + 10); ctx.lineTo(W, y - 22); ctx.stroke(); }
    soft(ctx, 300, 824, 360, 16, [8, 16, 28], 0.5);
    /* puddles catching dusk */
    [[350, 938, 150, 24], [1240, 956, 170, 26], [900, 902, 90, 12]].forEach(function (p) {
      ell(ctx, p[0], p[1], p[2], p[3], 'rgba(8,18,30,0.72)');
      soft(ctx, p[0] - 20, p[1] - p[3] * 0.25, p[2] * 0.7, p[3] * 0.5, [150, 140, 150], 0.26);
      soft(ctx, p[0] + 26, p[1] - p[3] * 0.1, p[2] * 0.4, p[3] * 0.34, [230, 150, 110], 0.2);
    });
    /* rooftop plant: vents left, AC unit right, antenna */
    rect(ctx, 78, 768, 14, 62, '#06101c'); rect(ctx, 104, 782, 10, 48, '#06101c'); ell(ctx, 85, 768, 14, 5, '#0b1a2c'); ell(ctx, 109, 782, 10, 4, '#0b1a2c');
    rect(ctx, 130, 776, 8, 52, '#06101c');
    poly2(ctx, [[1316, 748], [1480, 738], [1486, 812], [1322, 820]], '#07121f');
    poly2(ctx, [[1312, 742], [1484, 732], [1480, 742], [1316, 752]], '#12253b');
    ctx.strokeStyle = 'rgba(8,18,30,0.9)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(1400, 778, 24, 0, TAU); ctx.stroke();
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(1400 - Math.cos(a) * 22, 778 - Math.sin(a) * 22); ctx.lineTo(1400 + Math.cos(a) * 22, 778 + Math.sin(a) * 22); ctx.stroke(); }
    rect(ctx, 1548, 340, 4, 440, '#050e19');
    ctx.strokeStyle = 'rgba(5,14,25,0.9)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(1550, 350); ctx.lineTo(1614, 420); ctx.moveTo(1550, 356); ctx.lineTo(1490, 430); ctx.stroke();

    /* ---------- string lights ---------- */
    (function () {
      const a = [-30, 300], ctrl = [560, 430], b = [1240, 140];
      ctx.strokeStyle = 'rgba(5,11,20,0.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(ctrl[0], ctrl[1], b[0], b[1]); ctx.stroke();
      rect(ctx, 1236, 140, 8, 640, '#040b15');
      for (let k = 1; k < 18; k++) {
        const t = k / 18, u = 1 - t;
        const x = u * u * a[0] + 2 * u * t * ctrl[0] + t * t * b[0];
        const y = u * u * a[1] + 2 * u * t * ctrl[1] + t * t * b[1];
        ctx.strokeStyle = 'rgba(5,11,20,0.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 9); ctx.stroke();
        const rr = 26 + (k % 3) * 8;
        glow(ctx, x, y + 14, rr, [255, 186, 110], 0.66);
        glow(ctx, x, y + 14, rr * 0.34, [255, 234, 196], 0.9);
        disc(ctx, x, y + 14, 4.2, '#ffe9c4');
      }
    })();

    /* ---------- crew ---------- */
    const sil = '#040b15', rim = 'rgba(150,190,216,0.5)', warm = 'rgba(255,190,130,0.4)';
    function limb(pts, lw, col) {
      ctx.strokeStyle = col || sil; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    }
    /* 1. standing, left */
    (function () {
      const x = 508, fy = 890;
      disc(ctx, x, 646, 18, sil);                       /* head */
      disc(ctx, x + 3, 638, 19, sil);                   /* beanie/hair mass */
      rrect(ctx, x - 33, 668, 66, 118, 17); ctx.fillStyle = sil; ctx.fill();   /* jacket */
      disc(ctx, x - 18, 676, 22, sil); disc(ctx, x + 18, 676, 22, sil);         /* shoulders */
      limb([[x - 30, 690], [x - 42, 742], [x - 36, 790]], 20);   /* arm in pocket */
      limb([[x + 30, 690], [x + 44, 742], [x + 32, 788]], 20);
      limb([[x - 15, 780], [x - 20, 836], [x - 30, fy - 4]], 25);
      limb([[x + 13, 780], [x + 18, 836], [x + 28, fy - 4]], 25);
      ell(ctx, x - 38, fy, 19, 8, sil, -0.1); ell(ctx, x + 36, fy, 19, 8, sil, 0.06);
      ctx.strokeStyle = rim; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(x, 646, 18, Math.PI * 0.95, Math.PI * 1.55); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 34, 678); ctx.lineTo(x - 36, 772); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 24, 790); ctx.lineTo(x - 30, fy - 8); ctx.stroke();
    })();
    /* 2. camera operator, kneeling (behind the tripod) */
    (function () {
      const x = 690;
      limb([[x - 8, 812], [x - 46, 862], [x - 4, 882]], 26);          /* rear leg, knee on tar */
      limb([[x + 2, 810], [x + 48, 838], [x + 56, 882]], 26);         /* front leg */
      ell(ctx, x - 14, 886, 22, 8, sil); ell(ctx, x + 60, 886, 21, 8, sil, 0.06);
      ctx.save(); ctx.translate(x - 6, 772); ctx.rotate(0.42);
      rrect(ctx, -30, -72, 60, 128, 18); ctx.fillStyle = sil; ctx.fill();          /* leaning torso */
      ctx.restore();
      ell(ctx, x - 32, 762, 24, 34, sil, 0.3);                         /* backpack */
      disc(ctx, x + 36, 698, 18, sil);                                  /* head */
      poly2(ctx, [[x + 26, 682], [x + 60, 686], [x + 58, 696], [x + 24, 692]], sil);  /* cap brim */
      limb([[x + 36, 716], [x + 62, 724], [x + 82, 668]], 19);          /* arm to camera */
      limb([[x + 20, 726], [x + 46, 744], [x + 72, 704]], 19);
      ctx.strokeStyle = rim; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(x + 36, 698, 18, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 34, 706); ctx.lineTo(x - 48, 760); ctx.stroke();
    })();
    /* 3. tripod + camera */
    (function () {
      const hx = 756, hy = 640;
      limb([[hx, hy + 6], [hx - 46, 890]], 7.5); limb([[hx, hy + 6], [hx + 6, 892]], 7.5); limb([[hx, hy + 6], [hx + 52, 888]], 7.5);
      ctx.strokeStyle = rim; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx - 2, hy + 14); ctx.lineTo(hx - 46, 886); ctx.stroke();
      limb([[hx - 20, 760], [hx + 24, 762]], 4); limb([[hx - 6, 824], [hx + 36, 826]], 4);
      rrect(ctx, hx - 16, hy - 8, 32, 14, 3); ctx.fillStyle = '#060d18'; ctx.fill();
      /* camera body + lens + monitor */
      rrect(ctx, hx - 20, hy - 44, 64, 40, 6); ctx.fillStyle = '#050b15'; ctx.fill();
      ctx.strokeStyle = 'rgba(150,190,216,0.5)'; ctx.lineWidth = 2; rrect(ctx, hx - 20, hy - 44, 64, 40, 6); ctx.stroke();
      rrect(ctx, hx + 44, hy - 36, 30, 22, 4); ctx.fillStyle = '#050b15'; ctx.fill();     /* lens */
      poly2(ctx, [[hx + 72, hy - 40], [hx + 88, hy - 46], [hx + 88, hy - 4], [hx + 72, hy - 10]], '#050b15');   /* hood */
      rrect(ctx, hx - 36, hy - 34, 18, 13, 2); ctx.fillStyle = '#8fe2ee'; ctx.fill();      /* flipped monitor */
      glow(ctx, hx - 27, hy - 27, 26, [130, 214, 236], 0.6);
      rrect(ctx, hx - 8, hy - 52, 26, 8, 3); ctx.fillStyle = '#050b15'; ctx.fill();        /* top handle */
      disc(ctx, hx + 36, hy - 40, 3, '#ff6c5c'); glow(ctx, hx + 36, hy - 40, 16, [255, 90, 80], 0.7);
      /* dangling cable */
      ctx.strokeStyle = '#050b15'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hx + 10, hy); ctx.quadraticCurveTo(hx + 34, hy + 70, hx + 6, 886); ctx.stroke();
    })();
    /* 4. standing, pointing right */
    (function () {
      const x = 880, fy = 888;
      disc(ctx, x, 652, 17, sil); disc(ctx, x + 4, 644, 18, sil);
      disc(ctx, x + 16, 630, 9, sil);                                  /* hair bun */
      rrect(ctx, x - 31, 670, 62, 110, 16); ctx.fillStyle = sil; ctx.fill();
      disc(ctx, x - 17, 678, 21, sil); disc(ctx, x + 17, 678, 21, sil);
      limb([[x - 28, 690], [x - 42, 738], [x - 36, 778]], 19);
      limb([[x + 24, 690], [x + 62, 676], [x + 98, 656]], 19);        /* arm pointing */
      disc(ctx, x + 102, 654, 8, sil);
      limb([[x - 14, 776], [x - 24, 830], [x - 34, fy - 4]], 24);
      limb([[x + 13, 776], [x + 22, 830], [x + 34, fy - 4]], 24);
      ell(ctx, x - 42, fy, 19, 8, sil, -0.08); ell(ctx, x + 42, fy, 19, 8, sil, 0.08);
      /* camera slung at the hip */
      ctx.strokeStyle = sil; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x - 22, 678); ctx.lineTo(x + 16, 756); ctx.moveTo(x + 22, 678); ctx.lineTo(x - 8, 758); ctx.stroke();
      rrect(ctx, x - 18, 748, 34, 24, 5); ctx.fillStyle = sil; ctx.fill();
      disc(ctx, x + 2, 760, 8, '#0b1a2a');
      ctx.strokeStyle = rim; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(x, 652, 17, Math.PI * 0.95, Math.PI * 1.55); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 32, 682); ctx.lineTo(x - 36, 764); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 40, 684); ctx.lineTo(x + 74, 668); ctx.stroke();
    })();
    /* 5. sitting on the parapet, legs over the roof side */
    (function () {
      const hx = 1066, top = 768;
      limb([[hx + 4, top + 2], [hx - 10, 700]], 40);                    /* torso, leaning forward */
      ell(ctx, hx + 2, top - 6, 26, 20, sil);                          /* hips on coping */
      disc(ctx, hx - 16, 672, 17, sil);                                 /* head */
      disc(ctx, hx - 24, 662, 16, sil);                                 /* hair */
      limb([[hx - 18, 696], [hx - 34, 744], [hx - 42, 792]], 18);       /* arm resting */
      limb([[hx + 4, 700], [hx + 34, 740], [hx + 32, 772]], 18);        /* arm braced behind */
      limb([[hx - 8, 772], [hx - 36, 810], [hx - 44, 878]], 23);        /* legs dangling */
      limb([[hx + 10, 772], [hx + 22, 812], [hx + 26, 876]], 23);
      ell(ctx, hx - 52, 882, 19, 8, sil, -0.12); ell(ctx, hx + 30, 880, 19, 8, sil, 0.1);
      ctx.strokeStyle = warm; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(hx - 16, 672, 17, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx - 10, 682); ctx.lineTo(hx - 22, 748); ctx.stroke();
    })();

    /* foreground floor shadow blobs under each figure */
    soft(ctx, 506, 892, 76, 12, [2, 6, 12], 0.6);
    soft(ctx, 690, 890, 110, 14, [2, 6, 12], 0.6);
    soft(ctx, 760, 894, 70, 10, [2, 6, 12], 0.5);
    soft(ctx, 878, 892, 74, 12, [2, 6, 12], 0.6);

    /* ---------- finish ---------- */
    ctx.fillStyle = lg(ctx, 0, 0, 0, 140, [[0, 'rgba(3,7,16,0.48)'], [1, 'rgba(3,7,16,0)']]);
    ctx.fillRect(0, 0, W, 140);
    ctx.fillStyle = lg(ctx, 0, H - 170, 0, H, [[0, 'rgba(3,7,16,0)'], [1, 'rgba(3,7,16,0.74)']]);
    ctx.fillRect(0, H - 170, W, 170);
    grain(ctx, 0.54);
    vignette(ctx, 0.58, 0.46);
  }

  /* ====================== PASS 6 — LIGHT + PHOTO FINISH ==================== */
  /* Light overlay: one shaped leak per corner, drifting dust in the light path, ground haze. */
  const LIGHT_FX = {
    hero: { leakC: [96, 180, 150], lx: 1.04, ly: 0.02, lr: 720, leakA: 0.1, leak2C: [190, 70, 54], l2x: 0.02, l2y: 0.96, l2r: 520, leak2A: 0.1, dust: 54, dustC: [220, 232, 214], db: [0.04, 0.1, 0.92, 0.72], hazeC: [70, 110, 100], hazeA: 0.08, seed: 41 },
    waterpark: { leakC: [210, 100, 60], lx: 0.2, ly: 0.46, lr: 560, leakA: 0.14, leak2C: [90, 170, 150], l2x: 0.92, l2y: 0.1, l2r: 580, leak2A: 0.1, dust: 48, dustC: [236, 220, 190], db: [0.04, 0.18, 0.92, 0.5], hazeC: [110, 128, 112], hazeA: 0.1, seed: 43 },
    mall: { leakC: [92, 180, 176], lx: 0.46, ly: -0.06, lr: 660, leakA: 0.1, leak2C: [86, 74, 140], l2x: 1.02, l2y: 0.92, l2r: 600, leak2A: 0.08, dust: 64, dustC: [196, 220, 214], db: [0.22, 0.08, 0.62, 0.62], hazeC: [30, 52, 66], hazeA: 0.1, seed: 47 },
    hospital: { leakC: [90, 210, 164], lx: 0.84, ly: 0.2, lr: 620, leakA: 0.1, leak2C: [220, 150, 80], l2x: 0.12, l2y: 0.94, l2r: 520, leak2A: 0.12, dust: 50, dustC: [210, 240, 216], db: [0.1, 0.12, 0.8, 0.68], hazeC: [36, 78, 70], hazeA: 0.1, seed: 53 },
    subway: { leakC: [70, 130, 164], lx: 0.04, ly: 0.08, lr: 680, leakA: 0.1, leak2C: [220, 92, 50], l2x: 0.98, l2y: 0.72, l2r: 520, leak2A: 0.14, dust: 46, dustC: [190, 214, 226], db: [0.06, 0.2, 0.88, 0.6], hazeC: [28, 46, 66], hazeA: 0.1, seed: 59 },
    motel: { leakC: [110, 96, 170], lx: 0.94, ly: 0.02, lr: 660, leakA: 0.1, leak2C: [220, 110, 70], l2x: 0.06, l2y: 0.86, l2r: 520, leak2A: 0.14, dust: 44, dustC: [230, 210, 206], db: [0.08, 0.2, 0.84, 0.62], hazeC: [50, 52, 96], hazeA: 0.1, seed: 61 },
    quarry: { leakC: [110, 160, 190], lx: 0.3, ly: -0.04, lr: 700, leakA: 0.1, leak2C: [210, 140, 80], l2x: 0.96, l2y: 0.9, l2r: 520, leak2A: 0.1, dust: 70, dustC: [228, 226, 206], db: [0.08, 0.14, 0.86, 0.7], hazeC: [120, 122, 112], hazeA: 0.12, seed: 67 },
    room13: { leakC: [80, 190, 160], lx: 0.06, ly: 0.04, lr: 600, leakA: 0.1, leak2C: [190, 60, 60], l2x: 0.96, l2y: 0.94, l2r: 520, leak2A: 0.12, dust: 40, dustC: [200, 232, 214], db: [0.14, 0.16, 0.72, 0.66], hazeC: [22, 58, 58], hazeA: 0.1, seed: 71 },
    cta: { leakC: [104, 118, 170], lx: 0.96, ly: 0.04, lr: 680, leakA: 0.1, leak2C: [200, 100, 70], l2x: 0.04, l2y: 0.92, l2r: 520, leak2A: 0.12, dust: 46, dustC: [208, 216, 226], db: [0.08, 0.14, 0.86, 0.62], hazeC: [56, 62, 100], hazeA: 0.09, seed: 73 }
  };
  function sceneLights(ctx, name) {
    const f = LIGHT_FX[name] || LIGHT_FX.hero;
    ctx.save();
    if (f.leakC) glow(ctx, f.lx * W, f.ly * H, f.lr, f.leakC, f.leakA);
    if (f.leak2C) glow(ctx, f.l2x * W, f.l2y * H, f.l2r, f.leak2C, f.leak2A);
    const dr = rng(f.seed || 41);
    for (let i = 0; i < f.dust; i++) {
      const x = (f.db[0] + dr() * f.db[2]) * W, y = (f.db[1] + dr() * f.db[3]) * H, m = dr();
      if (m > 0.88) { glow(ctx, x, y, 12 + m * 18, f.dustC, 0.15); disc(ctx, x, y, 1.1 + m, rgba(255, 242, 224, 0.55)); }
      else soft(ctx, x, y, 2 + m * 6, 2 + m * 6, f.dustC, 0.08 + m * 0.16);
    }
    ctx.restore();
    if (f.hazeA) {
      ctx.save();
      ctx.fillStyle = lg(ctx, 0, H * 0.62, 0, H, [[0, rgb(f.hazeC, 0)], [0.72, rgb(f.hazeC, f.hazeA)], [1, rgb(f.hazeC, f.hazeA * 0.4)]]);
      ctx.fillRect(0, H * 0.62, W, H * 0.38);
      ctx.restore();
    }
  }
  /* Photo finish: highlight bloom (two radii) + warm halation bleed on the brightest pixels. */
  const PHOTO = {
    hero: { bloom: 0.2, gain: 1.1, wide: 0.16, hal: 0.34, th: 178 },
    waterpark: { bloom: 0.18, gain: 1.08, wide: 0.14, hal: 0.32, th: 176 },
    mall: { bloom: 0.18, gain: 1.1, wide: 0.13, hal: 0.32, th: 172 },
    hospital: { bloom: 0.18, gain: 1.1, wide: 0.14, hal: 0.28, th: 182 },
    subway: { bloom: 0.2, gain: 1.12, wide: 0.16, hal: 0.34, th: 172 },
    motel: { bloom: 0.22, gain: 1.14, wide: 0.18, hal: 0.38, th: 168 },
    quarry: { bloom: 0.18, gain: 1.1, wide: 0.14, hal: 0.3, th: 180 },
    room13: { bloom: 0.2, gain: 1.12, wide: 0.16, hal: 0.34, th: 172 },
    cta: { bloom: 0.22, gain: 1.14, wide: 0.18, hal: 0.36, th: 170 }
  };
  let _p1 = null, _p2 = null, _p3 = null;
  function _pcv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function photoFinish(ctx, name) {
    const p = PHOTO[name] || PHOTO.hero;
    const src = ctx.canvas;
    if (!_p1) { _p1 = _pcv(W >> 2, H >> 2); _p2 = _pcv(W >> 3, H >> 3); _p3 = _pcv(W >> 3, H >> 3); }
    const b1 = _p1.getContext('2d'), b2 = _p2.getContext('2d'), hc = _p3.getContext('2d');
    const w1 = _p1.width, h1 = _p1.height, w2 = _p2.width, h2 = _p2.height;
    b1.setTransform(1, 0, 0, 1, 0, 0); b1.globalCompositeOperation = 'source-over'; b1.globalAlpha = 1;
    b1.clearRect(0, 0, w1, h1);
    b1.filter = 'brightness(' + p.gain + ') saturate(1.2) blur(1.6px)';
    b1.drawImage(src, 0, 0, w1, h1);
    b1.filter = 'none';
    b2.setTransform(1, 0, 0, 1, 0, 0); b2.globalCompositeOperation = 'source-over'; b2.globalAlpha = 1;
    b2.clearRect(0, 0, w2, h2);
    b2.filter = 'brightness(' + (p.gain + 0.25) + ') blur(2.2px)';
    b2.drawImage(_p1, 0, 0, w2, h2);
    b2.filter = 'none';
    /* halation map: only pixels above threshold survive, recoloured to warm emulsion bleed */
    hc.setTransform(1, 0, 0, 1, 0, 0); hc.clearRect(0, 0, w2, h2);
    hc.drawImage(_p1, 0, 0, w2, h2);
    try {
      const id = hc.getImageData(0, 0, w2, h2), d = id.data, th = p.th || 170;
      for (let i = 0; i < d.length; i += 4) {
        const l = d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722;
        const a = clamp((l - th) * 3.1, 0, 255);
        d[i] = 255; d[i + 1] = 106; d[i + 2] = 52; d[i + 3] = a;
      }
      hc.putImageData(id, 0, 0);
    } catch (e) {}
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'screen';
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = p.bloom; ctx.drawImage(_p1, 0, 0, W, H);
    ctx.globalAlpha = p.wide; ctx.drawImage(_p2, 0, 0, W, H);
    ctx.globalAlpha = p.hal; ctx.drawImage(_p3, 0, 0, W, H);
    ctx.restore();
  }

  /* ================================ EXPORT API ============================= */
  const painters = { hero: hero, waterpark: waterpark, mall: mall, hospital: hospital, subway: subway, motel: motel, quarry: quarry, room13: room13, cta: cta };
  const cache = {};
  let _cv = null;
  let _out = null;
  /* paint at 1600x1000, ship at 0.75 scale (1200x750): same framing, ~44% fewer
     decoded pixels held per unique still, and webp keeps the payload small */
  const OUT_S = 0.75;
  function encodeStill() {
    const ow = Math.round(W * OUT_S), oh = Math.round(H * OUT_S);
    if (!_out) { _out = document.createElement('canvas'); _out.width = ow; _out.height = oh; }
    const o = _out.getContext('2d');
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.globalAlpha = 1; o.globalCompositeOperation = 'source-over'; o.filter = 'none';
    o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high';
    o.clearRect(0, 0, ow, oh);
    o.drawImage(_cv, 0, 0, W, H, 0, 0, ow, oh);
    let u = '';
    try { u = _out.toDataURL('image/webp', 0.8); } catch (e) {}
    if (!u || u.indexOf('data:image/webp') !== 0) {
      try { u = _out.toDataURL('image/jpeg', 0.84); } catch (e2) { u = ''; }
    }
    return u;
  }
  function get(name) {
    if (cache[name]) return cache[name];
    const fn = painters[name] || painters.hero;
    if (!_cv) { _cv = document.createElement('canvas'); _cv.width = W; _cv.height = H; }
    const ctx = _cv.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
    ctx.clearRect(0, 0, W, H);
    try {
      fn(ctx);
      try { sceneLights(ctx, name); } catch (e4) {}
      try { photoFinish(ctx, name); } catch (e5) {}
      try { filmGrade(ctx, name); } catch (e3) {}
    } catch (e) {
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.fillStyle = '#0b141b'; ctx.fillRect(0, 0, W, H);
      if (window.console && console.error) console.error('scene failed: ' + name, e);
    }
    const url = encodeStill();
    cache[name] = url;
    return url;
  }
  function dataUrlCss(name) { return 'url("' + get(name) + '")'; }
  function paintEl(el) {
    const n = el.getAttribute('data-scene');
    if (!n || !painters[n]) return;
    const url = get(n);
    if (url) el.style.backgroundImage = 'url("' + url + '")';
  }
  const io = (typeof IntersectionObserver !== 'undefined') ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { io.unobserve(en.target); paintEl(en.target); }
    });
  }, { rootMargin: '900px 1100px' }) : null;
  function apply(root) {
    root = root || document;
    const list = [];
    if (root.nodeType === 1 && root.matches && root.matches('[data-scene]:not([data-painted])')) list.push(root);
    if (root.querySelectorAll) {
      const found = root.querySelectorAll('[data-scene]:not([data-painted])');
      for (let i = 0; i < found.length; i++) list.push(found[i]);
    }
    list.forEach(function (el) {
      el.setAttribute('data-painted', '1');
      if (io) io.observe(el); else paintEl(el);
    });
  }

  TTL.Scenes = { get: get, dataUrlCss: dataUrlCss, apply: apply, paintEl: paintEl, names: Object.keys(painters) };
  /* shared primitives for the cinema pass (js/scenes-cine.js) */
  TTL._sc = {
    rng: rng, lerp: lerp, clamp: clamp, rgb: rgb, rgba: rgba, mixc: mixc, shade: shade,
    lg: lg, rg: rg, rect: rect, poly2: poly2, disc: disc, ell: ell, stroke2: stroke2, glow: glow, shaft: shaft,
    stars: stars, soft: soft, rrect: rrect, bez: bez, bezPts: bezPts, ribbon: ribbon,
    ridge: ridge, palm: palm, pole: pole, wire: wire, festoon: festoon, birds: birds, grass: grass,
    ferris: ferris, wtower: wtower, makeCam: makeCam, p3: p3, l3: l3, box3: box3
  };
})();
