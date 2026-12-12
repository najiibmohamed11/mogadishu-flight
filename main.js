import {
  portrait,
  rotateRequired,
  showFailure,
  touchLayout as mobile,
} from "./device.js";
import { soundscape } from "./sound.js";
import { createCockpit } from "./cockpit.js";
import { createCrash } from "./crash.js";
import { terrain } from "./surface.js";
import * as T from "three";
import { createJet } from "./jet.js";
import { addCity } from "./city.js";
import { bearing, runway, scenery } from "./world.js";
import { navigation } from "./navigation.js";
import {
  createIcons,
  Map as MapIcon,
  Gauge,
  MapPin,
  Camera,
  Keyboard,
  Navigation,
  X,
  Maximize2,
  Fan,
  Undo2,
  CircleParking,
  ArrowDownToLine,
  ChevronsUp,
  ChevronsDown,
  Wind,
  OctagonPause,
  PlaneTakeoff,
  ChevronRight,
  Joystick,
  Compass,
  Search,
  LocateFixed,
} from "lucide";
createIcons({
  icons: {
    Map: MapIcon,
    Gauge,
    MapPin,
    Camera,
    Keyboard,
    Navigation,
    X,
    Maximize2,
    Fan,
    Undo2,
    CircleParking,
    ArrowDownToLine,
    ChevronsUp,
    ChevronsDown,
    Wind,
    OctagonPause,
    PlaneTakeoff,
    ChevronRight,
    Joystick,
    Compass,
    Search,
    LocateFixed,
  },
});
import { start, advance, toggle } from "./flight.js";
const el = (id) => document.getElementById(id);
let canvas = el("view");
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(32, 1, 0.5, 35000);
const options = new URLSearchParams(location.search);
const adapter =
  options.get("renderer") === "webgl"
    ? null
    : await navigator.gpu
        ?.requestAdapter({ powerPreference: "high-performance" })
        .catch(() => null);
let gpu, renderer;
if (adapter && !adapter.info?.isFallbackAdapter) {
  try {
    gpu = await import("./gpu.js");
    renderer = await gpu.create(canvas, !mobile);
    if (!renderer.backend.isWebGPUBackend)
      throw new Error("Native WebGPU unavailable");
  } catch (error) {
    console.warn("Using WebGL instead", error);
    // A canvas cannot switch context types after GPU initialization.
    const fallbackCanvas = canvas.cloneNode(false);
    canvas.replaceWith(fallbackCanvas);
    canvas = fallbackCanvas;
    gpu = null;
    renderer = null;
  }
}
renderer ??= new T.WebGLRenderer({
  canvas,
  antialias: !mobile,
  logarithmicDepthBuffer: true,
  powerPreference: "high-performance",
});
renderer.shadowMap.enabled = !mobile;
renderer.shadowMap.type = T.PCFShadowMap;
let scaleFactor = 1;
const maxScale = mobile ? 1.25 : 1;
function resize() {
  renderer.setPixelRatio(
    scaleFactor *
      Math.min(
        devicePixelRatio,
        mobile ? 1.55 : 1.5,
        Math.sqrt((mobile ? 1050000 : 2600000) / (innerWidth * innerHeight)),
      ),
  );
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = Math.max(
    37,
    (2 * Math.atan(0.49 / camera.aspect) * 180) / Math.PI,
  );
  camera.updateProjectionMatrix();
}
resize();
window.addEventListener("resize", resize);
const jet = createJet(gpu),
  plane = jet.model;
scene.add(plane);
const urban = new T.Group();
scene.add(urban);
const [world, city] = await Promise.all([
  scenery(scene, gpu, mobile),
  addCity(urban, gpu, mobile),
]);
let f = start(),
  mode = 0,
  angle = -2.13,
  elevation = 0.145,
  distance = 55,
  paused = false,
  time = 0;
let cockpit,
  inside = false;
const keys = new Set(),
  dialog = document.querySelector("dialog");
const instruments = ["Airspeed", "Altitude", "Heading", "V/S", "Thrust"].map(
  (s, i) => {
    const d = document.createElement("div");
    d.innerHTML =
      "<b>" +
      s +
      "</b><span>0</span><i>" +
      ["KT", "FT", "°", "FPM", "%"][i] +
      "</i>";
    el("instruments").append(d);
    return d.querySelector("span");
  },
);
function chase() {
  mode = 1;
  angle = 0;
  elevation = 0.152;
  distance = 57;
}
const impact = createCrash(scene);
let crashed = false,
  impactAge = 0,
  entrySpeed = 0;
