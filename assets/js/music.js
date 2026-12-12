/* =========================================================
   About me: favorite songs, as a shelf of records.
   A record cabinet seen from the front: three cubbies of records
   filed spine-out, one cover facing out in each, a turntable and
   speakers on top. Clicking a record pulls it out into a player: the
   sleeve flies up, the disc slides out and spins, and the song's
   official 30-second Spotify preview plays. Closing slides the disc
   back and files the record where it was. Nothing plays on its own.
   The audio is started inside the click itself, which is what phones
   require; it streams from Spotify's preview server, so the site never
   hosts song files. Loaded only on ethan-jin.html; styles in shelf.css.

   To add a song, fill in an entry below:
     title, artist   shown in the player and the shelf caption
     album           optional album name, shown after the artist
     cover           album art, e.g. "assets/img/songs/<album>.jpg" (480px square)
     spotify         the track's Spotify link, e.g.
                     "https://open.spotify.com/track/<id>"
     preview         the track's 30-second preview clip, found in the
                     page source of open.spotify.com/embed/track/<id>
                     (search for "p.scdn.co/mp3-preview")
   Entries without a cover show a plain coloured sleeve.
   ========================================================= */

// Songs are listed cubby by cubby, as they are filed in the cabinet (see CUBBIES below).
const SONGS = [
  // The Strokes, early
  { title: "Someday", artist: "The Strokes", album: "Is This It", cover: "assets/img/songs/is-this-it.jpg", spotify: "https://open.spotify.com/track/7hm4HTk9encxT0LYC0J6oI",
    preview: "https://p.scdn.co/mp3-preview/241189aa54503d502d3e06cf6996a87a27f73a81" },
  { title: "Hard To Explain", artist: "The Strokes", album: "Is This It", cover: "assets/img/songs/is-this-it.jpg", spotify: "https://open.spotify.com/track/0OM9ri37LIbPc9hffwsyb1",
    preview: "https://p.scdn.co/mp3-preview/71144fab351034d82cb1a2ef60fcd4f0f5d5979f" },
  { title: "Automatic Stop", artist: "The Strokes", album: "Room On Fire", cover: "assets/img/songs/room-on-fire.jpg", spotify: "https://open.spotify.com/track/6DUKQUhWqUySYngLXLNwP2",
    preview: "https://p.scdn.co/mp3-preview/20ec986627faca625d9bd12a55d76a427411be9b" },
  { title: "Reptilia", artist: "The Strokes", album: "Room On Fire", cover: "assets/img/songs/room-on-fire.jpg", spotify: "https://open.spotify.com/track/57Xjny5yNzAcsxnusKmAfA",
    preview: "https://p.scdn.co/mp3-preview/35521d82091e8c9a6a1cee80fb59dc2f6b5cb776" },
  { title: "12:51", artist: "The Strokes", album: "Room On Fire", cover: "assets/img/songs/room-on-fire.jpg", spotify: "https://open.spotify.com/track/6Yu1OL8I0D4vjOzYdsXYGK",
    preview: "https://p.scdn.co/mp3-preview/3d3777c25746192d5a81d3f8c9a7fba81a46071a" },
  { title: "You Only Live Once", artist: "The Strokes", album: "First Impressions of Earth", cover: "assets/img/songs/first-impressions-of-earth.jpg", spotify: "https://open.spotify.com/track/4fPBB44eDH71YohayI4eKV",
    preview: "https://p.scdn.co/mp3-preview/4e65165f1a88d641bec5f181ffb8ba4d516a9c39" },
  { title: "Ize of the World", artist: "The Strokes", album: "First Impressions of Earth", cover: "assets/img/songs/first-impressions-of-earth.jpg", spotify: "https://open.spotify.com/track/1TbK5nWKIxZYIRVurMvkuR",
    preview: "https://p.scdn.co/mp3-preview/d05e381c008edb011cc68b73d9c85e55d395cc98" },
  // The Strokes, later, and Daft Punk with Julian Casablancas
  { title: "Going to Babble On", artist: "The Strokes", album: "Reality Awaits", cover: "assets/img/songs/reality-awaits.jpg", spotify: "https://open.spotify.com/track/2nxsLJwW4eFDwl36fUQJWe",
    preview: "https://p.scdn.co/mp3-preview/7d82e37ba9e7703ee79cd800ea6effcf5f029578" },
  { title: "Lonely in the Future", artist: "The Strokes", album: "Reality Awaits", cover: "assets/img/songs/reality-awaits.jpg", spotify: "https://open.spotify.com/track/5gBMUQu2FVV1OYu92hbJjv",
    preview: "https://p.scdn.co/mp3-preview/1d395ec617cd4f78b7271f180ef0e25c44b3d34e" },
  { title: "Under Cover of Darkness", artist: "The Strokes", album: "Angles", cover: "assets/img/songs/angles.jpg", spotify: "https://open.spotify.com/track/6u0x5ad9ewHvs3z6u9Oe3c",
    preview: "https://p.scdn.co/mp3-preview/392943fec90313dec65b40afa326c3c822984b1d" },
  { title: "Ode To The Mets", artist: "The Strokes", album: "The New Abnormal", cover: "assets/img/songs/the-new-abnormal.jpg", spotify: "https://open.spotify.com/track/1BLOVHYYlH4JUHQGcpt75R",
    preview: "https://p.scdn.co/mp3-preview/2d3fa8428d3dff3cfff3c2349194cfd560075a8a" },
  { title: "Selfless", artist: "The Strokes", album: "The New Abnormal", cover: "assets/img/songs/the-new-abnormal.jpg", spotify: "https://open.spotify.com/track/2t0wwvR15fc3K1ey8OiOaN",
    preview: "https://p.scdn.co/mp3-preview/4d9ef2f5c4f6aab389563bae3d4baa575e2c004f" },
  { title: "Why Are Sundays So Depressing", artist: "The Strokes", album: "The New Abnormal", cover: "assets/img/songs/the-new-abnormal.jpg", spotify: "https://open.spotify.com/track/1aOxOpH4AkGAd8OMrKjyNY",
    preview: "https://p.scdn.co/mp3-preview/f823247966e2a28098852bed02c72a4fcbf1776a" },
  { title: "Instant Crush", artist: "Daft Punk & Julian Casablancas", album: "Random Access Memories", cover: "assets/img/songs/random-access-memories.jpg", spotify: "https://open.spotify.com/track/2cGxRwrMyEAp8dEbuZaVv6",
    preview: "https://p.scdn.co/mp3-preview/a52d000457fc91fdb18bfaa1f690c82bf7b1a036" },
  // Arctic Monkeys, the Last Shadow Puppets and the rest
  { title: "No. 1 Party Anthem", artist: "Arctic Monkeys", album: "AM", cover: "assets/img/songs/am.jpg", spotify: "https://open.spotify.com/track/5TTGoX70AFrTvuEtqHK37S",
    preview: "https://p.scdn.co/mp3-preview/ba38bc9842d486d94889a7803367737dc011db7f" },
  { title: "A Certain Romance", artist: "Arctic Monkeys", album: "Whatever People Say I Am, That's What I'm Not", cover: "assets/img/songs/whatever-people-say-i-am.jpg", spotify: "https://open.spotify.com/track/0eDQj41kzBhMKQIkTt6OJR",
    preview: "https://p.scdn.co/mp3-preview/f41b31b8c484bdae6b230721c1ee5a0917427b16" },
  { title: "Fluorescent Adolescent", artist: "Arctic Monkeys", album: "Favourite Worst Nightmare", cover: "assets/img/songs/favourite-worst-nightmare.jpg", spotify: "https://open.spotify.com/track/7e8utCy2JlSB8dRHKi49xM",
    preview: "https://p.scdn.co/mp3-preview/5d554321da6089f449862bf515d63fe3f80829f9" },
  { title: "Love is a Laserquest", artist: "Arctic Monkeys", album: "Suck It and See", cover: "assets/img/songs/suck-it-and-see.jpg", spotify: "https://open.spotify.com/track/7wsEZh68qX7jY0dziXMb0H",
    preview: "https://p.scdn.co/mp3-preview/72d43d88ed129ddebe431e9cbcc8e4031670ecaf" },
  { title: "Four Out of Five", artist: "Arctic Monkeys", album: "Tranquility Base Hotel & Casino", cover: "assets/img/songs/tranquility-base-hotel-and-casino.jpg", spotify: "https://open.spotify.com/track/5Z5nbOXhsSbySVC7WUc6y9",
    preview: "https://p.scdn.co/mp3-preview/348a41ef2691c8bb9ea847895fe0258a845a90b6" },
  { title: "The Element of Surprise", artist: "The Last Shadow Puppets", album: "Everything You've Come to Expect", cover: "assets/img/songs/everything-youve-come-to-expect.jpg", spotify: "https://open.spotify.com/track/1JuflrFpkx9mhDwZ08Txx7",
    preview: "https://p.scdn.co/mp3-preview/06ae78acc7901c35b4b4d77b99ae669e3ea51343" },
  { title: "Sweet Dreams, TN", artist: "The Last Shadow Puppets", album: "Everything You've Come to Expect (Deluxe)", cover: "assets/img/songs/everything-youve-come-to-expect.jpg", spotify: "https://open.spotify.com/track/1W0OCrMsRP1SLTEdw3JwEz",
    preview: "https://p.scdn.co/mp3-preview/ec9e1e339ee58f8b79dd1f1dd18a122179d142b2" },
  { title: "Wurli", artist: "Dominic Fike", album: "What Could Possibly Go Wrong", cover: "assets/img/songs/what-could-possibly-go-wrong.jpg", spotify: "https://open.spotify.com/track/5MSshyHGM9ajWSEoBcR0jv",
    preview: "https://p.scdn.co/mp3-preview/667167471bd028643da0a5bf3f791c3f3c86a6da" },
  { title: "Ghost Town", artist: "Kanye West & PARTYNEXTDOOR", album: "ye", cover: "assets/img/songs/ye.jpg", spotify: "https://open.spotify.com/track/7vgTNTaEz3CsBZ1N4YQalM",
    preview: "https://p.scdn.co/mp3-preview/b01411c77500efa3830f69a04a0026d5cb01f3e7" },
];

