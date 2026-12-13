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

The pages load `assets/css/style.css` and the scripts in `assets/js/` with a version
query (`?v=20261021`). After changing any of those files, bump the version in all four
HTML pages (search for `?v=`) so browsers fetch the new files instead of reusing a
cached copy. `reports.js` is covered too, so bump it when you publish a report.

## Settings

At the top of `assets/js/site.js`:

- `contactEmail`: the address used by every "Contact" link.

## Structure

```
index.html        Home: hero, latest report, about me, sectors, earlier reports, process
research.html     Full archive with sector filter and search
report.html       Report detail page (summary, thesis, risks, embedded PDF)
about.html        Mission, methodology, rating definitions, disclaimer
assets/css/       Styles (system type, deep-navy hero and footer; brand blue #4248ED from the logo)
assets/js/        reports.js (your data), site.js (rendering), motion.js (springs and gestures)
assets/vendor/    PDF.js 3.11.174 (Mozilla, Apache-2.0), loaded when a report PDF is opened
assets/img/       Logo variants, favicon, social share image
assets/img/photos Ocean and sector photographs (Unsplash License; credited in the footer)
reports/          Report PDFs
```

## Hosting on GitHub Pages

Go to Settings → Pages, choose "Deploy from a branch", then pick the branch and the `/ (root)` folder. The `.nojekyll` file is already in place.
