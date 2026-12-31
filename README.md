# Thru The Lens — promotional site

Static site for **Thru The Lens**, a co-op urbex game on Roblox.
Open `index.html` directly, or serve the folder (`python -m http.server 8770`) and visit `http://127.0.0.1:8770/`.

Research behind the last art pass: [`RESEARCH-300-SITES.md`](RESEARCH-300-SITES.md) — 358 Awwwards winners sampled, 14 presentation patterns, and the mapping used here.

## Structure

```
website/
  index.html          markup + inline SVG logo sprite (aperture emblem, wordmark, favicon)
  RESEARCH-300-SITES.md   research report: how the top creative sites present art, text and info
  404.html            standalone not-found page (site palette + aperture mark)
  robots.txt · sitemap.xml · manifest.webmanifest   crawl + PWA plumbing
  css/
    fonts.css         @font-face — Dafora · Aubrey · Instrument Sans/Serif · IBM Plex Mono
    base.css          tokens (colour, gradients, easing), reset, type, buttons, gate, nav, HUD
    sections.css      hero, pitch, places, camera, kit, feed, crew, footer
    remake.css        art passes 1–15: kinetic hero, chamfer buttons, sticky places, editorial grids,
                      section hairlines, still viewer, AF cursor, fixed grain, loop-rail glide,
                      [data-pop] scroll pops
    kit.css           kit bench: rig stage + gear docks + loadout + tile picker
    polish.css        polish layer: scroller hand-off, grain, chapter veil, scroll-linked type, hover/focus
    perf.css          perf layer: layer budget, raster grain tile, lighter blended plates (same look)
    refresh.css       refresh layer (loaded last): calm surfaces, gate loader + aperture shutter,
                      viewfinder shot chips, phone tabs/grid/overlays, type-scale floor
  js/
    audio.js          Web Audio ambient bed + UI sfx (incl. mechanical shutter)
    main.js           gate, HUD, renderers, reveals, scroll transforms, pops, cursor, snap
    scenes.js         original procedural scene painters (fallback)
    scenes-cine.js    CINEMA layer — film-still painters for all 9 scenes + serial paint queue
    data.js · feed.js · gear.js · grader.js   site copy + interactive widgets
    vendor/lenis.min.js   self-hosted smooth scroll
  assets/
    fonts/            self-hosted woff2 (Dafora, Instrument Sans/Serif, IBM Plex Mono)
    gear/             20 rendered gear models — `<id>.webp` cutout + `<id>-t.webp` tile
    tex/              online textures (see Credits)
    img/              share card (og-card.jpg, 1200×630) + app icons (192 / 512 / apple-touch)
```

## Gear artwork

All 20 gear pieces (3 bodies, 3 lenses, 4 supports, 3 lights, 4 tools + empty slot, 3 vans) are
**rendered in-house**. Most are signed-distance-field models raymarched in a small numpy renderer with
a studio rig (key, fill, two strips, top, back), clearcoat specular, ambient occlusion, soft contact
shadow and reflection, rendered at 1440 px and downsampled to 1080 px RGBA WebP cutouts. Eight pieces are
path-traced instead: procedurally built meshes in Blender 4.2 Cycles (five-light studio rig plus a
procedural studio environment light, 6-bounce global illumination, AgX filmic tone mapping, OIDN
denoise, procedural PBR materials with micro-bump detail, coat, sheen, edge wear, chips and road
grime), rendered at 1080 px cutouts — the three tools (crowbar, bolt cutters, duct tape), the waders,
respirator and gloves, and both vans (stock, tuned). All 24 studio tiles are 1080 px.
No stock photos, no third-party product images. The kit section loads the cutouts into the rig stage
and the tile versions into the picker.

- **Rig stage** — large body cutout at centre, five docks around it (light, lens, tool, support, van).
  Swap any slot and the changed dock pulses + pops its model in; swap the body and the big rig
  re-pops inside the dashed focus ring. Clicking a dock selects that slot's tab.
- **Inspect loupe** — hover the rig render (or press-drag it on touch) to open a 204 px lens
  showing the current body+lens cutout at 2.6×, centred on the pointer. The lens reads the active
  art layer's src, so swaps and lit renders update it live; it hides again on leave/release and
  honours reduced motion.
- **Tile picker** — role tabs (`#gearSlots`) + card grid (`#gearItems`). Each card: rendered
  thumbnail, index, tag, name, description, mod chips, equipped badge. Cards stagger in on tab
  change; `←`/`→`/`↑`/`↓` walk the grid, `Home`/`End` jump to the ends.
- **Preload** — once the kit nears the viewport, the open tab's tiles, the equipped cutouts and
  the current body's lens combos load first; the rest follow on `requestIdleCallback`.
- **Loadout** — live list, six stat bars (width-transitioned), per-row delta chips (`+12`, `-6`),
  dynamic note, and a last-swap readout (`Light: Torch → Flood · Stealth −18 · Light +34`).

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
- **Shutter snap** (click the nav logo, or press `P`) — plays the shutter sfx, the aperture mark in the
  logo snaps shut and turns amber, a small centre flash pops, then the page reloads with
  `?nointro=1&snap=1`; the landed page opens with the boot flash.
- **Cursor** (fine pointers only) — autofocus cursor: 4 px centre dot tracks 1:1, four corner brackets
  trail on a lerp, snap inward + turn amber on anything clickable with a short lock pulse on entry,
  compress on press, and swap to an I-beam bar over text fields.
- **Fixed grain** — one viewport-fixed noise layer built from an inline SVG fractal-noise filter
  (no image request), stepped-jittered; replaces the old scrolling static layers.
- **Scroll pops** — `[data-pop]` blocks arm hidden, then pop in via `IntersectionObserver`; siblings
  in one parent cascade (`--pd` 80 ms steps, capped 480 ms). Variants: default lift, `left`, `right`,
  `zoom`. Skipped under reduced motion.
- **Loop rail** — drag, scroll or arrows; `goLoop()` glides with a cubic ease-in-out (600–1150 ms,
  scaled by distance), the active card pulls focus (neighbours dim + desaturate), gets the amber
  number, a border glow and a sheen sweep; the counter flips on change.
- **Hero depth** — pointer leans the film plate one way and the copy the other (±7 px / ±4 px, lerp 0.08).
- **Still viewer** — every site panel has a `View still` button that opens the full 1600×1000 frame
  read-only: site name, tier, open/locked stamp, tagline, shot list, and a six-thumb filmstrip.
  `←` / `→` flip sites (touch swipe works), `Esc` or backdrop closes, `Save still` downloads the
  exact JPEG the canvas painter made (`ttl-site-<num>-<id>.jpg`). This opening replaces the URL hash
  with `#still-<id>` (no scroll jump), so a still is shareable; loading that hash boots straight into
  the viewer with the gate skipped.
- `R` — tape rewind effect · type `lens` — hidden anomaly log · `Esc` — close it.
- `?nointro=1` skips the gate; `?nointro=1&snap=1` also plays the boot flash.
- Reduced motion — Lenis, grain jitter, pops, cursor transitions, rail transitions and sheen are
  skipped or made instant; the shutter still hard-cuts on snap.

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
- **Gear art** — original, rendered in-house (SDF studio renderer; crowbar, cutters, tape, waders,
  respirator, gloves, stock and tuned vans in Blender Cycles); see "Gear artwork".
- **Type** — Dafora, Aubrey, Instrument Sans, Instrument Serif, IBM Plex Mono (all self-hosted).
