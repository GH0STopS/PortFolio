# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Single-page terminal portfolio for Sarath Anandan, built with Vite + React 19 + Astryx (@astryxdesign/core 0.7.36), dark only. Commands: `npm run dev`, `npm run build` (typecheck + build), `npm run preview`. Check with `npx astryx doctor --built src`.

## Architecture

- `index.html` — Vite entry; mounts `src/main.tsx`.
- `src/main.tsx` — loads Astryx reset/astryx CSS, self-hosted fonts (@fontsource), wraps the app in `<Theme mode="dark">`.
- `src/theme.ts` — `defineTheme` extending the neutral theme with the red-terminal tokens from the brief. Change colors and fonts here, not in components.
- `src/content.ts` — all page text, taken from the resume docx. Edit content here.
- `src/App.tsx` — one-screen CLI layout (100dvh): left pane (name, roles, output that scrolls), right pane visual, command box in the footer. Wide: right pane is a side panel; under 800 px it becomes a strip on top.
- `src/useTerminal.ts` — entries (each holds the structured `Block` it printed), history, Tab completion, right-pane visual (set by line cues), chip typing, grey suggestion (types in, holds 6 s, deletes, next one; no repeat). Input is stored as a string and rendered as a React text child, never as HTML.
- `src/typewriter/` — the writing engine. `config.ts` holds every timing. `clock.ts` is the one shared rAF loop (pauses when the tab is hidden, virtual time). `blocks.ts` is the data model (lines of styled segments, `planBlock` speeds a block up to the 1.5 s cap). `engine.ts` is the output queue (run = finish previous first, skip, clear). `typers.ts` types chips and suggestions on the same clock. `BlockView.tsx` renders a block from engine progress (unwritten text is `visibility:hidden`, so space is reserved and nothing shifts). `typewriter.test.ts` covers skip, interrupt, clear, the cap, hidden tab and reduced motion (`npm test`). Not covered by tests: the React rendering and avatar wiring.
- `src/avatar/`, `src/Intro.tsx` — avatar state machine, sprite player, canvas intro.
- `src/outputs.ts` — the output of each command, as structured lines (no JSX). `src/RightPane.tsx` — the visual per command. `src/CommandBox.tsx` — input, ghost text (placeholder) and tappable chips.
- `public/img/` — source and served images (avatar, badges, Avatar-Animation.jpg angle sheet), served as /img/...
- `public/avatar/` — avatar sprite sheets
- `docs/` — resume and cert files. `docs/*.docx` contains a phone number: never copy it into `public/`.

## Notes

