# Dinesh Kumar S — Portfolio

Personal portfolio of Dinesh Kumar S, a **Game Developer + Front-End Developer**. It's a single static page with no framework and no build step, hosted on GitHub Pages.

**Live:** https://dineshkumar-developer.github.io/dinesh-portfolio/

## The idea: "Two-player mode"

The site is built like a game, and it uses two materials so visitors can tell the two roles apart:

- **Paper** (sketchbook, ink, graph paper) stands for the **game-development** side. It uses the same art style as Paper Plane Crash and Lucky Keno.
- **Screen** (dark editor, mono type, mint accents) stands for the **front-end / web** side.

The hero shows both at once. The mini crash game on the left can be played, and a slider (the "seam") reveals the **same round as live code**, with `t`, `mult` and the crash point updating as it plays.

| Level | Section | What's there |
|---|---|---|
| 00 | Title screen + level select | Role headline, seam game/code slider, project cartridges with a filter |
| 01 | Player profile | Character card with photo and stats, intro, "How I play" notes |
| 02 | Quest log | OliveMultimedia role, game types shipped as achievement badges, education |
| 03 | World 1 · Games | Paper Plane Crash and Lucky Keno: screenshots, real code, tabs, Play demo |
| 04 | World 2 · Game UI lab | Playable mini slot (HUD counters, bet panel, anticipation, win tiers, free spins) with a live state-machine / event-log panel |
| 05 | World 3 · Web | This site with a live responsive preview (phone/tablet/desktop), Spine Preview Tool workflow, other tools |
| 06 | Inventory | Game / Both / Web skill diagram |
| 07 | Continue? | Email, LinkedIn, GitHub, resume, share, roles wanted |

Navigation: the HUD at the top shows the current level and an XP bar for scroll progress. The **Menu** button opens a pause-menu level select, keys **0–7** jump straight to a level, and **Share** uses the phone's share sheet or a copy-link / LinkedIn / WhatsApp / X / email panel.

## Structure

```text
/
├── index.html                  all page content
├── css/main.css                tokens, paper/screen contexts, sections, responsive rules
├── js/
│   ├── main.js                 HUD, menu, share, seam, filter, tabs, preview tour, rotation scroll-keeper, reveals
│   ├── crashDemo.js            the mini crash game (colours come from CSS variables)
│   ├── slotLab.js              Game UI lab: slot UI, state machine, event log
│   └── slotMath.js             slot math (5 lines, wild, scatter free spins, ~96% RTP over 9M simulated spins)
├── assets/
│   ├── fonts/                  Bricolage Grotesque, JetBrains Mono, Caveat (self-hosted)
│   ├── icons/                  favicon.svg, apple-touch-icon.png
│   ├── images/                 game screenshots, game UI captures, photo, og-card.jpg (link preview)
│   └── Dinesh_Kumar_S_Resume.pdf
├── sitemap.xml                 for Google Search Console
└── .nojekyll
```

## Local preview

ES modules need an HTTP server, so opening the file directly won't work:

```bash
npm run serve          # npx http-server on http://localhost:4173
```

## Updating content

- **Text, links, contact details**: `index.html`.
- **A new project card**: copy an `<li class="cart">` in the level select and set `data-kind` to `game`, `ui` or `web` so the filter picks it up.
- **Slot paytable**: `js/slotMath.js`. If you change the weights or pays, re-check the RTP with a simulation before publishing.
- **Colours**: the tokens at the top of `css/main.css`.
- **Resume**: replace `assets/Dinesh_Kumar_S_Resume.pdf`.
- After changing CSS or JS, bump the `?v=` query in `index.html` and in the import at the top of `js/main.js`.

## Deploy (GitHub Pages)

The repo is `dineshkumar-developer/dinesh-portfolio`, so the site is served from
`https://dineshkumar-developer.github.io/dinesh-portfolio/`. All paths are relative, so this sub-folder works.

1. Upload every file in this folder to the repo root (keep the folder structure, and include `.nojekyll`).
2. **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save.**
3. Wait 1–2 minutes, then open the URL above.

## SEO checklist (after the site is live)

- The page already has a title, description, canonical URL, Open Graph / X card with `og-card.jpg` (1200×630), and Person + WebSite structured data.
- **Google Search Console** → add the URL-prefix property `https://dineshkumar-developer.github.io/dinesh-portfolio/` → verify with the HTML-tag method (paste the meta tag into `<head>`) → **Sitemaps** → submit `sitemap.xml` → **URL inspection** → Request indexing.
- Test the link preview: https://www.linkedin.com/post-inspector/ and https://www.opengraph.xyz/
- Test structured data: https://search.google.com/test/rich-results
- Test speed: https://pagespeed.web.dev/
- Link the site from LinkedIn (Featured + Contact info), GitHub profile README and the resume, since links from your own profiles help Google find it.
- A `robots.txt` is not included on purpose: for a project site Google only reads `robots.txt` at `dineshkumar-developer.github.io/robots.txt`, which belongs to a different repo.