// Each record's centre label takes one of the site's inks, in turn.
const RECORD_INKS = ["var(--rec-pen)", "var(--rec-sell)", "var(--rec-accumulate)", "var(--rec-hold)"];
const SHELF_HINT = ""; // the caption stays blank until a record is pointed at

// The cabinet has three cubbies. In each, one song faces out at the front and the rest are filed
// spine-out beside it. Numbers are positions in SONGS; `fillers` are the places, counted in
// spines, where another (decorative) record sits between the songs.
const CUBBIES = [
  { face: 0, spines: [1, 2, 3, 4, 5, 6], fillers: [0, 3] },
  { face: 7, spines: [8, 9, 10, 11, 12, 13], fillers: [0, 3] },
  { face: 14, spines: [15, 16, 17, 18, 19, 20, 21, 22], fillers: [0] },
];
// Spines of other records tucked between the songs: decoration only, not songs.
const FILLER_INKS = ["#e9e0cc", "#c9b48f", "#7d2f2a", "#2c3a5a", "#d8cdb4", "#1d1f24", "#a7553a", "#e2d6bd", "#5b6b5a", "#b9a27a"];

const FLY_IN_MS = 460;
const FLY_OUT_MS = 320;
const DISC_BACK_MS = 160;
const EASE_OUT = "cubic-bezier(.22, 1, .36, 1)";

