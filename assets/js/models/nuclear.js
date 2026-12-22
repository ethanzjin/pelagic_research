// The nuclear plant on the Constellation report (set `explainer: "nuclear"` on a report in reports.js).
import { mount as mountModel } from "./ui.js?v=20261222b";
import { buildScene } from "./nuclear-scene.js?v=20261222b";
import { HOT, FLUID, COOL } from "./kit.js?v=20261222b";

// Where the camera looks at each step, and where its number sits on the model.
const PLACES = {
  views: [
    { target: [1.2, 5.2, -7.5], distance: 57, yaw: -.26, pitch: .22 },
    { target: [-7.4, 2.9, -3.8], distance: 17, yaw: -.04, pitch: .17 },
    { target: [-5.6, 3.4, -3.8], distance: 17, yaw: .1, pitch: .16 },
    { target: [4.6, 2.9, -5], distance: 23, yaw: -.24, pitch: .27 },
    { target: [4, 1.4, -4.6], distance: 17, yaw: -.12, pitch: .1 },
    { target: [9.4, 7, -15], distance: 38, yaw: .46, pitch: .16 } ],
  pins: [null, [-7.6, 2.6, -2.5], [-5.25, 4.9, -3], [3.8, 4.2, -5.3], [3.9, 1.0, -4.1], [9.6, 8.6, -14.6]] };

const WORDS = [
  { title: "Follow the heat", text: "A nuclear plant splits atoms to boil water, and the steam makes electricity. Drag to turn it, or tap a number to see what each part does." },
  { title: "The reactor", text: "Inside the fuel, uranium atoms split and give off heat. Water carries that heat away. It gets to about 600°F, but high pressure keeps it from boiling.", note: "It has 22 GW of nuclear capacity and is the largest nuclear operator in the U.S." },
  { title: "The steam generator", text: "The hot reactor water runs through thousands of thin tubes and boils a separate loop of water around them. The two never mix, so the reactor water stays inside the dome." },
  { title: "The turbine and generator", text: "Steam spins the turbine blades, and the turbine turns the generator. About a third of the reactor's heat ends up as electricity.", note: "An uprate gets more power from a plant that already exists. It plans to add 890 MW this way across 11 units, all by 2032." },
  { title: "The condenser", text: "Cool water runs through tubes under the turbines and turns the used steam back into water. A pump sends it back to the steam generator to boil again." },
  { title: "The cooling tower", text: "The warm cooling water falls through the tower and gives its heat to the air. The white cloud is water vapor, not smoke, and it never touched the reactor.", note: "Its nuclear plants ran at a 94.7% capacity factor, so they make power nearly all year." } ];

const steps = WORDS.map((w, i) => ({ ...w, ...PLACES.views[i], at: PLACES.pins[i] }));

const options = { label: "nuclear plant", about: "Constellation", build: buildScene, steps, key: [["Reactor water", HOT], ["Steam loop", FLUID], ["Cooling water", COOL]],
  trial: { html: `<h3>Try it: run the reactor</h3><label>Control rods <output data-out="rods"></output><input type="range" data-in="rods" min="0" max="100" step="5" value="0"></label><p class="geo-small" data-out="say"></p>
    <label>Share of the year it runs <output data-out="cf"></output><input type="range" data-in="cf" min="20" max="100" step="0.1" value="94.7"></label><p class="geo-result" aria-live="polite">A 1,000 MW plant makes <b data-out="mwh"></b> million MWh a year.</p><p class="geo-small">It starts at 94.7%, Constellation's nuclear average.</p>`,
    update($, model) { const rods = Number($("[data-in=rods]").value), cf = Number($("[data-in=cf]").value); model.set({ power: 1 - rods / 100 }); $("[data-out=rods]").textContent = rods === 0 ? "Fully out" : rods === 100 ? "Fully in" : `${rods}% in`;
      $("[data-out=say]").textContent = rods === 0 ? "The rods absorb the particles that keep atoms splitting. With them out, the plant runs at full power." : rods === 100 ? "The chain reaction stops and the turbine winds down. The fuel still gives off some heat, so cooling keeps running." : "Lowering the rods slows the reaction, so there is less heat and less steam. Real plants stay near full power most of the time.";
      $("[data-out=cf]").textContent = `${cf.toFixed(1)}%`; $("[data-out=mwh]").textContent = (1000 * 8760 * cf / 100 / 1e6).toFixed(1); } } };

export const mount = (section) => mountModel(section.querySelector("[data-geo]"), options);
