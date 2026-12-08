# Handoff — globe portfolio exploration (2026-12-04)

**Nothing is committed, on purpose (Bruno: "we're not committing anything, leave the portfolio how it
is now, this will take long").** All of this lives only as uncommitted files in this worktree. Don't
commit, push or deploy without Bruno asking. The live portfolio (`main`, `claude/hero-game`) is untouched.

## The idea

Portfolio as a 3D earth in space. On arrival: space, the **top half of the earth**, intro line
("Hi, I'm Bruno… 8 years with companies across the globe. Explore to see my work"), a pin + small
card on Brazil (São Paulo, where Bruno lives). Drag or scroll turns the earth to the next job;
clicking a card flies in and expands into a full project page (editorial layout, top nav pill), then
back out to the globe.

Decisions so far:
- Pins mark each company's **headquarters**.
- Jobs ordered **by time, newest → oldest**.
- Project-page visual design: Bruno designs it himself in Figma.
- Pace: slow, do it properly. Globe look first.

## Where things are

| What | Where |
| --- | --- |
| Worktree | `personal/portfolio-worktrees/globe`, branch `claude/globe` (cut from `origin/main` at `65f1873`, no commits on top) |
| Dev server | port **4220** (4193 is Bruno's real portfolio, don't use it). Launch config `portfolio-globe` in `/Volumes/External Drive/.claude/launch.json`, or `cd app && npx vite --port 4220 --strictPort` |
| Globe code | `app/src/globe/` |
| Entry | `app/src/main.tsx` renders `GlobePage` instead of the old `App` (only uncommitted change to a tracked file) |
| Web textures | `app/public/textures/earth/` (day, night, ocean mask, clouds; webp, ~1.3 MB) |
| NASA originals | `app/scripts/nasa-src/` (public domain, credit "NASA Earth Observatory") |
| Texture script | `python3 app/scripts/prepare-earth-textures.py app/scripts/nasa-src app/public/textures/earth` (needs Pillow + cwebp) |

### Files in `app/src/globe/`

- `globe-page.tsx` — the page: canvas + intro text, fades in when the globe is ready. Picks the look
  from the URL: default **low-poly**, `?look=pixel`, `?look=real`.
- `geo.ts` — lat/lng ↔ sphere, `facing()` (yaw/pitch to bring a place to the viewer), `HOME` = Salvador, Bahia (was São Paulo until Dec 8; older notes below still say São Paulo).
- `globe-rig.ts` — shared by every look: `frameCamera` (globe centre at the bottom edge so only the top
  half shows; on tall phones the top sits at 40% of the height), `GlobeRig` (yaw/pitch, drag with inertia).
- `stars.ts` — soft twinkling star field, shared.
- `earth-scene.ts` — **realistic** look: NASA day/night blend, ocean glint, cloud layer + shadows,
  atmosphere glow, ACES tone mapping. Bruno: "too realistic".
- `pixel-earth.ts` — **pixel** look: low-res render stretched with `image-rendering: pixelated`, 4×4
  Bayer dither, flat blue palette. Bruno: "don't like the pixelated vibe", but it was **closer to what
  he envisioned** than the others.
- `poly-earth.ts` — **low-poly** look: geodesic facets classified from the NASA maps into muted earth
  colours, raised land with cliff walls, low-poly cloud puffs. Bruno: "not quite right".

## Coloured illustration looks (2026-12-04, later session)

Bruno re-shared the varunkhandelwal.in globe and asked for: a similar illustration/gaming vibe (pixels
are fine), a **coloured** earth, the globe at **that reference's distance, a tiny bit closer, top half
only**. Built `app/src/globe/illo-earth.ts`: one shader, three presets, buttons at the bottom left of
the page (temporary) or `?look=a|b|c`:

- **A · Pixel** (default): 3px game pixels, Bayer dither, dark space, dithered halo.
- **B · Print**: 2px fine grain on warm paper with drifting haze, dark text. Closest to the reference.
- **C · Flat**: full resolution, no dither, clean bands of flat colour.

How: the NASA photo only decides the *kind* of land (nearest of 7 photo colours → forest, grass, dry,
sand, tundra, ice); colours come from each preset's palette. Sea gets lighter near coasts (blurred
ocean mask). Snow below 60° latitude is drawn as tundra (the photo is December).