let stand = true;
function reset(approach = false, lineup = false) {
  const seated = mode === 3;
  cancelDeck();
  cockpit?.center();
  document.body.classList.remove("clean");
  impact.reset();
  crashed = false;
  impactAge = 0;
  f = start(approach);
  paused = false;
  keys.clear();
  urban.visible = true;
  clearStick();
  stand = !approach && !lineup;
  if (stand) {
    Object.assign(f, { x: -265, z: -242, parking: true });
    mode = 0;
    angle = 1.16;
    elevation = 0.085;
    distance = 58;
  } else chase();
  if (seated) mode = 3;
}
const cos = Math.cos(bearing),
  sin = Math.sin(bearing);
const surface = terrain(city, world);
const stick = el("stick"),
  lever = el("power");
let stickPointer;
let horizontal = 0,
  vertical = 0;
function clearStick() {
  horizontal = vertical = 0;
  stick.firstElementChild.style.transform = "";
}
stick.onpointerdown = (e) => {
  if (stickPointer !== undefined) return;
  stickPointer = e.pointerId;
  stick.setPointerCapture(e.pointerId);
  stick.onpointermove(e);
};
stick.onpointermove = (e) => {
  if (e.pointerId !== stickPointer) return;
  const r = stick.getBoundingClientRect();
  const travel =
    (r.width - stick.firstElementChild.getBoundingClientRect().width) / 2;
  horizontal = T.MathUtils.clamp(
    (e.clientX - r.left - r.width / 2) / travel,
    -1,
    1,
  );
  vertical = T.MathUtils.clamp(
    (e.clientY - r.top - r.height / 2) / travel,
    -1,
    1,
  );
  stick.firstElementChild.style.transform =
    "translate(" + horizontal * travel + "px," + vertical * travel + "px)";
};
stick.onlostpointercapture = (e) => {
  if (stickPointer !== e.pointerId) return;
  stickPointer = undefined;
  clearStick();
};
const drags = new Map();
function cancelDeck() {
  el("systemsToggle").setAttribute("aria-expanded", "false");
  for (const { name } of drags.values()) keys.delete(name);
  drags.clear();
  if (stickPointer !== undefined) {
    const pointer = stickPointer;
    stickPointer = undefined;
    if (stick.hasPointerCapture(pointer)) stick.releasePointerCapture(pointer);
  }
  el("deckTip").hidden = true;
  canvas.style.cursor = "";
  clearStick();
}
reset();
if (mobile) {
  let throttlePointer;
  lever.onpointerdown = (event) => {
    if (event.pointerType === "mouse" || throttlePointer !== undefined) return;
    event.preventDefault();
    throttlePointer = event.pointerId;
    lever.setPointerCapture(event.pointerId);
    lever.onpointermove(event);
  };
  lever.onpointermove = (event) => {
    if (throttlePointer !== event.pointerId) return;
    const { bottom, height } = lever.getBoundingClientRect();
    const inset = 12;
    lever.valueAsNumber = Math.round(
      T.MathUtils.clamp(
        (bottom - event.clientY - inset) / (height - 2 * inset),
        0,
        1,
      ) * 100,
    );
    lever.oninput();
  };
  lever.onlostpointercapture = (event) => {
    if (throttlePointer === event.pointerId) throttlePointer = undefined;
  };
}
lever.oninput = () => {
  if (!paused && f.engine && !f.end) {
    f.pushback = false;
    f.thrust = lever.valueAsNumber / 100;
  }
};
const systemsToggle = el("systemsToggle");
systemsToggle.onclick = () => {
  const expanded = systemsToggle.getAttribute("aria-expanded") === "true";
  systemsToggle.setAttribute("aria-expanded", String(!expanded));
};
const switches = [...document.querySelectorAll("[data-key]")];
const gearControl = document.querySelector('[data-key="KeyG"]');
if (mobile) el("systems").insertBefore(gearControl, el("trim"));
for (const btn of switches)
  btn.onclick = () => {
    if (!paused) {
      if (btn.dataset.key === "KeyX" && f.flaps === 3) f.flaps = 0;
      else toggle(f, btn.dataset.key);
    }
  };
