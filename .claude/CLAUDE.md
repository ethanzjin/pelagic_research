# Pelagic Research Group website

Public site at pelagicresearch.org, served by GitHub Pages from this repo. Plain HTML, CSS and
JavaScript, no framework and no packages to install. README.md covers publishing and structure.

This file lives in `.claude/` on purpose: Pages would publish a CLAUDE.md in the main folder.

## Commands
- Preview: `python3 -m http.server 8000`
- Rebuild generated pages: `node tools/build-pages.mjs` (needs Python with Pillow, and Edge or Chrome)
- Check: `node tools/check-site.mjs`. It must end in "Ready to publish." A hook runs it when you
  finish a turn with site changes.

## Rules
- Don't edit generated files by hand: `report-<id>.html`, `tearsheet-<id>.html`, `404.html`,
  `feed.xml`, `sitemap.xml`, `robots.txt`. Change the source, then rebuild.
  - Reports: `assets/js/reports.js`, with `report.html` as the template.
  - Tear sheets: `tools/tearsheets.json`.
- After changing a file in `assets/css/` or `assets/js/`, bump its `?v=` in every page that loads it.
- Links to pages leave off `.html` in the feed, the sitemap and canonical tags.
- Report figures come from the report PDF. Never estimate, round or fill in a missing number; ask.
- The thesis, rating and valuation are Ethan's. Don't write or change them unless he asks.
- Pushing to `main` publishes the site. Ask first.

## Design
Read `.ux-profile.md` before changing layout, colour, type or motion.
