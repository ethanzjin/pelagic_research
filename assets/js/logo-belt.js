/* The row of follower logos on the homepage: it drifts slowly to the left, and can be dragged or flicked either way.
   Each logo links to its own site; a drag never opens one.
   It opens on the logo marked data-belt-open, clear of the faded edge. It holds still under a resting mouse, while off screen, or once paused. With reduced motion it never drifts, but still drags. */
(() => {
  "use strict";
  const DRIFT = 34;          // pixels a second
  const SETTLE = 0.45;       // seconds for a flick to ease back to the drift
  const MAX_FLICK = 2600;
  const SLOP = 6;            // pixels a press may wander and still count as a click
  const FADE = 0.07;         // the faded share of the row at each end, as in home.css
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  const ICONS = '<svg class="is-pause" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1h3v10H2zM7 1h3v10H7z"/></svg><svg class="is-play" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 1l8 5-8 5z"/></svg>';

  function start(belt) {
    const first = belt.querySelector(".belt-set");
    if (!first) return;
    const track = document.createElement("div");
    track.className = "belt-track";
    belt.append(track);
    track.append(first);
    belt.classList.add("is-live");

    let width = 0, x = 0, speed = 0, last = 0, frame = 0;
    let visible = false, hovered = false, focused = false, paused = false, drag = null, dragged = false;
    let begun = false;       // false until the row first comes on screen

    const draw = () => {
      if (width) x = ((x % width) + width) % width;
      track.style.transform = `translate3d(${-x}px, 0, 0)`;
    };
    const cruise = () => (hovered || focused || paused || reduced.matches ? 0 : DRIFT);

    function step(now) {
      frame = 0;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!drag) {
        speed += (cruise() - speed) * (1 - Math.exp(-dt / SETTLE));
        if (!cruise() && Math.abs(speed) < 1) speed = 0;
        x += speed * dt;
        draw();
      }
      if (visible && !drag && (speed || cruise())) frame = requestAnimationFrame(step);
    }
    function wake() {
      if (frame || !visible || drag) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    }

    // enough copies to fill the row however wide it is; copies are hidden from screen readers
    function measure() {
      width = first.getBoundingClientRect().width;
      if (!width) return;
      if (!begun) {
        // half a gap past the fade, so the logo before it stays inside the fade
        const opener = first.querySelector("[data-belt-open]") || first.firstElementChild;
        const gap = parseFloat(getComputedStyle(first).paddingRight);
        x = opener.getBoundingClientRect().left - first.getBoundingClientRect().left - belt.clientWidth * FADE - gap / 2;
      }
      const need = Math.ceil(belt.clientWidth / width) + 1;
      while (track.children.length < need) {
        const copy = first.cloneNode(true);
        copy.setAttribute("aria-hidden", "true");
        copy.querySelectorAll("img").forEach((img) => { img.alt = ""; });
        copy.querySelectorAll("a").forEach((a) => { a.tabIndex = -1; });
        track.append(copy);
      }
      draw();
    }

    belt.addEventListener("pointerdown", (e) => {
      if (drag || !e.isPrimary || e.button) return;
      drag = { id: e.pointerId, from: e.clientX, x, trail: [[e.timeStamp, e.clientX]] };
      speed = 0;
      dragged = false;
    });
    belt.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!dragged) {
        if (Math.abs(e.clientX - drag.from) < SLOP) return;
        dragged = true;      // captured only now, as a captured press would never click its link
        belt.setPointerCapture(e.pointerId);
        belt.classList.add("is-dragging");
      }
      x = drag.x - (e.clientX - drag.from);
      drag.trail = [...drag.trail.filter(([t]) => e.timeStamp - t < 90), [e.timeStamp, e.clientX]];
      draw();
    });
    const release = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const [t0, x0] = drag.trail[0], [t1, x1] = drag.trail[drag.trail.length - 1];
      const flick = e.type === "pointerup" && t1 > t0 && e.timeStamp - t1 < 90 ? -(x1 - x0) / ((t1 - t0) / 1000) : 0;
      speed = reduced.matches ? 0 : Math.max(-MAX_FLICK, Math.min(MAX_FLICK, flick));
      drag = null;
      belt.classList.remove("is-dragging");
      wake();
    };
    belt.addEventListener("pointerup", release);
    belt.addEventListener("pointercancel", release);
    belt.addEventListener("click", (e) => { if (dragged && e.detail) e.preventDefault(); });
    // keyboard: hold the row still with the focused logo in view
    belt.addEventListener("focusin", (e) => {
      if (!e.target.matches(":focus-visible")) return;
      focused = true;
      speed = 0;
      belt.scrollLeft = 0;
      x = e.target.getBoundingClientRect().left - first.getBoundingClientRect().left - belt.clientWidth * FADE - 24;
      draw();
    });
    belt.addEventListener("focusout", () => { focused = false; wake(); });
    belt.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") hovered = true; });
    belt.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { hovered = false; if (drag && !dragged) drag = null; wake(); } });

    const head = belt.parentElement.querySelector(".followed-head");
    if (head) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "belt-toggle";
      button.setAttribute("aria-label", "Pause the moving logos");
      button.setAttribute("aria-pressed", "false");
      button.innerHTML = ICONS;
      button.addEventListener("click", () => {
        paused = !paused;
        button.setAttribute("aria-pressed", String(paused));
        wake();
      });
      head.append(button);
      const show = () => { button.hidden = reduced.matches; };
      show();
      reduced.addEventListener("change", () => { show(); wake(); });
    }

    new ResizeObserver(measure).observe(belt);
    measure();
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) begun = true; wake(); }).observe(belt);
  }

  if ("IntersectionObserver" in window && "ResizeObserver" in window) document.querySelectorAll("[data-belt]").forEach(start);
})();