for (const [id, key] of [
  ["brake", "Space"],
  ["reverse", "ShiftLeft"],
]) {
  const button = el(id);
  button.onpointerdown = (e) => {
    button.setPointerCapture(e.pointerId);
    keys.add(key);
  };
  button.onlostpointercapture = () => keys.delete(key);
}
el("trim").onclick = () => {
  if (!paused) toggle(f, "KeyN");
};
let audio, mixSound;
let graphicsLost = false;
function graphicsFailure() {
  graphicsLost = true;
  mixSound?.(f, false, inside);
  const retryWithWebGL = () => {
    const url = new URL(location.href);
    url.searchParams.set("renderer", "webgl");
    location.replace(url);
  };
  showFailure(
    "Graphics Interrupted",
    gpu
      ? "Reload to try the WebGL renderer and return to the apron."
      : "Reload the simulator to return to the apron.",
    gpu ? retryWithWebGL : undefined,
  );
}
canvas.addEventListener("webglcontextlost", graphicsFailure);
if (gpu) renderer.onDeviceLost = graphicsFailure;

function sound() {
  if (!audio) {
    audio = new AudioContext();
    mixSound = soundscape(audio);
  }
  audio.resume();
  const enabled = el("sound").getAttribute("aria-pressed") !== "true";
  el("sound").setAttribute("aria-pressed", String(enabled));
  el("waves").setAttribute(
    "d",
    enabled ? "M16 8q4 4 0 8m3-11q7 7 0 14" : "m16 9 6 6m0-6-6 6",
  );
}
el("sound").onclick = sound;
el("launch").onclick = () => {
  if (f.end) {
    reset();
    return;
  }
  if (paused) {
    paused = false;
    return;
  }
  reset(false, true);
};
function seat() {
  if (crashed) return;
  if (mode === 3) chase();
  else {
    if (mode === 4) urban.visible = true;
    mode = 3;
    cockpit?.center();
  }
}
el("cockpit").onclick = seat;
let raised = false;
el("sight").onclick = () => {
  if (mode !== 3) return;
  raised = !raised;
  cockpit?.center();
  el("sight").setAttribute("aria-pressed", raised);
  el("sight").title = raised
    ? "Lower seat (E)"
    : "Raise seat for a clearer view (E)";
  el("sight").querySelector("span").textContent = raised
    ? "Lower seat"
    : "Raise seat";
};
el("recenter").onclick = () => cockpit?.center();
el("assist").onclick = () => {
  if (mode !== 3) return;
  const shown = document.body.classList.toggle("assisted");
  el("assist").setAttribute("aria-pressed", shown);
};
el("cam").onclick = () => {
  if (crashed) return;
  if (mode === 0) chase();
  else if (mode === 1) {
    mode = 2;
    angle = 1.42;
    distance = 70;
    elevation = 0.18;
  } else if (mode === 2) seat();
  else {
    mode = 0;
    angle = -0.93;
    elevation = 0.25;
    distance = 64;
  }
};
el("pause").onclick = () => {
  cancelDeck();
  paused = !paused;
  keys.clear();
};
el("help").onclick = () => {
  keys.clear();
  cancelDeck();
  dialog.showModal();
};
el("close").onclick = () => dialog.close();
for (const [id, approach, lineup] of [
  ["mobileRunway", false, true],
  ["mobileApron", false, false],
  ["mobileApproach", true, false],
]) {
  el(id).onclick = () => {
    dialog.close();
    reset(approach, lineup);
  };
}
const atlas = el("atlas");
const nav = navigation(world, city.roads, plane, camera, flyover);
function chart() {
  keys.clear();
  cancelDeck();
  nav.open();
}
function flyover({ x = 2500, z = -2500 } = {}, inspect = false) {
  reset(false, true);
  Object.assign(f, {
    x: (x + 77) * cos + (z - 53) * sin,
    z: -(x + 77) * sin + (z - 53) * cos,
    h: 465,
    v: 115,
    gear: false,
    gearPosition: 0,
    flaps: 0,
    onGround: false,
    thrust: 0.4,
    power: 0.4,
    yaw: 0.19,
  });
  toggle(f, "KeyN");
  // A named location should be in view as the pilot approaches it.
  // In the inspection camera, keep the exact point under the crosshair.
  if (!inspect && Math.hypot(f.x, f.z) < 16100) {
    f.x -= Math.sin(f.yaw) * 1160;
    f.z += Math.cos(f.yaw) * 1160;
  }
  elevation = 0.56;
  angle = 0.15;
  distance = 84;
  if (inspect) {
    paused = true;
    mode = 4;
    f.h = 160;
    urban.visible = false;
    distance = 290;
    f.surfaceType = "Air";
  }
}
el("chart").onclick = el("mini").onclick = el("route").onclick = chart;
const shortcuts = {
  KeyE: "sight",
  KeyK: "cockpit",
  Home: "recenter",
  KeyI: "assist",
  KeyC: "cam",
  KeyM: "sound",
  KeyP: "pause",
  KeyH: "help",
};
window.addEventListener("keydown", (e) => {
  if (rotateRequired() || graphicsLost) return;
  if (e.code === "KeyV" && e.repeat) return;
  if (atlas.open) {
    if (e.code === "KeyV" && e.target !== el("position")) atlas.close();
    return;
  }
  if (dialog.open) return;
  if (e.code === "KeyV") {
    e.preventDefault();
    chart();
    return;
  }
  if (e.code === "KeyF") {
    flyover();
    return;
  }
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
  if (e.repeat) return;
  if (shortcuts[e.code]) el(shortcuts[e.code]).click();
  else if (e.code === "KeyR") reset();
  else if (e.code === "KeyL") reset(true);
  else if (e.code === "Digit1") reset(false, true);
  else if (e.code === "KeyU") document.body.classList.toggle("clean");
  else if (e.code === "KeyJ") urban.visible = !urban.visible;
  else if (!paused) {
    toggle(f, e.code);
    keys.add(e.code);
    if (!f.v && e.code === "KeyW" && !f.parking && mode !== 3) chase();
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
portrait.addEventListener("change", () => {
  if (!rotateRequired()) return;
  dialog.close();
  atlas.close();
  clearFlightInputs();
});
window.addEventListener("blur", clearFlightInputs);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) clearFlightInputs();
});
function clearFlightInputs() {
  keys.clear();
  cancelDeck();
  if (f.v) paused = true;
  mixSound?.(f, false, inside);
}

