/* =========================================================
   Research: the coverage map.
   An old sea chart of every plant, factory and site our reports discuss.
   Picking a company zooms the chart to its sites; picking a pin opens
   a card with what that report says about the place.
   Loaded only on research.html; styles in coverage.css.

   Every `note` below restates the report it links to. Add nothing a
   report doesn't say. Where a report names only a state or country
   (First Solar's factories), the pin sits roughly in that state or
   country and is labelled with that name only.

   To add a company: add an entry to COMPANIES (its report page, ink
   and the lat/lon box to zoom to), then its places to PLACES.
   ========================================================= */

const COMPANIES = {
  ceg: { name: "Constellation", report: "report-2026-10-ceg.html", ink: "#2f35d6", view: { west: -91.5, east: -74.5, north: 43.6, south: 37.2 } },
  fslr: { name: "First Solar", report: "report-2026-11-fslr.html", ink: "#9a6b00", view: { west: -112, east: 116, north: 50, south: 2 } },
  ora: { name: "Ormat", report: "report-2026-11-ora.html", ink: "#b4472e", view: { west: -124, east: -113, north: 41.6, south: 36.4 } },
};
// The "All" view frames every pin.
const ALL_VIEW = { west: -132, east: 182, north: 60, south: -46 };

// dx/dy (-1, 0 or 1) put the label left/right of and above/below the pin, where pins sit close together.
const PLACES = [
  { co: "ceg", name: "Crane", where: "Pennsylvania", kind: "Nuclear plant", lat: 40.15, lon: -76.72,
    note: "Contracted to Microsoft for 835 MW, one of the hyperscaler deals behind growth from 2029." },
  { co: "ceg", name: "Calvert Cliffs", where: "Maryland", kind: "Nuclear plant", lat: 38.43, lon: -76.44,
    note: "Contracted to Amazon for 190 MW." },
  { co: "ceg", name: "Clinton", where: "Illinois", kind: "Nuclear plant", lat: 40.17, lon: -88.83, dx: -1, dy: 1,
    note: "Contracted to Meta for 1,121 MW, the largest of the hyperscaler deals." },
  { co: "ceg", name: "Dresden", where: "Illinois", kind: "Nuclear plant", lat: 41.39, lon: -88.27, dx: 1, dy: -1,
    note: "Walmart signed two 15-year contracts for 176 MW from Dresden, including 30 MW of uprates, starting in 2029 and 2030." },
  { co: "ceg", name: "Byron", where: "Illinois", kind: "Nuclear plant", lat: 42.07, lon: -89.28, dx: -1, dy: -1,
    note: "Part of an $800M plan to add 135 MW at Byron and Braidwood, due to be finished by 2029." },
  { co: "ceg", name: "Braidwood", where: "Illinois", kind: "Nuclear plant", lat: 41.24, lon: -88.23, dx: 1, dy: 1,
    note: "Part of an $800M plan to add 135 MW at Byron and Braidwood, due to be finished by 2029." },

  { co: "fslr", name: "Ohio", where: "United States", kind: "Factory", lat: 41.5, lon: -83.6,
    note: "The only place the Series 7 CuRe upgrade is permanently made today; it is planned for the other plants in phases." },
  { co: "fslr", name: "Alabama", where: "United States", kind: "Factory", lat: 34.6, lon: -87.3, dx: -1, dy: -1,
    note: "One of four U.S. factories. Fully U.S.-made modules earn 45X credits of up to $0.17/W." },
  { co: "fslr", name: "Louisiana", where: "United States", kind: "Factory", lat: 30.4, lon: -91.6, dx: -1, dy: 1,
    note: "One of four U.S. factories. Fully U.S.-made modules earn 45X credits of up to $0.17/W." },
  { co: "fslr", name: "South Carolina", where: "United States", kind: "Factory", lat: 34.0, lon: -81.0, dx: 1, dy: 1,
    note: "One of four U.S. factories. Fully U.S.-made modules earn 45X credits of up to $0.17/W." },
  { co: "fslr", name: "India", where: "Tamil Nadu", kind: "Factory", lat: 12.9, lon: 79.9,
    note: "Makes the Series 7 alongside the U.S. plants. India has awarded the site financial incentives." },
  { co: "fslr", name: "Malaysia", where: "International", kind: "Factory", lat: 5.4, lon: 100.6, dx: -1, dy: 1,
    note: "International plants make most of the older Series 6 Plus, whose production has been cut on weak pricing." },
  { co: "fslr", name: "Vietnam", where: "International", kind: "Factory", lat: 10.9, lon: 106.7, dx: 1, dy: -1,
    note: "International plants make most of the older Series 6 Plus, whose production has been cut on weak pricing." },

  { co: "ora", name: "Reno", where: "Nevada", kind: "Headquarters", lat: 39.53, lon: -119.81, dx: -1, dy: -1,
    note: "Ormat's headquarters. It owns 35 power plants and complexes, 81% of its capacity geothermal." },
  { co: "ora", name: "McGinness Hills", where: "Nevada", kind: "Geothermal plant", lat: 39.6, lon: -116.9,
    note: "One of Ormat's biggest plants. Parts of its contracts expire from 2033, after our forecast period." },
  { co: "ora", name: "Mammoth", where: "California", kind: "Geothermal complex", lat: 37.64, lon: -118.91, dx: 1, dy: 1,
    note: "Includes Casa Diablo IV, where 15 of 35 MW was extended from 2032 to 2037 at 27% higher pricing in March 2026: the first proof of repricing." },
  { co: "ora", name: "TOPP 2", where: "New Zealand", kind: "Geothermal plant", lat: -38.6, lon: 176.1,
    note: "Being sold: about $105M of one-time revenue, which our 2026 model leaves out." },
];

