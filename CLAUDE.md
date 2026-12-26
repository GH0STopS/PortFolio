# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

A personal portfolio site for "Sarath" (cybersecurity learner / BCA graduate): plain static HTML + CSS + vanilla JS, styled with Bootstrap 5. There is no package.json, build step, bundler, linter, or test suite. To develop, open `index.html` in a browser (or serve the folder with any static server, e.g. `python -m http.server`).

## Architecture

- `index.html` — landing page (hero, social icon links, scrolling marquee, certificate badges). Contains no terminal and no custom JS logic.
- `About.html` — a fake terminal UI. Its `#terminal-output` and `#user-input` elements are driven by `script.js`.
- `script.js` (repo root, not in `js/`) — the terminal command interpreter. A single `processCommand` if/else chain handles `clear`, `help`, `about`, `skills`, `projects`, `whatamidoing`, `exit` (redirects to `./index.html`), and an error fallback. Output is appended as HTML strings via `innerHTML`, with ↑/↓ history. To add a command, add a branch in `processCommand` **and** list it in the `help` text. The page content for each command (bio, skills, projects) is hardcoded in this file, not in the HTML.
- `css/style.css` — all custom styles for both pages (the terminal styles are the `.terminal-*`, `.a-nav-*`, `.prompt` rules).
- `css/css/bootstrap.min.css` — vendored Bootstrap CSS (note the doubled `css/css/` path). `js/` holds vendored Bootstrap JS bundles; the pages actually load Bootstrap JS and Popper from jsDelivr CDN, and Font Awesome 5 from cdnjs, so those need network access.
- `img/` — images, certificate badges, and `Sarath Resume.pdf`.

## Notes

- Both pages include `script.js`, but it only does anything on `About.html`. On `index.html` the missing `#user-input` element makes `userInput.addEventListener` throw a harmless console error.
- Because command output is injected with `innerHTML`, the error fallback echoes the raw user-typed command unescaped.
- `.claude/CLAUDE.md` contains an Astryx (React design-system) instruction block. It does not apply here: this project has no React, no Astryx dependency, and no `<div>` ban in practice (the pages use plain divs and Bootstrap classes).
