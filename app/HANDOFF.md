# Handoff — portfolio motion redesign (updated 2026-11-26, evening)

Current state: **Option D** (dot astronaut) on `claude/motion-redesign` (draft PR stayh1gh/bruno-portfolio#1),
also saved as the snapshot branch `claude/portfolio-option-d`.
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
| Snapshot: four clean sections, giant type, two flavours F1 Orbit / F2 Type ("Option F", current) | branch `claude/portfolio-option-f` |
| App | `app/` (React 19 + Vite + Tailwind v4 + Motion + Lenis + three.js) |
| Design | Figma "Bruno — Portfolio 2026" (`Pzut3K1Rp04QZwguSdJLUK`), Direction B, cards at node `9:297` |
| Local worktree (Bruno's Mac) | `personal/portfolio-worktrees/motion-redesign`; the root portfolio checkout is on another branch with uncommitted work, don't touch it |

Run it:

```bash
cd app
npm install
npm run dev -- --port 4185
```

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

**Two flavours, same base** (`f/option.ts`): `/` is **F1 Orbit**, `/?v=2` is **F2 Type**. A small
"F1 Orbit / F2 Type" switch is on the page for comparing (`OptionSwitch` in `App.tsx`): remove it
once Bruno picks.

- **Type**: display face Bricolage Grotesque Variable (`--font-display`, weight 200–800, width
  75–100%) for the big lines; Geist for text. Palette unchanged (cold blue-black `#06080c`, text
  `#e8eef8`, accent `#5b86ff` used sparingly).
- **Loader** (`f/loader.tsx`): one dot counting to 100 (about 1.5s, a blink on later visits in the
  tab; waits for the display font). When it finishes, `go` flips in `App.tsx`.
- **Background** (`f/dot-field.tsx`): fixed canvas of sparse dot stars that burst out of the
  loader's dot, drift with scroll, and move away from the cursor. F1 adds one dot spiral galaxy in
  the hero that leans toward the cursor and fades as the hero scrolls off. No grain, no planet.
- **Nav** (`f/nav.tsx`): wordmark, About, Work, music button, "Let's talk". No background; it
  slides away on scroll down and returns on scroll up.
- **1. Hero** (`f/hero.tsx`, copy `HERO` in `data.ts`): full screen. `FitLine` (`f/fit-line.tsx`)
  sizes a line of type to fill the width exactly. F1: one giant "Bruno Paradas", with the role and
  a short blurb above it, galaxy over it. F2: two giant condensed lines, "Bruno Paradas" /
  "Design Engineer", whose letters get heavier near the cursor.
- **2. About** (`f/about.tsx`, copy `ABOUT_F` in `data.ts`, **draft copy by Claude**): label column
  on the left, content on the right, hairline rows. Big statement that lights up word by word on
  scroll, a paragraph, "How I work" rows, "Experience" rows from `CAREER`, links to LinkedIn and
  the résumé.
- **3. Featured work** (`f/projects.tsx`): heading + the six `FEATURED` projects. F1:
  `f/orbit.tsx`, the projects circle on a tilted ring (near = big and sharp, far = small and dim),
  the one in front is named underneath; hover pauses and names that one; drag to spin. F2: the
  drifting carousel from Option E (`Drift` in `work.tsx`).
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