function deckTarget(e) {
  return inside && cockpit.pick(camera, e.clientX, e.clientY);
}
function tip(e, message) {
  const box = el("deckTip");
  box.hidden = !message;
  if (!message) return;
  box.textContent = message;
  box.style.left =
    Math.min(innerWidth - box.offsetWidth - 8, e.clientX + 15) + "px";
  box.style.top = Math.max(6, e.clientY - box.offsetHeight - 16) + "px";
}
canvas.onpointerdown = (e) => {
  systemsToggle.setAttribute("aria-expanded", "false");
  canvas.setPointerCapture(e.pointerId);
  const target = deckTarget(e);
  const name = target?.name || "look";
  drags.set(e.pointerId, {
    name,
    x: e.clientX,
    y: e.clientY,
    thrust: f.thrust,
  });
  if (!inside) return;
  if (name === "map") {
    chart();
    return;
  }
  if (name === "look" || paused || f.end) return;
  if (name === "Space" || name === "ShiftLeft" || name === "KeyN")
    keys.add(name);
  if (name === "KeyX" && f.flaps === 3) f.flaps = 0;
  else toggle(f, name);
  tip(e, target.tip);
};
canvas.onpointermove = (e) => {
  if (!canvas.hasPointerCapture(e.pointerId)) {
    if (inside && e.pointerType === "mouse") {
      const target = deckTarget(e);
      canvas.style.cursor = target
        ? ["thrust", "yoke"].includes(target.name)
          ? "grab"
          : "pointer"
        : "";
      tip(e, target?.tip);
    }
    return;
  }
  const drag = drags.get(e.pointerId);
  if (!drag) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (!inside || drag.name === "look") {
    drag.x = e.clientX;
    drag.y = e.clientY;
  }
  if (inside) {
    if (drag.name === "look") {
      cockpit.look(dx, dy);
      tip(e, "");
    } else if (!paused && !f.end) {
      if (drag.name === "yoke") {
        horizontal = T.MathUtils.clamp(dx / 90, -1, 1);
        vertical = T.MathUtils.clamp(dy / 72, -1, 1);
        tip(e, "");
      }
      if (drag.name === "thrust" && f.engine) {
        f.pushback = false;
        f.thrust = T.MathUtils.clamp(drag.thrust - dy / 145, 0, 1);
        tip(e, "Thrust " + Math.round(f.thrust * 100) + "%");
      }
    }
    return;
  }
  if (mode === 4) {
    urban.visible = true;
    chase();
  }
  angle -= dx * 0.006;
  elevation = T.MathUtils.clamp(elevation + dy * 0.006, 0.04, 1.5);
};
canvas.onlostpointercapture = (e) => {
  const drag = drags.get(e.pointerId);
  if (drag?.name === "yoke") clearStick();
  if (drag) keys.delete(drag.name);
  drags.delete(e.pointerId);
  tip(e, "");
};
canvas.onpointerleave = () => {
  el("deckTip").hidden = true;
};
canvas.ondblclick = (e) => {
  if (inside && !deckTarget(e)) cockpit.center();
};
canvas.onwheel = (e) => {
  if (inside) cockpit.zoom(e.deltaY);
  else
    distance = T.MathUtils.clamp(
      distance + e.deltaY * (mode === 4 ? 0.5 : 0.045),
      28,
      mode === 4 ? 720 : 145,
    );
};
const launchLabel = el("launch").querySelector("span");
const touchWarnings = {
  "Parking brake · B to release":
    "Parking Brake Set · Choose Runway 05 or Release Brake in Systems",
  "Pushback · Y to stop": "Pushback · Tap Stop Tug in Systems",
  "Retract spoilers · Q": "Retract spoilers · Open Systems",
  "Flap overspeed · Z to retract":
    "Flap overspeed · Cycle Flaps to 0 in Systems",
  "Lower gear · G": "Approach · Tap Lower Gear",
  "Engines off · T to start": "Engines off · Open Systems",
};
function hud(yaw) {
  const kt = Math.round(Math.abs(f.v) * 1.94384);
  const values = [
    kt,
    Math.round(f.h * 3.28),
    String(((Math.round((yaw * 180) / Math.PI) % 360) + 360) % 360).padStart(
      3,
      "0",
    ),
    Math.round(f.vs * 19.685) * 10,
    Math.round(f.thrust * 100),
  ];
  instruments.forEach((n, i) => (n.textContent = values[i]));
  const hint = f.onGround
    ? f.landed
      ? "Touchdown · " + f.impact.toFixed(1) + " m/s · Space brakes"
      : stand
        ? "Taxi · Follow yellow B line · A / D steer"
        : kt >= 144
          ? "Pull back ↓ briefly, then release"
          : "W for thrust · At 145 kt hold ↓ for 1 second"
    : "Pitch " +
      ((f.pitch * 180) / Math.PI).toFixed(1) +
      "° · Bank " +
      ((f.roll * 180) / Math.PI).toFixed(0) +
      "° · N trim";
  el("hint").textContent =
    f.end ||
    (mode === 4
      ? "Aerial view · Scroll to zoom · P to fly"
      : paused
        ? "Paused"
        : f.warning ||
          (Math.hypot(f.x, f.z) > 15000
            ? "Map edge · Return toward MGQ"
            : hint));
  if (mobile && !paused && !f.end && mode !== 4) {
    el("hint").textContent =
      (touchWarnings[f.warning] ?? f.warning) ||
      (f.onGround
        ? f.landed
          ? "Touchdown · Hold Brake to Slow Down"
          : f.parking
            ? touchWarnings["Parking brake · B to release"]
            : stand
              ? "Taxi · Use the Stick to Steer"
              : kt >= 144
                ? "Pull the Stick Down Briefly, Then Release"
                : "Apply Full Throttle · Rotate at 145 kt"
        : f.gear && f.vs > 1 && f.h > 12
          ? "Climbing · Tap Raise Gear"
          : "Use the Stick to Turn or Pitch · Tap Trim to Level Pitch");
  } else if (inside && !paused && !f.end) {
    const next =
      f.parking && stand
        ? "Choose Runway 05 to line up · B releases the parking brake"
        : f.warning
          ? f.warning
          : f.onGround && !stand && !f.landed
            ? kt >= 144
              ? "Pull down on the yoke or hold ↓ briefly"
              : "Hold W for thrust · At 145 kt pull down on the yoke"
            : !f.onGround && f.gear && f.vs > 1 && f.h > 12
              ? "Climbing · Press G to raise the landing gear"
              : !f.onGround && f.flaps && f.vs > 0 && f.h > 50 && kt > 175
                ? "Press Z to retract flaps"
                : !f.onGround
                  ? "← → bank · ↓ ↑ pitch · N to level pitch"
                  : hint;
    const status =
      f.parking || document.body.classList.contains("assisted")
        ? ""
        : kt + " kt · " + (f.onGround ? "" : values[1] + " ft · ");
    el("hint").textContent = status + next;
  }
  el("info").textContent =
    (gpu ? "WebGPU" : "WebGL") +
    "  /  " +
    (urban.visible ? "3D" : "PHOTO") +
    "  /  " +
    f.surfaceType.toUpperCase() +
    "  /  DAMAGE " +
    Math.round(f.damage) +
    "%";
  el("launch").hidden = !(paused || f.end || (stand && f.parking));
  launchLabel.textContent = f.end
    ? "Restart "
    : paused
      ? "Resume "
      : "Runway 05 ";
  if (lever.valueAsNumber !== values[4]) lever.value = values[4];
  const canCycleGear = f.h > 1 && !paused && !f.end;
  if (mobile) gearControl.disabled = !canCycleGear;
  const gearLabel =
    mobile && !f.onGround
      ? f.gear
        ? f.gearPosition < 1
          ? "Lowering…"
          : "Raise Gear"
        : f.gearPosition > 0
          ? "Raising…"
          : "Lower Gear"
      : f.gear
        ? "Gear down"
        : "Gear up";
  const labels = [
    "Engines " + (f.engine ? "on" : "off"),
    f.pushback ? "Stop tug" : "Pushback",
    f.parking ? "Release brake" : "Park brake",
    gearLabel,
    "Flaps " + f.flaps,
    "Spoilers",
  ];
  const states = [
    f.engine,
    f.pushback,
    f.parking,
    f.gear,
    f.flaps > 0,
    f.spoilers,
  ];
  switches.forEach((btn, i) => {
    const label = btn.querySelector("span");
    if (label.textContent !== labels[i]) label.textContent = labels[i];
    btn.setAttribute("aria-pressed", states[i]);
    if (btn.dataset.active !== String(states[i]))
      btn.dataset.active = states[i];
  });
  el("pause")
    .querySelector("path")
    .setAttribute("d", paused ? "M7 5l11 7-11 7Z" : "M8 5v14m8-14v14");
  nav.update(yaw, f);
  el("damage").hidden = f.damage < 1;
  el("damage").textContent = "Damage " + Math.round(f.damage) + "%";
  el("pause").setAttribute("aria-label", paused ? "Resume" : "Pause");
  el("pause").title = paused ? "Resume (P)" : "Pause (P)";
  el("launch").title = f.end
    ? "Restart (R)"
    : paused
      ? "Resume (P)"
      : "Line up on runway 05 (1)";
  el("hint").dataset.alert = !!(f.end || f.warning);
}
let last = performance.now(),
  lastHud = -1000;
