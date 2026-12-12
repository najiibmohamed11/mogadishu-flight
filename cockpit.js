import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { gauges, instrumentTexture } from "./instruments.js";

const { clamp, lerp } = T.MathUtils;
const rad = Math.PI / 180;
const steel = 0x8d989f,
  black = 0x12161b,
  rubber = 0x212329,
  grey = 0x475460,
  trim = 0x687582,
  cream = 0xe8dec8;
const v = (...args) => new T.Vector3(...args);
const up = v(0, 1, 0);
const screen = (map) => new T.MeshBasicMaterial({ map, fog: false });
function label(str, fg = "#e3e7df", bg = "#172027", size = 28) {
  return screen(
    instrumentTexture(384, 80, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 384, 80);
      c.fillStyle = fg;
      c.font = "bold " + size + "px Arial";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(str, 192, 41, 364);
    }),
  );
}

// Cabin coordinates are relative to the captain's eyes, forward along -Z.
// The instrument panel and all interaction surfaces move with the aircraft.
export function createCockpit(minimap) {
  const root = new T.Group(),
    shell = new T.Group();
  root.add(shell);
  const materials = new Map();
  function material(m) {
    if (m.isMaterial) return m;
    if (!materials.has(m))
      materials.set(
        m,
        new T.MeshStandardMaterial({
          color: m,
          metalness: m === steel ? 0.65 : 0.11,
          roughness: m === steel ? 0.32 : 0.68,
        }),
      );
    return materials.get(m);
  }
  function mesh(g, m, x, y, z, parent = shell) {
    const o = new T.Mesh(g, material(m));
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  const box = (x, y, z, w, h, d, m, r = 0, parent) =>
    mesh(
      r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
      m,
      x,
      y,
      z,
      parent,
    );
  function face(x, y, z, w, h, m, parent) {
    return mesh(new T.PlaneGeometry(w, h), m, x, y, z, parent);
  }
  function strut(a, b, r, m, parent) {
    const start = v(...a),
      end = v(...b),
      dir = end.clone().sub(start);
    const o = mesh(
      new T.CylinderGeometry(r, r, dir.length(), 12),
      m,
      ...start.lerp(end, 0.5).toArray(),
      parent,
    );
    o.quaternion.setFromUnitVectors(up, dir.normalize());
    return o;
  }
  function knob(x, y, z, r, d, m, parent) {
    const o = mesh(new T.CylinderGeometry(r, r, d, 24), m, x, y, z, parent);
    o.rotation.x = Math.PI / 2;
    return o;
  }
  function bolt(x, y, z, r = 0.0045, parent) {
    knob(x, y, z, r, 0.003, steel, parent);
    box(x, y, z + 0.0018, r * 1.45, 0.001, 0.001, black, 0, parent).rotation.z =
      (x + y) * 84;
  }
  function tube(points, r, m, parent) {
    const curve = new T.CatmullRomCurve3(points.map((p) => v(...p)));
    return mesh(
      new T.TubeGeometry(curve, points.length * 6, r, 12, false),
      m,
      0,
      0,
      0,
      parent,
    );
  }
  function quad(points, m) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(points.flat(), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    const mat = material(m).clone();
    mat.side = T.DoubleSide;
    mat.map = null;
    mat.bumpMap = null;
    mesh(g, mat, 0, 0, 0);
  }
  // Powder-coated paint catches diffuse light at the window posts and around the panel.
  const grain = instrumentTexture(256, 256, (c) => {
    const img = c.createImageData(256, 256);
    let seed = 17;
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const n = 217 + (38 * seed) / 2147483647;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = n;
      img.data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  });
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.repeat.set(3, 2);
  for (const color of [grey, rubber, trim, black]) {
    material(color).map = grain;
    material(color).bumpMap = grain;
    material(color).bumpScale = 0.005;
  }
  const hits = [],
    ray = new T.Raycaster();
  function hit(name, x, y, z, w, h, d, tip, parent = root) {
    const shape = mesh(new T.BoxGeometry(w, h, d), black, x, y, z, parent);
    shape.visible = false;
    shape.userData = { name, tip };
    hits.push(shape);
  }

  // Windshield surround, laminated seals, lower window rails and side consoles.
  const panes = [
    [
      [-0.83, -0.19, 0.52],
      [-0.8, 0.36, 0.46],
    ],
    [
      [-0.81, -0.18, -0.33],
      [-0.77, 0.33, -0.275],
    ],
    [
      [-0.59, -0.175, -0.98],
      [-0.49, 0.305, -0.72],
    ],
    [
      [0.55, -0.165, -1.19],
      [0.55, 0.347, -0.87],
    ],
    [
      [1.69, -0.175, -0.98],
      [1.59, 0.305, -0.72],
    ],
    [
      [1.91, -0.18, -0.33],
      [1.87, 0.33, -0.275],
    ],
    [
      [1.93, -0.19, 0.52],
      [1.9, 0.36, 0.46],
    ],
  ];
  for (const [i, [a, b]] of panes.entries()) {
    const radius = i === 3 ? 0.038 : 0.045;
    strut(a, b, radius + 0.013, black);
    strut(a, b, radius, trim).position.z += 0.024;
    strut(a, b, radius * 0.58, grey).position.z += 0.047;
    for (let j = 1; j < 7; j++) {
      const p = v(...a).lerp(v(...b), j / 7);
      bolt(p.x, p.y, p.z + radius + 0.035);
    }
    if (i === 0) continue;
    const [prev, top] = panes[i - 1];
    strut(prev, a, 0.041, rubber);
    strut(top, b, 0.046, rubber);
    strut(top, b, 0.034, trim).position.y += 0.033;
    const lower = (p) => [p[0], -1.45, p[2]];
    quad([prev, a, lower(a), lower(prev)], grey);
    const upper = (p) => [p[0], 0.65, p[2] + 0.1];
    quad([top, b, upper(b), upper(top)], grey);
    quad(
      [prev, a, b, top],
      new T.MeshBasicMaterial({
        color: 0x6ca5c1,
        transparent: true,
        opacity: 0.045,
        depthWrite: false,
      }),
    );
  }
  box(0.55, 0.56, -0.19, 2.9, 0.21, 2.4, grey);
  box(0.55, -1.18, -0.3, 2.75, 0.18, 2, black);
  for (const s of [-1, 1]) {
    const x = 0.55 + s * 0.55;
    // Windscreen wiper blades parked below the pilot's line of sight.
    const base = x + s * 0.4;
    strut(
      [base, -0.138, -0.931],
      [x - s * 0.075, -0.092, -1.023],
      0.008,
      black,
    );
    strut([base, -0.128, -0.93], [x - s * 0.073, -0.085, -1.016], 0.004, grey);
    strut(
      [x + s * 0.195, -0.123, -0.957],
      [x - s * 0.34, -0.096, -1.081],
      0.009,
      rubber,
    );
    knob(base, -0.134, -0.935, 0.024, 0.017, black);
    strut(
      [x - s * 0.075, -0.092, -1.023],
      [x - s * 0.075, -0.111, -1.022],
      0.014,
      rubber,
    );
    box(0.55 + s * 1.26, -0.39, -0.26, 0.17, 0.4, 0.94, grey, 0.04);
    box(0.55 + s * 1.26, -0.192, -0.24, 0.136, 0.026, 0.72, black, 0.009);
    for (let j = 0; j < 10; j++)
      box(
        0.55 + s * 1.26,
        -0.173,
        -0.55 + j * 0.052,
        0.08,
        0.02,
        0.017,
        j % 3 ? steel : cream,
        0.004,
      );
    strut([x - 0.32, 0.29, -0.67], [x + 0.32, 0.29, -0.67], 0.009, steel);
    box(x, 0.34, -0.658, 0.53, 0.094, 0.02, 0x262e31, 0.009).rotation.x = -0.36;
    box(x, 0.289, -0.643, 0.073, 0.014, 0.015, black, 0.004);
  }
  // Roof switches and breaker rows, visible when looking up.
  box(0.55, 0.389, -0.37, 0.83, 0.098, 0.9, black, 0.012);
  for (let k = 0; k < 5; k++) {
    const x = 0.23 + k * 0.16;
    box(x, 0.339, -0.37, 0.156, 0.021, 0.864, grey, 0.008);
    for (let i = 0; i < 8; i++) {
      const z = -0.735 + i * 0.106;
      box(x, 0.324, z, 0.14, 0.006, 0.075, 0x303a42);
      for (const s of [-1, 1]) {
        strut(
          [x + s * 0.032, 0.326, z],
          [x + s * 0.032, 0.31, z],
          0.014,
          steel,
        );
        strut(
          [x + s * 0.032, 0.31, z],
          [x + s * 0.032, 0.285, z + (i % 2 ? 0.012 : -0.012)],
          0.005,
          cream,
        );
        box(
          x + s * 0.032,
          0.318,
          z - 0.029,
          0.037,
          0.004,
          0.006,
          i % 3 === 0 ? cream : steel,
        );
      }
    }
  }
  // Main fascia, padded glare shield, raised instrument frames.
  box(0.55, -0.664, -0.958, 2.48, 0.892, 0.222, grey, 0.026);
  box(0.55, -0.2, -0.898, 2.48, 0.098, 0.235, 0x2a3036, 0.015);
  box(0.55, -0.15, -0.908, 2.51, 0.043, 0.309, rubber, 0.018);
  box(0.55, -0.138, -0.758, 2.493, 0.022, 0.026, black, 0.008);
  box(0.55, -0.245, -0.85, 2.445, 0.012, 0.072, black, 0.004);
  const cluster = gauges();
  function sheet(x, width, u0, u1) {
    const o = face(x, -0.48, -0.84, width, 0.456, screen(cluster.map));
    const uv = o.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, lerp(u0, u1, uv.getX(i)));
  }
  sheet(0.25, 1.1, 0, 1);
  sheet(1.1, 0.6, 0, 600 / 1100);
  for (const x of [0, 1.1]) {
    for (let row = 0; row < 2; row++)
      for (let col = -1; col <= 1; col++) {
        const cx = x + col * 0.194,
          cy = -0.355 - row * 0.193;
        mesh(new T.TorusGeometry(0.084, 0.003, 8, 64), rubber, cx, cy, -0.836);
        knob(cx + 0.071, cy - 0.065, -0.823, 0.011, 0.028, black);
        knob(cx + 0.071, cy - 0.065, -0.808, 0.008, 0.003, steel);
      }
    for (const a of [-0.302, 0.302])
      box(x + a, -0.475, -0.831, 0.006, 0.455, 0.019, black);
    const side = x + (x ? 1 : -1) * 0.456;
    box(side, -0.438, -0.82, 0.291, 0.317, 0.075, black, 0.012);
    for (let j = -2; j <= 2; j++) {
      box(side + 0.049 * j, -0.568, -0.777, 0.033, 0.018, 0.014, grey, 0.003);
      bolt(side + 0.049 * j, -0.567, -0.767, 0.003);
    }
    for (const s of [-1, 1]) bolt(side + s * 0.13, -0.299, -0.78);
    face(
      side,
      -0.306,
      -0.777,
      0.19,
      0.027,
      label("NAV   /   MGQ", "#ccd7d8", "#101419", 37),
    );
    for (const s of [-1, 1]) {
      knob(side + s * 0.085, -0.652, -0.799, 0.033, 0.086, black);
      knob(side + s * 0.085, -0.652, -0.753, 0.028, 0.011, trim);
      box(side + s * 0.085, -0.637, -0.745, 0.004, 0.018, 0.003, cream);
    }
  }
  for (let col = 0; col < 4; col++)
    for (let row = 0; row < 4; row++)
      mesh(
        new T.TorusGeometry(0.049, 0.002, 6, 40),
        rubber,
        0.368 + col * 0.123,
        -0.313 - row * 0.112,
        -0.836,
      );
  const chartTexture = new T.CanvasTexture(minimap);
  chartTexture.colorSpace = T.SRGBColorSpace;
  chartTexture.generateMipmaps = false;
  chartTexture.minFilter = T.LinearFilter;
  const navScreen = screen(chartTexture);
  for (const x of [-0.456, 1.556])
    face(x, -0.436, -0.776, 0.267, 0.203, navScreen);
  hit(
    "map",
    -0.456,
    -0.438,
    -0.777,
    0.28,
    0.32,
    0.024,
    "Open navigation map  ·  V",
  );
  // Switch caps use an atlas of live status lamps.
  const controls = [
    ["KeyT", "ENGINES", "Start or stop engines · T"],
    ["KeyY", "TUG", "Toggle pushback · Y"],
    ["KeyB", "PARK", "Set or release parking brake · B"],
    ["Space", "BRAKE", "Hold to brake · Space"],
    ["KeyG", "GEAR", "Raise or lower landing gear · G"],
    ["KeyX", "FLAPS", "Cycle flaps · X / Z"],
    ["KeyQ", "SPOILER", "Toggle spoilers · Q"],
    ["KeyN", "TRIM", "Level pitch trim · N"],
    ["ShiftLeft", "REV", "Hold reverse thrust on ground · Shift"],
  ];
  const status = instrumentTexture(1800, 120),
    ctx = status.image.getContext("2d");
  const capMat = screen(status);
  let state = "";
  controls.forEach(([code, name, tip], i) => {
    const x = -0.48 + 0.12 * i;
    box(x, -0.208, -0.766, 0.111, 0.064, 0.028, black, 0.007);
    const cap = face(x, -0.207, -0.75, 0.101, 0.054, capMat);
    const uv = cap.geometry.attributes.uv;
    for (let k = 0; k < uv.count; k++)
      uv.setX(k, (i + uv.getX(k)) / controls.length);
    hit(code, x, -0.208, -0.75, 0.117, 0.072, 0.023, tip);
  });
  for (const x of [
    -0.595, 0.612, 0.695, 0.778, 0.861, 0.944, 1.027, 1.11, 1.193, 1.276, 1.359,
    1.442, 1.525, 1.608,
  ]) {
    knob(x, -0.209, -0.765, 0.031, 0.03, black);
    knob(x, -0.209, -0.737, 0.023, 0.03, steel);
    box(x, -0.198, -0.718, 0.004, 0.02, 0.006, cream);
  }
  function lamps(f, held) {
    const values = [
      f.engine ? "ON" : "OFF",
      f.pushback ? "PUSH" : "OFF",
      f.parking ? "SET" : "OFF",
      f.braking ? "ON" : "OFF",
      f.gearPosition === 1 ? "DOWN" : f.gearPosition === 0 ? "UP" : "MOVE",
      f.flaps || "UP",
      f.spoilers ? "ARM" : "OFF",
      held("KeyN") ? "SET" : "NORM",
      f.reverse ? "ON" : "OFF",
    ];
    const key = values.join("/");
    if (key === state) return;
    state = key;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    controls.forEach(([, name], i) => {
      const x = 100 + 200 * i;
      const active = !["OFF", "UP", "NORM"].includes(values[i]);
      const g = ctx.createLinearGradient(x, 0, x, 120);
      g.addColorStop(0, "#394049");
      g.addColorStop(1, "#131a1e");
      ctx.fillStyle = g;
      ctx.fillRect(x - 100, 0, 200, 120);
      ctx.fillStyle = "#ececdd";
      ctx.font = "bold 39px Arial";
      ctx.fillText(name, x, 34, 182);
      ctx.fillStyle = "#090e11";
      ctx.fillRect(x - 82, 61, 164, 51);
      ctx.fillStyle = active
        ? [2, 3, 6, 8].includes(i) || values[i] === "MOVE"
          ? "#ffb855"
          : "#83fac4"
        : "#a4aeb2";
      ctx.font = "bold 39px monospace";
      ctx.fillText(values[i], x, 87);
    });
    status.needsUpdate = true;
  }
  // Twin U-shaped control wheels on sliding columns.
  const wheels = [];
  for (const x of [0, 1.1]) {
    const group = new T.Group();
    root.add(group);
    wheels.push(group);
    group.position.set(x, -0.46, -0.533);
    strut([x, -1.05, -0.582], [x, -0.46, -0.566], 0.043, grey);
    strut([x, -0.46, -0.605], [x, -0.46, -0.569], 0.027, steel);
    knob(0, -0.013, -0.028, 0.042, 0.063, black, group);
    box(0, 0, 0.004, 0.165, 0.107, 0.059, rubber, 0.018, group);
    box(0, 0.003, 0.034, 0.136, 0.086, 0.012, 0x0b0e10, 0.008, group);
    face(
      0,
      0.006,
      0.041,
      0.114,
      0.058,
      screen(
        instrumentTexture(480, 230, (c) => {
          c.fillStyle = "#11171a";
          c.fillRect(0, 0, 480, 230);
          c.fillStyle = "#338ace";
          c.fillRect(184, 9, 112, 76);
          c.textAlign = "center";
          c.fillStyle = "white";
          c.font = "68px Arial";
          c.fillText("★", 240, 70);
          c.fillStyle = "#eee8d6";
          c.font = "bold 44px Arial";
          c.fillText("SOMALI AIRLINES", 240, 142);
          c.font = "bold 38px monospace";
          c.fillStyle = "#b5c1c8";
          c.fillText("6O-SBS", 240, 198);
        }),
      ),
      group,
    );
    for (const s of [-1, 1]) {
      bolt(0.061 * s, 0.032, 0.042, 0.003, group);
      bolt(0.061 * s, -0.031, 0.042, 0.003, group);
      tube(
        [
          [s * 0.052, 0, 0],
          [s * 0.103, -0.022, 0],
          [s * 0.162, -0.031, 0.004],
          [s * 0.184, -0.011, 0.008],
          [s * 0.18, 0.082, 0.024],
        ],
        0.019,
        black,
        group,
      );
      tube(
        [
          [s * 0.181, 0.005, 0.013],
          [s * 0.182, 0.051, 0.018],
          [s * 0.17, 0.092, 0.022],
        ],
        0.023,
        rubber,
        group,
      );
      for (let j = 0; j < 4; j++)
        strut(
          [s * 0.18, 0.007 + j * 0.017, 0.012 + j * 0.003],
          [s * 0.18, 0.011 + j * 0.017, 0.012 + j * 0.003],
          0.024,
          black,
          group,
        );
      box(s * 0.169, 0.093, 0.022, 0.058, 0.047, 0.048, black, 0.012, group);
      box(
        s * 0.16,
        0.095,
        0.05,
        0.022,
        0.02,
        0.011,
        s < 0 ? 0xb83226 : steel,
        0.004,
        group,
      );
      box(s * 0.178, 0.12, 0.023, 0.017, 0.013, 0.024, steel, 0.004, group);
    }
    if (x === 0)
      hit(
        "yoke",
        0,
        0.028,
        0,
        0.425,
        0.193,
        0.097,
        "Drag to steer or bank · Pull down to lift the nose",
        group,
      );
  }
  // Throttle quadrant. All four levers drive the same aggregate thrust input.
  box(0.49, -0.824, -0.48, 0.444, 0.47, 0.7, 0x30383e, 0.03);
  const handles = new T.Group();
  root.add(handles);
  handles.position.set(0.49, -0.645, -0.617);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.059;
    box(0.49 + x, -0.588, -0.527, 0.05, 0.03, 0.46, black, 0.01);
    for (const s of [-1, 1])
      box(0.49 + x + s * 0.019, -0.574, -0.527, 0.006, 0.013, 0.46, steel);
    strut([x, 0, 0], [x, 0.231, 0], 0.009, steel, handles);
    box(x, 0.178, 0.012, 0.02, 0.072, 0.016, grey, 0.004, handles);
    box(x, 0.207, 0.032, 0.039, 0.021, 0.064, black, 0.008, handles);
    strut([x - 0.026, 0.231, 0], [x + 0.026, 0.231, 0], 0.03, cream, handles);
    face(
      x,
      0.246,
      0.029,
      0.031,
      0.031,
      screen(
        instrumentTexture(96, 96, (c) => {
          c.fillStyle = "#ded5bc";
          c.fillRect(0, 0, 96, 96);
          c.fillStyle = "#141818";
          c.textAlign = "center";
          c.font = "bold 80px Arial";
          c.fillText(i + 1, 48, 78);
        }),
      ),
      handles,
    ).rotation.x = -0.52;
  }
  hit(
    "thrust",
    0,
    0.208,
    0.015,
    0.266,
    0.137,
    0.111,
    "Drag up for more thrust · W / S",
    handles,
  );
  const flapArm = new T.Group(),
    spoilerArm = new T.Group();
  root.add(flapArm, spoilerArm);
  for (const s of [-1, 1]) {
    const x = 0.49 + s * 0.167;
    const arm = s > 0 ? flapArm : spoilerArm;
    arm.position.set(x, -0.596, -0.628);
    strut([0, 0, 0], [0, 0.127, 0], 0.009, steel, arm);
    box(0, 0.126, 0, 0.066, 0.036, 0.041, s > 0 ? cream : black, 0.008, arm);
    hit(
      s === 1 ? "KeyX" : "KeyQ",
      0,
      0.115,
      0,
      0.072,
      0.11,
      0.05,
      s === 1 ? "Cycle flaps · X" : "Toggle spoilers · Q",
      arm,
    );
    for (let j = 0; j < 9; j++)
      box(x, -0.584, -0.715 + j * 0.032, 0.044, 0.006, 0.004, cream);
  }
  // Pedestal trim and fasteners, flap detents and radio heads.
  for (const side of [-1, 1]) {
    const x = 0.49 + side * 0.204;
    for (const z of [-0.735, -0.53, -0.34, -0.205])
      strut([x, -0.598, z], [x, -0.586, z], 0.005, steel);
    box(x, -0.591, -0.48, 0.006, 0.009, 0.46, black);
    const plate = face(
      0.49 + side * 0.16,
      -0.58,
      -0.376,
      0.067,
      0.028,
      label(side > 0 ? "FLAPS" : "SPEED BRK", "#f9efd5", "#20252c", 48),
    );
    plate.rotation.x = -Math.PI / 2;
    for (let j = 0; j < 3; j++) {
      const xx = 0.49 + side * 0.093,
        zz = -0.3 + 0.054 * j;
      box(xx, -0.572, zz, 0.167, 0.028, 0.052, black, 0.004);
      const dial = face(
        xx,
        -0.556,
        zz,
        0.104,
        0.034,
        label(["118.20", "110.50", "050"][j], "#ffbe69", "#110e0c", 64),
      );
      dial.rotation.x = -Math.PI / 2;
      for (const k of [-1, 1])
        strut(
          [xx + 0.068 * k, -0.561, zz],
          [xx + 0.068 * k, -0.54, zz],
          0.011,
          steel,
        );
    }
  }
  // Recessed rudder pedals and padded right seat in the peripheral view.
  for (const x of [0, 1.1])
    for (const s of [-1, 1]) {
      const foot = x + s * 0.137;
      box(foot, -0.928, -0.712, 0.15, 0.2, 0.038, black, 0.009).rotation.x =
        -0.34;
      for (let j = 0; j < 8; j++)
        box(
          foot,
          -1 + j * 0.022,
          -0.665 - j * 0.007,
          0.138,
          0.008,
          0.014,
          trim,
        );
      box(foot, -1.015, -0.611, 0.15, 0.02, 0.117, grey, 0.007);
    }
  box(1.1, -0.962, 0.02, 0.49, 0.45, 0.46, black, 0.04);
  box(1.1, -0.69, 0.005, 0.548, 0.168, 0.566, 0x50606b, 0.055);
  box(1.1, -0.235, 0.232, 0.525, 0.9, 0.168, 0x425363, 0.072).rotation.x =
    0.103;
  box(1.1, 0.146, 0.225, 0.375, 0.202, 0.145, 0x9c9990, 0.052);
  for (const s of [-1, 1])
    box(1.1 + s * 0.292, -0.446, -0.02, 0.076, 0.092, 0.365, rubber, 0.026);
  for (const s of [-1, 1]) {
    strut(
      [1.1 + s * 0.292, -0.76, 0.092],
      [1.1 + s * 0.292, -0.45, 0.092],
      0.027,
      grey,
    );
    box(1.1 + s * 0.21, -1.085, -0.124, 0.036, 0.03, 1.088, steel);
  }
  // Bake rigid detail into shared draw calls. Interactive hit shapes remain separate.
  function batch(group) {
    const batches = new Map();
    for (const o of group.children) {
      if (!o.visible || !o.isMesh) continue;
      const m = o.material;
      if (!batches.has(m)) batches.set(m, []);
      batches.get(m).push(o);
    }
    for (const [m, objects] of batches) {
      if (objects.length < 2) continue;
      const parts = objects.map((o) => {
        o.updateMatrix();
        o.removeFromParent();
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
        g.deleteAttribute("uv1");
        if (!m.map) g.deleteAttribute("uv");
        return g.applyMatrix4(o.matrix);
      });
      mesh(mergeGeometries(parts), m, 0, 0, 0, group);
      for (const g of parts) g.dispose();
    }
  }
  [shell, ...wheels, handles].forEach(batch);
  let seat = 0,
    lookX = 0,
    lookY = 0,
    zoom = 1,
    sway = 0,
    bank = 0,
    lastUpdate = -1,
    previousV = 0;
  function center() {
    lookX = lookY = 0;
    zoom = 1;
    lastUpdate = -1;
    sway = bank = 0;
    previousV = null;
  }
  function look(dx, dy) {
    lookX = clamp(lookX + dx * 0.003, -1.26, 1.28);
    lookY = clamp(lookY + dy * 0.003, -0.75, 1.03);
  }
  function pick(camera, x, y) {
    ray.setFromCamera(
      { x: (2 * x) / innerWidth - 1, y: 1 - (2 * y) / innerHeight },
      camera,
    );
    return ray.intersectObjects(hits, false)[0]?.object.userData;
  }
  function update(camera, plane, f, inputs, yaw, nav, t, dt, active, raised) {
    root.position
      .set(-0.55, 0.86, -19.84)
      .applyQuaternion(plane.quaternion)
      .add(plane.position);
    root.quaternion.copy(plane.quaternion);
    const axis =
      Number(inputs.has("ArrowRight")) - Number(inputs.has("ArrowLeft"));
    const steer = f.onGround ? f.steering : axis;
    const damp = active ? 1 - Math.exp(-dt * 9) : 0;
    bank = lerp(bank, steer, damp);
    const acceleration =
      previousV == null
        ? 0
        : clamp((f.v - previousV) / Math.max(0.01, dt), -6, 4);
    previousV = f.v;
    sway = lerp(sway, acceleration * 0.003, damp);
    for (const wheel of wheels) {
      wheel.rotation.z = -bank * 0.98;
      wheel.position.z = -0.533 + f.elevator * 0.037;
    }
    handles.rotation.x = 0.24 - f.thrust * 0.83;
    seat = lerp(seat, raised ? 1 : 0, 1 - Math.exp(-dt * 8));
    flapArm.rotation.x = lerp(flapArm.rotation.x, -0.68 + f.flaps * 0.38, damp);
    spoilerArm.rotation.x = lerp(
      spoilerArm.rotation.x,
      f.spoilers ? 0.45 : -0.53,
      damp,
    );
    const vibration =
      0.00032 * f.power +
      (f.onGround ? Math.min(0.002, Math.abs(f.v) * 0.000028) : 0);
    const tremor = vibration * (Math.sin(t * 53) + 0.48 * Math.sin(t * 101));
    camera.position
      .set(-bank * 0.008, tremor + seat * 0.149, sway - seat * 0.097)
      .applyQuaternion(root.quaternion)
      .add(root.position);
    camera.quaternion.copy(root.quaternion);
    camera.rotateY(lookX);
    camera.rotateX(-0.215 - 0.09 * seat + lookY + tremor * 0.4);
    const fov =
      clamp((2 * Math.atan(1.105 / camera.aspect)) / rad, 64, 79) / zoom;
    if (camera.fov !== fov || camera.near !== 0.036) {
      camera.near = 0.036;
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    if (t < lastUpdate || t - lastUpdate > 1 / 24 || lastUpdate === -1) {
      cluster.update(f, yaw, nav);
      lastUpdate = t;
      chartTexture.needsUpdate = true;
    }
    lamps(f, (code) => inputs.has(code));
  }
  return {
    root,
    pick,
    update,
    look,
    center,
    zoom(delta) {
      zoom = clamp(zoom * Math.exp(-delta * 0.0013), 0.87, 1.88);
    },
  };
}
