# Handoff — portfolio motion redesign (updated 2026-12-03: see "hero game, LIVE" below)

Current state: **Option F** (F2 Type, reworked on 2026-12-01) on `claude/motion-redesign` (draft PR
stayh1gh/bruno-portfolio#1), also saved as the snapshot branch `claude/portfolio-option-f3`.
Everything is committed and pushed. Never merge to `main` without Bruno.

## Where things are

| What | Where |
| --- | --- |
| Working branch | `claude/motion-redesign` → draft PR #1 |
| Snapshot: before the astronaut ("Option A") | branch `claude/portfolio-option-a` (`a086d89`) |
| Snapshot: first astronaut version ("Option B") | branch `claude/portfolio-option-b` (`12455aa`) |
| Snapshot: illustrated astronaut + astronaut avatar + simple timeline ("Option C") | branch `claude/portfolio-option-c` (`629275a`) |
| Snapshot: dot astronaut on a grainy background ("Option D") | branch `claude/portfolio-option-d` |
| Snapshot: dot astronaut + dot space, cold palette, statement section, drifting Featured Work row ("Option E") | branch `claude/portfolio-option-e` |
| Snapshot: four clean sections, giant type, two flavours F1 Orbit / F2 Type ("Option F", first pass) | branch `claude/portfolio-option-f` |
| Option F following Bruno's Figma 153:1994 (typing hero, centred About, captioned cards) | branch `claude/portfolio-option-f2` (`17a740f`) |
| Option F reworked 2026-12-01 (crossfading hero, star flight, links planet system): **current** | branch `claude/motion-redesign` (also `claude/portfolio-option-f3`) |
| App | `app/` (React 19 + Vite + Tailwind v4 + Motion + Lenis + three.js) |
| Design | Figma "Bruno — Portfolio 2026" (`Pzut3K1Rp04QZwguSdJLUK`), Direction B, cards at node `9:297` |
| Local worktree (Bruno's Mac) | `personal/portfolio-worktrees/motion-redesign`; the root portfolio checkout is on another branch with uncommitted work, don't touch it |

Run it:

```bash
cd app
npm install
npm run dev -- --port 4185
```

## Where we stopped (2026-12-03): hero game, LIVE

**brunoparadas.com now serves branch `claude/hero-game`** (built from this commit's parent, `38fbf88`).
The branch is **committed but not pushed**: push it from the other account with

```bash
cd "/Volumes/External Drive/personal/portfolio-worktrees/hero-game"
git push -u origin claude/hero-game
```

It was cut from `claude/motion-redesign` at `3a0610f` and contains all of it, so it can be merged back
with a fast-forward. **Do that before the next deploy from `motion-redesign`**, or the game disappears
from the live site. Bruno has uncommitted project-video work in the `motion-redesign` worktree
(case studies, cards, Reflections videos); it is not in this branch or on the live site.

- Worktree: `personal/portfolio-worktrees/hero-game`. Dev server: launch config `portfolio-hero-game`,
  **port 4191**.
- **The game** (`src/components/f/game/engine.ts` three.js, `hero-game.tsx` React + HUD,
  `src/lib/game.ts` store, `src/lib/game-sound.ts` Web Audio SFX): behind the hero text a white,
  faceted ship (Kenney Space Kit "speeder C", CC0, `public/models/ship.glb`) flies itself. Clicking the
  background ("Take the wheel" pill cursor) hands it over; hero text and nav fade out. Mouse steers,
  left click shoots, P pauses, Esc or right click exits; losing returns to the page by itself. Touch:
  "Tap to take over" hint, ship follows the finger and fires by itself, Exit button.
- Autopilot is calm (few rocks, a ring now and then). Playing cycles four zones (open space, asteroid
  belt, canyon of pillars, gate run), formations, splitting asteroids, pickups (shard / rapid fire /
  shield) and a gate multiplier up to ×5. Each of a gate's three rings scores 50 with its own rising
  note; the multiplier rises when all three are flown.
- HUD: score + multiplier top left; controls row top right (mouse "move", click "shoot", esc, P);
  three pixel hearts bottom right with a disabled "Customize" button above (label turns to "Soon" on
  hover). Saved idea: collectable ship parts for that Customize screen.
- **Music** (`src/lib/game-music.ts`): two CC0 tracks from opengameart.org that crossfade, committed in
  `public/audio/`: `page.mp3` "I Want to Go Home" (Eldritch Grim) on the page, `game.mp3` "Space
  Battle" (MintoDog), quieter, while flying. `lib/music.ts` (the old `background.mp3`, copyrighted)
  is no longer used. Sound slider now defaults to 15%.
- Loader: "bruno." wordmark with a progress bar, ~3.2s first visit.
- Figma: page "Hero game · HUD" (node 212:9) in the portfolio file holds Bruno's "How to play" card.

**Deploying changed:** `public/audio/page.mp3` and `game.mp3` must ship now. Copy `dist`, drop only
`audio/background.mp3` (and `refs-board.html` if present), add `.vercel/project.json` from the root
checkout, `npx vercel@55 deploy`, then `vercel promote <url>` (Bruno runs the promote himself).

Not verified: per-ring scoring/sound seen in play, music levels by ear, touch play on a real phone.

## Earlier stop (2026-12-01, night)

Everything is committed and pushed on `claude/motion-redesign` (also snapshot branch
`claude/portfolio-option-f4`). Dev server: launch config `portfolio-motion-redesign-4190`, **port 4190**
(in `/Volumes/External Drive/.claude/launch.json`). An old Vite (pid 23985) may still hold 4185;
`kill 23985` frees it.

Changes since the evening stop:
- **Links planet system** (`f/orbit-links.tsx`): smaller overall (planets 80–100px, sun 68px, 46px on
  phones); stage `min(64vh,36rem)`. Gap to Contact back to the evening size (`pb-[12vh]`).
- **Featured work**: dragging no longer makes cards slide in late (one row-level `useInView` instead
  of one per card); the section clips horizontally so the heading's slide-in can't widen the page.
  Hovering a card dims the others (`.drift-row` rules in `index.css`; off while dragging).
- **Contact** (`f/contact.tsx`): back to the big full-width "Let's talk" (`FitLine`, letters react to
  the cursor) with a thick custom arrow at the end; the whole line is the mailto link. The "Contact me"
  button is gone. "© 2026 Bruno Paradas" is right-aligned.
- **Hover sound** (`lib/hover-sound.ts`): soft two-note tick (Web Audio, no file) when the mouse
  enters a link or button, after shaahid.in. Works only after the first click/key press.
- **Sound control** (`components/sound-toggle.tsx`, mounted in `App.tsx`): moved from the nav to a
  fixed pill in the bottom-left. Hover/focus slides out a volume slider + number; the level is saved
  (`sound-volume` in localStorage, default 0.6) and drives both music (`lib/music.ts`) and the tick.
  0 mutes; unmuting at 0 restores 60. Not checked on phones (no hover there: tap only mutes).

Still open: Bruno hasn't heard the hover sound yet (may want it louder/softer/different); Dribbble
URL and "designs" page; Chomp's year; project videos; unused Option E components.

## Earlier stop (2026-12-01, evening)

Everything below is committed and pushed (`claude/motion-redesign`, snapshot `claude/portfolio-option-f3`).
Dev server: launch config `portfolio-motion-redesign`, port 4185. Page order: hero → Featured work →
About → Links (planet system) → Contact.

- **Background** (`f/dot-field.tsx`): flying-through-space starfield (three.js points moving toward
  the viewer; scrolling pushes it faster). Star density `(vw*vh)/420`; far stars slightly brighter.
- **Hero** (`f/hero.tsx`): Lexend Deca, one giant line cycling "bruno paradas" → "design engineer" →
  "product designer" with a slow whole-line crossfade + slight drift every 4.2s (Bruno rejected
  typing, blur, roll and word-by-word mask reveals as too busy). Blurb above it: 17/21px, two lines,
  close to the line. Scrolling out, the text rises faster than the page and fades.
- **Featured work** (`f/projects.tsx`, `Drift` in `work.tsx`): heading and cards slide in from the
  right on first view; carousel drifts slower (`SPEED` 0.022) and can be dragged/thrown (mouse or
  touch). 22vh above, 18vh below.
- **About** (`f/about.tsx`): Orvante-style statement (MotionSites "orvante-agency"): first paragraph of
  `ABOUT_F` large (max 48px, regular, up to 74rem wide), words fill dim → white as it scrolls; second
  paragraph white, 20px, two lines; Get in touch button. All fade up on first view.
- **Links** (`f/orbit-links.tsx`): a small solar system (inspired by shaahid.in links + his /works
  ring). White "up ↑" sun (back to top), three tilted hairline orbits, six dark outlined circles
  (contact, email / resume, linkedin / designs, dribbble), slow orbit (160/250/360s per turn), pause
  on hover, lean toward cursor. Intro like shaahid.in/works: sun, rings, then circles spiral in from
  outside. **Placeholders:** `LINKS.dribbble` is `https://dribbble.com/` and "designs" goes to `#work`
  until Bruno sends his Dribbble URL and a designs page.
- **Contact** (`f/contact.tsx`): "Want to build something?" + "Let's talk" (about half width) on the
  left; a large "Contact me" button (64px, 12px corners) on the right; footer "© 2026 Bruno Paradas".
  No avatar, no right-side link list (removed on request).

Ideas Bruno tried and dropped today: Archviz Studio font for the hero; coloured pastel planets; a
still planet system; floating planets.

## Earlier stop (2026-12-01, morning)

Bruno is continuing from another account, which has the **MotionSites MCP** connected (this one
could not connect it). The page on `claude/motion-redesign` is Option F, F2 Type flavour, following
his Figma frame `153:1994`. Next step was presumably to use MotionSites for references or motion.

Running locally (Bruno's Mac): Option F `npm --prefix app run dev -- --port 4185`. Earlier options
have their own worktrees under `portfolio-worktrees/` (option-a 4186, option-b 4187, option-c 4188,
option-e 4189), launch configs in `/Volumes/External Drive/.claude/launch.json`.

Figma (file `Pzut3K1Rp04QZwguSdJLUK`, page "Chomp · Portfolio redesign"): Bruno's Option F frame
`153:1994`; my Option F screens + components in section "Flows & states" (`4:28`); Option E screens
in section "Option E · Dot astronaut (previous)" (`159:692`). Display text there uses Lexend Deca as
a stand-in for Tosh (not available in Figma). Figma can't decode WebP uploads: convert first.

Open items: Bruno's own copy is in for hero/About; project lines + years on cards (Chomp year is a
guess); hero weight is Tosh regular (frame shows medium; Tosh has only 400/700); project videos
later; remove unused Option E components from `src/components` once Option F is final.

## What the page is now (Option F, 2026-11-30)

Bruno found Option E "too much" and asked for a cleaner option that keeps the space vibe, with this
architecture: 1. big headline, 2. text about what he likes doing / how he works, 3. main projects,
4. contact. He asked for up to two options, "clean but with personality", and shared references:
shaahid.in (personality, dark; its orbiting "work section" experiment), motionsites "axon" and
"dot-portrait" (dotted look), remygodet.fr (intro, but as a dot), gustavowascheck.com (full-screen
first view, the about section), alexkyr.com (animated projects, videos later), fabio.freire.nom.br
and romanjeanelie.com (huge full-width headlines), saschas.ai (simplicity), nareshkhatri.dev
(clean outer space), thiagovitamina.com (mouse interactions, organisation). The impeccable skill
(`~/.agents/skills/impeccable`, brand register) was used; PRODUCT.md at the repo root still
describes the old static site.

Everything for Option F lives in `src/components/f/`; `src/App.tsx` mounts only that. Option E's
components (story, dot-astronaut, statement, dot-transit, dot-space, overlays) are still in the
tree but unused; the working Option E is the `claude/portfolio-option-e` branch.

**Bruno chose F2 Type (2026-12-01)**, after first saying F1 Orbit and then asking to see the other
one again. The working branch now has only F2. F1 Orbit (a dot spiral galaxy in the hero that leans
toward the cursor; projects circling on a tilted ring, `orbit.tsx`) and the on-page switch were
removed here and live on in the `claude/portfolio-option-f` snapshot (`/` there is F1, `/?v=2` F2).

- **Type**: display face **Tosh A** from Bruno's Adobe Fonts kit (`https://use.typekit.net/wfa3mkg.css`,
  linked in `index.html`; weights 400 and 700 only; the kit also has Tosh B, a little narrower, and
  Lexend Deca) as `--font-display` for the big lines; Geist for text. Tried before, on 2026-12-01:
  Bricolage Grotesque Variable, then Lexend Deca. The hero's cursor effect snaps letters between
  the face's two weights (`weights` prop on `FitLine`). Palette unchanged (cold blue-black `#06080c`, text
  `#e8eef8`, accent `#5b86ff` used sparingly).
- **Loader** (`f/loader.tsx`): one dot counting to 100 (about 1.5s, a blink on later visits in the
  tab; waits for the display font). When it finishes, `go` flips in `App.tsx`.
- **Background** (`f/dot-field.tsx`): fixed canvas of sparse dot stars that burst out of the
  loader's dot, drift with scroll, and move away from the cursor. Stars only: no galaxy, grain or planet.
- **Nav** (`f/nav.tsx`): wordmark, About, Work, music button, "Let's talk". No background; it
  slides away on scroll down and returns on scroll up.
- **Figma source** (2026-12-01): Bruno reworked the page in Figma (file `Pzut3K1Rp04QZwguSdJLUK`,
  node `153:1994`, "Option F · Desktop (1440)"); the site follows it. My own first Figma pass is
  in the "Flows & states" section (4:28); Option E is in its own section (159:692).
- **1. Hero** (`f/hero.tsx`, `f/type-line.tsx`, copy `HERO` in `data.ts`): full screen. One giant
  lowercase line types "bruno paradas", holds, deletes, types "design engineer", then "product
  designer", and loops, with a blinking caret. One fixed size for all three (the longest fits the
  width), so the line never jumps. Blurb above it. Reduced motion: just "bruno paradas". The
  letters no longer react to the cursor here (`FitLine`'s `react` is still used by Contact).
- **2. About** (`f/about.tsx`, copy `ABOUT_F`): two short paragraphs in a narrow centred column,
  grey phrases, "Get in touch" with a rocket icon. Copy from Bruno's Figma.
- **3. Featured work** (`f/projects.tsx`, `f/project-card.tsx`): plain heading (48px), then the
  drifting carousel (`Drift` in `work.tsx`, now takes a card renderer) with bordered, rounded
  cards: cover + caption row (project line and `year`, added to `Project` in `data.ts`; Chomp's
  2026 is a guess).
- **4. Contact** (`f/contact.tsx`): giant "Let's talk" (mailto), email with copy button, LinkedIn,
  résumé, small astronaut avatar.

Not done / to review: Bruno's own copy for About; project videos (he said later); the three newer
project headlines; reduced-motion path is implemented but was not tested; `/resume.pdf` and
`/project.html` are not served by this dev app.

## Not in git (on purpose)

- `app/public/audio/background.mp3` — "Dearly Beloved" (Kingdom Hearts II), copyrighted, gitignored. Without it the music is silent. Replace with a licensed/royalty-free track at the same path before going live.

## Images (Magnific, free plan)

- Astronaut: stock "Anime style character in space" (id 122494274) → full-body version generated; background removed locally.
- Avatar (Option C onward): the astronaut character with a moustache and goatee, generated from the astronaut stock image only.
- Magnific MCP works in this account (Free plan: 20 images/day, no credits; 3D needs credits, so the dot astronaut uses fake depth).

## Ideas not done yet

- Real 3D for the dot astronaut (Magnific image-to-3D, 580–1,190 credits per run) → sample its surface with `MeshSurfaceSampler`.
- Phone check of the dot astronaut + grain background.

## Open items

- Real copy for card one-liners and job summaries; videos for the cards.
- "Other work" filter list: Figma says "Mobile", site says "Interaction" (kept on purpose for now).
- Vercel build setup before this can replace the live static site.
- Long story copy (`STORY_LONG`) is saved for the About overlay, not used yet.
