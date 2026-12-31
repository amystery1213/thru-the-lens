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
    perf.css          perf layer: layer budget, lighter blended plates, no backdrop re-blur, static
                      footer sheen (same look)
    refresh.css       refresh layer (loaded last): seamless transparency-based section washes, grain
                      tile, six-blade gate iris + anchored shutter flash, viewfinder reticle cursor,
                      phone transitions / Clippy compose + account + Following, Titris, home
                      indicator, type-scale floor
  js/
    audio.js          Web Audio ambient bed + UI sfx (incl. mechanical shutter)
    main.js           gate, HUD, renderers, reveals, scroll transforms, pops, cursor, snap
    scenes.js         original procedural scene painters (fallback)
    scenes-cine.js    CINEMA layer — film-still painters for all 9 scenes, serial paint queue,
                      per-scene localStorage still cache, hero pregen + idle prewarm
    data.js · feed.js · gear.js · grader.js   site copy + interactive widgets
    vendor/lenis.min.js   self-hosted smooth scroll
  assets/
    fonts/            self-hosted woff2 (Dafora, Instrument Sans/Serif, IBM Plex Mono)
    gear/             20 rendered gear models — `<id>.webp` cutout + `<id>-t.webp` tile (requested with `?v=3`)
    tex/              bundled online textures + generated film-grain tile (`grain.png`, 256×256 RGBA)
    img/              share card (og-card.jpg, 1200×630) + box-less app icons (192 / 512 / apple-touch,
                      transparent outside the ring) + transparent favicons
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
- **Preload** — once the kit nears the viewport, wave one loads immediately (the open tab's tiles,
  the equipped cutouts, the current body's three lens combos and any equipped lit render); every
  other tile, cutout, lit render and combo is fed one image per idle slice (`requestIdleCallback`
  with a 700 ms timeout, `setTimeout` fallback) so decoding never lands as a burst. Opening or
  equipping the Body tab prefetches that body's three lens combos at once. Loaded images are kept
  referenced so the decoded bitmaps stay warm for the first swap.
- **Double-buffered swaps** — the body and every dock hold two stacked `<img>` layers. A swap
  loads the next render into the idle layer and crossfades once decoded; a token per holder drops
  stale loads, failed loads keep the current art, and layer 0 is seeded from the markup image so
  nothing blinks through an empty frame. Equipping flips card state in place instead of rebuilding
  the card grid.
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
- **Cached output** — each scene is cached as a data URL and persisted per scene in
  `localStorage` (`ttl.scene.v4.<name>`, with quota-pressure eviction; the old `ttl.scenes.v3`
  blob is dropped). The gate's load step only waits on the hero still; the remaining eight warm
  in idle slices after the reveal via `prewarm()`. `get`, `dataUrlCss`, `paintEl`, `apply`,
  `assign`, `pregen`, `prewarm` are the public surface.

## Interactions

- **Gate** — `Enter with sound` starts the Web Audio bed (master is at level on the click so the
  first beat lands at full level; the room-tone nodes swell in on their own) and plays the
  synthesized six-leaf iris close: lever tick, six climbing
  ratchet ticks as the leaves swing, the aperture clack at ~0.3 s, a spring rebound and the seat
  tick at ~0.42 s. The aperture emblem is a real six-leaf diaphragm: each blade is a lens-shaped
  leaf hinged on a rim pivot (`300,180` in the 360 viewBox) swinging about it while its group sits
  at `60i`, so the six leaves spiral shut into one solid metal disc (seams + dome sheen). On enter
  they close over 0.4 s (`cubic-bezier(0.4, 0, 0.6, 1)`, 6 ms stagger): full closure at 75°,
  overshoot to 86.5°, rebound to 82.5°, seat at 84°, while the lens housing squeezes to 0.97
  (`emblemSeat`). At 450 ms the **shutter flash** fires: one fixed overlay (`#shutterFlash`, seven
  layers — white-hot full-frame burst, core disc, crossed anamorphic streaks, hex-aperture ghost,
  lens-coating ring, counter-flare ghost), normal-blended, aimed at the live
  `getBoundingClientRect()` of the gate lens (`--fx/--fy` lens centre, `--fr` lens radius, `--fk`
  strength), with a crack/ping/thump flash sfx; peaks in ~30 ms, gone inside 0.6 s. The gate lifts
  20 ms later under the white-out (opacity 0.46 s), the page reveals at 470 ms and the gate node is
  hidden at 760 ms after reveal. The flash is always tied to the aperture that released it, never
  the viewport centre. The gate iris + flash are deliberately exempt from
  `prefers-reduced-motion`: the OS animation-effects switch used to snap the blades in one frame
  and kill the flash entirely.
- **Shutter snap** (click the nav logo, or press `P`) — plays the iris shutter sfx, the aperture mark
  in the logo snaps shut and turns amber, the same flash overlay fires anchored on the nav mark
  (60 % strength), then the page reloads at ~430 ms with `?nointro=1&snap=1`; the landed page
  replays the flash from the nav mark as the `boot-snap` grain pulse fades over 320 ms.
- **Cursor** (fine pointers only) — autofocus cursor: 4 px centre dot tracks 1:1, four corner brackets
  trail on a lerp, snap inward + turn amber on anything clickable with a short lock pulse on entry,
  compress on press, and swap to an I-beam bar over text fields. Pointer position rides a single
  pair of CSS vars (`--x`/`--y`) on the root overlay and each part is placed with
  `translate: calc(var(--x) - offset) calc(var(--y) - offset)` — no `left`/`top` animation, so
  pointer moves stay on the compositor. Over the viewfinder the native cursor is hidden entirely and
  the finder's own reticle fades in on hover or while rolling; it steps aside while a report panel
  is open.
- **Fixed grain** — one viewport-fixed layer textured with the generated 256×256 RGBA `grain.png`
  tile (mixed-polarity speckle + clumps), inset `-72px`, running as a faint backdrop texture at
  opacity 0.05 (0.085 closing / 0.07 rewinding) with four small translate poses per 3.6 s
  (~1.1 shifts/s) so it reads as tooth on the dark room, not snow over the plates, replacing the
  old SVG fractal-noise plate.
- **Phone** — the device on the right runs three layers: home screen, Clippy (feed app with Feed /
  Following / For you tabs, story filter, like/reply/share counters, and a compose sheet with tag
  chips + reach meter), Titris (stack game), and the account cart, all cross-faded with
  visibility-gated CSS transitions. Following is a persisted list (`ttl.following.v1`): each post
  carries a Follow/Following pill, `@you` always stays visible, and an empty Following view offers
  a one-tap "Show everyone" reset. A home indicator pill under the nav returns to the home screen
  from any app.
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
- `?nointro=1` skips the gate; `?nointro=1&snap=1` also plays the boot flash from the nav mark.
- Reduced motion — Lenis, grain jitter, pops, cursor transitions, rail transitions and sheen are
  skipped or made instant; the gate iris, shutter flash and iris sfx keep their full timing (the
  entry beat is motion-always-on), and the shutter still hard-cuts on snap.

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
- **Film grain tile** — `assets/tex/grain.png`, generated in-house for this site (256×256 RGBA
  speckle tile; see "Fixed grain").