// Must match the projection used to draw assets/img/world-land.svg (equirectangular, cropped).
const MAP = { width: 1000, height: 372.2, latTop: 78, latBottom: -56 };
const FLY_MS = 760;
// Narrower than this (in map units, about 70 degrees), the chart is a close-up: state lines,
// the finer U.S. coast and the lakes show. Wider, they would only clutter the world view.
const CLOSE_UP_WIDTH = 200;
const EDGE_INSET = 18;

const toMap = ({ lat, lon }) => ({
  x: ((lon + 180) / 360) * MAP.width,
  y: ((MAP.latTop - lat) / (MAP.latTop - MAP.latBottom)) * MAP.height,
});

const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// Strong ease-in-out: the chart is moving on screen, not entering it.
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** The map-unit box for a lat/lon view, padded and widened to the stage's shape. */
function fitView(view, aspect) {
  const a = toMap({ lat: view.north, lon: view.west });
  const b = toMap({ lat: view.south, lon: view.east });
  let w = (b.x - a.x) * 1.12;
  let h = (b.y - a.y) * 1.18;
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2;
  if (w / h > aspect) h = w / aspect; else w = h * aspect;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

const lerpBox = (from, to, t) => ({
  x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t,
  w: from.w + (to.w - from.w) * t, h: from.h + (to.h - from.h) * t,
});

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function svgEl(tag, attrs) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  return node;
}

// Lines of latitude and longitude every 30 degrees, as on the trip map on the About page.
function drawGraticule(group) {
  for (let lon = -150; lon <= 150; lon += 30) {
    const { x } = toMap({ lat: 0, lon });
    group.append(svgEl("line", { x1: x, x2: x, y1: -400, y2: MAP.height + 400 }));
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const { y } = toMap({ lat, lon: 0 });
    group.append(svgEl("line", { x1: -400, x2: MAP.width + 400, y1: y, y2: y, class: lat === 0 ? "equator" : "" }));
  }
}

// Water lines: three thin rings stepping out from every coast, as engravers shaded the shallows.
// Each ring is a wide blue stroke with a slightly narrower sea-coloured stroke over it, leaving
// a hairline at that distance. Each level has its own group so later coasts don't paint over
// earlier ones' rings out of order.
const WATER_LINES = ["r3o", "r3i", "r2o", "r2i", "r1o", "r1i"];

function setupWaterLines(halo) {
  WATER_LINES.forEach((cls) => halo.append(svgEl("g", { class: cls })));
}

/** Draws `d` once per water-line level. */
function addWaterLines(halo, d) {
  WATER_LINES.forEach((cls) => halo.querySelector(`.${cls}`).append(svgEl("path", { d })));
}

/** Lakes cut from Natural Earth for the U.S. close-ups, so the Great Lakes read as water. */
async function drawLakes(group) {
  try {
    const res = await fetch("assets/img/lakes.svg");
    if (!res.ok) throw new Error(`lakes.svg: ${res.status}`);
    const doc = new DOMParser().parseFromString(await res.text(), "image/svg+xml");
    doc.querySelectorAll("path").forEach((p) => group.append(svgEl("path", { d: p.getAttribute("d") })));
  } catch (err) {
    console.warn("Coverage map: could not draw the lakes.", err);
  }
}

async function drawLand(group, halo) {
  try {
    const res = await fetch("assets/img/world-land.svg");
    if (!res.ok) throw new Error(`world-land.svg: ${res.status}`);
    const doc = new DOMParser().parseFromString(await res.text(), "image/svg+xml");
    doc.querySelectorAll("path").forEach((p) => {
      const d = p.getAttribute("d");
      addWaterLines(halo, d);
      group.append(svgEl("path", { d }));
    });
  } catch (err) {
    // The pins still work over open sea; leave a trace of why the land is missing.
    console.warn("Coverage map: could not draw the land.", err);
  }
}