const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const escapeText = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const byline = (song) => `${song.artist}${song.album ? ` · ${song.album}` : ""}`;

const clock = (seconds) => {
  const s = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function coverMarkup(song, className) {
  if (song.cover) return `<img class="${className}" src="${escapeText(song.cover)}" alt="" width="480" height="480" decoding="async">`;
  return `<span class="${className} is-blank"></span>`;
}

function fillerMarkup(cubby, k) {
  const ink = FILLER_INKS[(cubby * 7 + k * 3) % FILLER_INKS.length];
  const width = 5 + ((cubby * 5 + k * 7) % 4);
  const short = (cubby + k * 5) % 6 === 0 ? 3 : 0; // the odd sleeve sits a little lower
  return `<span class="rec-filler" style="--ink: ${ink}; --sw: ${width}px; --dh: ${short}px" aria-hidden="true"></span>`;
}

function recordLabel(song) {
  return `Play ${escapeText(song.title)} by ${escapeText(song.artist)}`;
}

function cubbyMarkup({ face, spines, fillers }, c) {
  const items = spines.map((i) => {
    const song = SONGS[i];
    return `<button type="button" class="rec rec--spine" data-index="${i}" aria-haspopup="dialog" aria-label="${recordLabel(song)}">` +
      `<span class="rec-spine-text" aria-hidden="true">${escapeText(song.title)}</span></button>`;
  });
  [...fillers].sort((x, y) => y - x).forEach((at, k) => items.splice(at, 0, fillerMarkup(c, k), fillerMarkup(c, k + 5)));
  const song = SONGS[face];
  const front = `<button type="button" class="rec rec--face" data-index="${face}" aria-haspopup="dialog" aria-label="${recordLabel(song)}">` +
    `${coverMarkup(song, "rec-cover")}</button>`;
  return `<div class="cubby"><div class="crate">${items.join("")}${front}</div></div>`;
}

const SPEAKER_SVG = `
  <svg class="cab-speaker" viewBox="0 0 70 92" aria-hidden="true">
    <rect x="1" y="1" width="68" height="90" rx="4" class="spk-box"/>
    <circle cx="35" cy="24" r="8" class="spk-ring"/><circle cx="35" cy="24" r="3.5" class="spk-cone"/>
    <g class="woofer"><circle cx="35" cy="60" r="21" class="spk-ring"/><circle cx="35" cy="60" r="15" class="spk-cone"/><circle cx="35" cy="60" r="5" class="spk-cap"/></g>
  </svg>`;

const TURNTABLE_SVG = `
  <svg class="cab-turntable" viewBox="0 0 280 52" aria-hidden="true">
    <rect x="24" y="15" width="168" height="5" rx="1.5" class="tt-platter"/>
    <rect x="30" y="11" width="156" height="4" rx="1" class="tt-disc"/>
    <path d="M238 6v14M238 8 196 13l-6 1" class="tt-arm"/><rect x="232" y="4" width="12" height="7" rx="2" class="tt-weight"/>
    <rect x="2" y="20" width="276" height="22" rx="3" class="tt-plinth"/>
    <rect x="2" y="20" width="276" height="4" rx="2" class="tt-edge"/>
    <circle cx="22" cy="31" r="3" class="tt-knob"/><rect x="34" y="29.5" width="18" height="3" rx="1.5" class="tt-knob"/>
    <rect x="16" y="42" width="16" height="6" rx="1.5" class="tt-foot"/><rect x="248" y="42" width="16" height="6" rx="1.5" class="tt-foot"/>
  </svg>`;

const LEG_SVG = `<svg class="cab-leg" viewBox="0 0 40 84" aria-hidden="true"><path d="M5 0 18.6 80.5q1.4 3 2.8 0L35 0"/></svg>`;

function cabinetMarkup() {
  return `
    <div class="cab-top" aria-hidden="true">${SPEAKER_SVG}${TURNTABLE_SVG}${SPEAKER_SVG}</div>
    <div class="cab-body">${CUBBIES.map(cubbyMarkup).join("")}</div>
    <div class="cab-legs" aria-hidden="true">${LEG_SVG}${LEG_SVG}</div>`;
}

// A spine takes the colour of its album cover: the cover drawn down to a single pixel.
function tintSpines(root) {
  root.querySelectorAll(".rec--spine").forEach((spine) => {
    const song = SONGS[Number(spine.dataset.index)];
    if (!song.cover) return;
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = c.height = 1;
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0, 1, 1);
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
        spine.style.setProperty("--ink", `rgb(${r} ${g} ${b})`);
        spine.style.setProperty("--spine-text", 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#16181d" : "#fdfcf9");
      } catch (err) {
        console.warn("Record shelf: could not read a cover's colour.", err);
      }
    };
    img.src = song.cover;
  });
}