let sampleStart = 0,
  frames = 0,
  slow = 0,
  fast = 0;
const inputs = {
  has(code) {
    if (keys.has(code)) return true;
    const axis = {
      ArrowLeft: -horizontal,
      ArrowRight: horizontal,
      ArrowDown: vertical,
      ArrowUp: -vertical,
    }[code];
    return axis > 0.09 ? axis : 0;
  },
};
let nextFrame = 0;
function loop(now) {
  if (graphicsLost) return;
  requestAnimationFrame(loop);
  if (rotateRequired() || document.hidden) {
    last = sampleStart = now;
    nextFrame = frames = slow = fast = 0;
    return;
  }
  if (mobile) {
    if (now + 1 < nextFrame) return;
    nextFrame = Math.max(nextFrame + 1000 / 30, now);
  }
  // Avoid reacting to a single compile, tab switch or texture upload.
  frames++;
  if (now - sampleStart >= 1500) {
    const fps = (1000 * frames) / (now - sampleStart);
    const measuring =
      !paused && !dialog.open && !atlas.open && !document.hidden;
    slow = measuring && fps < (mobile ? 25 : 43) ? slow + 1 : 0;
    fast = measuring && fps > (mobile ? 28 : 57) ? fast + 1 : 0;
    if (
      (slow >= 2 && scaleFactor > 0.7) ||
      (fast >= 6 && scaleFactor < maxScale)
    ) {
      scaleFactor = Math.max(
        0.7,
        Math.min(maxScale, scaleFactor + (slow ? -0.1 : 0.1)),
      );
      slow = fast = 0;
      resize();
    }
    frames = 0;
    sampleStart = now;
  }
  let dt = Math.min((now - last) / 1000, 0.15);
  const elapsed = dt;
  last = now;
  if (mode === 4 && !paused) {
    chase();
    urban.visible = true;
  }
  const active = !paused && !dialog.open && !atlas.open && !f.end;
  if (active) {
    time += dt;
    while (dt > 0) {
      const step = Math.min(dt, 1 / 90);
      entrySpeed = Math.hypot(f.v, f.vs);
      advance(f, inputs, step, surface);
      if (f.end) break;
      if (Math.hypot(f.x, f.z) > 17500) f.end = "Outside the mapped area";

      dt -= step;
    }
  }
  const yaw = f.yaw + bearing;
  plane.position
    .set(f.x, f.h + jet.groundHeight, f.z)
    .applyQuaternion(runway.quaternion)
    .add(runway.position);
  plane.rotation.set(f.pitch, -yaw, -f.roll, "YXZ");
  jet.update(time, f.gearPosition, f.power, f.flaps, f.spoilers, f.roll);
  if (!crashed && f.end && f.damage >= 100) {
    crashed = true;
    mode = 1;
    distance = 79;
    elevation = 0.27;
    angle = 0.61;
    impact.start(
      plane,
      f,
      entrySpeed,
      el("sound").getAttribute("aria-pressed") === "true" ? audio : null,
    );
  }
  if (crashed && !paused && !dialog.open && !atlas.open) {
    impactAge += elapsed;
    impact.update(elapsed);
  }
  if (inside !== (mode === 3)) {
    inside = mode === 3;
    cancelDeck();
    document.body.classList.toggle("inside", inside);
    el("cockpit").setAttribute("aria-pressed", inside);
    el("cockpit").querySelector("span").textContent = inside
      ? "Outside"
      : "Cockpit";
    el("cockpit").setAttribute(
      "aria-label",
      inside ? "Outside view" : "Cockpit",
    );
    el("cockpit").title = inside ? "Outside view (K)" : "Pilot seat (K)";
    if (inside && !cockpit) {
      cockpit = createCockpit(el("map"));
      scene.add(cockpit.root);
    }
    cockpit.root.visible = inside;
    if (!inside) {
      camera.near = 0.5;
      resize();
    }
    lastHud = -1000;
  }
  plane.visible = mode !== 3 && !crashed;
  if (mode === 4) {
    plane.visible = false;
    camera.position.set(plane.position.x, distance, plane.position.z);
    camera.rotation.set(-Math.PI / 2, 0, 0);
  } else if (mode === 3) {
    cockpit.update(
      camera,
      plane,
      f,
      inputs,
      yaw,
      nav.bearing,
      time,
      elapsed,
      active,
      raised,
    );
  } else {
    camera.position
      .setFromSphericalCoords(distance, Math.PI / 2 - elevation, angle - yaw)
      .add(plane.position);
    camera.lookAt(
      plane.position.x,
      plane.position.y + (crashed ? 6 : 1.1),
      plane.position.z,
    );
  }
  city(
    plane.position.x,
    plane.position.z,
    Math.sin(yaw) * f.v,
    -Math.cos(yaw) * f.v,
    f.h,
    time,
  );
  const speed = mode === 4 ? 0 : f.v;
  world.update(
    camera,
    plane,
    time + impactAge,
    Math.sin(yaw) * speed,
    -Math.cos(yaw) * speed,
    mode === 4,
  );
  mixSound?.(
    f,
    active && el("sound").getAttribute("aria-pressed") === "true",
    inside,
  );
  if (now - lastHud > 80) {
    hud(yaw);
    lastHud = now;
  }
  if (crashed && impactAge < 0.7) {
    const shake = (0.7 - impactAge) ** 2;
    camera.position.x += Math.sin(impactAge * 110) * shake;
    camera.position.y += Math.sin(impactAge * 86) * shake;
  }
  try {
    renderer.render(scene, camera);
  } catch (error) {
    console.error("Simulator render failed", error);
    graphicsFailure();
  }
}
requestAnimationFrame(loop);
