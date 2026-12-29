# Thru The Lens — promotional site

Static site for **Thru The Lens**, a co-op urbex game on Roblox.
Open `index.html` directly, or serve the folder (`python -m http.server 8770`) and visit `http://127.0.0.1:8770/`.

## Structure

```
website/
  index.html          markup + inline SVG logo sprite (aperture emblem, wordmark, favicon)
  css/
    fonts.css         @font-face — Dafora · Aubrey · Instrument Sans/Serif · IBM Plex Mono
    base.css          tokens (colour, gradients, easing), reset, type, buttons, gate, nav, HUD
    sections.css      hero, pitch, places, camera, kit, feed, crew, footer
    remake.css        art passes 1–12: cursor reticle + aperture hover, iris shutter, kinetic hero,
                      chamfer buttons, sticky places, editorial grids, section hairlines, hover pass,
                      still viewer lightbox
  js/
    audio.js          Web Audio ambient bed + UI sfx (incl. mechanical shutter)
    main.js           gate, HUD, renderers, reveals, scroll transforms, cursor, iris, snap
    scenes.js         original procedural scene painters (fallback)
    scenes-cine.js    CINEMA layer — film-still painters for all 9 scenes + serial paint queue
    data.js · feed.js · gear.js · grader.js   site copy + interactive widgets
    vendor/lenis.min.js   self-hosted smooth scroll
  assets/
    fonts/            self-hosted woff2 (Dafora, Instrument Sans/Serif, IBM Plex Mono)
    tex/              online textures (see Credits)
    img/              scene plates
```

## Scene rendering

All nine scenes (`hero`, `waterpark`, `mall`, `hospital`, `subway`, `motel`, `quarry`, `room13`, `cta`)
are painted procedurally on canvas by `scenes-cine.js`, which overrides `TTL.Scenes` and falls back to
`scenes.js` for anything unregistered. Each painter draws at film-still detail (fractal clouds, mirror
reflections, rim light, split-tone grade, grain, chromatic aberration, halation, vignette).

- **Paint queue** — scenes are painted lazily: an `IntersectionObserver` queues visible `[data-scene]`
  nodes, and `pump()` paints one scene per idle slot with a short gap. No scene blocks first paint.
- **`TTL.Scenes.assign(el, name)`** — deferred slots (feed posts, grader preview, anomaly modal) wait
  in line; if the scene is already cached it lands immediately.
- **Cached output** — each scene is cached as a data URL / painted canvas; `get`, `dataUrlCss`,
  `paintEl`, `apply`, `assign` are the public surface.

## Interactions

- **Gate** — `Enter with sound` starts the Web Audio bed; `Enter without sound` goes quiet.
- **Shutter snap** (click the nav aperture mark, or press `P`) — plays the shutter sfx, fires the flash,
  closes the six-blade iris to black over 340 ms, then reloads with `?nointro=1&snap=1`. On the landed
  page the iris blooms back open (720 ms) under the fading boot flash.
- **Cursor** (fine pointers only) — 64 px aperture reticle (ring, six blades, hex opening) with a
  screen-blended bloom spotlight. Hot targets grow the ring; press shows the red rec dot; text fields
  hide it and restore the native caret.
- **Hero depth** — pointer leans the film plate one way and the copy the other (±7 px / ±4 px, lerp 0.08).
- **Still viewer** — every site panel has a `View still` button that opens the full 1600×1000 frame
  read-only: site name, tier, open/locked stamp, tagline, shot list, and a six-thumb filmstrip.
  `←` / `→` flip sites (touch swipe works), `Esc` or backdrop closes, `Save still` downloads the
  exact JPEG the canvas painter made (`ttl-site-<num>-<id>.jpg`). This opening replaces the URL hash
  with `#still-<id>` (no scroll jump), so a still is shareable; loading that hash boots straight into
  the viewer with the gate skipped.
- `R` — tape rewind effect · type `lens` — hidden anomaly log · `Esc` — close it.
- `?nointro=1` skips the gate; `?nointro=1&snap=1` also plays the boot flash + iris opening.
- Reduced motion — Lenis, cursor, depth and iris animation are skipped or made instant; the shutter
  still hard-cuts on snap.

## Logo

Custom lockup drawn from the **Aubrey** outlines (supplied via `aubrey.zip`):
a precision six-blade aperture emblem plus a two-line masthead (`THRU THE` in bone, `LENS` in a
warm gold gradient, ink-gap spaced). Shipped as an inline SVG sprite (`#ttlEmblem`, `#ttlRow1`,
`#ttlRow2`, `#ttlFull`, `#ttlIcon`) reused by the favicon, gate, nav mark, cursor, and the parallax
hero title. Aubrey is converted to outlines, so no font file is needed at runtime.

## Credits

- **Textures** — [transparenttextures.com](https://www.transparenttextures.com/): `dust` (film grain),
  `paper-fibers` (paper stock), `stardust` (dust motes). Converted to WebP, bundled in `assets/tex/`.
- **Gradient palettes** — [uiGradients](https://github.com/ghosh/uiGradients):
  *Light Orange* (`#FFB75E → #ED8F03`), *Sunkist* (`#F2994A → #F2C94C`),
  *Moonlit Asteroid* (`#0F2027 → #203A43 → #2C5364`) — used for the gold buttons, ember
  highlights and the dusk section wash.
- **Type** — Dafora, Aubrey, Instrument Sans, Instrument Serif, IBM Plex Mono (all self-hosted).
