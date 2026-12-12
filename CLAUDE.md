# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Personal site and blog (https://m1sk9.dev) built with Zola. The Serene theme is **vendored** at the repository root (`templates/`, `sass/`, `static/`) — there is no `themes/` directory or submodule, and upstream is not tracked. Edit theme files directly; the upstream MIT license lives in `LICENSES/serene.LICENSE`.

## Commands

Zola version is pinned in `mise.toml` (CI uses `jdx/mise-action`).

```sh
mise install          # install the pinned Zola
zola serve            # dev server with live reload
zola build            # build into build/ (output_dir in config.toml)
zola check            # build + validate external links
./x <slug>            # scaffold content/posts/<slug>/index.md from _template.md
```

There is no test suite. CI (`.github/workflows/ci.yaml`) runs `zola build`, then validates the Discord component embed JSON on `/` and `/posts/` (must exist, `.component.type == 17`, ≤ 3000 bytes). Re-run that check locally after touching `templates/_head_extend.html` or `templates/discord_embed/`.

## Content

- Posts are page bundles: `content/posts/<slug>/index.md` with images colocated next to it. Front matter is TOML (`+++`); see `_template.md`.
- Posts default to `lang = "ja"`; the home page (`content/_index.md`) is English.
- There are no categories: the posts index is grouped by year and adjacent posts are the previous/next by date. The old `/categories/...` URLs survive only as `aliases` on `content/posts/_index.md`.
- Shortcodes (callouts such as `note`/`tip`/`warning`, `figure`, `caption`, `mermaid`, `github`, `code`, `detail`, `quote`, `collection`) are in `templates/shortcodes/`. Usage for authors is documented in `docs/shortcodes.md` and `docs/front-matter.md`; update them when adding or changing a shortcode or `[extra]` flag.
- Image captions use `{% caption() %}text{% end %}` on the line after the image, **separated by a blank line** — otherwise the output is nested inside the image's `<p>`.
- `/updates/` is a dated log rendered from `content/updates/updates.toml` (format in `docs/updates.md`); add entries there instead of writing a post. `date` must be a quoted string so sorting stays a string comparison.
- Posts can set `[extra] og_image` (file name in the bundle, `/`-rooted site path, or `http` URL) to emit `og:image`; without it posts get a summary card and no image.
- Posts sharing the same `[extra] series` value are listed oldest-first above the post body.

## Templates

- Site-specific `<head>` additions (OGP tags and the Discord component embed) go in `templates/_head_extend.html`. Scope per-page output with `current_path`, **not** `section`: `post.html` and `tags/list.html` set `section` to the posts section, so a `section.path` guard leaks onto every post and tag page. The `/` and `/posts/` block at the top feeds the CI-checked embed — leave it alone; post OGP is a separate block after it, guarded by `page is defined`.
- Every page gets the shared header from `templates/_header.html`, included by `_base.html` (so no macros there). Its links are `config.extra.sections`; the menu button is `hidden` until `enableNavMenu()` in `static/js/main.js` runs, so links stay visible without JS.
- The theme choice is stored in `localStorage` only when it differs from the OS setting; no stored value means "follow the system". The `body.dark` class is still the switch that CSS, `--pele-*`, `hl-*.css` and giscus depend on.
- Dated lists (home, posts, tags, updates, adjacent posts) use the `row` macro in `templates/macros/list.html`; the date hangs in the `--gutter` left of the `--measure` text column (gutter collapses to 0 below 1024px, where the centered column no longer leaves room for it).
- IBM Plex Sans/Mono are self-hosted in `static/fonts/` (`@font-face` in `templates/_custom_font.html`, license in `LICENSES/ibm-plex.LICENSE`). They are the upstream Latin split woff2 files, unmodified — do not subset or convert them (that would make them OFL Modified Versions). Japanese falls through to OS fonts.
- Tera cannot `import` macros inside an included template, so partials included from `_base.html` must not use macros.
- Mermaid diagrams are rendered by [pele](https://github.com/obsidianmd/pele), loaded from jsDelivr as `pele@1` (major-pinned, not vendored, so no `LICENSES/` entry). Mounting and the click-to-open zoom overlay live in `static/js/mermaid.js`, loaded by `post.html`, `prose.html` and `home.html`. Pan/zoom is off on the page (so the wheel scrolls the article) and on only inside the overlay, with `zoom: { always: true }` because pele's default `auto` only zooms diagrams that shrink to fit. Colors come from `--pele-*` variables mapped to the site tokens in `sass/main.scss`.
- Color tokens for light/dark mode are CSS variables in `templates/_custom_css.html`; syntax highlighting themes are `highlight_themes/` → `static/hl-{light,dark}.css`.

## Deployment

Pushing to `main` triggers `.github/workflows/cd.yaml`, which deploys the same build to both GitHub Pages and Cloudflare Workers (`wrangler.jsonc`, static assets from `build/`). The Pages job is kept as a rollback path until the DNS cutover (m1sk9/infra#325) is verified.

## security.txt

`static/.well-known/security.txt` is a GPG clearsigned file generated from `security.txt.in` with the maintainer's YubiKey (command in `README.md`). Never edit the signed file directly; edit `security.txt.in` and ask the maintainer to re-sign.