- Install dev deps with `--legacy-peer-deps` (vite plugin peer conflict).
- Avatar state is one typed reducer: `src/avatar/reducer.ts` (pure `reduce`/`resolve`/`nextDeadline` plus `createAvatarStore`, the only code that touches timers). Priority clicked > loading > typing > sleeping > hoodie > idle; typing ends 1.5 s after the last key, sleep starts after 15 s without activity. Tests use `node:test` fake timers: `npm test`. The old machine (3 s typing, other priority) is kept only in `docs/avatar-legacy/`.
- Sprites: `sprites.ts` (sequences, `INTRO`), `anchor.ts` (measures each frame's alpha and shifts it onto the idle-frame-1 seat, so feet rest on the input box), `Avatar.tsx` (canvas player, cross-fades between steps), `useAvatar.ts`. Strips come from `docs/avatar-source/` via `python scripts/make_sprites.py`.
- Intro: `src/Intro.tsx` overlay (5550 ms, quintic smootherstep easing, a small `</>`) hands over to the `intro` sprite (950 ms) which cross-fades onto idle frame 1 (200 ms): about 6700 ms in all. The final dot flight splits: 60% land in the right pane's portrait box (`getPaneRect`), the rest in the avatar slot, ends on the exact first frame of the live idle loop. Skippable by key or tap in both parts; `sessionStorage['intro-seen']` is set when it ends or is skipped.
- Right pane: `RightPane.tsx` dissolves between visuals through a dot grid (canvas, 380 ms in and out; instant under reduced motion). Visuals: portrait (whoami), illustration (contact), terminal figure (experience), branches (projects), padlock (skills), badges (certs). There are no logo files in `public/img/`, so no logos are shown.
- The terminal opens on a typed first screen (`WELCOME` in `useTerminal`: name and roles in the page header, summary and hint in the pane), written once the intro ends. Output is aria-hidden while it writes; the finished block is announced once through `useAnnounce`. Any key or click finishes the output; the avatar is `loading` while the engine is busy. ISC2 prints `[candidate]`, not `[ok]`. Dividers are a neutral hairline and field edges 3:1 (`--color-border`, `--color-border-control` in `theme.ts`); weights stop at 500 (JetBrains Mono 500 is imported); the illustrated portrait fades its edges with `FEATHER_MASK` (DOM) and a feather canvas (intro). Not done on purpose: pausing the 6 s suggestion rotation on focus, which would freeze it on desktop where the input is autofocused.
- `vite.config.ts` writes a plain-HTML copy of all resume content into `<noscript>` from `src/content.ts` at build time.
- Placeholders still in the sprites are listed in `PLACEHOLDERS` in `sprites.ts`.
- ISC2 is shown as "candidate", not as a passed certification. Three resume bullets had `[add metric]` placeholders; they are shown without numbers.
- Three Hairline figures (@lucasmarkes/hairline): Terminal in experience, Branches in projects, Padlock beside the Security skills. Their colors are the --hairline-* entries in `localTokens` in src/theme.ts, mapped to the theme tokens. `src/dots.ts` holds the shared dot code: `Dotted_Matrix.jpg` (the dotted photo) and `dotted-avatar.jpg` (the dotted avatar, a 12.8 px lattice, 100 dots across, top 64 px cropped, corner sparkle blanked) are sampled into cells and paired by rank, so one image's dots move into the other's. `src/Portrait.tsx` (right pane) reveals the photo dots with a scan line and morphs them into the avatar dots on hover, focus or tap; `src/Intro.tsx` regroups the `</>` dots into the photo, morphs them into the avatar dots, disperses them, and flies them into the avatar slot at the bottom left, where the sprite takes over. The intro does not use `Avatar-Black.jpg` (it is still used by the `contact` visual and as the Portrait's load-failure fallback).
- `.claude/CLAUDE.md` Astryx rules now apply: no raw `<div>`, use component props and tokens. Known exceptions: the two `<img>` tags, the font CSS imports, `src/scrollbars.css` (hides scrollbars), `src/typewriter/terminal.css` (cursor blink) and the small `<span>`s in `BlockView.tsx` (hidden text, cursor, bullet, tree prefix), and the `#root` mount node.

## Portfolio brief
Owner: Sarath Anandan, Software Engineer (GenAI, DevOps, backend).
Theme: red terminal. Interests: AI and cybersecurity. Modern, minimal.

### Tokens
bg #0B0708 | surface #140C0E | text #E8DEDC
muted #9A8A8A | accent #FF3B3B | accent-dim #8E1F26
Font: JetBrains Mono for UI and headings, IBM Plex Sans for long text.
Red marks prompts, cursor, links and focus. Body text stays off-white.

### Layout
One full-viewport terminal. No page sections, no page scroll.
Two panes: left is text output, right shows portrait, logos, images.
Input box at the bottom with the avatar seated at its left end.

### Commands
help, whoami, experience, projects, projects <name>, skills, certs,
contact, clear. Command chips stay visible for people who do not type.
Random grey suggestion, new every 6 s, accepted with Tab or tap.

### Intro
</> > dotted portrait > dot reveal to avatar > shrink to input box >
open laptop and sit. 4.5 s, skippable, once per session.

### Avatar
One state machine, one source of truth. Priority, high to low:
clicked, loading, typing, sleeping, hoodie, idle.
Typing ends after 1.5 s. Sleep starts after 15 s without activity.
Sprite sheets from assets/sprites. Animate only transform and
background position. Pause when the tab is hidden.

### Accessibility
Reduced motion: one still frame per state, no suggestion rotation.
Avatar is a button with a label; its frames are decorative.
All resume content also exists as plain HTML for search engines and
screen readers. Announce command output through a live region.

### Tool roles
Astryx first for components. Theme it with defineTheme, do not eject.
Hallmark for the visual direction of the terminal screen. Hairline for
optional right-pane figures. 21st only for gaps, restyled to the tokens.
unslop for the final pass.

### Rules
All content is real HTML text, readable without the animations.
Never invent metrics, projects or skills. Source: docs/resume.docx.
No phone number on the site. Works at 360 px width. No secrets in code.

<!-- ASTRYX:START -->
Astryx v0.7.36 · 180 components
CLI: run every command as `npx astryx <cmd>` (shown below as `astryx ...`).

SETUP (once, in app entry e.g. main.tsx) — without these, components render unstyled:
  import "@astryxdesign/core/reset.css";
  import "@astryxdesign/core/astryx.css";
  reset.css makes the page follow the OS light/dark setting. Existing app whose own colors don't follow it (no light-dark() or prefers-color-scheme): add :where(html:not([data-theme])) { color-scheme: light } after the imports, plus .dark { color-scheme: dark } if it puts .dark on <html>. A <Theme> doesn't change the app's own colors.

WORKFLOW — start every page from a template, never from scratch:
1. `astryx build "<idea>"` — names the template to scaffold from and the parts it lacks.
2. `astryx template <name> <path>` — scaffold it; keep its frame, gap and padding; replace the content.
3. `astryx component <Name>` to read props before using one; `astryx template <Block>` prints a block example to read for a part it lacks. Astryx names differ from other libraries: buttons, badges, tokens and tabs take their text in `label` (Text, Heading and Link take children), booleans start with `is` or `has` (`isOpen`, `isDisabled`), and every input takes `value` and `onChange`.
Changing an existing page? Keep it: skip step 2 and add components inside its sections; read a block example when it helps.
Before you deliver a build, run `astryx doctor --built <dir>`; don't deliver it if it fails.
When asked to share a page as one file, run `astryx experimental export <page.tsx>`: the file opens anywhere and its controls work; `--reverse` gets the source back.

RULES:
- No <div> — components handle all layout and spacing.
- Read `astryx docs layout` before changing a template's frame.
- Dense data = rows (Table, List/Item), not Card-wrapped lists. Badge = counts only.
- Style with component props first, then tokens (var(--color-*|--spacing-*|--radius-*)). No raw hex/px. No StyleX/Tailwind compiler here — don't use xstyle/utility classes directly. Some templates use StyleX and need a compiler plugin; see `astryx docs styling-overview`.
- Palettes and custom colors go through the theme, never :root overrides; so does a denser or roomier app, never gap and padding changes page by page. A change to one kind of part (the sidebar, its selected item, the gaps in a form) is a theme change too, not props on one page. Run `astryx theme add <slug>` to import; in code, extend an imported theme to customize it; `theme eject <slug>` only forks source. See `astryx docs theme`.
- SELF-CHECK: re-read the file; replace any raw <div>/<span>, imported .css/@apply, or hardcoded #hex/px with the component or a token.

`astryx help` lists every command. Key ones beyond the workflow:
  search "<query>"   find any component / hook / doc / template
  discover <words>   integrations you could add
  docs <topic>       getting-started, principles, tokens, theme … (`astryx docs` lists all)
  docs cli           commands and API reference
  docs authoring     build an integration package, and every field it holds
  upgrade --from <old version> --apply   run after a dependency bump
To remove this block, run `astryx init --remove-agents`, which removes it from the agent files at the project root and in the folder you run it in; from any other file it leaves, delete everything from ASTRYX:START to ASTRYX:END.
<!-- ASTRYX:END -->

## Hero and easter egg
- The first screen is a hero (`welcomeLines()` in `outputs.ts`): name (h1), role, `1.5+ years @ TCS`, stack, hint. It is JetBrains Mono at weight 800 (`@fontsource/jetbrains-mono/800.css`), the one place that breaks the "weights stop at 500" rule; sizes are `clamp()` values in `HERO` in `BlockView.tsx`. The summary paragraph lives only in `whoami`. The first command drops the hero entry; `clear` restores it. While it is gone a visually hidden h1 keeps the page heading.
- `src/ctf.ts` is a front-end-only capture the flag: console + HTML-comment clue, `ls -a`, `cat .secret` (base64), `sudo hire sarath`. Matched against a fixed table, no eval, no network, input rendered as text. Keep `ls`, `cat`, `sudo`, `.secret` out of `commands`, chips, suggestions and help rows (a test checks). The flag fires `onFlag` in `App`: `DotRain` (3 s, no rain under reduced motion, ends on key or tap), a `root` token beside the prompt, hood up on the avatar, all kept in `sessionStorage['root']`. Tests: `src/ctf.test.ts`.