/**
 * Where a record sits in the cabinet, exactly as drawn: its bottom-left corner, its size and its
 * tilt, read from its layout box and its current transform (a lean, or the lift while hovered).
 * The sleeve flies to and from this, so it leaves and lands without a jump.
 * @param {HTMLElement} button
 */
function recordBox(button) {
  const crate = button.offsetParent.getBoundingClientRect();
  const t = getComputedStyle(button).transform;
  const m = new DOMMatrixReadOnly(t === "none" ? undefined : t);
  const w = button.offsetWidth;
  const h = button.offsetHeight;
  return {
    left: crate.left + button.offsetLeft + m.e,
    bottom: crate.top + button.offsetTop + h + m.f,
    width: w * Math.hypot(m.a, m.b),
    height: h * Math.hypot(m.c, m.d),
    angle: (Math.atan2(m.b, m.a) * 180) / Math.PI,
  };
}

const PLAYER_MARKUP = `
  <div class="spin-panel" aria-hidden="true"></div>
  <button type="button" class="spin-close" aria-label="Put the record back">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
  </button>
  <div class="spin-art">
    <span class="spin-disc" aria-hidden="true"><span class="spin-vinyl"><span class="spin-label"></span></span></span>
    <span class="spin-sleeve"></span>
  </div>
  <div class="spin-info">
    <p class="spin-kicker">Now playing</p>
    <h4 class="spin-title" id="spin-title"></h4>
    <p class="spin-artist"></p>
    <div class="spin-controls">
      <button type="button" class="spin-toggle" aria-label="Pause">
        <svg class="icon-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>
        <svg class="icon-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>
      </button>
      <span class="spin-track" aria-hidden="true"><span class="spin-fill"></span></span>
      <span class="spin-time" aria-hidden="true">0:00</span>
    </div>
    <p class="spin-status" role="status"></p>
    <a class="spin-link" target="_blank" rel="noopener">Full song on Spotify<span aria-hidden="true"> ↗</span></a>
  </div>`;

