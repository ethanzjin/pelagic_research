# Pelagic Research Group

Website for **Pelagic Research Group**, an independent equity research publication covering marine, energy and infrastructure stocks. One to two reports per month.

Plain HTML/CSS/JS with no dependencies. One small script, `tools/build-pages.mjs` (Node), builds the per-report pages, sitemap, robots.txt and 404 page. Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000   # then visit http://localhost:8000
```

## Publishing a report

1. Put the PDF in `reports/`, e.g. `reports/2026-11-xyz.pdf`.
2. Open `assets/js/reports.js` and add an entry to the **top** of the list (a template and a field guide are in the comment at the top of that file).
3. Run `node tools/build-pages.mjs`. It writes `report-<id>.html` (the page people share, with that report's title and summary in its link preview), draws the report's preview image in `assets/img/cards/` (needs Python with Pillow), and refreshes `sitemap.xml`. Run it again whenever you change a report or `report.html`.
4. Optional tear sheet: add the report's entry to `tools/tearsheets.json` (copy the summary, key data, scenario table and risks straight from the PDF) and set `tearsheet: true` on the report. The build then writes `tearsheet-<id>.html` and a one-page `reports/<id>-tearsheet.pdf` (saved with Edge or Chrome).
5. Run `node tools/check-site.mjs` and fix anything marked ✗. It checks report data, every link and file, that the built pages, feed and sitemap are current, that every page loads the same script and style versions, and that each tear sheet matches its report PDF word for word and fits on one page. It never changes files.
6. Commit and push.

Report pages also underline finance terms and show a short definition on hover or tap. The definitions live in `assets/js/glossary.js`; add an entry there when a new report uses a term that isn't covered.

The build also writes `feed.xml`, an RSS feed of every report (linked in the footer), and adds search-engine structured data to each report page.

Optional `bear` and `bull` prices (with `price` and `target`) draw the scenario range chart on the cards and report page.

The homepage "Latest report" card, the list of earlier reports, the research archive (with sector filters and search) and the report page (`report-<your-id>.html`) all update from that single file.

## Releasing style or script changes

The pages load the files in `assets/css/` and `assets/js/` with a version query
(`?v=20261221a`). After changing one, bump its version in every page that loads it
(`tools/check-site.mjs` reports pages that disagree) so browsers fetch the new file
instead of reusing a cached copy. `reports.js` is covered too, so bump it when you
publish a report. The version of `tearsheet.css` is set in `tools/build-pages.mjs`.

## Settings

At the top of `assets/js/site.js`:

- `contactEmail`: the address used by every "Contact" link.

## Structure

```
index.html        Home: the definition over the cover drawing, latest report, sectors, process
research.html     Every report, with sector filters
about.html        Overview of the group
methodology.html  How a report is made, ratings, disclaimer
report.html       Template the build turns into report-<id>.html
reader.html       Shows a report or tear sheet PDF in the page
assets/css/       fonts.css, then home.css (homepage) or painted.css (other pages), polish.css last
assets/js/        reports.js (your data), site.js (fills the pages), painted.js (page behaviour),
                  geothermal.js and geothermal-scene.js (the interactive plant on the Ormat report),
                  ink-plates.js, cover-ink.js and step-mosaic.js (the dotted drawings)
assets/vendor/    PDF.js 3.11.174 (Mozilla, Apache-2.0), loaded by the reader; three.js r188 (MIT), trimmed,
                  loaded by the geothermal explainer
assets/img/       Logo (prg-cut-lockup), favicon, link-preview cards, drawings and photographs
reports/          Report PDFs
```

## Hosting on GitHub Pages

Go to Settings → Pages, choose "Deploy from a branch", then pick the branch and the `/ (root)` folder. `_config.yml` lists what is kept off the public site.
