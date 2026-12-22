// The solar farm on the First Solar report (set `explainer: "solar"` on a report in reports.js).
import { mount as mountModel } from "./ui.js?v=20261222b";
import { buildScene, share } from "./solar-scene.js?v=20261222b";
import { GOLD, COOL } from "./kit.js?v=20261222b";

// Where the camera looks at each step, and where its number sits on the model.
const PLACES = {
  views: [
    { target: [-1, 3.2, -7], distance: 53, yaw: -.42, pitch: .25 },
    { target: [-4, .9, -3], distance: 30, yaw: -.5, pitch: .34 },
    { target: [1.9, 4.5, 6.2], distance: 15.5, yaw: -.12, pitch: .16 },
    { target: [-2.6, 1.2, -1.2], distance: 17, yaw: -.24, pitch: .2 },
    { target: [9.2, .9, 1.4], distance: 16, yaw: -.34, pitch: .32 },
    { target: [12, 2.4, -6.5], distance: 24, yaw: .42, pitch: .22 } ],
  pins: [null, [-14, 2.4, -3], [0, 1.9, 1.3], [-5.5, 2.2, -14], [9.8, 2.2, 1.9], [9.6, 2.7, -4.6]] };

const WORDS = [
  { title: "Follow the sunlight", text: "This farm turns sunlight straight into electricity, with no fuel and no steam. Drag to turn it, or tap a number to see what each part does." },
  { title: "The panels", text: "When sunlight hits a panel, it knocks electrons loose inside. Those moving electrons are an electric current.", note: "Its main panel, the Series 7, averages about 532 watts. It takes about 1,880 of them to make one megawatt." },
  { title: "Inside one panel", text: "Light passes through the glass and a clear contact, then a very thin dark layer absorbs it and makes the current. The metal contact behind carries the current away.", note: "That dark layer is cadmium telluride. It uses 2 to 3% as much semiconductor material as a silicon panel, and no polysilicon at all." },
  { title: "The trackers", text: "Motors tilt each row from east to west through the day, so the panels keep facing the sun. When it is low, they flatten out so the rows do not shade each other. Try the slider to see it.", note: "First Solar makes the panels. Trackers and the equipment in the next steps generally come from other companies." },
  { title: "The inverter", text: "Panels make direct current, which flows one way. The grid runs on alternating current, so an inverter switches one into the other." },
  { title: "The transformer", text: "A transformer raises the voltage before the power leaves. Higher voltage means less energy lost as heat in the long wires.", note: "It had orders for 44.0 GW of panels at September 30, 2026, worth about $13.5B." } ];

const steps = WORDS.map((w, i) => ({ ...w, ...PLACES.views[i], at: PLACES.pins[i] }));
const clock = (h) => { const m = Math.round(h * 60), H = Math.floor(m / 60); return `${(H + 11) % 12 + 1}:${String(m % 60).padStart(2, "0")} ${H < 12 ? "am" : "pm"}`; };

const options = { label: "solar farm", about: "First Solar", build: buildScene, steps, key: [["Direct current", GOLD], ["Alternating current", COOL]],
  trial: { html: `<h3>Try it: a day in the sun</h3><label>Time of day <output data-out="hour"></output><input type="range" data-in="hour" min="6.5" max="17.5" step="0.25" value="9.5"></label>
    <label class="geo-check"><input type="checkbox" data-in="track" checked> Let the panels follow the sun</label><p class="geo-result" aria-live="polite">Making <b data-out="share"></b> of the day's best power.</p><p class="geo-small">A simple estimate from the sun's position on a clear spring day. Turn off the tracking to compare. Haze, heat and dust also change real output.</p>`,
    update($, model) { const hour = Number($("[data-in=hour]").value), tracking = $("[data-in=track]").checked; model.set({ hour, tracking }); $("[data-out=hour]").textContent = clock(hour); $("[data-out=share]").textContent = `${Math.round(100 * share(hour, tracking))}%`; } } };

export const mount = (section) => mountModel(section.querySelector("[data-geo]"), options);