/**
 * Moves the player's sleeve between its place in the player and a record in the cabinet. A spine
 * is narrow, so the sleeve squeezes into it, as if turning edge-on to slide back into the row.
 * @param {HTMLElement} el   the sleeve; its transform-origin is its bottom-left corner
 * @param {{left:number,bottom:number,width:number,height:number,angle:number}} box   from recordBox()
 * @param {number} duration
 * @param {boolean} back  true to fly from the player back to the cabinet
 */
function fly(el, box, duration, back = false) {
  const to = el.getBoundingClientRect();
  if (!to.width || !box.width) return Promise.resolve();
  const cabinet = `translate(${box.left - to.left}px, ${box.bottom - to.bottom}px) rotate(${box.angle}deg) scale(${box.width / to.width}, ${box.height / to.height})`;
  const frames = back ? [{ transform: "none" }, { transform: cabinet }] : [{ transform: cabinet }, { transform: "none" }];
  return el.animate(frames, { duration, easing: EASE_OUT, fill: "both" }).finished.catch(() => {});
}

function setupSongs() {
  const list = document.querySelector("[data-songs]");
  if (!list) return;
  const caption = document.querySelector("[data-shelf-caption]");
  list.innerHTML = cabinetMarkup();
  tintSpines(list);
  if (caption) caption.textContent = SHELF_HINT;

  const dialog = document.createElement("dialog");
  dialog.className = "spin";
  dialog.setAttribute("aria-labelledby", "spin-title");
  dialog.innerHTML = PLAYER_MARKUP;
  document.body.append(dialog);
  const $ = (sel) => dialog.querySelector(sel);
  const sleeve = $(".spin-sleeve");
  const toggle = $(".spin-toggle");
  const fill = $(".spin-fill");
  const time = $(".spin-time");
  const status = $(".spin-status");
  const link = $(".spin-link");

  // One shared audio element. Phones only let a page start sound from inside a tap, so play()
  // is called right in the click handler, never after an animation or a wait.
  const audio = new Audio();
  audio.preload = "none";
  let source = null; // the shelf button whose record is out
  let closing = false;

  const setPlaying = (on) => {
    dialog.classList.toggle("is-playing", on);
    list.classList.toggle("is-playing", on);
    toggle.setAttribute("aria-label", on ? "Pause" : "Play");
  };
  const showError = () => {
    setPlaying(false);
    dialog.classList.add("is-error");
    status.textContent = "The preview didn't load. You can still hear it on Spotify.";
  };
  const play = () => {
    const started = audio.play();
    if (started) started.catch((err) => { if (err?.name !== "AbortError") showError(); });
  };

  audio.addEventListener("playing", () => { setPlaying(true); status.textContent = ""; });
  audio.addEventListener("pause", () => setPlaying(false));
  audio.addEventListener("ended", () => { setPlaying(false); fill.style.transform = "scaleX(0)"; time.textContent = "0:00"; });
  audio.addEventListener("error", () => { if (dialog.open && !closing) showError(); });
  audio.addEventListener("timeupdate", () => {
    if (!audio.duration) return;
    fill.style.transform = `scaleX(${audio.currentTime / audio.duration})`;
    time.textContent = clock(audio.currentTime);
  });

  const open = (button) => {
    const i = Number(button.dataset.index);
    const song = SONGS[i];
    source = button;

    dialog.style.setProperty("--record-ink", RECORD_INKS[i % RECORD_INKS.length]);
    sleeve.innerHTML = coverMarkup(song, "spin-cover");
    $(".spin-title").textContent = song.title;
    $(".spin-artist").textContent = byline(song);
    link.hidden = !song.spotify;
    if (song.spotify) link.href = song.spotify;
    status.textContent = "";
    fill.style.transform = "scaleX(0)";
    time.textContent = "0:00";
    dialog.classList.remove("is-error", "is-playing", "is-disc-out", "is-landed");
    sleeve.getAnimations().forEach((a) => a.cancel());

    if (song.preview) { audio.src = song.preview; play(); } else { showError(); }

    const from = recordBox(button);
    button.classList.add("is-out");
    dialog.showModal();
    toggle.focus();
    if (reduceMotion()) { dialog.classList.add("is-landed", "is-disc-out"); return; }
    // The disc stays hidden until the sleeve has landed, then slides out from behind it.
    fly(sleeve, from, FLY_IN_MS).then(() => {
      if (!dialog.open || closing) return;
      dialog.classList.add("is-landed");
      requestAnimationFrame(() => { if (dialog.open && !closing) dialog.classList.add("is-disc-out"); });
    });
  };

  const close = async () => {
    if (!dialog.open || closing) return;
    closing = true;
    audio.pause();
    const button = source;
    if (!reduceMotion() && button) {
      // The disc slides back into the sleeve and is hidden before the sleeve leaves, so it never
      // shows on its own.
      const discWasOut = dialog.classList.contains("is-disc-out");
      dialog.classList.remove("is-disc-out");
      dialog.classList.add("is-closing");
      if (discWasOut) await wait(DISC_BACK_MS);
      dialog.classList.remove("is-landed");
      await fly(sleeve, recordBox(button), FLY_OUT_MS, true);
    }
    dialog.close();
    dialog.classList.remove("is-closing", "is-playing", "is-landed", "is-disc-out");
    sleeve.getAnimations().forEach((a) => a.cancel());
    button?.classList.remove("is-out");
    button?.focus({ preventScroll: true });
    source = null;
    closing = false;
  };

  list.addEventListener("click", (e) => {
    const button = e.target.closest(".rec");
    if (button && !closing) open(button);
  });

  // The caption under the ledge names whichever record the pointer or keyboard is on.
  const name = (e) => {
    if (!caption) return;
    const button = e.target.closest?.(".rec");
    if (!button) { caption.textContent = SHELF_HINT; return; }
    const song = SONGS[Number(button.dataset.index)];
    caption.textContent = `${song.title} — ${byline(song)}`;
  };
  list.addEventListener("pointerover", name);
  list.addEventListener("focusin", name);
  list.addEventListener("pointerleave", () => { if (caption) caption.textContent = SHELF_HINT; });
  list.addEventListener("focusout", (e) => { if (caption && !list.contains(e.relatedTarget)) caption.textContent = SHELF_HINT; });

  toggle.addEventListener("click", () => {
    if (!audio.src) return;
    if (audio.paused) { dialog.classList.remove("is-error"); status.textContent = ""; play(); } else audio.pause();
  });
  $(".spin-close").addEventListener("click", close);
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  // A click on the dimmed page around the player closes it.
  dialog.addEventListener("click", (e) => { if (e.target === dialog) close(); });
}

setupSongs();