- **D · Studio** (`marble-earth.ts`, added after Bruno asked to keep A–C and try "a bit more realistic",
  reference: a Tripo "earth planet 3d model", vivid blue-marble render on a dark studio background):
  NASA land with more colour, sea repainted rich blue with lighter shallows, thick white clouds with
  relief (cloud map used as a height map) and shadows, soft all-over light, faint edge haze, no city lights.

**Bruno's favourite so far is C · Flat.** On his notes it lost the weather-map clouds and the sun spot
on the sea, then gained (preset `extras` + `spin` in `illo-earth.ts`): drifting "~" wave marks and an
extra depth band in the sea, 22 cartoon clouds on a shell above the surface with shadows, snow-capped
peaks along hard-coded mountain ranges (`RANGES`), dots for forest, and a slow spin until first touch.
**Bruno then rejected all of these ("I don't like")**: they are switched off in preset C (commented
`extras` / `spin`), so C is back to plain flat bands with no sun spot. He then asked for the original weather-map
clouds back (`cloudCover: 0.5`). Don't re-propose them.
Still to do from that list, "for later": a plane flying the route between job cities; not asked for:
moon/satellite, shooting stars.

A, B and D are kept as they are (Bruno: "save these ones").

**In Figma (2026-12-04):** file `Pzut3K1Rp04QZwguSdJLUK`, page "Globe · hero options" (230:9): frames
"Globe hero / B · Print" (230:11) and "Globe hero / C · Flat" (230:18), 1440×900. The earth is a locked
capture of the prototype (`?look=b&bare` / `?look=c&bare` hide the text; headless Chrome,
`--window-size=1440,900 --force-device-scale-factor=2`); heading, subline and credit are editable text.
Bruno is working on the text there. He also finds B "a bit too close to the reference": options
proposed; he picked halftone + plain paper, built as **E · Halftone** (`?look=e`: full resolution, round
dots on a 30° grid via preset `halftone`, paper `grain`, no haze). B is kept for comparison. E is in
Figma too: "Globe hero / E · Halftone" (232:9), right of C. Not tried: riso inks with misregistration, dark-navy ground.

**Globe component (Figma):** component set "Globe" (233:15) on the same page, variants Look=Print /
Flat / Halftone, 1200×1200 each, transparent, the globe upright with Brazil facing. Captured with
`?look=b|c|e&solo` (whole globe, clear background), headless Chrome `--window-size=1200,1200
--force-device-scale-factor=2 --default-background-color=00000000`. Capture modes skip the canvas
fade-in: the first hero captures had caught it mid-fade (globe at ~60% opacity) and were replaced.

**Stars component (Figma):** component "Stars" (234:11), below the Globe set: the Flat look's 384 stars
as one vector (#DFE7FF, 2px squares, four 4px), 1440×900, traced from `?look=c&sky` (sky only, every
star lit). A locked dark rectangle behind it is only a preview backing, not part of the component.

Framing changed for every look (`globe-rig.ts`): radius = `min(0.42 × height, 0.6 × width)`, centre on
the bottom edge. Old looks stay at `?look=poly|pixel|real`.

## Bruno's pick: the Figma hero (2026-12-04, latest)

Bruno designed the hero in Figma, frame "Globe hero / C · Flat" (229:4488): the **Halftone globe on
Flat's dark starry sky**, big and upright, a Marcellus serif line, a nav (bruno. · Work · About ·
Contact me pill). "Let's go with that, just reduce the amount of stars a bit." Built as the default:

- **Preset `f`** ("Night halftone") in `illo-earth.ts`: E's earth palette, `dark: true`, sky `#0c0f20`
  with no haze, `upright: true` (no 30° lift), `frame: { radius: 0.587, drop: 0.029 }` (globe radius
  and how far its centre sits below the bottom edge, as shares of the height, matching the design),
  `stars: 0.65`, `glint: 0` (Bruno asked to drop the sun spot on the sea, though his Figma frame has it).
