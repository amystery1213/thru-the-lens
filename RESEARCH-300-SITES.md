# What the top 358 do

**Research report for Thru The Lens — how award-winning creative sites present art, text and info, and what we took from them.**

Sample: **358 sites** harvested from the Awwwards Sites of the Day + Sites of the Month listings (award winners, not nominees), dates **2017-10 → 2026-12**. Source data: `aww_sites.json` (slug, title, date, full tag list per site). Companion: 9 full site reviews (Route 66 – Centennial, Oui Will, The Aviator, Loopsii, Adam Perlis, Lando Norris, Messenger, Igloo Inc, Don't Board Me, Lusion v3, Creative Reference Library) read at the site-page level for palette, type pairing, and tech.

---

## 1. Headline numbers

| Signal | Sites using it | Share |
|---|---:|---:|
| Motion / animation credit (Animation, GSAP, Webflow interactions) | 189 | 52% |
| Real-time 3D (WebGL / Three.js / 3D) | 211 | 58% |
| Scroll-driven experience (Scrolling, Parallax) | 73 | 20% |
| Typographic lead (Typography) | 75 | 20% |
| Narrative-first (Storytelling) | 108 | 30% |
| Micro-interactions / gesture interaction | 144 | 40% |
| Page / state transitions called out (Transitions) | 76 | 21% |
| GSAP explicitly credited | 166 | 46% |
| Sound design credited (Sound/Audio) | 42 | 11% |
| Horizontal layout / horizontal scroll | 8 | 2% |
| Minimal / clean art direction | 101 | 28% |
| Gallery or portfolio index structure | 35 | 9% |
| Portfolio / studio site | 78 | 21% |

Built on: Webflow 62, React/Next/Nuxt 89, GSAP 166. Dates: 2026: 281, 2025: 13, 2024: 14, 2023: 14, 2022: 13, 2021: 8, 2020: 5, 2019: 4, 2018: 4, 2017: 2.

**Read:** the award ceiling is not a static page with pretty pictures. Any two of these three are on almost every winner: motion that is tied to scroll or pointer, real-time rendering, and text that behaves like a designed object (split lines, masks, kinetic type).

### Top 30 tags

| # | Tag | Sites |
|---:|---|---:|
| 1 | Animation | 189 |
| 2 | GSAP | 166 |
| 3 | Web & Interactive | 162 |
| 4 | WebGL | 139 |
| 5 | 3D | 138 |
| 6 | Storytelling | 108 |
| 7 | Design Agencies | 92 |
| 8 | Three.js | 92 |
| 9 | Portfolio | 78 |
| 10 | Transitions | 76 |
| 11 | Business & Corporate | 76 |
| 12 | Typography | 75 |
| 13 | Interaction Design | 74 |
| 14 | Technology | 74 |
| 15 | Clean | 74 |
| 16 | Scrolling | 73 |
| 17 | Microinteractions | 70 |
| 18 | Webflow | 62 |
| 19 | UI design | 61 |
| 20 | Colorful | 61 |
| 21 | Experimental | 59 |
| 22 | Promotional | 52 |
| 23 | Figma | 48 |
| 24 | Art & Illustration | 47 |
| 25 | Nuxt.js | 36 |
| 26 | Gallery | 35 |
| 27 | Illustration | 34 |
| 28 | Games & Entertainment | 34 |
| 29 | E-Commerce | 33 |
| 30 | Photo & Video | 32 |

### Tag pairings that repeat (the actual recipes)

| Recipe pair | Sites |
|---|---:|
| Animation + GSAP | 94 |
| Animation + Web & Interactive | 83 |
| Web & Interactive + WebGL | 78 |
| 3D + WebGL | 77 |
| 3D + Web & Interactive | 76 |
| 3D + Animation | 76 |
| GSAP + Web & Interactive | 73 |
| 3D + Three.js | 70 |
| Animation + WebGL | 68 |
| Storytelling + Web & Interactive | 58 |
| 3D + GSAP | 57 |
| Animation + Storytelling | 56 |
| GSAP + WebGL | 55 |
| Design Agencies + Web & Interactive | 55 |
| Storytelling + WebGL | 51 |
| Three.js + WebGL | 51 |

---

## 2. The 14 presentation patterns that recur across the sample

Each pattern: what it looks like, who does it, and what it means for a site like Thru The Lens.

### P1. Oversized display type, line-by-line mask reveal
Headlines are set at 9–18vw in a single display face, split into lines, each line sitting inside an `overflow:hidden` mask and sliding up from below on scroll. The classic is two lines with the second half the size or in an italic serif for contrast (*Route 66 – Centennial*, *Oui Will*, *Igloo Inc*, *Monument*, *Artemii Lebedev*). Text is treated as a poster, not a paragraph: line-height 0.88–0.95, upper-case or title, generous tracking on the small kicker above.
**For TTL:** already have split-line masks on every section heading. Shipped: the reveal is now paired with data-pop cascades on the supporting blocks so the heading lands first and the copy/stat blocks pop in a stagger behind it.

### P2. Sticky scenes and scroll-pinned storytelling
The page scrolls, the scene stays. A 100vh stage pins while copy, numbers or camera moves step through scenes (*Route 66*, *Dwell*, *Loopsii*, *Autopilot*, *The Aviator*, *Noomo*, *Lusion*). The user never leaves the story; the story moves under their thumb. Usually combined with a progress bar or step counter in a corner.
**For TTL:** the hero, places stack and loop rail are already scroll-driven. Shipped: the loop rail now eases with a cubic-in-out glide and a focus pull on the active card (dimmed + desaturated neighbours, amber active number, light sweep across the shot).

### P3. The product as hero object — 3D, rendered, lit like a studio
The object is the page: a camera, a device, a shoe, a car — rendered with real studio lighting, spinning or assembling on scroll, or turning with the pointer (*Opal Tadpole*, *Lando Norris*, *Oui Will*, *VONDER*, *Graza* style product sites, *Adam Perlis* liquid-metal head). What makes it read expensive is not the render quality alone: it's **contact shadow + rim light + a single accent tone on a near-black ground**.
**For TTL:** the 20 gear models are now rendered as 440px studio-lit cutouts on a dark teal stage, each with a contact shadow, reflection, and grain. Shipped: the kit section is rebuilt as a bench — a large camera body cutout in the middle, five gear docks floating around it (lens, light, support, tool, van); clicking any gear slot swaps the model in that dock with a pop, and changing the body swaps the big rig.

### P4. Split-text stagger on everything that enters
Words or characters stagger in 20–35ms apart with an ease-out expo (`cubic-bezier(0.16, 1, 0.3, 1)` — the single most common easing in the sample). Titles split by word, captions split by line, numbers count up.
**For TTL:** shipped `data-pop` blocks with automatic sibling stagger (`--pd` steps of 80ms, capped 480ms) on pillars, stat rows, kit docks, feed stats, role cards and footer columns. All on GPU-only transforms + opacity, no layout thrash.

### P5. Horizontal rails and horizontal layout
A horizontal strip of cards that is the main navigation of a section, driven by buttons, drag, wheel, or scroll (Horizontal Layout is its own tag; *Don't Board Me* cards, *Kinsta* style rails, *Quynh Folio*). They are always eased, never native-scroll janky, and the active card is larger/brighter than its neighbours.
**For TTL:** loop rail already exists; shipped a long glide (cubic ease-in-out, 600–1150ms scaled by distance) so card switching reads as a camera pan, not a jump, plus a sheen sweep on the newly active shot.

### P6. Numbered editorial sections + case-study cards
Every section is numbered (01, 02, 03…), has a small mono kicker on the left and a counter/meta line on the right, then a giant statement headline, then content. Cards have a number, a label, a one-line claim, and a small paragraph (*Route 66*, *Creative Reference Library*, *PDA Architecture*, *Baseline Studio*, *Two26 Studio*).
**For TTL:** matches the existing 01–06 sec-head structure. Shipped: the pillars, places and kit loadout now use the same numbered metadata rhythm; kit tile cards carry a mono index and tag.

### P7. Dark ground, one hot accent, colour-shift per section
Winners pick a near-black ground (`#0a0a0b`–`#111`), one accent that does all the pointing (`#d2ff00` Lando, teal/ink for Route 66, ice blue for Loong), and shift the ground between sections so scrolling feels like changing rooms (*Igloo Inc*, *Messenger*, *VONDER*).
**For TTL:** ground is `--ink #040507`, accent `--amber #8fe6bf`, `--rec` for the REC dot. Shipped: grain over everything keeps the dark ground from banding; dock glow and active rails use the amber at low alpha so sections still feel like different rooms.

### P8. Micro-interactions and a real cursor
Magnetic buttons, hover lifts, link underlines that wipe, and a custom cursor that is more than a dot: crosshair, label-follower, or brackets that open on hover (*Lusion*, *Active Theory*, *Noomo*, *Adam Perlis*, *Igloo*). 43+ sites carry Microinteractions / Interaction Design tags explicitly, more do it without tagging.
**For TTL:** the old crosshair was scrapped. Shipped an autofocus cursor: a 4px centre dot that tracks 1:1, four corner brackets that trail on a lerp, snap inward and turn amber on any clickable (with a short lock pulse on entry), compress on press, and swap to an I-beam bar over inputs.

### P9. Boot gate / preloader that earns its second
A full-screen opener with sound consent, a percentage or the site name building, then a curtain lift (*Aviator*, *Loopsii*, *Igloo*, *Dont Board Me*). Sound is opt-in and labelled.
**For TTL:** already had the gate (Enter with sound / without). Shipped: the logo in the nav is now the shutter releaser — click it and the aperture mark snaps shut, the mark turns amber, a small flash pops at centre, and the page reloads landing on boot.

### P10. Page transitions and state swaps with a view-transition feel
34 sites call out Transitions. The common ones: a shutter/curtain wipe, a shared element that morphs into the next view, or a colour flood from the clicked element.
**For TTL:** lightbox already exists for site stills. Shipped: logo click → shutter snap → reload with a boot flash; viewfinder and kit swaps use the same expo ease so the whole site speaks one motion language.

### P11. Tile grids, galleries and index walls
Portfolio and library sites lay everything out as a dense grid of tiles with tiny mono captions; hover lifts one tile and dims the rest (*Lusion*, *Creative Reference Library*, *Igloo*, *Baseline Studio*).
**For TTL:** shipped the gear picker as a 2-column tile grid: each card has the rendered thumbnail on a dark tile, the item name, tag, description and mod chips; the equipped card gets the amber frame and the hovered one pushes forward.

### P12. Tag chips, filter pills and status dots
Trends, categories and filters are chips, not dropdowns; live things get a small pulsing dot (*Loopsii*, *Messenger*, *Oui Will*).
**For TTL:** already had trend chips in the feed. Kit role tabs are now pill tabs with mono numbering; the loadout panel carries live status.

### P13. Grain, scanlines and texture over the flat background
Almost every filmic or retro site drops a fixed grain layer over the page — it hides banding on dark gradients and makes smooth gradients feel printed (*Route 66*, *VONDER*, *Dwell*, *Timeless* style).
**For TTL:** shipped a fixed viewport grain generated from an inline SVG fractal-noise filter (no image file, zero network), stepped-jittered, sitting under the chrome and above content, with `prefers-reduced-motion` fallback off.

### P14. Sound as a labelled switch, never a surprise
Sound is generated or licensed, then offered as a clear toggle with an animated level bar (*Aviator*, *Loopsii*, *Igloo*).
**For TTL:** already have the sound button with bars and the gate; unchanged except it now sits cleanly over the fixed grain.

---

## 3. The 9 site deep-reads (palette / type / motion)

| Site | Art direction | Motion / build | Takeaway |
|---|---|---|---|
| **Route 66 – Centennial** (2026-12, SOTD) | Editorial road-trip; warm paper/sun-bleached palette on deep imagery; oversized serif headlines over 3D maps | Interactive 3D map, scroll storytelling, WebGL, GSAP, Typography, Storytelling | Editorial storytelling + interactive map is the strongest match for our places section |
| **Oui Will** (2026-12) | Global brand agency; type-first, minimal colour, giant grotesque headlines | Typography, Interaction, Figma/Sanity build | Type as the hero, content as the only ornament |
| **Adam Perlis** (2026-12) | Portfolio that opens as a terminal over liquid metal; a chrome 3D head ('Buddy') talks you through it | WebGL, GSAP, 3D, Sound, Astro | The intro *is* the brand — our gate + shutter already fills this slot |
| **Lando Norris** (2025-11, SOTD) | Near-black `#111112` + acid `#D2FF00`; OFF+BRAND. F1 promo, cut-out driver, hidden details on hover | Animation, WebGL, GSAP, 3D | One acid accent on black + cut-out hero with hidden hover detail |
| **Messenger** (2025-11) | Warm, playful, character-led; tagline as the hero line | Animation, Transitions, Interaction | A human one-liner beats a feature list; our hero tag does that |
| **Igloo Inc** (2024-07, SOTM) | abeto + Bureaux; 3D ice-block, infinite scroll, smooth transitions, colour-shifting grounds | WebGL, 3D, Transitions, Infinite scroll | Colour-shift per section; tiles that lift |
| **Don't Board Me** (2024-03, SOTM) | Pet-care brand; soft palette, card rail, big rounded type | Scrolling, Transitions, Microinteractions | Card rails with eased active-card focus |
| **Lusion v3** (2023-10, SOTM) | Portfolio of experiments; 3D scenes, fluid cursor, WebGL toys | WebGL, Three.js, 3D, Microinteractions | Cursor as part of the show — why the reticle had to go |
| **Creative Reference Library** (2026-09, SOTD) | Curated library; dense index of references from music, film, books, writing | Typography, Gallery, Clean | Index walls work when every tile has a mono caption |

Also read at listing level: **The Aviator** (two-mode browser flight game, WebGL/Illustration/Transitions), **Loopsii** (freelancer app, Animation/Typography/WebGL/Storytelling), **VONDER** (E-Commerce/Fashion/Animation/Clean/Storytelling), **Dwell | A new way home** (Architecture/WebGL/Illustration), **Opal Tadpole** (hardware product hero, 2024-01), **Noomo Agency** (2023-09), **Mana Yerba Mate** (2024), **KPR** (2024), **Persepolis Reimagined** (2024, WebGL museum), **Pangram Pangram Foundry** (type foundry, 2023).

---

## 4. What shipped to Thru The Lens on the back of this

| Pattern | Change in the site | Files |
|---|---|---|
| P1 / P4 / P6 | Scroll-triggered pop-ins (`[data-pop]`) with sibling stagger on pillars, kit docks, feed stats, roles, footer columns; heading masks untouched | `js/main.js` (`initPops`), `css/kit.css` |
| P3 / P11 | Kit rebuilt as a lit bench: big rendered body cutout + 5 gear docks + loadout + tile picker, swap animation on every change | `index.html`, `css/kit.css`, `js/gear.js` |
| P3 | 20 gear models re-rendered at 440px × 2 supersampling from the SDF studio renderer (own art only) | `assets/gear/*.webp` |
| P8 | Autofocus cursor replaces the crosshair reticle | `js/main.js` (`initCursor`), `css/remake.css` |
| P9 / P10 | Logo click snaps the aperture mark shut + small centre pop + reload landing on boot | `js/main.js` (`snap`), `css/remake.css` |
| P13 | Fixed viewport grain from inline SVG turbulence, replacing the scrolling static layers and full-screen shutter overlay | `index.html`, `css/remake.css` |
| P5 | Loop rail glide ease-in-out + active-card focus pull + sheen sweep + count flip | `js/main.js`, `css/remake.css` |

---

## 5. The full list — 358 award-winning sites

Ordered newest first. Tags are the Awwwards classification tags as harvested.

| # | Site | Date | Tags |
|---:|---|---|---|
| 1 | Route 66 - Centennial | 2026-12 | Web & Interactive, HTML5, Typography, WebGL, Storytelling, 3D, Interaction Design, Figma |
| 2 | VONDER | 2026-12 | E-Commerce, Fashion, Technology, Animation, Clean, Storytelling, Shopify, Vercel, Javascript |
| 3 | Adam Perlis | 2026-12 | Mobile & Apps, Technology, Web & Interactive, Animation, Portfolio, WebGL, Sound-Audio, Storytelling, GSAP, 3D, Interaction Design, Astro |
| 4 | Fitosauna | 2026-12 | E-Commerce, Web & Interactive, Clean, Wordpress, GSAP, React, 3D, Photo & Video, UI design, About Page, Luxury |
| 5 | Oui Will | 2026-12 | Design Agencies, Typography, Interaction Design, About Page, Figma, Sanity |
| 6 | Surya Aditya | 2026-12 | Promotional, Web & Interactive, Big Background Images, Scrolling, WebGL, Transitions, Experimental, Gallery, GLSL, Gestures / Interaction, About Page, Typescript |
| 7 | The Aviator | 2026-12 | Art & Illustration, Games & Entertainment, Animation, WebGL, Illustration, Transitions, Experimental, Responsive, Three.js, 3D, Microinteractions, Blender |
| 8 | Loopsii | 2026-12 | Business & Corporate, Web & Interactive, Animation, Typography, WebGL, Storytelling, GSAP, Content architecture, Interaction Design, Startups, Astro |
| 9 | Autopilot | 2026-12 | E-Commerce, Institutions, Technology, Animation, WebGL, 360, Data Visualization, Three.js, 3D, Webflow |
| 10 | Baseline Studio | 2026-12 | Design Agencies, Web & Interactive, Graphic design, Typography, Video, Photography, Storytelling, GSAP, Microinteractions, Figma, Next.js |
| 11 | Dwell \| A new way home | 2026-12 | Architecture, Business & Corporate, Animation, WebGL, Illustration, Photo & Video, About Page, Microinteractions, Footer Design, Startups, Figma, Typescript |
| 12 | booleanSequence | 2026-12 | Art & Illustration, Web & Interactive, Animation, HTML5, Minimal, Single page, Typography, Experimental, GSAP, Microinteractions, Project Page, Canvas API |
| 13 | Quynh Folio | 2026-12 | Design Agencies, Web & Interactive, Horizontal Layout, Minimal, Portfolio, Scrolling, GSAP, About Page, 404 pages, Lottie, Vite |
| 14 | No Mercy Michel | 2026-12 | Design Agencies, Games & Entertainment, Web & Interactive, Animation, Colorful, WebGL, Three.js, 3D |
| 15 | The Content Architecture | 2026-12 | Technology, Web & Interactive, Animation, Clean, Scrolling, WebGL, Transitions, Interaction Design, Next.js, Sanity |
| 16 | Yogi Suria — One Thread | 2026-12 | Design Agencies, Web & Interactive, Portfolio, Scrolling, WebGL, Experimental, Sound-Audio, Storytelling, Three.js, GLSL, 3D, Interaction Design |
| 17 | Fine Acts | 2026-12 | Art & Illustration, Culture & Education, Wordpress, Colorful, Graphic design, Portfolio, After Effects, Figma, Social responsibility |
| 18 | Ethiack | 2026-12 | Business & Corporate, Promotional, Technology, Typography, WebGL, Storytelling, 404 pages, Nuxt.js, Sanity |
| 19 | Yehor Herasymenko '26 | 2026-12 | Design Agencies, Promotional, Web & Interactive, Clean, Portfolio, Typography, WebGL, Gallery, GSAP, Three.js, About Page, Microinteractions |
| 20 | Monument | 2026-12 | Culture & Education, Film & TV, Animation, Wordpress, Colorful, Graphic design, Typography, Experimental, GSAP, UI design |
| 21 | Griflan Labs | 2026-12 | Design Agencies, Promotional, Animation, Portfolio, Unusual Navigation, WebGL, Experimental, DatoCMS |
| 22 | Continuance | 2026-12 | Promotional, Web & Interactive, Animation, WebGL, Transitions, Experimental, Storytelling, Three.js, 3D, Gestures / Interaction, Next.js |
| 23 | premotio | 2026-12 | Technology, Web & Interactive, Animation, Storytelling, GSAP, Three.js, Filters and Effects, Startups, Nuxt.js |
| 24 | Monet 100 | 2026-12 | Art & Illustration, Culture & Education, Music & Sound, Animation, WebGL, GSAP, Three.js, 3D, Interaction Design |
| 25 | PDA Architecture | 2026-12 | Architecture, Clean, Portfolio, Gallery, Copy design, Photo & Video, After Effects, Figma, Sanity |
| 26 | Garcy Studio | 2026-12 | Design Agencies, Web & Interactive, Animation, CSS, HTML5, Experimental, Responsive, Sound-Audio, Storytelling, 3D, Microinteractions, Javascript |
| 27 | Kiss Branding | 2026-12 | Business & Corporate, Design Agencies, Big Background Images, Wordpress, SVG, Unusual Navigation, Video, GSAP, Gestures / Interaction, Startups |
| 28 | Casa Momo | 2026-12 | Hotel / Restaurant, Animation, Minimal, Parallax, Typography, Real Estate, Figma, Adobe Photoshop, Framer |
| 29 | Daddy Yankee | 2026-12 | Music & Sound, Web & Interactive, Animation, Parallax, Responsive, Sound-Audio, Storytelling, Interaction Design, Webflow, Javascript, Figma |
| 30 | Chande Bootcamp 2026 | 2026-11 | Art & Illustration, Events, Web & Interactive, Colorful, Fullscreen, WebGL, Illustration, Gallery, Header Design, Footer Design |
| 31 | Arc's Portfolio | 2026-11 | Web & Interactive, Scrolling, Experimental, Gallery, Three.js, React, 3D, Filters and Effects, Interaction Design, 404 pages, Figma |
| 32 | Where Opportunity Takes Root | 2026-11 | Business & Corporate, Culture & Education, Scrolling, Transitions, Data Visualization, Gallery, Storytelling, Microinteractions, Figma, Social responsibility |
| 33 | Prägen Hätlen | 2026-11 | Technology, Web & Interactive, Animation, Scrolling, Transitions, 360, Storytelling, GSAP, 3D, Figma, Cinema 4D, Luxury |
| 34 | Huxley Saga | 2026-11 | Art & Illustration, Film & TV, Games & Entertainment, Graphic design, Typography, WebGL, GSAP, Filters and Effects, Vue.js |
| 35 | Polpharma Biologics | 2026-11 | Business & Corporate, Promotional, Technology, Animation, CSS, Parallax, Scrolling, Storytelling, Photo & Video, BARBA.js, Webflow |
| 36 | Two26 Studio | 2026-11 | Art & Illustration, Design Agencies, Web & Interactive, Animation, Colorful, Portfolio, Scrolling, Illustration, GSAP, React, UI design, Webflow |
| 37 | La boite à slides | 2026-11 | Business & Corporate, Design Agencies, Web & Interactive, Animation, Portfolio, GSAP, Three.js, 3D, Nuxt.js |
| 38 | Artemii Lebedev | 2026-11 | Other, Technology, Web & Interactive, Animation, Typography, GSAP, Interaction Design, Photo & Video, UI design, Webflow, Javascript |
| 39 | Night Drive Racing Game | 2026-11 | Games & Entertainment, WebGL, Sound-Audio, GSAP, Three.js, 3D, Filters and Effects |
| 40 | 197 Historias Ilustradas | 2026-11 | Art & Illustration, Culture & Education, Animation, Clean, Illustration, Storytelling, GSAP, Three.js, Next.js, Social responsibility |
| 41 | Carter Ogunsola | 2026-11 | Design Agencies, Web & Interactive, Animation, Portfolio, Typography, WebGL, Transitions, Experimental, GSAP, 3D, Gestures / Interaction, Astro |
| 42 | PSP Production | 2026-11 | Business & Corporate, Film & TV, jQuery, Parallax, Portfolio, Photography, Gallery, GSAP, Photo & Video, Microinteractions, 404 pages, Webflow |
| 43 | Sweet Tape | 2026-11 | Business & Corporate, Web & Interactive, Animation, Typography, WebGL, Storytelling, GSAP, 3D, UI design, Microinteractions, Figma |
| 44 | Bulletproof | 2026-11 | Business & Corporate, Design Agencies, Gallery, Storytelling, GSAP, UI design, BARBA.js, Webflow |
| 45 | SANTAL | 2026-11 | Architecture, Infinite Scroll, Scrolling, WebGL, Storytelling, GSAP, 3D, Content architecture, Interaction Design, Blender, Luxury |
| 46 | Preymaker | 2026-11 | Design Agencies, Film & TV, Technology, Portfolio, WebGL, React, Photo & Video, UI design, Sanity |
| 47 | Delta Cafés | 2026-11 | Food & Drink, Music & Sound, Promotional, Storytelling, Photo & Video, 404 pages, Vue.js, Sanity, Blender |
| 48 | AUGE Experience | 2026-11 | Business & Corporate, Design Agencies, Web & Interactive, Animation, Fullscreen, Portfolio, Filters and Effects, Photo & Video, Microinteractions, Prismic, Javascript, Next.js |
| 49 | Cyera AI Guardian | 2026-11 | Business & Corporate, Web & Interactive, WebGL, UI design, Startups |
| 50 | Creative Reference Library | 2026-11 | Art & Illustration, Culture & Education, Web & Interactive, Animation, Typography, WebGL, Gallery, GSAP, UI design, Webflow |
| 51 | ZIRKA Interceptor | 2026-11 | Other, Technology, Web & Interactive, Animation, 3D, Interaction Design, Microinteractions, Webflow, After Effects, Blender |
| 52 | Extrafazant | 2026-11 | Design Agencies, Film & TV, Typography, Illustration, GSAP, Photo & Video, Microinteractions, Contentful, Webflow |
| 53 | Justin Jefferson | 2026-11 | Fashion, Film & TV, Sports, Animation, Scrolling, Sound-Audio, GSAP, Three.js, 3D, Gestures / Interaction, Photo & Video, Next.js |
| 54 | ViV | 2026-11 | Design Agencies, Clean, Flat Design, Minimal, Photography, Photo & Video, Figma |
| 55 | Agrumea Farm | 2026-11 | Food & Drink, Promotional, Animation, Navigation Menu, Typography, GSAP, Three.js, 3D, Interaction Design, Header Design, Nuxt.js |
| 56 | Grail | 2026-11 | Games & Entertainment, Mobile & Apps, Promotional, Scrolling, Single page, WebGL, Storytelling, 3D, Filters and Effects, Footer Design, Matter.js, Blender |
| 57 | DeepBook | 2026-11 | Business & Corporate, Technology, Web & Interactive, Clean, Graphic design, Data Visualization, After Effects, Figma |
| 58 | Grids | 2026-11 | Culture & Education, Web & Interactive, Animation, Clean, Typography, WebGL, Experimental, GSAP, Interaction Design, Contentful, Locomotive Scroll |
| 59 | Dont Look up game | 2026-11 | Games & Entertainment, Web & Interactive, Animation, Clean, Minimal, Illustration, Experimental, Storytelling, GSAP, Three.js, 3D, Vanilla JS |
| 60 | MECHA | 2026-10 | Business & Corporate, Technology, Animation, Parallax, GSAP, Three.js, Microinteractions, Footer Design, Webflow |
| 61 | Spyker Cars | 2026-10 | E-Commerce, Web & Interactive, Parallax, Scrolling, WebGL, Transitions, Gallery, Storytelling, GSAP, 3D, Luxury |
| 62 | Unbelievably Crap | 2026-10 | Web & Interactive, Clean, WebGL, Photography, Experimental, Storytelling, Three.js, Filters and Effects, Interaction Design, UI design, Footer Design, BARBA.js |
| 63 | G. Colombel — Portfolio 2026 | 2026-10 | Promotional, Web & Interactive, Animation, Portfolio, WebGL, Experimental, Gallery, Sound-Audio, Three.js, 3D, About Page, Javascript |
| 64 | Awards Racing | 2026-10 | Games & Entertainment, Web & Interactive, Animation, WebGL, Transitions, Experimental, Three.js, Filters and Effects, Nuxt.js |
| 65 | A24 | 2026-10 | Technology, Web & Interactive, Animation, Clean, Portfolio, Experimental, Gallery, GSAP, Three.js, 3D, UI design, BARBA.js |
| 66 | Forge Automotive | 2026-10 | Business & Corporate, Other, Animation, Infinite Scroll, Parallax, Scrolling, WebGL, Transitions, Storytelling, GSAP, Next.js, Luxury |
| 67 | Brandon Yasin | 2026-10 | Design Agencies, Web & Interactive, Animation, Minimal, Photographic, Portfolio, Typography, Unusual Navigation, GSAP, Nuxt.js, Sass, Luxury |
| 68 | ESR Bespoke | 2026-10 | Business & Corporate, Promotional, Big Background Images, Clean, Footer Design, After Effects, Figma, Sanity, Luxury |
| 69 | Emotion Agency | 2026-10 | Design Agencies, Technology, Web & Interactive, Animation, Portfolio, Typography, Transitions, Sound-Audio, Storytelling, GSAP, Three.js, Nuxt.js |
| 70 | Ascension — Pegassi® | 2026-10 | Music & Sound, Animation, GSAP, Three.js, 3D, Microinteractions, Nuxt.js |
| 71 | Cartier - Le Chœur des Pierres | 2026-10 | Web & Interactive, Animation, Clean, Colorful, WebGL, Luxury |
| 72 | FORMAT | 2026-10 | Culture & Education, Web & Interactive, Animation, Clean, CSS, Scrolling, Typography, Transitions, Experimental, GSAP, Interaction Design, Matter.js |
| 73 | Signal-A Studio | 2026-10 | Design Agencies, Web & Interactive, Clean, Minimal, Portfolio, Typography, Webflow, Figma |
| 74 | Belgrade Arbor | 2026-10 | Architecture, Web & Interactive, Navigation Menu, Video, Transitions, GSAP, Three.js, 3D, Real Estate, Interaction Design, next.js, Next.js |
| 75 | OFFFForum | 2026-10 | Events, Animation, Clean, Gallery, GSAP, About Page, Nuxt.js, Netlify |
| 76 | Overworld Audio | 2026-10 | Games & Entertainment, Music & Sound, Animation, Sound-Audio, Three.js, 3D, Nuxt.js, Sanity |
| 77 | Huy Phan Vol.2 | 2026-10 | Promotional, Web & Interactive, Clean, Portfolio, Typography, Illustration, GSAP, Three.js, Filters and Effects, About Page, Framer |
| 78 | Neutomni | 2026-10 | Design Agencies, Web & Interactive, Animation, Retro, Scrolling, Typography, Storytelling, GSAP, Footer Design, Webflow, Figma |
| 79 | Heron AI | 2026-10 | Architecture, Technology, Web & Interactive, Animation, Scrolling, Storytelling, GSAP, Content architecture, Interaction Design, Footer Design, Webflow, Canvas API |
| 80 | Nick Ho | 2026-10 | Games & Entertainment, Sports, Web & Interactive, Animation, GSAP, Three.js, 3D, Interaction Design, Webflow |
| 81 | LPAS | 2026-10 | Architecture, Web & Interactive, Wordpress, Portfolio, Responsive Design, GSAP, UI design, About Page, Header Design, Footer Design, Figma |
| 82 | Maria Vasilyeva Portfolio | 2026-10 | Other, Promotional, Web & Interactive, Animation, CSS, Navigation Menu, Portfolio, Typography, WebGL, Interaction Design, UI design, Sanity |
| 83 | Odyssée | 2026-10 | Animation, Clean, Minimal, Transitions, GSAP, Microinteractions, Next.js, Sanity, Luxury |
| 84 | twks | 2026-10 | Design Agencies, Portfolio, Typography, Gallery, Interaction Design, Contact Page, Microinteractions, Figma |
| 85 | Lidar Drone Scanning | 2026-10 | Design Agencies, Technology, Web & Interactive, Animation, WebGL, Transitions, Storytelling, Three.js, 3D, Gestures / Interaction, Microinteractions, Next.js |
| 86 | Santioni Spirits | 2026-10 | Art & Illustration, Food & Drink, Web & Interactive, Animation, Typography, WebGL, Illustration, Sound-Audio, Storytelling, Interaction Design |
| 87 | EDOLUS | 2026-10 | Music & Sound, Technology, Animation, WebGL, Experimental, Storytelling, GSAP, GLSL, 3D, Interaction Design |
| 88 | Tengile Malamala Collection | 2026-10 | Hotel / Restaurant, Big Background Images, Menu - Horizontal, Storytelling, React, Photo & Video, UI design, Microinteractions, Sanity, Social responsibility, AWS, Luxury |
| 89 | Milledollars | 2026-10 | Film & TV, Animation, GSAP, UI design, Vue.js, Contentful |
| 90 | Colonia Zacamil | 2026-10 | Art & Illustration, Institutions, WebGL, Three.js, 3D, Vue.js, Social responsibility |
| 91 | CoMinVi | 2026-09 | Business & Corporate, Other, Technology, Animation, Graphic design, Content architecture, Webflow, Javascript, Figma |
| 92 | Jesper Landberg | 2026-09 | Web & Interactive, Animation, Infinite Scroll, GSAP, Three.js, Nuxt.js |
| 93 | Butter | 2026-09 | Business & Corporate, Mobile & Apps, Web & Interactive, App Style, WebGL, React, 3D, Filters and Effects, P5.js |
| 94 | Realevate | 2026-09 | Business & Corporate, Animation, Fullscreen, Menu - Horizontal, Node.js, GSAP, Real Estate, Microinteractions, Javascript |
| 95 | MEER MOHSIN | 2026-09 | Business & Corporate, Design Agencies, Web & Interactive, Animation, HTML5, Storytelling, GSAP, Three.js, 3D |
| 96 | The Tie-break | 2026-09 | Fashion, Games & Entertainment, Colorful, Fullscreen, WebGL, Experimental, Three.js, Photo & Video |
| 97 | Moto Finance | 2026-09 | Technology, Big Background Images, Parallax, Scrolling, Single page, GSAP, Three.js, 3D, Startups, Webflow, Luxury |
| 98 | Sobha Privy Collection | 2026-09 | Architecture, Animation, Parallax, WebGL, Three.js, 3D, Real Estate, Luxury |
| 99 | bleibtgleich'26 | 2026-09 | Art & Illustration, Promotional, Portfolio, Experimental, GSAP, Filters and Effects, Webflow |
| 100 | Gil Huybrecht | 2026-09 | Design Agencies, Promotional, Web & Interactive, Clean, Infinite Scroll, Portfolio, Typography, WebGL, Gallery, Microinteractions, Next.js, DatoCMS |
| 101 | Pensatori Irrazionali | 2026-09 | Design Agencies, Technology, Web & Interactive, Navigation Menu, Portfolio, WebGL, GSAP, Three.js, Photo & Video, Contact Page, Microinteractions, 404 pages |
| 102 | Boc.Studio | 2026-09 | Design Agencies, Technology, Web & Interactive, Big Background Images, Clean, Graphic design, Typography, Microinteractions, 404 pages, Vercel, Sanity, Framer |
| 103 | Noho | 2026-09 | Web & Interactive, Animation, Clean, Single page, WebGL, GSAP, 3D, UI design, Webflow, Social responsibility |
| 104 | LxL Creative | 2026-09 | Film & TV, Colorful, Navigation Menu, Transitions, GSAP, Microinteractions, BARBA.js, Webflow |
| 105 | L.I.S.A. | 2026-09 | Design Agencies, Technology, Animation, WebGL, Experimental, GSAP, 3D, Content architecture, Blender |
| 106 | Aspen Search | 2026-09 | Business & Corporate, Technology, Web & Interactive, Minimal, Single page, Typography, Three.js, Next.js, Sanity |
| 107 | Léo Parpeix - Portfolio 2026 | 2026-09 | Promotional, Web & Interactive, Animation, Portfolio, Typography, WebGL, Transitions, Experimental, 3D, Microinteractions, After Effects, Blender |
| 108 | The Tuscan Journey Begins | 2026-09 | Fashion, Music & Sound, Web & Interactive, WebGL, Illustration, Sound-Audio, Storytelling, GSAP, Gestures / Interaction, Interaction Design, UI design, Vue.js |
| 109 | Warm & Fuzzy | 2026-09 | Design Agencies, Animation, Colorful, Portfolio, Transitions, 3D, Photo & Video, Motion, Figma, Next.js |
| 110 | White Desert | 2026-09 | Hotel / Restaurant, Gallery, GSAP, Photo & Video, Contentful, Vercel, Next.js, Luxury |
| 111 | Cerebrium | 2026-09 | Technology, Web & Interactive, App Style, Data Visualization, Storytelling, GSAP, Three.js, 3D, UI design, Microinteractions, Startups, Cinema 4D |
| 112 | USAvionix | 2026-09 | Technology, WebGL, Storytelling, 3D, Startups, Next.js |
| 113 | Seasats | 2026-09 | Business & Corporate, Institutions, Clean, Infinite Scroll, Unusual Navigation, Menu - Vertical, 3D, Footer Design, Startups, Javascript, Cinema 4D |
| 114 | Why Zero | 2026-09 | Culture & Education, Technology, Single page, Sound-Audio, Storytelling, GSAP, Three.js, 3D, Gestures / Interaction, Filters and Effects, Startups, Blender |
| 115 | United Carriers | 2026-09 | Business & Corporate, Web & Interactive, Icons, Transitions, Responsive, Storytelling, GSAP, Three.js, 3D, Microinteractions, Webflow |
| 116 | Gionatan Nese '26 | 2026-09 | Web & Interactive, Infinite Scroll, Minimal, Portfolio, Typography, WebGL, Sound-Audio, GSAP, Three.js, 3D |
| 117 | Illoca | 2026-09 | Architecture, Culture & Education, Animation, Colorful, Scrolling, WebGL, 3D, Microinteractions, Startups |
| 118 | Trevor Noah | 2026-09 | Culture & Education, Promotional, Web & Interactive, Colorful, Typography, WebGL, Storytelling, Webflow |
| 119 | Paul Kalkbrenner | 2026-09 | Art & Illustration, Music & Sound, Web & Interactive, Big Background Images, Clean, Flat Design, Portfolio, Gallery, Webflow, After Effects, Figma |
| 120 | Squarespace Foundations | 2026-09 | Design Agencies, Promotional, Web & Interactive, Graphic design, HTML5, Scrolling, Transitions, Storytelling, GSAP, Interaction Design, UI design, Javascript |
| 121 | ERA Residence | 2026-08 | Architecture, Parallax, Storytelling, GSAP, Real Estate, Photo & Video, Webflow, Luxury |
| 122 | Aardvark Book Club | 2026-08 | Culture & Education, E-Commerce, Animation, Colorful, Typography, Transitions, GSAP, 3D, Gestures / Interaction, BARBA.js, Webflow |
| 123 | HOBRO DIGITAL | 2026-08 | Business & Corporate, Design Agencies, Technology, Animation, Clean, Colorful, Node.js, GSAP, 3D, UI design, Figma |
| 124 | Decathlon Yestalgia | 2026-08 | E-Commerce, Animation, Colorful, HTML5, Typography, GSAP, Javascript |
| 125 | Sharplink | 2026-08 | Business & Corporate, Institutions, Animation, GSAP, Three.js, 3D, Footer Design, Vue.js |
| 126 | Ai in Design Report 2026 | 2026-08 | Magazine / Newspaper / Blog, Business & Corporate, Design Agencies, Animation, Colorful, Responsive Design, Data Visualization, Storytelling, UI design, Figma, Framer |
| 127 | MIU MIU A House that we shaped | 2026-08 | Fashion, Promotional, Colorful, Fullscreen, WebGL, Storytelling, Three.js, Luxury |
| 128 | /zeroz Brand Site | 2026-08 | E-Commerce, Food & Drink, Technology, Scrolling, Typography, WebGL, Storytelling, Three.js, 3D, Header Design, Microinteractions, Blender |
| 129 | Kononenko Architectural Bureau | 2026-08 | Architecture, Business & Corporate, Animation, Clean, Minimal, Real Estate, Content architecture, Interaction Design, About Page, Figma |
| 130 | The state of the gallery | 2026-08 | Technology, Web & Interactive, Scrolling, Single page, WebGL, Data Visualization, Experimental, Three.js, React, 3D, Filters and Effects, About Page |
| 131 | Oimachi | 2026-08 | Design Agencies, Technology, Web & Interactive, Clean, Portfolio, Typography, GSAP, Webflow |
| 132 | Cipher | 2026-08 | Design Agencies, Web & Interactive, Portfolio, Experimental, GSAP, Gestures / Interaction, Interaction Design, Nuxt.js |
| 133 | LIKOVA | 2026-08 | Business & Corporate, Responsive Design, WebGL, Three.js, 3D, Real Estate, Luxury |
| 134 | Michael Gatt | 2026-08 | Film & TV, Music & Sound, Promotional, Portfolio, WebGL, Storytelling, Interaction Design, Microinteractions, Project Page, 404 pages, Vue.js, Nuxt.js |
| 135 | The Watch | 2026-08 | Web & Interactive, WebGL, 360, Experimental, Three.js, 3D, Project Page, Luxury |
| 136 | SSTR - Friction Reduction | 2026-08 | Business & Corporate, Technology, Web & Interactive, Animation, Clean, Minimal, Typography, Data Visualization, GSAP, Interaction Design, BARBA.js, Astro |
| 137 | PX PUSH | 2026-08 | Business & Corporate, Design Agencies, Technology, Animation, Portfolio, Retro, WebGL, GSAP, 404 pages, Nuxt.js |
| 138 | HAOQI.DESIGN | 2026-08 | Design Agencies, Web & Interactive, Portfolio, Scrolling, WebGL, Gallery, 3D, UI design, next.js, Figma, Next.js |
| 139 | Mosby's Files | 2026-08 | Architecture, Technology, Animation, Navigation Menu, Unusual Navigation, Transitions, Experimental, GSAP, Interaction Design, Footer Design, Vue.js |
| 140 | Revelatio Studio | 2026-08 | Promotional, Web & Interactive, Clean, Unusual Navigation, WebGL, Photography, GSAP, Interaction Design, Header Design, Microinteractions, Footer Design, Webflow |
| 141 | Studio K95 | 2026-08 | Design Agencies, Animation, Portfolio, Responsive Design, Web Fonts, GSAP, Three.js, 3D, 404 pages, Nuxt.js |
| 142 | NOTHIN' | 2026-08 | Design Agencies, Web & Interactive, Parallax, Portfolio, Scrolling, WebGL, Experimental, GSAP, 3D, Photo & Video, Microinteractions, Webflow |
| 143 | Produx Design | 2026-08 | Design Agencies, Animation, GSAP, Three.js, 3D, Filters and Effects, 404 pages, Next.js |
| 144 | Vero New-York | 2026-08 | E-Commerce, Web & Interactive, Animation, Big Background Images, Fullscreen, Parallax, Typography, WebGL, Next.js, Sanity, Luxury |
| 145 | 20 Years Inspired by People | 2026-08 | Other, Promotional, Web & Interactive, Animation, Typography, Storytelling, GSAP, Next.js, Tailwind |
| 146 | No Art | 2026-08 | Art & Illustration, Events, Animation, Sound-Audio, GSAP, Shopify, 3D, UI design, Microinteractions, Webflow, Storesynk |
| 147 | Alethia | 2026-08 | Business & Corporate, Other, Animation, Scrolling, Storytelling, Interaction Design, UI design, Figma, Framer |
| 148 | Serotoninn | 2026-08 | E-Commerce, Fashion, Clean, Wordpress, Navigation Menu, Gallery, GSAP, Footer Design, 404 pages, Swiper.js, Luxury |
| 149 | Lacoste Ace Breaker | 2026-08 | Fashion, Games & Entertainment, Sports, Fullscreen, Unusual Navigation, WebGL, Three.js, 3D |
| 150 | Hearst Exhibit 2026 | 2026-08 | Magazine / Newspaper / Blog, Web & Interactive, Clean, Photographic, Scrolling, Typography, WebGL, Photography, Gallery, GSAP, Microinteractions, Vercel |
| 151 | Noomo Showcase | 2026-08 | Design Agencies, Promotional, Web & Interactive, Animation, Scrolling, WebGL, Data Visualization, Storytelling, GSAP, Three.js, 3D, Interaction Design |
| 152 | 2xA Studio | 2026-07 | Design Agencies, Animation, CSS, Graphic design, HTML5, Typography, Responsive, Javascript |
| 153 | CIAO ENERGY - LAUNCH WEBSITE | 2026-07 | Food & Drink, Promotional, Animation, Clean, Infinite Scroll, Experimental, Sound-Audio, Three.js, 3D, Webflow, Blender |
| 154 | Made With Gsap | 2026-07 | Culture & Education, Technology, Web & Interactive, Animation, Clean, Scrolling, GSAP, Gestures / Interaction, Vanilla JS |
| 155 | Obys® Experiment Space | 2026-07 | Art & Illustration, Design Agencies, Animation, Clean, Typography, WebGL, Experimental, Gallery, GSAP, Three.js, 3D |
| 156 | Lama Lama | 2026-07 | Design Agencies, E-Commerce, Web & Interactive, Animation, Graphic design, WebGL, GSAP, Javascript |
| 157 | TRIONN | 2026-07 | Design Agencies, Technology, Web & Interactive, Animation, Portfolio, GSAP, Three.js, 3D, Interaction Design, Microinteractions, 404 pages, Next.js |
| 158 | Partizan | 2026-07 | Design Agencies, Film & TV, Portfolio, WebGL, Transitions, GSAP, Three.js, Filters and Effects, 404 pages |
| 159 | Artem Shcherbakov | 2026-07 | Design Agencies, Film & TV, Animation, Portfolio, GSAP, Three.js, Photo & Video, About Page, Project Page, 404 pages, Next.js |
| 160 | Spotify Wrapped Party | 2026-07 | Games & Entertainment, Mobile & Apps, Music & Sound, Animation, WebGL, Transitions, Data Visualization, Sound-Audio, GSAP, Firebase |
| 161 | NORMAL IS BORING | 2026-07 | Architecture, Animation, Clean, Wordpress, CSS, Graphic design, Typography, Photography, Transitions, GSAP, UI design, Luxury |
| 162 | Dragonfly Redux | 2026-07 | Business & Corporate, Other, Technology, Scrolling, WebGL, Menu - Vertical, GSAP, 3D, Filters and Effects, Vue.js |
| 163 | Lacoste — Polo Factory | 2026-07 | Architecture, Fashion, Games & Entertainment, Colorful, Fullscreen, WebGL, Three.js, 3D |
| 164 | Glitch&Grit | 2026-07 | Design Agencies, Film & TV, Portfolio, Typography, Video, Transitions, Photo & Video, Footer Design, Webflow, Figma |
| 165 | IZANAMI | 2026-07 | Art & Illustration, Business & Corporate, Scrolling, Typography, WebGL, Storytelling, GSAP, Copy design, Figma |
| 166 | Hiroto Sato | 2026-07 | Web & Interactive, Portfolio, WebGL, GSAP, 3D, Blender |
| 167 | CoffeeTech® | 2026-07 | Business & Corporate, Technology, Clean, Minimal, Transitions, 360, GSAP, 3D, Webflow, Javascript |
| 168 | RISK | 2026-07 | Film & TV, Animation, Fullscreen, Horizontal Layout, Infinite Scroll, WebGL, Transitions, Filters and Effects, Webflow, Figma |
| 169 | House of Honey | 2026-07 | Architecture, Culture & Education, Minimal, Portfolio, Typography, Copy design, Interaction Design, Microinteractions, Motion, Next.js, Sanity, Luxury |
| 170 | PP Neue Montreal | 2026-07 | Promotional, Web & Interactive, Animation, Clean, Colorful, Fullscreen, Graphic design, Experimental, Footer Design, Motion, Figma, Framer |
| 171 | Longbow | 2026-07 | Promotional, Technology, Web & Interactive, Typography, Photo & Video, UI design, Footer Design, Webflow, Figma |
| 172 | Vectr | 2026-07 | Technology, Animation, WebGL, Transitions, Storytelling, Three.js, 3D, Startups, Astro |
| 173 | 21 Hrs On The Moon | 2026-07 | Culture & Education, Photographic, WebGL, Photography, Experimental, Sound-Audio, Storytelling, 3D, Figma |
| 174 | Brunello Cucinelli - AI E-com | 2026-07 | E-Commerce, Fashion, Clean, HTML5, Unusual Navigation, Interaction Design, Luxury |
| 175 | Julien Calot | 2026-07 | Art & Illustration, Animation, Big Background Images, Infinite Scroll, Portfolio, WebGL, Gallery, 404 pages, Webflow, Figma, Luxury |
| 176 | Depo Luxe | 2026-07 | Film & TV, Animation, Clean, Navigation Menu, Photo & Video, Microinteractions, 11ty, Luxury |
| 177 | MONOLOG | 2026-07 | Design Agencies, Clean, Flat Design, Typography, GSAP, Three.js, Webflow |
| 178 | Hildén & Kaira | 2026-07 | Business & Corporate, Film & TV, Social Integration, GSAP, UI design, Header Design, Microinteractions, Footer Design, Contentful, Webflow, Social responsibility |
| 179 | Radian | 2026-07 | E-Commerce, Sports, Animation, Scrolling, Video, GSAP, Interaction Design, Header Design, Project Page, BARBA.js, Startups, Webflow |
| 180 | Bucks Sauce | 2026-07 | E-Commerce, Food & Drink, Icons, Menu - Vertical, GSAP, UI design, About Page, Microinteractions, Startups, Vercel, Javascript |
| 181 | Units | 2026-07 | Business & Corporate, Culture & Education, Hotel / Restaurant, Colorful, Scrolling, WebGL, Illustration, Transitions, Gallery, Contentful, Lottie, Javascript |
| 182 | Wembi | 2026-07 | Business & Corporate, Technology, Clean, Colorful, Minimal, GSAP, Craft CMS, Startups, Nuxt.js |
| 183 | Son Daven | 2026-06 | E-Commerce, Food & Drink, Hotel / Restaurant, Animation, Scrolling, WebGL, Storytelling, GSAP, UI design, Microinteractions, Webflow |
| 184 | NRG \| Build Your Data Center | 2026-06 | Business & Corporate, Animation, Colorful, Fullscreen, HTML5, Scrolling, About Page, Microinteractions, Javascript, Figma |
| 185 | Meech213 | 2026-06 | Fashion, Web & Interactive, CSS, Fullscreen, Portfolio, Photography, Gallery, Webflow, Javascript |
| 186 | IVRESS SPIN A TALE | 2026-06 | Technology, Web & Interactive, WebGL, Transitions, Storytelling, 3D |
| 187 | Podium | 2026-06 | Film & TV, Sports, Portfolio, Single page, WebGL, Photography, Transitions, GSAP, Three.js, 3D, Photo & Video, Microinteractions |
| 188 | Ten Years Away | 2026-06 | Art & Illustration, Animation, Scrolling, WebGL, Transitions, Storytelling, GSAP, Three.js, 3D, Gestures / Interaction |
| 189 | IL CAPO PRODUCTION | 2026-06 | Film & TV, Animation, Portfolio, Photo & Video, Prismic, Next.js, Tailwind |
| 190 | Wolverine Worldwide | 2026-06 | Business & Corporate, Fashion, Sports, Big Background Images, Clean, GSAP, Craft CMS, Photo & Video, UI design, Locomotive Scroll |
| 191 | Sui | 2026-06 | Business & Corporate, Technology, Web & Interactive, Animation, Filters and Effects, Content architecture, After Effects, Figma |
| 192 | EverSwap | 2026-06 | Technology, Web & Interactive, WebGL, Illustration, Storytelling, 3D, Startups, Figma, Blender |
| 193 | digitalists | 2026-06 | Art & Illustration, Design Agencies, Web & Interactive, Animation, Wordpress, Colorful, Infinite Scroll, WebGL, Three.js, 3D, Gestures / Interaction |
| 194 | RPA COMUNICACIÓN | 2026-06 | Events, Animation, Wordpress, Colorful, CSS, Typography, Transitions, GSAP, Microinteractions |
| 195 | Balmoral | 2026-06 | E-Commerce, Fashion, Sports, Clean, Fullscreen, Shopify |
| 196 | Indigo Laboratory | 2026-06 | Fashion, Music & Sound, Animation, Single page, Experimental, Sound-Audio, Storytelling, GSAP, Microinteractions, Nuxt.js, Curtains.js |
| 197 | Gucci: Mystery Unfolds | 2026-06 | Fashion, Games & Entertainment, Web & Interactive, Animation, App Style, Storytelling, GSAP, Gestures / Interaction, Interaction Design, UI design, GraphQL |
| 198 | Fauna Robotics | 2026-06 | Technology, Colorful, Graphic design, Icons, Illustration, Gestures / Interaction, Interaction Design, Startups, Webflow |
| 199 | Elva | 2026-06 | Design Agencies, Mobile & Apps, Web & Interactive, Animation, Responsive Design, Single page, WebGL, GSAP, Three.js, Forms and Input, Filters and Effects, UI design |
| 200 | sakazuki | 2026-06 | Culture & Education, Food & Drink, Animation, Graphic design, Photographic, Experimental, Figma, Adobe Illustrator |
| 201 | Crav Burgers | 2026-06 | E-Commerce, Food & Drink, Hotel / Restaurant, Animation, Colorful, SVG, Typography, Web Fonts, GSAP, 404 pages, next.js, Next.js |
| 202 | Tresmares Capital | 2026-06 | Business & Corporate, Institutions, Animation, Clean, Minimal, Parallax, Scrolling, SVG, GSAP, Startups, Vanilla JS |
| 203 | Serve Robotics | 2026-06 | Business & Corporate, Technology, Web & Interactive, Storytelling, React, Interaction Design, Microinteractions, Tailwind, Sanity |
| 204 | Hubtown | 2026-06 | Business & Corporate, Animation, HTML5, WebGL, Experimental, Storytelling, GSAP, 3D, Real Estate, Interaction Design |
| 205 | Pacôme Pertant Portfolio | 2026-06 | Art & Illustration, Music & Sound, Promotional, Animation, Portfolio, Scrolling, Transitions, GSAP, Three.js, 3D, Microinteractions, Nuxt.js |
| 206 | The Power of Storytelling | 2026-06 | Design Agencies, Promotional, Animation, Scrolling, WebGL, Transitions, Storytelling, GSAP, Three.js, 3D, UI design, Luxury |
| 207 | SOHub | 2026-06 | Design Agencies, Technology, Web & Interactive, Clean, Minimal, Portfolio, Transitions, GSAP, Contact Page, Footer Design, Next.js, Sanity |
| 208 | Apechain | 2026-06 | Business & Corporate, Technology, Colorful, WebGL, Experimental, 3D, Interaction Design, Next.js |
| 209 | Steven.com | 2026-06 | Business & Corporate, Animation, Parallax, Unusual Navigation, WebGL, Experimental, Storytelling, Three.js, 3D, Startups, Webflow |
| 210 | Truck’N Roll® | 2026-06 | Business & Corporate, Events, Promotional, Clean, Photographic, Typography, Craft CMS, Javascript, Locomotive Scroll |
| 211 | REF Digital | 2026-06 | Design Agencies, Animation, Portfolio, GSAP, GLSL, About Page, Header Design, Microinteractions, Project Page, Nuxt.js |
| 212 | Hashgraph Ventures | 2026-06 | Business & Corporate, Technology, Animation, Storytelling, Three.js, 3D, Nuxt.js, Sanity |
| 213 | Floema | 2026-05 | Business & Corporate, E-Commerce, Promotional, Photographic, WebGL, Storytelling, GSAP, 3D, Header Design, Nuxt.js |
| 214 | Vaulk | 2026-05 | Architecture, Parallax, Video, GSAP, Real Estate, Vue.js, Nuxt.js |
| 215 | ZettaJoule | 2026-05 | Technology, Animation, Big Background Images, Clean, Fullscreen, Video, 3D, Webflow, Figma, Blender |
| 216 | Sowieso Wero | 2026-05 | Business & Corporate, E-Commerce, Technology, Animation, Colorful, Scrolling, Transitions, Storytelling, GSAP, Nuxt.js, Lottie |
| 217 | Cdiscount - Jumping Max | 2026-05 | E-Commerce, Games & Entertainment, Promotional, Colorful, Three.js, 3D |
| 218 | AIR | 2026-05 | Architecture, Business & Corporate, Minimal, WebGL, Three.js, Real Estate |
| 219 | Razorpay Sprint 26 | 2026-05 | Art & Illustration, Technology, Web & Interactive, Animation, Scrolling, WebGL, Illustration, Three.js, 3D, Interaction Design, Microinteractions, Webflow |
| 220 | Cartier Watches & Wonders 2026 | 2026-05 | Promotional, Scrolling, Experimental, Three.js, GLSL, 3D, Gestures / Interaction, Blender, Luxury |
| 221 | Aimee's Papercraft World | 2026-05 | Art & Illustration, Web & Interactive, Colorful, Infinite Scroll, Unusual Navigation, Storytelling, Three.js, React, 3D, Blender |
| 222 | Cleo AI | 2026-05 | Business & Corporate, Technology, Web & Interactive, Clean, Responsive Design, Transitions, Data Visualization, Storytelling, React, Interaction Design, Next.js, Framer |
| 223 | Sidewave | 2026-05 | Business & Corporate, Technology, Web & Interactive, Animation, HTML5, Portfolio, Unusual Navigation, WebGL, Storytelling, 3D, Interaction Design, Unity |
| 224 | La Revoltosa | 2026-05 | Art & Illustration, Food & Drink, Web & Interactive, Animation, WebGL, Illustration, Storytelling, GSAP, Three.js, 3D, Copy design, Interaction Design |
| 225 | aino.agency | 2026-05 | Design Agencies, Technology, Animation, Portfolio, Transitions, Data Visualization, Experimental, UI design, Microinteractions, Vanilla JS |
| 226 | Thorgal | 2026-05 | Art & Illustration, Animation, Parallax, WebGL, Illustration, Transitions, Sound-Audio, Storytelling, Motion, Astro |
| 227 | Capitolium | 2026-05 | Culture & Education, Fashion, Sports, Animation, Big Background Images, Fullscreen, Horizontal Layout, Photographic, GSAP, Nuxt.js, Typescript |
| 228 | KVS Studio | 2026-05 | Design Agencies, Technology, Web & Interactive, Animation, Responsive Design, WebGL, Sound-Audio, Three.js, 3D, UI design, Microinteractions, Vue.js |
| 229 | Enerblock | 2026-05 | Business & Corporate, GSAP, UI design, Microinteractions, Footer Design, Sanity, Astro |
| 230 | Juan Mora | 2026-05 | Design Agencies, Promotional, Web & Interactive, Colorful, Portfolio, Scrolling, GSAP, Interaction Design, About Page, Footer Design, Lottie, Webflow |
| 231 | fromanother.love | 2026-05 | Design Agencies, Animation, Clean, Colorful, Portfolio, React, Interaction Design, Prismic, Next.js |
| 232 | Happly | 2026-05 | Design Agencies, E-Commerce, Web & Interactive, Animation, Clean, Colorful, CSS, Parallax, Typography, Storytelling, Shopify, Figma |
| 233 | Outfit | 2026-05 | Design Agencies, E-Commerce, Fashion, Animation, Clean, Minimal, Photographic, GSAP, React, Shopify, Interaction Design, UI design |
| 234 | XOX | 2026-05 | Games & Entertainment, Web & Interactive, Animation, Colorful, WebGL, Experimental |
| 235 | Simonholm.studio | 2026-05 | Design Agencies, Promotional, Clean, Portfolio, Interaction Design, Webflow |
| 236 | Studio Namma | 2026-05 | Design Agencies, Web & Interactive, Animation, Navigation Menu, Portfolio, Transitions, GSAP, Contact Page, Footer Design, Webflow, Javascript |
| 237 | Marvell Tile & Stone | 2026-05 | Architecture, Business & Corporate, Big Background Images, Clean, Minimal, Transitions, React, Gestures / Interaction, Next.js, Luxury |
| 238 | ASTRODITHER | 2026-05 | Technology, Web & Interactive, Animation, Colorful, Fullscreen, Single page, WebGL, Experimental, Three.js, 3D, Filters and Effects, Astro |
| 239 | Obys | 2026-05 | Business & Corporate, Design Agencies, Web & Interactive, Portfolio, Scrolling, WebGL, Gallery, Storytelling, UI design, Project Page, Figma |
| 240 | Where Worlds Take Shape | 2026-05 | Games & Entertainment, Web & Interactive, Portfolio, Unusual Navigation, WebGL, Experimental, Storytelling, Three.js, GLSL, 3D, Gestures / Interaction, Interaction Design |
| 241 | Fourmula AI | 2026-05 | Web & Interactive, Animation, Navigation Menu, Scrolling, Typography, Photography, Transitions, GSAP, UI design, Startups, Webflow, Figma |
| 242 | Adcker | 2026-05 | Fashion, Web & Interactive, Animation, Clean, Wordpress, Portfolio, Typography, Photography, GSAP, Photo & Video, About Page, BARBA.js |
| 243 | Oryzo AI | 2026-04 | Art & Illustration, Design Agencies, Web & Interactive, WebGL, Transitions, Storytelling, GSAP, Three.js, 3D, Filters and Effects |
| 244 | Studio375 | 2026-04 | Business & Corporate, Design Agencies, Web & Interactive, Animation, Portfolio, Scrolling, Typography, WebGL, Transitions, GSAP, Next.js |
| 245 | PieterKoopt® | 2026-04 | Business & Corporate, Culture & Education, Animation, Scrolling, Storytelling, Microinteractions, Webflow |
| 246 | Silent House | 2026-04 | Events, Film & TV, Music & Sound, Clean, CSS, Minimal, Navigation Menu, Portfolio, GSAP, Project Page, Figma |
| 247 | Detroit Paris | 2026-04 | Art & Illustration, Fashion, Animation, Infinite Scroll, Scrolling, Typography, Photography, Transitions, GSAP, Footer Design, Webflow, Javascript |
| 248 | Wild Week - Athens | 2026-04 | Events, Clean, WebGL, Gestures / Interaction, Filters and Effects, Framer |
| 249 | Don Molinico | 2026-04 | Food & Drink, Animation, Big Background Images, Colorful, Navigation Menu, GSAP, Nuxt.js, Prismic |
| 250 | Ashley Brooke | 2026-04 | Business & Corporate, Design Agencies, Film & TV, Animation, Typography, Storytelling, GSAP, About Page, Microinteractions, Project Page, Webflow |
| 251 | Off Menu | 2026-04 | Design Agencies, Animation, Clean, CSS, Portfolio, Scrolling, Transitions, GSAP, Gestures / Interaction, Next.js |
| 252 | Jasmine Gunarto | 2026-04 | Art & Illustration, Wordpress, Graphic design, Portfolio, Illustration, Gallery, GSAP, UI design, Vite |
| 253 | Ruinart - Digital fresco | 2026-04 | Art & Illustration, Culture & Education, Food & Drink, Animation, Big Background Images, WebGL, Illustration, WebVR |
| 254 | Shader Development Studio | 2026-04 | Business & Corporate, Web & Interactive, Portfolio, Retro, WebGL, Experimental, Storytelling, Three.js, React, 3D, 404 pages, next.js |
| 255 | The Agency of Love & Logic | 2026-04 | Design Agencies, Graphic design, Portfolio, Responsive, GSAP, Interaction Design, UI design, Project Page, Sanity, Astro |
| 256 | Evolve | 2026-04 | Design Agencies, Animation, Clean, About Page, Footer Design, 404 pages, Webflow, Figma |
| 257 | Studio X | 2026-04 | Architecture, Business & Corporate, Design Agencies, Clean, Portfolio, Typography, Unusual Navigation, Transitions, GSAP, Footer Design, BARBA.js, Webflow |
| 258 | Max Mara - Jacket Circle | 2026-04 | Fashion, Animation, Big Background Images, HTML5, Illustration, Experimental, GSAP, PixiJS, 3D, Microinteractions, Luxury |
| 259 | Ravi Klaassens | 2026-04 | Design Agencies, Web & Interactive, Animation, Portfolio, Typography, Transitions, Experimental, GSAP, Interaction Design, UI design, BARBA.js, Webflow |
| 260 | The Obsidian Assembly | 2026-04 | Promotional, Big Background Images, Scrolling, Gallery, Filters and Effects, About Page, Project Page, Nuxt.js, Typescript, Luxury |
| 261 | NaughtyDuk© | 2026-04 | Design Agencies, Games & Entertainment, Music & Sound, Animation, Portfolio, WebGL, Gallery, GSAP, React, Interaction Design |
| 262 | Odd Ritual | 2026-04 | E-Commerce, Fashion, Clean, Minimal, GSAP, Three.js, About Page, BARBA.js, Contentful |
| 263 | MERSI | 2026-04 | Architecture, Animation, Horizontal Layout, Portfolio, Transitions, GSAP, Real Estate, Contact Page, Footer Design, Webflow, Figma, Luxury |
| 264 | ICOMAT | 2026-04 | Business & Corporate, Technology, Animation, Clean, CSS, Scrolling, Storytelling, UI design, Vue.js, Startups, Vercel |
| 265 | Nine To Five | 2026-04 | Architecture, Business & Corporate, Clean, Flat Design, Photography, Gallery, GSAP, Content architecture, Vue.js, Nuxt.js |
| 266 | Maxima Therapy | 2026-04 | Culture & Education, Animation, Colorful, Flat Design, Illustration, Transitions, GSAP, React, 404 pages, Lottie, Social responsibility |
| 267 | Champions For Good | 2026-04 | Art & Illustration, Business & Corporate, Sports, Animation, Colorful, Illustration, Transitions, Sound-Audio, Storytelling, GSAP, Lottie, Webflow |
| 268 | Artem Shcherban Portfolio | 2026-04 | Design Agencies, Other, Web & Interactive, Clean, Minimal, Portfolio, GSAP, Content architecture, Interaction Design, Webflow, Figma |
| 269 | SŌM | 2026-04 | E-Commerce, Food & Drink, Promotional, Animation, Infinite Scroll, Scrolling, WebGL, Transitions, GSAP, 3D, Interaction Design, Vercel |
| 270 | Artefakt | 2026-04 | Film & TV, Wordpress, Portfolio, Typography, WebGL, Transitions, GSAP, 3D, Photo & Video, Microinteractions |
| 271 | iyO | 2026-04 | E-Commerce, Technology, Web & Interactive, Infinite Scroll, Unusual Navigation, WebGL, Sound-Audio, Three.js, 3D, Interaction Design, UI design, Webflow, Storesynk |
| 272 | Vast | 2026-04 | Technology, Web & Interactive, Typography, WebGL, Transitions, Storytelling, Three.js, Photo & Video, Webflow |
| 273 | GQ & AP The Extraordinary Lab | 2026-03 | Fashion, Web & Interactive, Responsive Design, WebGL, Experimental, 3D, Gestures / Interaction, Nuxt.js, Blender |
| 274 | San Rita | 2026-03 | Design Agencies, Web & Interactive, Animation, Portfolio, Unusual Navigation, WebGL, Experimental, Storytelling, 3D, UI design, Next.js, DatoCMS |
| 275 | Fluid Glass | 2026-03 | Architecture, Business & Corporate, Clean, Horizontal Layout, Minimal, Portfolio, Unusual Navigation, GSAP, Real Estate, Footer Design, Nuxt.js, Vercel |
| 276 | Utopia Tokyo | 2026-03 | Games & Entertainment, Web & Interactive, Single page, Experimental, GSAP, 3D, Filters and Effects, UI design, Microinteractions, Footer Design, BARBA.js, Webflow |
| 277 | SUTÉRA | 2026-03 | Other, Technology, Animation, Single page, WebGL, Transitions, GSAP, Gestures / Interaction, Filters and Effects, Microinteractions, Nuxt.js |
| 278 | The Lookback | 2026-03 | Magazine / Newspaper / Blog, Culture & Education, Design Agencies, Horizontal Layout, Infinite Scroll, Transitions, Gallery, GSAP, Interaction Design, About Page, Vue.js, Netlify |
| 279 | Corentin Bernadou Portfolio | 2026-03 | Design Agencies, Web & Interactive, Animation, Clean, Infinite Scroll, Portfolio, Typography, WebGL, GSAP, UI design, Javascript |
| 280 | The Renaissance Edition | 2026-02 | E-Commerce, Technology, Web & Interactive, Animation, Parallax, WebGL, Transitions, Shopify, 3D, Gestures / Interaction, Interaction Design, Blender |
| 281 | Bruno's Portfolio | 2026-01 | Games & Entertainment, Web & Interactive, WebGL, GSAP, Three.js, 3D |
| 282 | MindMarket | 2025-12 | Art & Illustration, Culture & Education, Promotional, Animation, Colorful, Flat Design, Scrolling, Illustration, Storytelling, GSAP, Figma, DatoCMS |
| 283 | Lando Norris | 2025-11 | Promotional, Sports, Web & Interactive, Colorful, WebGL, GSAP, 3D, Gestures / Interaction, Webflow |
| 284 | Messenger | 2025-11 | Art & Illustration, Games & Entertainment, Web & Interactive, Colorful, WebGL, WebSockets, Storytelling, Three.js, 3D |
| 285 | Ponpon Mania | 2025-10 | Art & Illustration, Games & Entertainment, Web & Interactive, Parallax, Unusual Navigation, WebGL, Illustration, Storytelling, GSAP, 3D, Microinteractions, Nuxt.js |
| 286 | Terminal Industries | 2025-09 | Business & Corporate, Technology, Animation, CSS, Scrolling, Storytelling, Interaction Design, Vue.js, Startups, Vercel |
| 287 | Cartier Watches & Wonders 2025 | 2025-08 | Web & Interactive, Animation, Responsive Design, Scrolling, WebGL, Experimental, 3D, Gestures / Interaction, UI design, Motion, Luxury |
| 288 | Tracing Art | 2025-07 | Art & Illustration, Culture & Education, Institutions, Big Background Images, Clean, Colorful, Scrolling, Data Visualization, Content architecture |
| 289 | Montfort | 2025-06 | Business & Corporate, Web & Interactive, Scrolling, Responsive, 3D, Gestures / Interaction, UI design |
| 290 | Anime.js | 2025-05 | Technology, Web & Interactive, Animation, Scrolling, 3D |
| 291 | Navigate | 2025-04 | Games & Entertainment, Technology, Animation, Colorful, Scrolling, Illustration, Data Visualization, Storytelling, Startups |
| 292 | Siena Film Foundation | 2025-03 | Design Agencies, Film & TV, Institutions, Infinite Scroll, Navigation Menu, Transitions, Filters and Effects, Copy design, Microinteractions |
| 293 | Dropbox Brand | 2025-02 | Design Agencies, Animation, Colorful, Navigation Menu, Scrolling, Storytelling, Microinteractions |
| 294 | Immersive Garden website | 2025-01 | Web & Interactive, Animation, Experimental, 3D, Gestures / Interaction, UI design, Project Page, Contentful |
| 295 | David Whyte Experience | 2024-12 | Art & Illustration, Culture & Education, Animation, Colorful, Scrolling, Experimental, Storytelling, Gestures / Interaction, WooCommerce |
| 296 | The Line Studio | 2024-11 | Art & Illustration, Games & Entertainment, Animation, Graphic design, Typography, Startups |
| 297 | Kriss.ai | 2024-10 | Business & Corporate, Technology, Illustration, Transitions, Storytelling, 3D, Interaction Design, Startups |
| 298 | Watson | 2024-09 | Art & Illustration, Design Agencies, Web & Interactive, Responsive Design, Content architecture, Interaction Design, UI design, Project Page |
| 299 | Zentry | 2024-08 | Games & Entertainment, Web & Interactive, Colorful, Scrolling, Responsive, Sound-Audio, Storytelling, UI design, Startups |
| 300 | Igloo Inc | 2024-07 | Web & Interactive, Animation, Infinite Scroll, Transitions, 3D |
| 301 | Slosh Seltzer | 2024-06 | Design Agencies, Food & Drink, Web & Interactive, Colorful, Graphic design, Transitions, Microinteractions |
| 302 | Inkfish | 2024-05 | Design Agencies, Film & TV, Web & Interactive, Fullscreen, Parallax, Typography, Transitions, UI design, Microinteractions |
| 303 | Akaru | 2024-04 | Design Agencies, E-Commerce, Web & Interactive, Animation, Colorful, Unusual Navigation, Filters and Effects, UI design, About Page |
| 304 | Don't Board Me | 2024-03 | Business & Corporate, Events, Other, Colorful, Graphic design, Scrolling, Storytelling, UI design, 404 pages |
| 305 | Bennett & Clive | 2024-03 | Fashion, Film & TV, Flat Design, Minimal, Typography, Photography, Photo & Video, About Page, Footer Design |
| 306 | Active Theory V6 | 2024-02 | Design Agencies, Technology, Web & Interactive, Colorful, 3D, Filters and Effects |
| 307 | Opal Tadpole | 2024-01 | E-Commerce, Technology, Animation, Photographic, Single page, 3D, Interaction Design, Microinteractions, Startups |
| 308 | AIM — AI Modernism of Kharkiv | 2024-01 | Art & Illustration, Culture & Education, Fashion, Animation, Big Background Images, Clean, Typography, Storytelling, Interaction Design |
| 309 | The Fabulous Cartier Journey | 2023-12 | Fashion, Games & Entertainment, Animation, Big Background Images, Clean, Colorful, Experimental, 3D |
| 310 | Sculpting Harmony | 2023-11 | Architecture, Culture & Education, Music & Sound, Big Background Images, Typography, Video, Sound-Audio, Storytelling, Interaction Design |
| 311 | Lusion v3 | 2023-10 | Design Agencies, Promotional, Web & Interactive, Animation, Clean, 3D, About Page |
| 312 | Noomo Agency | 2023-09 | Design Agencies, Promotional, Web & Interactive, Animation, Scrolling, Storytelling, 3D, Interaction Design, UI design |
| 313 | Önnu Jónu Son | 2023-09 | Music & Sound, Promotional, Web & Interactive, Animation, Typography, Transitions, Sound-Audio, Interaction Design |
| 314 | Synchrodogs Portfolio | 2023-08 | Fashion, Web & Interactive, Animation, Photographic, Portfolio, Photography, Transitions, Interaction Design, Microinteractions |
| 315 | Aten7 | 2023-07 | Games & Entertainment, Web & Interactive, Animation, Responsive Design, Scrolling, Experimental, Storytelling, 3D, Gestures / Interaction |
| 316 | Pasqua Wines | 2023-06 | Business & Corporate, Food & Drink, Promotional, Animation, Fullscreen, Storytelling, 3D |
| 317 | C2 Montréal | 2023-05 | Business & Corporate, Events, Promotional, Animation, Colorful, Navigation Menu, Parallax, Transitions, Menu - Vertical |
| 318 | SILENCIO - DIGITAL PRODUCTS | 2023-04 | Design Agencies, Food & Drink, Web & Interactive, Graphic design, Scrolling, Sound-Audio, Storytelling, 3D, Interaction Design |
| 319 | Mana Yerba Mate | 2023-03 | E-Commerce, Food & Drink, Promotional, Animation, Colorful, Illustration, 3D, Footer Design, 404 pages, Shopify |
| 320 | Locomotive® | 2023-03 | Business & Corporate, Design Agencies, Web & Interactive, Portfolio, Photo & Video, About Page, Microinteractions |
| 321 | Unseen Studio | 2023-02 | Design Agencies, Web & Interactive, Animation, Transitions, Experimental, Sound-Audio, Storytelling, 3D, Interaction Design |
| 322 | The Hall of Zero Limits | 2023-01 | Architecture, Food & Drink, Promotional, Fullscreen, Scrolling, 3D |
| 323 | KPR | 2022-12 | Art & Illustration, Web & Interactive, Animation, Colorful, Scrolling, Experimental, Illustration, Storytelling, Interaction Design |
| 324 | Adobe X Bowie | 2022-11 | Art & Illustration, Culture & Education, Games & Entertainment, Typography, Unusual Navigation, Transitions, 360, Storytelling, UI design |
| 325 | Spotify -  Astrology Club | 2022-10 | Music & Sound, Animation, Colorful, CSS, HTML5, WebGL, Black, Blue, Yellow, Illustration |
| 326 | B/D® JAMS | 2022-09 | Design Agencies, Music & Sound, Colorful, Scrolling, Unusual Navigation, Black, White, Transitions, Experimental, Gallery, GSAP, Craft CMS, Microinteractions, Highway.js, After Effects, Javascript |
| 327 | Coastal World | 2022-08 | Business & Corporate, Games & Entertainment, Colorful, Blue, Green, Red, Three.js, Microinteractions, Vue.js |
| 328 | Unleashing Your Best Version | 2022-07 | Promotional, Technology, Web & Interactive, Colorful, Minimal, Typography, WebGL, Blue, Green, Red, Transitions, Storytelling, GSAP, Three.js, GLSL, 3D, Vue.js, Nuxt.js |
| 329 | The Other Side of Truth | 2022-06 | Scrolling, Single page, WebGL, Blue, Yellow, GSAP, PixiJS, 404 pages, Nuxt.js, Social responsibility |
| 330 | Persepolis Reimagined | 2022-06 | Architecture, Culture & Education, Web & Interactive, HTML5, Scrolling, WebGL, Brown, Red, Yellow, 360, Data Visualization, Storytelling, GSAP, 3D, Vue.js |
| 331 | Exo Ape | 2022-05 | Design Agencies, Web & Interactive, Big Background Images, Clean, Portfolio, Black, Silver, White, GSAP, Project Page, Nuxt.js, Vercel, After Effects, Figma, Adobe Photoshop |
| 332 | HAPE | 2022-04 | Fashion, Games & Entertainment, Technology, Animation, Single page, Black, Red, White, 3D |
| 333 | Welcome To The Continent | 2022-03 | Film & TV, Mobile & Apps, Web & Interactive, HTML5, Responsive Design, Unusual Navigation, WebGL, Black, Blue, Silver, Sound-Audio, Storytelling, GSAP, Copy design, UI design, Vue.js |
| 334 | Magical Reflections | 2022-02 | Art & Illustration, Technology, Clean, Unusual Navigation, WebGL, Black, Blue, White, Experimental, Gallery, 3D, Gestures / Interaction |
| 335 | The Unconventional Gallery | 2022-01 | Art & Illustration, Food & Drink, Animation, WebGL, Black, White, Yellow, Gallery, Gestures / Interaction, Interaction Design |
| 336 | 20 Years of Xbox Museum | 2021-12 | Events, Games & Entertainment, Promotional, Unusual Navigation, WebGL, Black, Blue, Green, Data Visualization, Storytelling, Filters and Effects, Microinteractions |
| 337 | Pangram Pangram Foundry | 2021-11 | Art & Illustration, E-Commerce, Promotional, Clean, CSS, HTML5, Parallax, Typography, Black, Silver, White, Shopify, Content architecture, UI design, Javascript, Locomotive Scroll |
| 338 | Star Atlas | 2021-11 | Games & Entertainment, Technology, Web & Interactive, Brown, Red, White, Storytelling, GSAP, Three.js, 3D, Filters and Effects |
| 339 | Miranda – Paper Portfolio | 2021-11 | Design Agencies, Web & Interactive, Navigation Menu, Portfolio, Typography, WebGL, Black, Brown, Illustration, GSAP, Three.js, Copy design, Project Page, Webflow |
| 340 | The Shift | 2021-10 | Business & Corporate, Animation, Clean, WebGL, Black, Red, White, GSAP, BARBA.js |
| 341 | Prometheus Fuels | 2021-05 | Business & Corporate, Technology, Web & Interactive, Animation, Clean, Colorful, Fullscreen, WebGL, Blue, Red, White, Storytelling, Filters and Effects |
| 342 | Umami Land | 2021-02 | Art & Illustration, Culture & Education, Food & Drink, Animation, App Style, WebGL, Blue, Green, Yellow, Illustration, 360, 3D, Interaction Design |
| 343 | Chungi Folio | 2021-01 | Art & Illustration, Promotional, Web & Interactive, Animation, Colorful, CSS Framework, Graphic design, HTML5, Blue, Pink, White, Illustration, GSAP, Microinteractions, 404 pages, Vue.js, Nuxt.js |
| 344 | Mammut Expedition Baikal | 2020-12 | E-Commerce, Fashion, Sports, CSS, Typography, Unusual Navigation, Blue, Orange, White, Gallery, Sound-Audio, Storytelling, React, Photo & Video, Contentful, next.js |
| 345 | Kode Sports Club | 2020-11 | Sports, Animation, Fullscreen, Blue, Green, Pink, Three.js, 3D |
| 346 | Dark: Official Netflix Guide | 2020-11 | Film & TV, Promotional, Web & Interactive, HTML5, WebGL, Black, Brown, Orange, Transitions, Data Visualization, Responsive, Sound-Audio, Storytelling, UI design |
| 347 | Synchronized studio | 2020-07 | Design Agencies, Promotional, Web & Interactive, Animation, CSS, HTML5, Parallax, Scrolling, Typography, WebGL, Black, Silver, White, Transitions, PixiJS, Microinteractions, Vue.js, Nuxt.js |
| 348 | Pioneer - Corn Revolutionized | 2020-07 | Business & Corporate, Web & Interactive, Scrolling, Black, 3D |
| 349 | Bruno Simon Portfolio | 2019-11 | Games & Entertainment, Web & Interactive, Animation, Orange, Yellow, Three.js, 3D, Gestures / Interaction |
| 350 | MA | 2019-08 | E-Commerce, Web & Interactive, Animation, CSS, HTML5, Blue, Red, Yellow, Responsive, Three.js, React, GLSL, IIS, 3D, Microinteractions |
| 351 | The Cool Club x FWA | 2019-08 | Art & Illustration, Games & Entertainment, Web & Interactive, Animation, Infinite Scroll, Scrolling, WebGL, Blue, Pink, Yellow, Illustration, Three.js, 3D, Interaction Design |
| 352 | Nomadic Tribe | 2019-02 | Art & Illustration, Web & Interactive, Animation, Colorful, Unusual Navigation, WebGL, Brown, Green, Yellow, Illustration, Experimental, Storytelling, 3D |
| 353 | Orano | 2018-11 | Business & Corporate, Web & Interactive, Parallax, Unusual Navigation, Black, White, Yellow, Transitions, Experimental, Storytelling, Three.js, 3D, UI design |
| 354 | koox | 2018-07 | Food & Drink, Hotel / Restaurant, Web & Interactive, Minimal, Responsive Design, WebGL, Green, Silver, White, Illustration, Node.js, GLSL |
| 355 | Frans Hals Museum | 2018-04 | Art & Illustration, Culture & Education, E-Commerce, Animation, Wordpress, CSS, Flat Design, HTML5, jQuery, Photographic, SVG, Typography, Green, Pink, Yellow, Gallery, Responsive, GSAP, PHP, Nginx, Backbone.js, Hammer.JS, Varnish |
| 356 | Active Theory v4 | 2018-01 | Design Agencies, Web & Interactive, Design Websites, Portfolio, Video, WebGL, Black, Green, Pink, Transitions, Three.js, Google App Engine, GLSL, 3D |
| 357 | The New Mobile Workforce | 2017-11 | Events, Sports, Technology, CSS, WebGL, Black, Blue, Red, Transitions, Experimental, Sound-Audio, Three.js, 3D |
| 358 | Simply Chocolate | 2017-10 | E-Commerce, Food & Drink, Promotional, Animation, Wordpress, Colorful, CSS, Fullscreen, HTML5, jQuery, Navigation Menu, Parallax, WebGL, Green, Pink, White, PHP, WooCommerce, React, PixiJS, Google Font API, Debian |

---

*Compiled in the basement. Data: awwwards.com listing pages (Sites of the Day, Sites of the Month, Sites of the Year).*
