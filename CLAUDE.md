# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Single-page terminal portfolio for Sarath Anandan, built with Vite + React 19 + Astryx (@astryxdesign/core 0.7.36), dark only. Commands: `npm run dev`, `npm run build` (typecheck + build), `npm run preview`. Check with `npx astryx doctor --built src`.

## Architecture

- `index.html` — Vite entry; mounts `src/main.tsx`.
- `src/main.tsx` — loads Astryx reset/astryx CSS, self-hosted fonts (@fontsource), wraps the app in `<Theme mode="dark">`.
- `src/theme.ts` — `defineTheme` extending the neutral theme with the red-terminal tokens from the brief. Change colors and fonts here, not in components.
- `src/content.ts` — all page text, taken from the resume docx. Edit content here.
- `src/App.tsx` — the single page: one block per command (whoami, about, experience, projects, skills, certs, contact, help) plus a nav of anchor links.
- `public/img/` — avatar and badge images served as /img/...
- `img/`, `docs/` — source images and resume/cert files. `docs/*.docx` contains a phone number: never copy it into `public/`.

## Notes

- Install dev deps with `--legacy-peer-deps` (vite plugin peer conflict).
- Static first: no animation, boot log or canvas portrait yet (the Motion items in the brief are still to do).
- ISC2 is shown as "candidate", not as a passed certification. Three resume bullets had `[add metric]` placeholders; they are shown without numbers.
- Three Hairline figures (@lucasmarkes/hairline): Terminal in experience, Branches in projects, Padlock beside the Security skills. Their colors are the --hairline-* entries in `localTokens` in src/theme.ts, mapped to the theme tokens. `src/Portrait.tsx` is the canvas dot-matrix hero portrait (scanline reveal, cross-fade to the avatar).
- `.claude/CLAUDE.md` Astryx rules now apply: no raw `<div>`, use component props and tokens. Known exceptions: the two `<img>` tags, the font CSS imports, and the `#root` mount node.

## Portfolio brief
Owner: Sarath Anandan, Software Engineer (GenAI, DevOps, backend).
Theme: red terminal. Interests: AI and cybersecurity. Modern, minimal.

### Tokens
bg #0B0708 | surface #140C0E | text #E8DEDC
muted #9A8A8A | accent #FF3B3B | accent-dim #8E1F26
Font: JetBrains Mono for UI and headings, IBM Plex Sans for long text.
Red marks prompts, cursor, links and focus. Body text stays off-white.

### Sections and commands
whoami, about, experience, projects, skills, certs, contact, help
Every command also has a clickable link. Nobody has to type.

### Motion
1. Boot log under 2.5 s, skippable by key or tap, once per session.
2. Portrait: canvas dot matrix, revealed by a scanline, then resolving
   toward the avatar on hover or tap.
3. Commands type out briefly. No looping glitch effects.
4. Honor prefers-reduced-motion: show the final state at once.

### Tool roles
Astryx first for components. Theme it with defineTheme, do not eject.
Hallmark for structure. Hairline for figures (terminal, padlock, vault,
branches, phosphor). 21st only for gaps, restyled to the tokens above.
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