- **Fewer stars:** new preset field `stars` (share kept). The sky shader drops stars with a second,
  independent hash (`uKeep`); raising the rarity threshold instead was non-linear (the sin-hash bunches
  near 1). 384 → 252 stars at 1440×900. The Figma Stars component (234:11, vector now 235:10) was
  re-traced from `?look=f&sky` to match.
- **Page** (`globe-page.tsx`): default look `f`; the look switcher, subline and NASA credit are gone
  (per the design). Nav and heading positions follow the frame; heading `clamp(28px, 2.78vw,
  60px)` (40px at 1440 as designed, grows on bigger screens, Bruno's ask) in a wider column
  (19em, 3 lines), Marcellus (`@fontsource/marcellus`, newly installed). Nav uses SF Pro → falls back to the
  system font. Work/About link to `#work`/`#about` placeholders; Contact me is a mailto to `CONTACT_EMAIL`.
  Work/About hide below `sm`.
- All earlier looks still at `?look=a|b|c|d|e|poly|pixel|real`.

**Round 2 (same day):** Bruno updated frame 229:4488: new copy ("I’m Bruno, I’ve been designing
products for companies across the globe for 8 years now. Today I also build AI-native.", 710px column
= 17.75em) and a "Drag to explore my work" hint (14px, #c9c9c9) just above the globe, placed from the
globe's top via `onLayout`. And a pin card design (229:4509): white card, pixel-art avatar
(`public/globe/avatar.png`, cropped from the Figma image), "Bruno Paradas / Senior Product Designer,
Design Engineer". Built as an HTML pin on São Paulo (dot with a ping, card above), moved every frame
from `IlloEarth`'s `onPin` (screen position + how much the place faces us; it fades out toward the
edge). To make São Paulo visible, preset `f` is no longer upright: `lift: 22` tips the globe so the
pin lands in the visible top (the Figma frame's upright view has Brazil below the screen). Tall
phones: globe top at 50% of the height (was 45%) so the hint clears the heading.

**Night version (same day):** preset `night` = `f` with a moonlit palette (navy sea, dark land, dim
clouds) and city lights from `night.webp` (NASA Black Marble) as warm halftone dots plus a soft glow
(preset field `lights`), reachable at `?look=night`.

**Real sun (replaces the day/night switch by clock):** preset `f` has `realSun: true` + `lights`. The
light comes from the actual subsolar point (`subsolarPoint()` in `geo.ts`: declination + UTC time +
equation of time, recomputed every 5 s) turned with the globe every frame (`followSun()`), so dragging
round shows wherever it's night right now, with city lights. In the shader the far side is drawn
moonlit and then darkened (`nightTone()`: darker, half desaturated, toward blue); the terminator is
a few degrees of dots. `?at=<date>` (e.g. `?at=2026-12-04T22:45Z`, sunset in São Paulo) lights
another moment.

**Pins (same day):** Bruno's card updated to Figma 229:4509 (Brazil flag `public/globe/flag-br.svg`,
"Senior Product Designer & Design Engineer"), card to the right of the place, no dot. Company pins
from `CAREER` at each HQ (`places.ts`): BuzzFeed New York, Walmart Bentonville, MillionPugs Warsaw,
Smartify London, Loadsmart Chicago, Jusbrasil Salvador, and (from Bruno) Katapult Labs Bogotá, Tribe
Medellín, frete.com São Paulo.

**Card layouts (Figma 238:5248):** split cards: a 56px picture tile (avatar / company logo; white
logos as dark masks, no logo = two letters) plus a white card. Bruno: name + role (no flag now).
Company: HQ country flag (`public/globe/flags/*.svg`, BR from Figma, US/CO/PL/GB drawn by hand),
role, "City, 2018 - 2021.", a blue "View" (not linked yet). `IlloEarth` takes `pins: LatLng[]` and reports each via `onPin(i, x, y, facing)`.

**Scroll journey (replaces drag and `declutter`):** dragging is off (`IlloEarth` option `drag`,
on only for `?bare`). The page is a sequence of steps, not a scroll: step 0 is the hero (heading +
"Scroll to explore my work"); step 1 fades the heading out and centres the whole globe on home; each
further step flies to the next place in `PLACES` (newest job → oldest). One wheel gesture (or a swipe,
or ↓/↑/PageDown/PageUp/Space) moves one step; scrolling up goes back. Only one card shows: it fades
out when the flight starts and the next fades in on arrival.
- `IlloEarth.travel(to, 'hero'|'focus', hop, onArrive, dotted)`: eased flight (≈0.9–2.3s by
  distance) that turns the globe and blends hero ↔ centred framing (`viewT`). Between places the
  globe only turns: same size, same spot (a mid-flight zoom-out was tried and removed). Reduced
  motion jumps.
- `journey.ts` `Trail`: one arc, from the place just left to the next: a thin white tube in a ~1px
  blue `#2d9cdb` stroke, rising `0.05 + 0.32·angle/π` off the surface, drawn in during the flight.
  Starting a new flight fades the previous line out in the first third. The line into a `freelance`
  place (Katapult) is dotted (`uDashes`). Tried first: dotted arcs keeping every visited hop, a glow,
  a dark stroke.
- Pin: a white dot with a 1px blue ring (like the line) and a ping marks the current place; the card
  sits 16px to its right.
- Cards: a 52px tile and a white card, each with a 4px white/16% stroke. Job cards: the company
  name (14px; Katapult adds a grey "freelance"), then "role, place, year" (12px; role without
  "freelance"/"contractor"; place = Bruno's `label` in `places.ts`, e.g. "Bahia", "Chicago, IL";
  the start year); 22×16 flag 12px from the text; 14×12px padding. Tribe's pin moved to Bogotá.
- Logos: `public/globe/logos/*.jpg`, the 100px squares from Bruno's LinkedIn experience page, filling
  the tile. Jusbrasil's LinkedIn logo (a Google Ads-like mark) is kept, Bruno's call.
- Top bar: on the intro, logo left and links right; from step 1 on, the logo fades out and the links
  slide to the centre (no bar behind them: a frosted 12px bar was tried and dropped). Back on the
  intro it returns. Links (`NAV`): Work, About, Resume (`LINKS.resume`, new tab), Contact me (mailto), all
  plain grey text that goes white on hover (Contact me is no longer a white pill); in the earth view
  they're white, medium weight. Hover (Figma 241:5297): a grey glass pill (`GlassPill`, the iOS tab
  button: layered fills, light hairline rim, backdrop blur) behind the link, 44px tall, sliding from
  link to link (`layoutId`). Phones (< 640px): the logo stays top left in every view and a burger
  sits top right instead of the links. It opens a full-screen menu (8px inset, 10px corners like
  the cards, navy 70% fill with a strong blur, 28px links fading in one by one); the logo and the
  ✕ stay on top. It closes on a link, the ✕, Escape or a tap outside. The page box is `overflow-clip` + `flow-root` (hidden overflow could be scrolled
  sideways by the pin cards hanging off the edge).
