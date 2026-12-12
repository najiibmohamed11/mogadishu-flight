import assert from "node:assert/strict";
import { start, advance, toggle } from "./flight.js";

const pavement = () => ({ height: 0, water: false, paved: true });
const field = () => ({ height: 0, water: false, paved: false });
const ocean = () => ({ height: 0, water: true, paved: false });
function run(f, seconds, controls = [], surface = pavement, hz = 90) {
  const keys = new Set(controls);
  for (let i = 0; i < Math.round(seconds * hz); i++)
    advance(f, keys, 1 / hz, surface);
  return f;
}

for (const hz of [30, 60, 90, 120]) {
  const jet = run(start(), 26, ["KeyW"], pavement, hz);
  assert.ok(jet.onGround && jet.v > 73 && jet.pitch === 0);
  run(jet, 1.2, ["ArrowDown"], pavement, hz);
  run(jet, 8, [], pavement, hz);
  assert.ok(jet.h > 30 && jet.vs > 0 && !jet.end);
  toggle(jet, "KeyG");
  toggle(jet, "KeyZ");
  run(jet, 5, ["ArrowLeft"], pavement, hz);
  assert.ok(
    jet.yaw < -0.2 && jet.x < 0 && jet.gearPosition === 0 && jet.flaps === 0,
  );
  toggle(jet, "KeyN");
  run(jet, 3, [], pavement, hz);
  assert.equal(jet.roll, 0);

  const approach = run(start(true), 56, [], pavement, hz);
  assert.ok(approach.landed && approach.z < 1592 && approach.z > 500);
  run(approach, 19, ["Space", "ShiftLeft"], pavement, hz);
  run(approach, 1, [], pavement, hz);
  assert.equal(approach.v, 0);
  assert.ok(!approach.end && approach.damage < 5);
  // A successful landing does not freeze the aircraft.
  run(approach, 4, ["KeyW"], pavement, hz);
  assert.ok(approach.v > 2);
}

// Early sustained elevator input should rotate naturally as airflow builds.
const early = run(start(), 31, ["KeyW", "ArrowDown"]);
assert.ok(early.h > 5 && !early.end);
const parked = start();
toggle(parked, "KeyB");
toggle(parked, "KeyG");
run(parked, 4, ["KeyW"]);
assert.equal(parked.v, 0);
assert.ok(parked.gear);
toggle(parked, "KeyY");
run(parked, 6, ["KeyD"]);
assert.ok(parked.v < 0 && parked.z > 1560 && parked.yaw < 0 && !parked.parking);
toggle(parked, "KeyY");
run(parked, 2);
assert.equal(parked.v, 0);
toggle(parked, "KeyT");
run(parked, 4, ["KeyW"]);
assert.equal(parked.thrust, 0);

const shortFinal = () => ({ ...start(true), x: 800, z: 2300, h: 1, vs: -2 });
const offrunway = run(shortFinal(), 20, ["Space"], field);
assert.ok(offrunway.landed && !offrunway.end && offrunway.v === 0);
assert.ok(offrunway.damage > 0 && offrunway.damage < 100);
assert.equal(run(shortFinal(), 1, [], ocean).end, "Water impact");
const gearUp = { ...shortFinal(), gear: false, gearPosition: 0 };
assert.equal(run(gearUp, 1).end, "Gear-up landing");
const hard = run({ ...shortFinal(), vs: -12 }, 1);
assert.equal(hard.damage, 100);
assert.equal(hard.end, "Landing gear failure");
const scrape = run({ ...shortFinal(), vs: -5 }, 1);
assert.ok(scrape.damage > 0 && !scrape.end);
const wing = run({ ...shortFinal(), h: 12 }, 0.1, [], (x) => ({
  ...pavement(),
  height: x > 820 ? 20 : 0,
}));
assert.equal(wing.end, "Collision");
assert.ok(
  !run({ ...shortFinal(), h: 80 }, 1, [], () => ({ ...pavement(), height: 20 }))
    .end,
);

const glide = run({ ...start(true), v: 40 }, 1);
assert.ok(glide.stall && glide.vs < -7);
const slow = start(true);
toggle(slow, "KeyQ");
run(slow, 4);
assert.ok(slow.vs < -8);
const clean = start(true);
run(clean, 4);
assert.ok(clean.h > slow.h);
console.log(
  "Manual controls, ground operations, flight, damage and collision tests passed.",
);
