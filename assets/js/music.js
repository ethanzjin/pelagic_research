/* =========================================================
   About me: favorite songs, as a shelf of records.
   The records lean on a ledge. Clicking one lifts it off the shelf
   into a player: the sleeve flies up from its spot, the disc slides
   out and spins, and the song's official 30-second Spotify preview
   plays. Closing slides the disc back in and returns the record to
   its gap on the shelf. Nothing ever plays on its own.
   The audio is started inside the click itself, which is what phones
   require; it streams from Spotify's preview server, so the site never
   hosts song files. Loaded only on about-me.html; styles in shelf.css.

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

// Songs from the same album sit apart so matching covers never lean on each other.
const SONGS = [
  { title: "Someday", artist: "The Strokes", album: "Is This It", cover: "assets/img/songs/is-this-it.jpg", spotify: "https://open.spotify.com/track/7hm4HTk9encxT0LYC0J6oI",
    preview: "https://p.scdn.co/mp3-preview/241189aa54503d502d3e06cf6996a87a27f73a81" },
  { title: "You Only Live Once", artist: "The Strokes", album: "First Impressions of Earth", cover: "assets/img/songs/first-impressions-of-earth.jpg", spotify: "https://open.spotify.com/track/4fPBB44eDH71YohayI4eKV",
    preview: "https://p.scdn.co/mp3-preview/4e65165f1a88d641bec5f181ffb8ba4d516a9c39" },
  { title: "Ode To The Mets", artist: "The Strokes", album: "The New Abnormal", cover: "assets/img/songs/the-new-abnormal.jpg", spotify: "https://open.spotify.com/track/1BLOVHYYlH4JUHQGcpt75R",
    preview: "https://p.scdn.co/mp3-preview/2d3fa8428d3dff3cfff3c2349194cfd560075a8a" },
  { title: "Fluorescent Adolescent", artist: "Arctic Monkeys", album: "Favourite Worst Nightmare", cover: "assets/img/songs/favourite-worst-nightmare.jpg", spotify: "https://open.spotify.com/track/7e8utCy2JlSB8dRHKi49xM",
    preview: "https://p.scdn.co/mp3-preview/5d554321da6089f449862bf515d63fe3f80829f9" },
  { title: "Love is a Laserquest", artist: "Arctic Monkeys", album: "Suck It and See", cover: "assets/img/songs/suck-it-and-see.jpg", spotify: "https://open.spotify.com/track/7wsEZh68qX7jY0dziXMb0H",
    preview: "https://p.scdn.co/mp3-preview/72d43d88ed129ddebe431e9cbcc8e4031670ecaf" },
  { title: "Hard To Explain", artist: "The Strokes", album: "Is This It", cover: "assets/img/songs/is-this-it.jpg", spotify: "https://open.spotify.com/track/0OM9ri37LIbPc9hffwsyb1",
    preview: "https://p.scdn.co/mp3-preview/71144fab351034d82cb1a2ef60fcd4f0f5d5979f" },
  { title: "Under Cover of Darkness", artist: "The Strokes", album: "Angles", cover: "assets/img/songs/angles.jpg", spotify: "https://open.spotify.com/track/6u0x5ad9ewHvs3z6u9Oe3c",
    preview: "https://p.scdn.co/mp3-preview/392943fec90313dec65b40afa326c3c822984b1d" },
  { title: "Selfless", artist: "The Strokes", album: "The New Abnormal", cover: "assets/img/songs/the-new-abnormal.jpg", spotify: "https://open.spotify.com/track/2t0wwvR15fc3K1ey8OiOaN",
    preview: "https://p.scdn.co/mp3-preview/4d9ef2f5c4f6aab389563bae3d4baa575e2c004f" },
];

// Each record's centre label takes one of the site's inks, in turn; the lean is how it rests on the ledge.
const RECORD_INKS = ["var(--rec-pen)", "var(--rec-sell)", "var(--rec-accumulate)", "var(--rec-hold)"];
const RECORD_LEANS = [-2, 1.5, -1, 2.5, -2.5, 1, -1.5, 2];
const SHELF_HINT = ""; // the caption stays blank until a record is pointed at

const FLY_IN_MS = 460;
const FLY_OUT_MS = 320;
const DISC_BACK_MS = 200;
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

function shelfItemMarkup(song, i) {
  return `
    <li class="shelf-item" style="--lean: ${RECORD_LEANS[i % RECORD_LEANS.length]}deg; --record-ink: ${RECORD_INKS[i % RECORD_INKS.length]}">
      <button type="button" class="shelf-record" data-index="${i}" aria-haspopup="dialog"
        aria-label="Play ${escapeText(song.title)} by ${escapeText(song.artist)}">${coverMarkup(song, "shelf-cover")}</button>
    </li>`;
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
 * Moves `el` between the `from` box (its spot on the shelf) and where it sits in the player.
 * @param {HTMLElement} el
 * @param {DOMRect} from
 * @param {number} duration
 * @param {string} lean   the record's tilt on the shelf, e.g. "-2deg"
 * @param {boolean} back  true to fly from the player back to the shelf
 */
function fly(el, from, duration, lean, back = false) {
  const to = el.getBoundingClientRect();
  if (!to.width || !from.width) return Promise.resolve();
  const shelf = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}) rotate(${lean || "0deg"})`;
  const frames = back ? [{ transform: "none" }, { transform: shelf }] : [{ transform: shelf }, { transform: "none" }];
  return el.animate(frames, { duration, easing: EASE_OUT, fill: "both" }).finished.catch(() => {});
}

function setupSongs() {
  const list = document.querySelector("[data-songs]");
  if (!list) return;
  const caption = document.querySelector("[data-shelf-caption]");
  list.innerHTML = SONGS.map(shelfItemMarkup).join("");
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
    const item = button.closest(".shelf-item");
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
    dialog.classList.remove("is-error", "is-playing", "is-disc-out");

    if (song.preview) { audio.src = song.preview; play(); } else { showError(); }

    const from = button.getBoundingClientRect();
    item.classList.add("is-out");
    dialog.showModal();
    toggle.focus();
    if (reduceMotion()) { dialog.classList.add("is-disc-out"); return; }
    fly(sleeve, from, FLY_IN_MS, item.style.getPropertyValue("--lean")).then(() => {
      if (dialog.open && !closing) dialog.classList.add("is-disc-out");
    });
  };

  const close = async () => {
    if (!dialog.open || closing) return;
    closing = true;
    audio.pause();
    const button = source;
    const item = button?.closest(".shelf-item");
    if (!reduceMotion() && item) {
      const discWasOut = dialog.classList.contains("is-disc-out");
      dialog.classList.remove("is-disc-out");
      dialog.classList.add("is-closing");
      if (discWasOut) await wait(DISC_BACK_MS);
      await fly(sleeve, button.getBoundingClientRect(), FLY_OUT_MS, item.style.getPropertyValue("--lean"), true);
    }
    dialog.close();
    dialog.classList.remove("is-closing", "is-playing");
    sleeve.getAnimations().forEach((a) => a.cancel());
    item?.classList.remove("is-out");
    button?.focus({ preventScroll: true });
    source = null;
    closing = false;
  };

  list.addEventListener("click", (e) => {
    const button = e.target.closest(".shelf-record");
    if (button && !closing) open(button);
  });

  // The caption under the ledge names whichever record the pointer or keyboard is on.
  const name = (e) => {
    if (!caption) return;
    const button = e.target.closest?.(".shelf-record");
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
