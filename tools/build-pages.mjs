// Builds the pages that need to exist as real files rather than being drawn by JavaScript:
//   report-<id>.html  one page per report, so link previews (LinkedIn, iMessage, Slack) and
//                     search engines see that report's title and summary
//   sitemap.xml       every page, for search engines
//   robots.txt        points crawlers at the sitemap
//   feed.xml          RSS feed of every report, for feed readers and auto-posting tools
//   404.html          a site-styled "not found" page
//   assets/img/cards/<id>.png  each report's link-preview image (drawn by tools/build-cards.py)
//
// Run it after adding or editing a report in assets/js/reports.js, then commit the output:
//   node tools/build-pages.mjs

import { readFileSync, writeFileSync, readdirSync, unlinkSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { runInNewContext } from "node:vm";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://pelagicresearch.org";
const STATIC_PAGES = ["index.html", "research.html", "methodology.html", "about.html", "team.html", "ethan-jin.html", "research-associate.html", "syllabus.html", "sector-head.html", "letter.html", "contact.html", "privacy.html", "terms.html"];
const TEARSHEET_CSS_VERSION = "20261219a"; // bump after editing assets/css/tearsheet.css

const read = (file) => readFileSync(join(ROOT, file), "utf8");
const write = (file, text) => writeFileSync(join(ROOT, file), text);

function loadReports() {
  const sandbox = { window: {} };
  runInNewContext(read("assets/js/reports.js"), sandbox);
  const reports = sandbox.window.PELAGIC_REPORTS;
  if (!Array.isArray(reports)) throw new Error("assets/js/reports.js did not define window.PELAGIC_REPORTS");
  for (const r of reports) {
    if (!/^[a-z0-9-]+$/.test(r.id || "")) throw new Error(`Report id "${r.id}" must be lowercase letters, digits and hyphens`);
  }
  return reports;
}

const attr = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const text = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const reportFile = (r) => `report-${r.id}.html`;
const reportPath = (r) => `report-${r.id}`; // the address readers see; GitHub Pages serves report-<id>.html there
const cardFile = (r) => `assets/img/cards/${r.id}.png`;

// Draws the preview cards with Python + Pillow. If Python is missing, reports keep the generic card.
function buildCards(reports) {
  for (const python of ["python", "python3", "py"]) {
    const run = spawnSync(python, [join(ROOT, "tools", "build-cards.py")], { input: JSON.stringify(reports), encoding: "utf8" });
    if (run.error) continue; // this name is not installed; try the next
    if (run.status !== 0) throw new Error(`tools/build-cards.py failed:\n${run.stderr}`);
    process.stdout.write(run.stdout);
    return;
  }
  console.warn("Python was not found, so the report preview cards were not redrawn.");
}

// The site's own drawing code, assets/js/site.js, run here as well, so every figure the build writes (link previews,
// the feed, the homepage card) is formatted by the same functions the browser uses. reports.js stays the one source.
function loadSite(reports) {
  let latestHtml = "";
  const latest = { style: {}, set innerHTML(v) { latestHtml = v; }, get innerHTML() { return latestHtml; } };
  const document = { addEventListener() {}, querySelector: (sel) => (sel === "#latest" ? latest : null), querySelectorAll: () => [] };
  const sandbox = { window: { PELAGIC_REPORTS: reports }, document, addEventListener() {} };
  runInNewContext(read("assets/js/site.js"), sandbox);
  for (const fn of ["fmtMoney", "fmtUpside", "upside", "renderLatest"]) {
    if (typeof sandbox[fn] !== "function") throw new Error(`assets/js/site.js no longer defines ${fn}()`);
  }
  return { ...sandbox, latestCard: () => { sandbox.renderLatest(); return latestHtml; } };
}
let site; // set in main(), once the reports are loaded

// "Buy · 12-month target $234.72 (+36.9%)", or just the rating when there is no target.
function callLine(r) {
  if (!r.rating) return "";
  if (!(r.target > 0)) return r.rating;
  const upText = site.upside(r) === null ? "" : ` (${site.fmtUpside(r).text})`;
  return `${r.rating} · 12-month target ${site.fmtMoney(r.target, r.currency)}${upText}`;
}

// The homepage's latest-report card, written into index.html so the real figures are there without JavaScript
// (site.js draws the same card again when the page loads).
const LATEST_OPEN = '<div class="feature" id="latest" aria-live="polite">';
function homepage(html) {
  const a = html.indexOf(LATEST_OPEN);
  if (a < 0) throw new Error(`index.html has no ${LATEST_OPEN}`);
  const start = a + LATEST_OPEN.length;
  const end = html.indexOf("<!-- /latest --></div>", start);
  const close = end < 0 ? html.indexOf("</div>", start) : end;
  const tail = end < 0 ? "</div>" : "<!-- /latest --></div>";
  const card = site.latestCard().replace(/\n\s*/g, "\n");
  return html.slice(0, start) + card + "<!-- /latest --></div>" + html.slice(close + tail.length);
}

// Replaces one <meta> or <title> in the page head, and fails loudly if it is missing.
function setHead(html, pattern, replacement) {
  if (!pattern.test(html)) throw new Error(`report.html is missing ${pattern}`);
  return html.replace(pattern, replacement);
}

function reportPage(template, r) {
  const url = `${SITE}/${reportPath(r)}`;
  const title = `${r.title} | Pelagic Research Group`;
  const call = callLine(r);
  const description = [call && `${call}.`, r.summary].filter(Boolean).join(" ");
  let html = setHead(template, /<html lang="en">/, `<html lang="en" data-report="${attr(r.id)}">`);
  html = setHead(html, /<title>[^<]*<\/title>/, `<title>${text(title)}</title>`);
  html = setHead(html, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${attr(description)}">`);
  html = setHead(html, /<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${attr(r.title)}">`);
  html = setHead(html, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${attr(description)}">`);
  html = setHead(html, /<meta property="og:type" content="[^"]*">/,
    `<meta property="og:type" content="article">\n  <meta property="og:url" content="${url}">\n  <link rel="canonical" href="${url}">`);
  if (existsSync(join(ROOT, cardFile(r)))) {
    const image = `${SITE}/${cardFile(r)}`;
    const alt = attr(`${r.company} (${r.ticker}): ${callLine(r)}`);
    html = setHead(html, /<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${image}">`);
    html = setHead(html, /<meta property="og:image:alt" content="[^"]*">/, `<meta property="og:image:alt" content="${alt}">`);
    html = setHead(html, /<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${image}">`);
  }
  html = setHead(html, /<\/head>/, `${structuredData(r, url, description)}</head>`);
  if (r.plate) {
    for (const w of [1200, 2400]) {
      if (!existsSync(join(ROOT, `${r.plate.wide}-${w}.jpg`))) throw new Error(`report "${r.id}": plate ${r.plate.wide}-${w}.jpg is missing`);
    }
    const src = `${attr(r.plate.wide)}-1200.jpg`;
    html = setHead(html, /<img data-plate [^>]*>/,
      `<img data-plate src="${src}" srcset="${src} 1200w, ${attr(r.plate.wide)}-2400.jpg 2400w" sizes="(max-width: 899.98px) 350vw, 100vw" alt="" width="2400" height="1000">`);
  }
  return html.replace("<!doctype html>", "<!doctype html>\n<!-- Built by tools/build-pages.mjs from report.html and assets/js/reports.js. Edit those, not this file. -->");
}

// Authors with a page of their own on the site. Anyone else is named without a link.
const AUTHOR_PAGES = { "Ethan Jin": "ethan-jin" };

// schema.org data that search engines read: what the page is, who wrote and published it, and which company it covers.
function structuredData(r, url, description) {
  const data = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: r.title,
    description,
    datePublished: r.date,
    dateModified: r.date,
    url,
    mainEntityOfPage: url,
    image: existsSync(join(ROOT, cardFile(r))) ? [`${SITE}/${cardFile(r)}`] : [`${SITE}/assets/img/og-card-prg.png`],
    author: r.author
      ? { "@type": "Person", name: r.author, ...(AUTHOR_PAGES[r.author] && { url: `${SITE}/${AUTHOR_PAGES[r.author]}` }) }
      : { "@id": `${SITE}/#org` },
    publisher: { "@type": "Organization", "@id": `${SITE}/#org`, name: "Pelagic Research Group", logo: { "@type": "ImageObject", url: `${SITE}/assets/img/apple-touch-icon.png` } },
    about: { "@type": "Corporation", name: r.company, tickerSymbol: r.ticker },
  };
  const json = JSON.stringify(data, null, 2).replace(/</g, "\\u003c"); // can't close the <script> early
  return `  <script type="application/ld+json">\n${json}\n  </script>\n`;
}

/* ---------- RSS feed: every report, newest first ---------- */

const rssDate = (iso) => new Date(`${iso}T12:00:00Z`).toUTCString();

function feed(reports) {
  const sorted = reports.slice().sort((a, b) => (a.date < b.date ? 1 : -1));
  const items = sorted.map((r) => {
    const url = `${SITE}/${reportPath(r)}`;
    const call = callLine(r);
    const description = [call && `${call}.`, r.summary].filter(Boolean).join(" ");
    return `    <item>
      <title>${text(r.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${rssDate(r.date)}</pubDate>${r.author ? `\n      <dc:creator>${text(r.author)}</dc:creator>` : ""}
      <category>${text(r.sector || "")}</category>
      <description>${text(description)}</description>
    </item>`;
  });
  const latest = sorted[0] ? rssDate(sorted[0].date) : new Date().toUTCString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Pelagic Research Group</title>
    <link>${SITE}/</link>
    <atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml"/>
    <description>Independent equity research on marine, energy, infrastructure and industrial companies.</description>
    <language>en-us</language>
    <lastBuildDate>${latest}</lastBuildDate>
${items.join("\n")}
  </channel>
</rss>
`;
}

// The 404 page can be served at any path, so every relative link and asset becomes root-absolute.
function notFoundPage(template) {
  const absolute = (html) => html.replace(/(href|src)="(?!https?:|\/|#|mailto:|data:)([^"]+)"/g, '$1="/$2"').replace(/href="\/\.\/(#[^"]*)?"/g, 'href="/$1"');
  const [head, rest] = template.split('<main id="main">');
  const foot = rest.split("</main>")[1];
  const main = `<main id="main">
  <section class="banner plain">
    <div class="wrap"><div class="head-row"><h1>Page not found</h1></div></div>
  </section>
  <div class="sheet">
    <section class="block not-found">
      <div class="wrap">
        <p class="big-serif">This page doesn't exist, or it has moved. Every report is still on the research page.</p>
        <p class="nf-actions"><a class="btn" href="research">See all reports</a><a class="more" href="/">Back to the homepage</a></p>
      </div>
    </section>
  </div>
</main>`;
  const redirect = `<script>
    // A report-<id> link with no built page falls back to the page that reads the id itself.
    (function () {
      var m = location.pathname.match(/\\/report-([a-z0-9-]+)(?:\\.html)?$/);
      if (m) location.replace("/report?id=" + m[1]);
    })();
  </script>
`;
  let html = head
    .replace(/<title>[^<]*<\/title>/, "<title>Page not found | Pelagic Research Group</title>")
    .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="This page could not be found.">\n  <meta name="robots" content="noindex">')
    .replace("</head>", `  ${redirect}</head>`);
  // The template marks Research as the current page; nothing is current on a 404.
  html = absolute(html.replace(' aria-current="page"', "") + main + foot);
  return html.replace("<!doctype html>", "<!doctype html>\n<!-- Built by tools/build-pages.mjs. Edit that script, not this file. -->");
}

/* ---------- Tear sheets: tools/tearsheets.json -> tearsheet-<id>.html -> reports/<id>-tearsheet.pdf ---------- */

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SECTORS = { marine: "Marine", energy: "Energy", infrastructure: "Infrastructure", industrials: "Industrials" };
const tearsheetFile = (r) => `tearsheet-${r.id}.html`;
const tearsheetPdf = (r) => `reports/${r.id}-tearsheet.pdf`;

function longDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

// The report title without a leading "Company:", since the company name is already the tear sheet's heading.
function headline(r) {
  const prefix = `${r.company}:`;
  return r.title.startsWith(prefix) ? r.title.slice(prefix.length).trim() : r.title;
}

function tearsheetPage(r, t) {
  const points = (items, head, body) => items.map((p) => `<li><strong>${text(p[head])}</strong> ${text(p[body])}</li>`).join("\n          ");
  // Rating, target and upside already fill the rating box, so the key-data list skips them.
  const inBox = (k) => /^(rating|12-month target)$|upside/i.test(k);
  const data = t.keyData.filter(([k]) => !inBox(k))
    .map(([k, v]) => `<div><dt>${text(k)}</dt><dd>${text(v)}</dd></div>`).join("\n          ");
  // Each scenario row's label sits on its own line above its three figures, so the table fits the side column.
  const rows = t.scenarios.rows.map(([label, bear, base, bull]) =>
    `<tr class="ts-row-label"><th colspan="3" scope="colgroup">${text(label)}</th></tr>
            <tr><td>${text(bear)}</td><td class="base">${text(base)}</td><td>${text(bull)}</td></tr>`).join("\n            ");
  const ratingClass = String(r.rating || "").toLowerCase().replace(/\s+/g, "-");
  const target = t.keyData.find(([k]) => /^12-month target$/i.test(k))?.[1] || "";
  const upside = t.keyData.find(([k]) => /upside/i.test(k))?.[1] || "";
  const reportUrl = `${SITE}/${reportPath(r)}`;
  return `<!doctype html>
<!-- Built by tools/build-pages.mjs from tools/tearsheets.json and assets/js/reports.js. Edit those, not this file. -->
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${text(r.company)} tear sheet | Pelagic Research Group</title>
  <meta name="description" content="${attr(`One-page summary of the Pelagic Research Group report on ${r.company} (${r.ticker}): ${callLine(r)}.`)}">
  <link rel="canonical" href="${reportUrl}">
  <link rel="icon" type="image/png" href="assets/img/favicon.png?v=20261222b">
  <link rel="stylesheet" href="assets/css/fonts.css?v=20261207a">
  <link rel="stylesheet" href="assets/css/tearsheet.css?v=${TEARSHEET_CSS_VERSION}">
</head>
<body>
  <nav class="ts-toolbar" aria-label="Tear sheet">
    <a href="${reportPath(r)}">← Back to the full report</a>
    <a class="ts-download" href="${tearsheetPdf(r)}" download>Download PDF</a>
  </nav>
  <main class="sheet">
    <header class="ts-head">
      <span class="ts-brand"><img src="assets/img/prg-logo.svg?v=20261222a" alt="Pelagic Research Group" width="45" height="32"></span>
      <span class="ts-meta">TEAR SHEET · ${text((SECTORS[r.sector] || "").toUpperCase())}<br>${text(longDate(r.date).toUpperCase())}</span>
    </header>
    <div class="ts-title">
      <h1>${text(r.company)}<span class="ts-ticker">${text(r.ticker)}</span></h1>
      <p>${text(headline(r))}${r.author ? ` · by ${text(r.author)}` : ""}</p>
    </div>
    <div class="ts-grid">
      <div>
        <p class="ts-intro">${text(t.intro)}</p>
        <h2 class="ts-label">Investment summary</h2>
        <ul class="ts-points">
          ${points(t.summary, "lead", "body")}
        </ul>
        <h2 class="ts-label">Key risks</h2>
        <ul class="ts-points">
          ${points(t.risks, "title", "body")}
        </ul>
      </div>
      <aside>
        <div class="ts-rating">
          <span class="ts-small">Rating</span>
          <span class="ts-call ${attr(ratingClass)}">${text(r.rating)}</span>
          <span class="ts-small">12-month target</span>
          <span class="ts-target"><span>${text(target)}</span><span>${text(upside)}</span></span>
        </div>
        <dl class="ts-data">
          ${data}
        </dl>
        <section class="ts-scen" aria-label="${attr(t.scenarios.title)}">
          <h2 class="ts-label">${text(t.scenarios.title)}</h2>
          <table>
            <thead><tr><th scope="col">Bear</th><th scope="col" class="base">Base</th><th scope="col">Bull</th></tr></thead>
            <tbody>
            ${rows}
            </tbody>
          </table>
          <p class="ts-source">${text(t.scenarios.source)}</p>
        </section>
        <div class="ts-lens"><span class="ts-small">Pelagic Lens</span>${text(t.lens)}</div>
      </aside>
    </div>
    <footer class="ts-foot">
      <p>Excerpted from the full Pelagic Research Group report, which includes all sources and the author's disclosures. For information and education only; this is not investment advice, an offer, or a solicitation to buy or sell any security.</p>
      <span class="ts-link">${reportUrl.replace("https://", "")}</span>
    </footer>
  </main>
</body>
</html>
`;
}

// Saves a page as a PDF with a locally installed Edge or Chrome. Returns false if neither is installed.
function printPdf(htmlFile, pdfFile) {
  const browsers = [
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
  ];
  const browser = browsers.find((b) => existsSync(b));
  if (!browser) return false;
  const profile = join(ROOT, "tools", ".print-profile");
  const run = spawnSync(browser, [
    "--headless=new", "--disable-gpu", "--no-pdf-header-footer", "--virtual-time-budget=10000",
    `--user-data-dir=${profile}`, `--print-to-pdf=${join(ROOT, pdfFile)}`,
    pathToFileURL(join(ROOT, htmlFile)).href,
  ], { encoding: "utf8", timeout: 120000 });
  if (run.status !== 0 || !existsSync(join(ROOT, pdfFile))) {
    throw new Error(`Saving ${pdfFile} failed:\n${run.stderr || run.error}`);
  }
  return true;
}

function buildTearsheets(reports) {
  const all = JSON.parse(read("tools/tearsheets.json"));
  const built = new Set();
  let printed = 0;
  for (const r of reports) {
    const t = all[r.id];
    if (!t) continue;
    write(tearsheetFile(r), tearsheetPage(r, t));
    if (printPdf(tearsheetFile(r), tearsheetPdf(r))) printed += 1;
    built.add(tearsheetFile(r));
  }
  for (const f of readdirSync(ROOT)) {
    if (/^tearsheet-[a-z0-9-]+\.html$/.test(f) && !built.has(f)) unlinkSync(join(ROOT, f));
  }
  if (printed < built.size) console.warn("Edge or Chrome was not found, so tear-sheet PDFs were not saved.");
  return built.size;
}

function sitemap(reports) {
  const today = new Date().toISOString().slice(0, 10);
  const entry = (path, lastmod) => `  <url><loc>${SITE}/${path === "index.html" ? "" : path.replace(/\.html$/, "")}</loc><lastmod>${lastmod}</lastmod></url>`;
  const lines = [...STATIC_PAGES.map((p) => entry(p, today)), ...reports.map((r) => entry(reportFile(r), r.date))];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${lines.join("\n")}\n</urlset>\n`;
}

function main() {
  const reports = loadReports();
  site = loadSite(reports);
  const template = read("report.html");
  write("index.html", homepage(read("index.html")));
  buildCards(reports);

  // Remove pages for reports that no longer exist, so renamed or deleted reports don't linger.
  const wanted = new Set(reports.map(reportFile));
  for (const f of readdirSync(ROOT)) {
    if (/^report-[a-z0-9-]+\.html$/.test(f) && !wanted.has(f)) unlinkSync(join(ROOT, f));
  }
  for (const r of reports) write(reportFile(r), reportPage(template, r));
  const sheets = buildTearsheets(reports);
  console.log(`Built ${sheets} tear sheets.`);
  write("404.html", notFoundPage(template));
  write("sitemap.xml", sitemap(reports));
  write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  write("feed.xml", feed(reports));
  console.log(`Built ${reports.length} report pages, 404.html, sitemap.xml, robots.txt and feed.xml.`);
}

main();