// U.S. state outlines, for the close-up views (the world outline is too coarse at that zoom).
// TopoJSON from the us-atlas package, version pinned; if it can't load, the world outline stands alone.
const STATES_URL = "https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/states-10m.json";

/** Turns TopoJSON arcs (quantized, delta-encoded) into lists of [lon, lat] points. */
function decodeArcs(topo) {
  const [sx, sy] = topo.transform.scale;
  const [tx, ty] = topo.transform.translate;
  return topo.arcs.map((arc) => {
    let x = 0;
    let y = 0;
    return arc.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; });
  });
}

const toPoints = (pts) => pts.map(([lon, lat]) => { const m = toMap({ lat, lon }); return `${m.x.toFixed(2)} ${m.y.toFixed(2)}`; });

function ringPath(ring, arcs) {
  const points = [];
  ring.forEach((i) => {
    const arc = i < 0 ? [...arcs[~i]].reverse() : arcs[i];
    arc.forEach((pt, k) => { if (k > 0 || !points.length) points.push(pt); });
  });
  return `M${toPoints(points).join("L")}Z`;
}

/**
 * Draws the states: a cream fill each, then the lines between them dashed, then the coast and
 * national border in solid ink with water lines. An arc used by two states is a border between
 * them; an arc used by one is the edge of the country.
 */
async function drawStates(group, halo) {
  try {
    const res = await fetch(STATES_URL);
    if (!res.ok) throw new Error(`us-atlas: ${res.status}`);
    const topo = await res.json();
    const arcs = decodeArcs(topo);
    const uses = new Map();
    topo.objects.states.geometries.forEach((g) => {
      const polygons = g.type === "Polygon" ? [g.arcs] : g.type === "MultiPolygon" ? g.arcs : [];
      polygons.flat(2).forEach((i) => { const k = i < 0 ? ~i : i; uses.set(k, (uses.get(k) || 0) + 1); });
      const d = polygons.flatMap((rings) => rings.map((ring) => ringPath(ring, arcs))).join("");
      if (d) group.append(svgEl("path", { d, class: "fill" }));
    });
    const lines = (shared) => [...uses].filter(([, n]) => (n > 1) === shared).map(([k]) => `M${toPoints(arcs[k]).join("L")}`).join("");
    const coast = lines(false);
    addWaterLines(halo, coast); // the U.S. halo group, shown only in close-ups
    group.append(svgEl("path", { d: lines(true), class: "border" }), svgEl("path", { d: coast, class: "coast" }));
  } catch (err) {
    console.warn("Coverage map: could not draw the U.S. states.", err);
  }
}

function labelSide(place) {
  return `cov-label--${place.dx < 0 ? "l" : "r"}${place.dy > 0 ? "b" : place.dy < 0 ? "t" : "m"}`;
}

