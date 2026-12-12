// Local frame: +x right of runway 05, -z forward, metres, seconds and radians.
// The coefficients below approximate a swept-wing jet for game play. Nothing
// in this model is suitable for aircraft training or real-world performance.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const G = 9.81;
const DEG = Math.PI / 180;
const approachTo = (x, target, step) => x + clamp(target - x, -step, step);
const clear = { height: 0, paved: true, water: false };
const flat = () => clear;
function pressure(f) {
  // Dynamic pressure times wing area divided by weight.
  return (f.v * f.v * Math.exp(-f.h / 9100)) / 6750;
}
function trim(f) {
  return clamp(
    (1 / Math.max(0.25, pressure(f) * Math.cos(f.roll)) -
      0.42 -
      0.105 * f.flaps) /
      4.65,
    -0.12,
    0.21,
  );
}
export function start(approach = false) {
  const f = {
    x: 0,
    z: approach ? 5200 : 1552,
    h: approach ? 206 : 0,
    v: approach ? 77 : 0,
    pitch: 0,
    roll: 0,
    yaw: 0,
    vs: approach ? -4 : 0,
    gear: true,
    gearPosition: 1,
    flaps: approach ? 3 : 1,
    spoilers: false,
    thrust: 0,
    power: 0,
    engine: true,
    parking: false,
    pushback: false,
    reverse: false,
    landed: false,
    onGround: !approach,
    stall: false,
    warning: "",
    damage: 0,
    end: "",
    surfaceType: approach ? "Air" : "Pavement",
    steering: 0,
    elevator: 0,
    impact: 0,
    braking: false,
  };
  if (approach) {
    f.pitch = trim(f) + Math.asin(f.vs / f.v);
    f.power = f.thrust = 0.22;
  }
  return f;
}
// One-shot switches. Call on the first keydown, never per rendered frame.
export function toggle(f, code) {
  if (f.end) return;
  switch (code) {
    case "KeyG":
      if (f.h > 1) f.gear = !f.gear;
      break;
    case "KeyX":
      f.flaps = Math.min(3, f.flaps + 1);
      break;
    case "KeyZ":
      f.flaps = Math.max(0, f.flaps - 1);
      break;
    case "KeyQ":
      f.spoilers = !f.spoilers;
      break;
    case "KeyN":
      if (f.h) {
        f.pitch = trim(f);
        f.elevator = 0;
      }
      break;
    case "KeyT":
      f.engine = !f.engine;
      f.thrust = 0;
      break;
    case "KeyB":
      if (!f.h) {
        f.parking = !f.parking;
        f.pushback = false;
      }
      break;
    case "KeyY":
      if (!f.h && Math.abs(f.v) < 3) {
        f.pushback = !f.pushback;
        f.parking = false;
        f.thrust = 0;
      }
  }
}
function destroy(f, message) {
  f.damage = 100;
  f.end = message;
  f.thrust = f.power = f.v = f.vs = 0;
  f.engine = f.pushback = f.reverse = false;
}
function damage(f, amount, reason) {
  f.damage += Math.max(0, amount);
  if (f.damage >= 100) destroy(f, reason);
}
function touchdown(f, s) {
  f.h = 0;
  f.onGround = true;
  f.landed = true;
  f.impact = Math.max(0, -f.vs);
  f.vs = 0;
  if (s.water) return destroy(f, "Water impact");
  if (!f.gear || f.gearPosition < 0.98) return destroy(f, "Gear-up landing");
  const sink = Math.max(0, f.impact - 3.1);
  const bank = Math.max(0, Math.abs(f.roll) / DEG - 5);
  const pitch = Math.max(0, Math.abs(f.pitch / DEG - 4) - 8);
  const fast = Math.max(0, f.v - 89);
  damage(
    f,
    4 * sink * sink + bank * 8 + pitch * 7 + fast * 1.6 + (s.paved ? 0 : 7),
    "Landing gear failure",
  );
  // Neutral controls settle the nose. Throttle remains under pilot control.
  f.elevator = 0;
  f.pitch = clamp(f.pitch, 0, 0.13);
}
function ground(f, dt, steer, up, thrust, s) {
  const braking = f.braking || f.parking;
  const speed = Math.abs(f.v);
  if (f.pushback) {
    f.v = approachTo(f.v, -2.6, dt * 1.55);
  } else if (f.v < 0) {
    f.v = approachTo(f.v, 0, dt * (braking ? 4 : 1.6));
  } else {
    const rolling = s.paved ? 0.16 : 0.85;
    const decel =
      rolling + (braking ? (s.paved ? 5.5 : 3.8) : 0) + (f.reverse ? 2.35 : 0);
    f.v = Math.max(
      0,
      f.v +
        dt *
          ((f.reverse ? 0 : thrust) -
            decel -
            pressure(f) * (0.6 + 0.09 * f.flaps + (f.spoilers ? 2 : 0))),
    );
  }
  // Nosewheel steering fades at speed. The rudder takes over in flight.
  f.steering = approachTo(f.steering, steer, 3 * dt);
  const turning = (f.v * 0.062 * f.steering) / (1 + speed * speed * 0.008);
  f.yaw += turning * dt;
  if (speed > 20)
    damage(f, dt * (Math.abs(turning * f.v) - 4) * 4, "Tyre failure");
  if (!s.paved) damage(f, dt * (speed - 45) * 0.085, "Rough ground damage");
  f.pitch = approachTo(f.pitch, up > 0 ? 0.2 : 0, dt * 0.16);
  f.pitch = Math.min(f.pitch, clamp((f.v - 48) * 0.012, 0, 0.212));
  f.roll = approachTo(f.roll, 0, dt * 0.4);
  // Thrust alone never rotates the aircraft.
  const cl = Math.min(
    1.35 + 0.22 * f.flaps,
    0.42 + 0.105 * f.flaps + 4.65 * f.pitch,
  );
  if (
    !braking &&
    !f.reverse &&
    up > 0 &&
    f.pitch > 0.038 &&
    !f.spoilers &&
    pressure(f) * cl > 1.015 &&
    f.v > 62
  ) {
    f.onGround = false;
    f.landed = false;
    f.vs = 0.3;
    f.h = 0.01;
    f.steering = 0;
  }
}
function air(f, dt, right, rudder, thrust) {
  f.roll = approachTo(f.roll, right * 1.13, dt * 0.53);
  f.pitch = clamp(f.pitch + f.elevator * 0.15 * dt, -0.62, 0.56);
  // While rotating the gear acts as a pivot. Limit nose-up motion until
  // the rear fuselage has enough clearance for unrestricted pitch.
  f.pitch = Math.min(f.pitch, 0.199 + f.h * 0.042);
  const gamma = Math.asin(clamp(f.vs / Math.max(f.v, 1), -0.98, 0.98));
  const alpha = f.pitch - gamma;
  const maxCL = 1.35 + 0.22 * f.flaps;
  const rawCL = 0.42 + 0.105 * f.flaps + 4.65 * alpha;
  const separated = clamp((rawCL - maxCL) * 1.7, 0, 1);
  const cl =
    clamp(rawCL, -0.8, maxCL) *
    (1 - 0.43 * separated) *
    (f.spoilers ? 0.54 : 1);
  const q = pressure(f);
  f.stall = separated > 0.15 || q * maxCL < 0.93;
  if (f.stall) f.pitch = approachTo(f.pitch, -0.34, 0.1 * dt);
  const lift = cl * q * G;
  const cd =
    0.035 +
    0.042 * cl * cl +
    0.02 * f.gearPosition +
    0.012 * f.flaps +
    (f.spoilers ? 0.17 : 0) +
    separated * 0.09;
  const drag = q * cd * G;
  const normal =
    lift * Math.cos(f.roll) + thrust * Math.sin(alpha) - G * Math.cos(gamma);
  const horizontal = Math.max(15, f.v * Math.cos(gamma));
  f.yaw += dt * ((lift * Math.sin(f.roll)) / horizontal + 0.045 * rudder);
  const path = clamp(gamma + (normal * dt) / Math.max(f.v, 10), -1.34, 1.34);
  f.v = Math.max(
    1,
    f.v + dt * (thrust * Math.cos(alpha) - drag - G * Math.sin(gamma)),
  );
  f.vs = f.v * Math.sin(path);
  f.h += f.vs * dt;
  const excess = Math.max(
    f.v - 255,
    f.gearPosition > 0.05 ? f.v - 136 : 0,
    f.flaps ? f.v - (152 - 14 * f.flaps) : 0,
  );
  damage(f, excess * dt * 0.14, "Overspeed damage");
}
// Local samples across the fuselage, nacelles, wing tips and tail. A banked
// aircraft can clip scenery even with the centre clear.
const probes = [
  [22, 0, 3],
  [12, 0, 2],
  [-20, 0, 4],
  [1, -8, 1],
  [1, 8, 1],
  [-4, -15, 1],
  [-4, 15, 1],
  [-10, -22, 4],
  [-10, 22, 4],
];
function obstacles(f, surface, s, sin, cos) {
  if (s.height > f.h) return true;
  if (f.h > 200 || surface === flat) return false;
  const pitch = Math.sin(f.pitch),
    roll = Math.sin(f.roll);
  for (const [along, across, base] of probes) {
    const bottom = f.h + base + pitch * along - roll * across;
    if (
      bottom < -0.3 ||
      surface(
        f.x + along * sin + across * cos,
        f.z - along * cos + across * sin,
      ).height > bottom
    )
      return true;
  }
  return false;
}
export function advance(f, k, dt, surface = flat) {
  if (f.end || dt <= 0) return;
  const axis = (a, b) => Number(k.has(a)) - Number(k.has(b));
  const up = axis("ArrowDown", "ArrowUp"),
    right = axis("ArrowRight", "ArrowLeft"),
    rudder = axis("KeyD", "KeyA");
  const throttle = axis("KeyW", "KeyS");
  f.onGround = f.h <= 0;

  f.braking = f.onGround && k.has("Space");
  const reversing = f.reverse;
  f.reverse =
    f.onGround && f.engine && (k.has("ShiftLeft") || k.has("ShiftRight"));
  if (reversing && !f.reverse) f.power = 0;
  if (f.braking || f.reverse || throttle > 0) f.pushback = false;
  f.thrust =
    !f.engine || f.reverse || f.pushback
      ? 0
      : clamp(f.thrust + throttle * dt * 0.52, 0, 1);
  f.power +=
    ((f.reverse ? 1 : f.thrust) - f.power) * (1 - Math.exp(-dt * 1.12));
  f.gearPosition = approachTo(f.gearPosition, Number(f.gear), dt * 0.41);
  f.elevator = approachTo(f.elevator, up, dt * 6);
  const thrust =
    3.45 * f.power * (1 - f.damage * 0.005) * Math.exp(-f.h / 12000);
  if (f.onGround) {
    f.stall = false;
    ground(f, dt, clamp(right + rudder, -1, 1), up, thrust, surface(f.x, f.z));
  } else air(f, dt, right, rudder, thrust);
  if (f.end) return;
  const sin = Math.sin(f.yaw),
    cos = Math.cos(f.yaw);
  const distance =
    dt * (f.onGround ? f.v : Math.sqrt(Math.max(0, f.v * f.v - f.vs * f.vs)));
  f.x += sin * distance;
  f.z -= cos * distance;
  const s = f.h > 200 ? clear : surface(f.x, f.z);
  if (!f.onGround && f.h <= 0) touchdown(f, s);
  f.surfaceType = !f.onGround
    ? "Air"
    : s.water
      ? "Water"
      : s.paved
        ? "Pavement"
        : "Rough ground";
  if (f.onGround && s.water) return destroy(f, "Water impact");
  if (!f.end && obstacles(f, surface, s, sin, cos))
    return destroy(f, "Collision");
  f.warning = warning(f, s);
}

function warning(f, s) {
  if (f.stall) return "Stall · Lower nose and add thrust";
  if (f.onGround) {
    if (f.parking) return "Parking brake · B to release";
    if (f.pushback) return "Pushback · Y to stop";
    if (f.reverse) return "Reverse thrust";
    if (!s.paved) return "Rough ground";
    if (f.v > 69 && !f.landed && f.spoilers) return "Retract spoilers · Q";
  }
  if (f.v > 255) return "Overspeed";
  if (f.gearPosition > 0.05 && f.v > 132) return "Gear overspeed";
  if (f.flaps && f.v > 148 - 14 * f.flaps)
    return "Flap overspeed · Z to retract";
  if (!f.gear && f.vs < 0 && f.h < 90) return "Lower gear · G";
  return f.engine ? "" : "Engines off · T to start";
}