- Scroll hint: "Scroll to explore my work" breathes (opacity 1 → 0.25 → 1 every 2.8s, `Breathe`). On
  the intro it sits above the globe; in the earth view it fades back in at the bottom 4s after the
  card lands (the last place too, since there's an outro after it) and goes on the next step.
- Outro (`OUTRO = PLACES.length + 1`): one more scroll after the last place sends the globe up off
  the screen (`IlloEarth.leave`, 1.4s, by moving the camera's view offset, so the sky, stars and
  nebulas stay) and the About text from the live site's section 3 (`ABOUT_F`)
  fades in (Dec 4: the word-by-word fill was dropped, Bruno wanted just a fade), in SF Pro Display, with a "Get in touch" mailto button and the live site's trembling rocket. A card landing
  after the visitor has moved on (fast scrolling) is dropped, so none shows over the outro.
- Nebulas (look `f`): the sky's haze layer, unused until now, draws big slow-drifting clouds in
  faint blue (#22306a) halftone dots, the same 5px dots as the earth (`hazeScale`, `hazeFrom`); strongest at the sides, down to 20%
  in the middle so the text reads (`hazeCentre`). Scrolling back brings the globe down with the last card, no flight.
- Dev server entry `portfolio-globe` added to `.claude/launch.json` (port 4220).

Next: link "View"; tune flight timing with Bruno.

## Where we stopped before that

Bruno asked for web research into 3D earths: **"more realistic than low-poly, a 3D that's closer to an
illustration; the pixelated one is a bit closer to what I envisioned"**, earth colours but bland/muted.
Reference he likes: varunkhandelwal.in, the "From Pune to Atlanta" section (a dithered two-tone
globe, scroll zooms out, pixel avatar pin with a card). Build our own, don't copy it.

Options presented, **waiting for Bruno to pick**:

1. **Own "printed illustration" look (recommended):** NASA map posterized to ~8 flat muted earth
   colours (continents read as painted shapes) + fine full-resolution dither/halftone grain for the 3D
   shading (the pixel version's texture, but crisp, not blocky) + thin ink line on coastlines + soft
   atmosphere. No new downloads. Technique refs: Maxime Heckel "Shades of Halftone" and "The Art of
   Dithering", Codrops "Building a Real-Time Dithering Shader".
2. **Sketchfab models (CC Attribution, credit the artist; downloading needs Bruno's OK):**
   - "Earth Stylized" by Lorna Inman — hand-painted in VR, painted relief, closest to "illustrated
     realistic"; 562k triangles, needs decimating; colours fairly saturated.
     https://sketchfab.com/3d-models/earth-stylized-c5a0804a50ae40afb45886c33ccf1ded
   - "Little Planet Earth" by BlockedGravity — cartoon relief, 21k triangles, more toy-like.
     https://sketchfab.com/3d-models/little-planet-earth-d54bb387f62147dcbf4be0605068b1cc
3. **Globestudio** (MIT, globestudio.app/gallery): 21 looks incl. halftone, risograph, pencil, toon,
   but all dotted-map globes (data-viz feel rather than an illustrated earth).

## Next, after the look is settled

1. Pins: São Paulo first, then jobs (company HQs) newest → oldest; small card per pin.
2. Scroll → turn to the next pin (snap), drag → free turn then snap to nearest.
3. Fly-in: camera dives toward the pin while the card expands into the project page; back out again.
4. Project pages from Bruno's Figma designs; routes per project (`/work/<company>`).
5. Phones: performance, reduced motion fallback, plain-HTML content for accessibility/SEO.

## Notes

- The NASA day map is December: snow across the north. A June/July map
  (`world.topo.200406.3x5400x2700.jpg` / `...200407...` on assets.science.nasa.gov, Blue Marble Next
  Generation, base topography) would be greener; ask Bruno before downloading.
- The old NASA image host (eoimages.gsfc.nasa.gov) no longer answers; files are now under
  `https://assets.science.nasa.gov/content/dam/science/esd/eo/images/...`.
- `python3 -I` hides Pillow on this Mac (it's in the user site-packages); run the script with plain `python3`.

Type: Marcellus for the headline and logo; SF Pro for everything else, the About text included.
Centred top links sit 8–20px apart. Loadsmart's logo is drawn at 68% on a white tile (`LOGO_SCALE`).
Fast scrolling queues steps (`target` in globe-page): the globe still lands on every place, holds its card 650ms (`HOLD`), and flies the queued hops 1.9× quicker, the line too (`travel`'s `speed`). Scrolling back drops the queue.
Cards show when a flight is 70% done (`ARRIVE` in illo-earth), fading in as the globe settles.
Footer (`FOOTER = OUTRO + 1`): a full-screen view with no fill or rule; its content sits at the bottom. One scroll past the About text lifts that text fully off the screen (opacity 0, up 55% of the height). Everything shares one centred column, `EARTH_WIDTH` = `min(max(80svh, min(60vw, 768px)), 88vw, 100%)`: the full-view earth's diameter, opened out a bit on smaller screens (1280×800 gets 768px, margins 256px). The top bar's side padding follows it. The About text is a bit narrower (`ABOUT_WIDTH`, 0.84 of it) and bigger (`clamp(21px, 2vw, 30px)`); the footer is a bit wider (`FOOTER_WIDTH`, +320px), so its link groups fit in one row. Left: Marcellus "Want to build something?" (20px) over a big "Let’s talk." mailto. Right: the link groups Website, Socials and Contact side by side (on phones a 2×2 grid, Contact under the other two), Marcellus 20px titles and 16px white medium links. Bottom left: a small "© Bruno Paradas, 2026". A small ringed planet (`planet.ts`, its own scene and pixel camera, drawn after the earth in the same halftone dots) slides in from the right into the open sky above the content (`IlloEarth.setPlanet`); none on phones. Each time the footer comes up, a rocket (lucide's, white, turned to its heading) crosses the sky once from left to right along a gentle arc, a comet-like trail fading out behind it, and the trail fades away after (`RocketFlight`, 2.8s after a 0.7s wait; none with reduced motion). GitHub's link is a placeholder `#`; About and Designs point at `#about` and `#work`, which this page doesn't have yet.

Work page (`#work`, `WorkPage` in globe-page.tsx): clicking Work drops a white curtain from the top over the globe (0.75s), the page swaps behind it, and the curtain lifts back up (0.85s, a soft shadow under its edge so the lift shows over the white page), after fabio.freire.nom.br's first load. Any other hash (the logo's `#`, About's `#about`) curtains back to the globe; Back works too. The page is white and scrolls on its own (the globe's step input is off while it shows): a floating glass pill centred at the top (logo, Work, About, Resume, a dark Contact me button (no rocket); Apple-style see-through white with blur, a bright hairline and a soft shadow; sticky), a centred Marcellus "Selected work" with an SF Pro line under it ("A few projects for companies across the world and personal experiments"), and the six `FEATURED` projects as cards, two columns by three rows (one column on phones), coming up one by one as the curtain lifts. Cards reuse `CardMedia` (videos play on hover), with a light "Coming soon" panel. Every card opens its case study (`case-page.tsx`, Bruno's Figma "Case · Reflections — Desktop 1441", node 244:5591) at `#work/<slug>`: the open is two moves: the card's cover flies to its own place on the page (centred across, under the headline, page scrolled to the top; 0.75s) while a white veil hides the rest of Work, and stays there; then the page opens from the cover's band upward and downward (a `clip-path` inset, 0.9s), revealing the headline above it (Bruno's pick: "Show the headline"; on a laptop the cover's bottom runs below the fold). The flight is seamless: the travelling copy starts at the card's hover zoom and eases to 1, carries the film on from the card's exact moment (a canvas still covers it until its own copy has seeked there), the page's film is kept in step for the hand-over, the page can't scroll while the cover travels (trackpad momentum used to move the slot), and if the slot moved anyway the cover catches up before the reveal. On close the cover lands at the card's zoom and cross-fades into the card. Back to work (a small grey text link at the top), Esc or the browser's Back play it backwards: the page closes in on the cover where it is (or brings it to the middle if scrolled away), then the cover flies home into its card as Work comes back. The page: a small grey Back to work link (on hover its letters flip over, one after another, to salmon #fa8072: `FlipText`), the line as a Marcellus headline over the study's first intro paragraph, a facts row (client, company, role, keywords; company and role from `FACTS`, left out where unknown, as for Chomp and GameplayWiz), the cover, Read the case study, then the sections (label and Marcellus heading left, Geist text right; the first is labelled Context; the study's film follows it; images under their section), My role with the skills as chips, and a Next project pill that swaps under the white curtain. Everything sits in the headline's column (980px), section headings included. Reflections is brief for now (`BRIEF`): headline, description, facts and its video only. The live site's `?project=…` addresses land on `#work/<slug>`. The globe keeps rendering under the Work page.

## Where we stopped (Dec 4, end of day)

Bruno: "save the state, I will come back to work on it tomorrow". Nothing committed (as always on the globe work). Last round: About text fades in (no word fill); footer rocket flight with a trail (to try out, Bruno may want it tuned); no rocket on Work's Contact me; Back to work flips to salmon on hover; the case-study open flight fixed (lands exactly in its slot under the headline, film and zoom continuous, scroll locked). Still to come: the Reflections case study's full body ("we will work on the rest later"), the other projects' pages from Bruno's Figma, About/Designs pages for the footer links.

Dec 5: fixed the top bar being unclickable on the About and footer steps (their full-screen layers, and the lifted-away About text, sat over it; now only their content takes the pointer). A 2-minute walkthrough video is in `recordings/portfolio-walkthrough.mp4` (headless Chrome over DevTools, script in the session's scratchpad); not part of the app.

Dec 5, navigation change (Bruno: "it's taking too long for the user to navigate out of the globe"): scrolling (wheel, swipe, ↑/↓ keys) now moves between sections only: intro → the globe (at the place last visited, home the first time) → About → footer, and back up the same way (from the globe, up goes to the intro). On the globe, "← Previous" and "Next →" text buttons in the sky at the left and right (bottom corners on phones; `PlaceButton`) and the ←/→ keys go place by place; Previous is hidden on the first place, Next on the last. Quick clicks still stop at every place on the way (`pump`). The idle hint on the globe now says "Scroll to continue".

Pin card looks tried on Dec 5 (Bruno felt the card is too close to his reference; "forget it for now"): `pin-cards.tsx` holds four, reachable only by address, `?card=atlas|stamp|pass|log` (a map label on the sky, a postage stamp with a postmark, a boarding pass GRU → city, a mono mission readout). The default card is unchanged.
Previous / Next are big white text (20–26px) with arrows nudging outward on a loop (`place-nudge` in index.css); a glow was tried and removed. On phones (under 768px), on the globe, the place's card docks under the globe, full width with wrapping text (`PinCard docked`), instead of beside the pin; the intro keeps the pin card.
Game touches on Previous / Next (Dec 5): keycaps with the arrow keys beside the labels (desktop; phones keep a plain arrow), pointer cursor, each press (click or ←/→) pushes the key down, squashes the button with a spring and bursts eight white dots out of it (`Burst`); a white ring flashes out of the pin when the globe lands on a place; idle on a place for 4s, Next pulses and its keycap blinks white ("press start", `place-pulse` / `key-blink` in index.css).
The footer rocket is now drawn in the globe's own style (`rocket-art.ts`): a cream retro rocket with a salmon nose, band and fins and a porthole, shaded with the earth's 30°-tilted halftone dots, its dark side navy like the planet's night side, a flickering dotted flame; it's a canvas redrawn every frame of the flight, and its trail is a line of dots.
Dec 7: Previous / Next made smaller (15–18px, 26px keycaps). Footer order: the rocket flies first across an empty sky (0.35s wait, 2.8s), swaying gently either side of its arc (±12px, three times; the dotted trail follows the sway); at 78% of the way the planet slides in and the footer's text rises (`launched` in GlobePage, set by `RocketFlight`'s `onLaunched`; at once with reduced motion).
Dec 7, later: the rocket now flies along the "Let’s talk." line (`lane()` in `Footer` measures it; the arc runs through that height). At 42% of the flight the footer's text materializes in square pixels behind it: a canvas mask of 4px cells, each switching on at its own moment (part random, part a sweep left to right), 1.5s, then the mask is dropped. "Let’s talk." is bigger (`clamp(64px, 7.8vw, 124px)`). Chomp joins Reflections in `BRIEF` (case-page.tsx); both show a small grey caps line under the cover: "(Full case study coming soon)".
Dec 7: every button shows the hand cursor (a base rule in index.css; Tailwind v4 leaves buttons on the arrow).
Resume page (`#resume`, `resume-page.tsx`): the CV as four A4 sheets (794×1123) on a light grey desk (#ececee), white with a soft shadow down to the left (Bruno's notebook-sheet reference, without the lines), the glass pill nav on top (`PillNav`, shared with Work). The CV is rebuilt in HTML from Bruno's PDF (a Chrome print of an HTML page: Helvetica, 643px column, 60px top margin) with the PDF's page breaks, so it's crisp and selectable; on narrow screens the sheets scale down whole. The PDF is `public/resume/Bruno-Paradas-CV.pdf` (copied from `/Volumes/External Drive/Bruno Paradas CV.pdf`; if the CV changes, update both). The nav's and footer's Resume links now go to `#resume` (curtain, like Work) and every click on a `#resume` link also downloads the PDF (a delegated click listener in GlobePage, `downloadResume`). The old Google Drive link (`LINKS.resume`) is no longer used here.
About page (`#about`, `about-page.tsx`, Dec 7): a white page like Work, the glass pill nav (About current). A Marcellus "Hi, I’m Bruno." with a one-line intro and `ABOUT_LONG` at the left, the astronaut portrait (`/images/avatar.webp`, rounded, tilted 2°) at the right (above the text on phones). Then "Where I’ve worked": `CAREER` on a timeline that fills dark as you scroll, a salmon point at its tip, each job's logo (`/globe/logos`), and its summary fading in as the line reaches it (ported from the live site's About overlay). Then "What I bring": skills and tools as chips, languages, education (from the CV). It ends with "Want to build something? / Let’s talk." and Contact me + Resume buttons. The nav's and footer's About links go here (curtain). Note: `CAREER` differs from the CV in places (Katapult "2025 — now" vs the CV's Jul 2026; Walmart "Senior Product Designer, contractor" vs "Product Designer").
Dec 7, launch prep: About is held back (Bruno: "remove the about for now, I want to put the website live asap"): no About in the nav, the Work/Resume pill or the footer, and `#about` goes to the globe. `about-page.tsx` stays, unwired; to bring it back, re-add the NAV/footer links, `'about'` to `Page`, the `#about` case in `parseHash` and the `<AboutPage>` render. Production build (`npm run build`) passes. Deploy (per app/HANDOFF.md): build, add `.vercel/project.json` from `personal/portfolio/.vercel`, `npx vercel@55 deploy` for a preview, Bruno promotes it himself.
Dec 7: preview deployed to Vercel (project bruno-portfolio): https://bruno-portfolio-ee8hi5tdf-brunoparadas1-7155s-projects.vercel.app (behind Vercel login; promote it with `vercel promote <url>`, Bruno's step). Built from the uncommitted globe worktree; the same build was checked locally (globe, case study, Resume, PDF served).
Dec 7, performance (Bruno: "the website is a bit lagged"): the halftone globe was always drawn at 2× (a 2036×1299 window → a 4072×2598 canvas, 10.6M pixels a frame), dropping frames on a 165Hz screen (105–140 fps, footer 108). Now the halftone resolution is 1.25–2× within a 5M-pixel budget (`HALFTONE_BUDGET` in illo-earth.ts; a 1440×900 window keeps 2×); the globe stops drawing while Work or the Resume covers it (`IlloEarth.setPaused`); the footer's pixel materialize updates its mask in 24 steps instead of every frame (each step encodes a PNG). Measured after: ~165 fps steady in every section. New preview with this fix: https://bruno-portfolio-745zs38mt-brunoparadas1-7155s-projects.vercel.app (supersedes ee8hi5tdf).

Dec 7: Smartify's card and case-page cover now play its video (`data.ts` media → `public/images/cards/smartify.{mp4,webm}` + `smartify-poster.jpg`; made in portfolio-videos, composition "Smartify"; also committed on branch `claude/smartify-video`). GameplayWiz's video (branch `claude/gameplaywiz-video`) is in here too, the same way.
Dec 7: promoted — brunoparadas.com now serves the globe site (bundle index-CiQGCbBW.js, the 745zs38mt preview). Not committed to git yet.
Dec 7, performance round 2 ("still laggy"): profiled real scrolling (dev and live) in the in-app browser: no frame over 20ms, no long tasks; but two tabs with the globe open at once halve each other's frame rate (the in-app browser's globe tab competes with Chrome). Changes: the globe draws at most ~80 frames a second (`MIN_FRAME` in illo-earth.ts; a 165Hz screen now draws every other frame, half the GPU work; the page's own animations still run at full rate); the four old looks (`?look=poly|pixel|real|d`) load on demand instead of in the main bundle (−30KB, small). Preview with this: https://bruno-portfolio-efy5ttfyp-brunoparadas1-7155s-projects.vercel.app (Bruno: "it feels ok now"). Old code isn't what made it heavy: it never ran. First paint waits ~2.3s for the earth textures (day 621K, clouds 454K webp) on the live site.