function setupCoverage() {
  const root = document.querySelector("[data-coverage]");
  if (!root) return;
  const stage = root.querySelector(".cov-stage");
  const svg = root.querySelector(".cov-svg");
  const pinLayer = root.querySelector(".cov-pins");
  const card = root.querySelector(".cov-card");
  const tabs = root.querySelector(".cov-tabs");

  drawGraticule(svg.querySelector(".cov-grid"));
  const halo = svg.querySelector(".cov-halo");
  const haloUs = svg.querySelector(".cov-halo-us");
  setupWaterLines(halo);
  setupWaterLines(haloUs);
  drawLand(svg.querySelector(".cov-land"), halo);
  drawStates(svg.querySelector(".cov-states"), haloUs);
  drawLakes(svg.querySelector(".cov-lakes"));

  // Tabs: All plus one per company, each with its ink and site count.
  const tabFor = (key, label, count, ink) => {
    const b = el("button", "cov-tab");
    b.type = "button";
    b.dataset.co = key;
    b.setAttribute("aria-pressed", String(key === "all"));
    if (ink) b.style.setProperty("--c", ink);
    b.append(el("span", "cov-swatch"), el("span", null, label), el("span", "cov-count", String(count)));
    return b;
  };
  tabs.append(tabFor("all", "All", PLACES.length));
  Object.entries(COMPANIES).forEach(([key, co]) => tabs.append(tabFor(key, co.name, PLACES.filter((p) => p.co === key).length, co.ink)));

  const pins = PLACES.map((place, i) => {
    const co = COMPANIES[place.co];
    const pin = el("button", `cov-pin ${labelSide(place)}`);
    pin.type = "button";
    pin.dataset.co = place.co;
    pin.dataset.i = String(i);
    pin.style.setProperty("--c", co.ink);
    pin.setAttribute("aria-label", `${place.name}, ${place.where}: ${co.name} ${place.kind.toLowerCase()}`);
    const label = el("span", "cov-label", place.name);
    label.setAttribute("aria-hidden", "true");
    pin.append(el("span", "cov-dot"), label);
    pinLayer.append(pin);
    return { pin, place, at: toMap(place) };
  });

  let active = "all";
  let box = null;
  let flight = 0;

  const aspect = () => stage.clientWidth / stage.clientHeight || 2;
  const viewFor = (key) => fitView(key === "all" ? ALL_VIEW : COMPANIES[key].view, aspect());

  // Places every pin over the current box. A pin of the chosen company that falls outside the
  // view is held at the edge, pointing the way to it; others outside the view are hidden.
  const placePins = () => {
    const sw = stage.clientWidth;
    const sh = stage.clientHeight;
    pins.forEach(({ pin, at, place }) => {
      let x = ((at.x - box.x) / box.w) * sw;
      let y = ((at.y - box.y) / box.h) * sh;
      const outside = x < 0 || x > sw || y < 0 || y > sh;
      const edge = outside && place.co === active;
      if (edge) {
        x = Math.min(sw - EDGE_INSET, Math.max(EDGE_INSET, x));
        y = Math.min(sh - EDGE_INSET, Math.max(EDGE_INSET, y));
      }
      pin.classList.toggle("is-edge", edge);
      // Near the right edge, a held pin's label hangs to its left so it stays on the chart.
      pin.classList.toggle("is-flip", edge && x > sw / 2);
      pin.classList.toggle("is-away", outside && !edge);
      pin.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    });
  };

  const setBox = (next) => {
    box = next;
    root.classList.toggle("is-close", box.w < CLOSE_UP_WIDTH);
    svg.setAttribute("viewBox", `${box.x.toFixed(2)} ${box.y.toFixed(2)} ${box.w.toFixed(2)} ${box.h.toFixed(2)}`);
    placePins();
  };

  const flyTo = (target) => {
    cancelAnimationFrame(flight);
    if (!box || reduceMotion()) { setBox(target); return; }
    const from = box;
    const start = performance.now();
    // While the chart moves, the costly detail (water lines, dashed state lines) is left out, so
    // each frame only redraws the land; it comes back the moment the chart settles.
    root.classList.add("is-flying");
    const step = (now) => {
      const t = Math.min(1, (now - start) / FLY_MS);
      setBox(lerpBox(from, target, easeInOut(t)));
      if (t < 1) flight = requestAnimationFrame(step);
      else root.classList.remove("is-flying");
    };
    flight = requestAnimationFrame(step);
  };

  const closeCard = () => {
    card.hidden = true;
    pins.forEach(({ pin }) => pin.classList.remove("is-open"));
  };

  const openCard = (i) => {
    const { place, pin } = pins[i];
    const co = COMPANIES[place.co];
    card.style.setProperty("--c", co.ink);
    card.querySelector(".cov-card-kicker").textContent = `${co.name} · ${place.kind}`;
    card.querySelector(".cov-card-title").textContent = place.name;
    card.querySelector(".cov-card-where").textContent = place.where;
    card.querySelector(".cov-card-note").textContent = place.note;
    const link = card.querySelector(".cov-card-link");
    link.href = co.report;
    link.querySelector("span").textContent = `Read the ${co.name} report`;
    pins.forEach((p) => p.pin.classList.toggle("is-open", p.pin === pin));
    card.hidden = false;
  };

  const choose = (key) => {
    active = key;
    root.dataset.active = key;
    tabs.querySelectorAll(".cov-tab").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.co === key)));
    const open = pins.find((p) => p.pin.classList.contains("is-open"));
    if (open && key !== "all" && open.place.co !== key) closeCard();
    flyTo(viewFor(key));
  };

  tabs.addEventListener("click", (e) => {
    const b = e.target.closest(".cov-tab");
    if (b) choose(b.dataset.co);
  });
  pinLayer.addEventListener("click", (e) => {
    const pin = e.target.closest(".cov-pin");
    if (!pin) return;
    // A dimmed pin from another company, or one held at the edge, takes the chart to its company first.
    if ((active !== "all" && pin.dataset.co !== active) || pin.classList.contains("is-edge")) choose(pin.dataset.co);
    openCard(Number(pin.dataset.i));
  });
  card.querySelector(".cov-card-close").addEventListener("click", closeCard);
  root.addEventListener("keydown", (e) => { if (e.key === "Escape" && !card.hidden) closeCard(); });

  new ResizeObserver(() => { cancelAnimationFrame(flight); setBox(viewFor(active)); }).observe(stage);
  root.dataset.active = active;
  setBox(viewFor(active));
}

setupCoverage();
