import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Local +X is forward. All materials are baked into one coloured mesh per
// distance band so a whole street can be drawn with one instanced call.
export function vehicleGeometry() {
  const red = 0xd32016,
    darkRed = 0xae1517,
    cloth = 0x35343a,
    rubber = 0x151619,
    steel = 0xb9b8b2,
    glass = 0x395565,
    light = 0xffefbc,
    amber = 0xff9a19;
  const parts = [];
  function add(g, color, x, y, z, tilt = 0) {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute("uv");
    if (tilt) g.rotateZ(tilt);
    g.translate(x, y, z);
    const count = g.attributes.position.count;
    const colors = new Float32Array(count * 3),
      c = new T.Color(color);
    for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(g);
  }
  function finish() {
    const mesh = mergeGeometries(parts);
    parts.length = 0;
    return mesh;
  }
  function box(m, x, y, z, l, h, w, r = 0, a = 0) {
    add(
      r ? new RoundedBoxGeometry(l, h, w, 1, r) : new T.BoxGeometry(l, h, w),
      m,
      x,
      y,
      z,
      a,
    );
  }
  function oval(m, x, y, z, l, h, w) {
    add(new T.SphereGeometry(1, 10, 7).scale(l, h, w), m, x, y, z);
  }
  function rod(m, r, a, b) {
    const u = new T.Vector3(...a),
      v = new T.Vector3(...b),
      vec = v.clone().sub(u);
    const g = new T.CylinderGeometry(r, r, vec.length(), 7);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        vec.normalize(),
      ),
    );
    add(g, m, ...u.lerp(v, 0.5).toArray());
  }
  function wheel(x, z) {
    const axis = (r, w, m) =>
      add(
        new T.CylinderGeometry(r, r, w, 16).rotateX(Math.PI / 2),
        m,
        x,
        0.253,
        z,
      );
    axis(0.25, 0.145, rubber);
    axis(0.163, 0.153, steel);
    axis(0.128, 0.159, 0x444345);
    axis(0.082, 0.177, steel);
  }
  // Side openings, raised passenger bench, folded canvas and rear engine cover.
  box(rubber, -0.19, 0.249, 0, 2.13, 0.08, 1.09);
  box(red, -0.22, 0.317, 0, 2.27, 0.117, 1.314, 0.049);
  box(0x33282b, -0.23, 0.375, 0, 2.18, 0.031, 1.23);
  for (let i = 0; i < 21; i++)
    box(0x554546, -1.2 + i * 0.094, 0.393, 0, 0.015, 0.007, 1.217);
  box(steel, -0.185, 0.299, 0, 2.039, 0.022, 1.338);
  box(red, -0.978, 0.625, 0, 0.82, 0.713, 1.335, 0.097);
  box(red, -0.88, 0.759, 0, 0.94, 0.46, 1.338, 0.063);
  box(cloth, -0.925, 1.324, 0, 0.862, 0.794, 1.31, 0.082);
  box(cloth, -0.232, 1.709, 0, 2.273, 0.188, 1.41, 0.087);
  box(0x36353a, -0.265, 1.781, 0, 2.05, 0.073, 1.28, 0.035);
  box(rubber, -1.366, 1.341, 0, 0.034, 0.404, 0.882, 0.016);
  box(glass, -1.385, 1.339, 0, 0.018, 0.336, 0.799);
  box(darkRed, -1.402, 0.623, 0, 0.037, 0.502, 0.785, 0.016);
  for (let i = 0; i < 6; i++)
    box(0x4c1b1a, -1.428, 0.49 + i * 0.055, 0, 0.017, 0.023, 0.664);
  box(steel, -1.428, 0.305, 0, 0.079, 0.049, 1.272, 0.02);
  box(light, -1.452, 0.438, 0.49, 0.013, 0.117, 0.249);
  for (let j = 0; j < 5; j++)
    box(rubber, -1.46, 0.438, 0.404 + j * 0.043, 0.005, 0.062, 0.017);
  box(rubber, -0.574, 0.607, 0, 0.49, 0.146, 1.17, 0.054);
  box(0xb6875a, -0.567, 0.682, 0, 0.467, 0.061, 1.144, 0.029);
  box(red, 0.009, 0.557, 0, 0.114, 0.427, 1.29, 0.024);
  box(rubber, 0.222, 0.628, 0, 0.421, 0.12, 0.577, 0.05);
  box(rubber, 0.041, 0.838, 0, 0.092, 0.375, 0.553, 0.034);
  for (const s of [-1, 1]) {
    wheel(-0.931, 0.618 * s);
    box(rubber, -1.217, 0.209, s * 0.611, 0.031, 0.247, 0.161);
    box(steel, -1.087, 0.847, s * 0.676, 0.142, 0.037, 0.021);
    box(darkRed, -0.916, 0.824, s * 0.668, 0.711, 0.018, 0.012);
    rod(0x5d5654, 0.011, [-1.27, 1.639, s * 0.651], [-0.644, 0.991, s * 0.664]);
    box(rubber, 0.008, 0.754, s * 0.631, 0.048, 0.042, 0.049);
    box(rubber, 1.169, 0.866, s * 0.41, 0.195, 0.281, 0.413, 0.063);
    rod(steel, 0.013, [0.755, 0.331, s * 0.64], [0.86, 0.43, s * 0.61]);
    box(darkRed, -0.93, 0.538, s * 0.668, 0.684, 0.076, 0.095, 0.034);
    box(red, -0.922, 0.582, s * 0.668, 0.677, 0.044, 0.104, 0.021);
    box(0xc62116, -1.393, 0.692, s * 0.515, 0.059, 0.282, 0.151, 0.028);
    box(amber, -1.428, 0.769, s * 0.515, 0.021, 0.069, 0.114);
    box(0xff4829, -1.428, 0.648, s * 0.515, 0.021, 0.091, 0.117);
    box(steel, -0.887, 0.934, s * 0.671, 0.93, 0.019, 0.013);
    rod(red, 0.019, [0.01, 0.672, s * 0.626], [0.01, 1.697, s * 0.666]);
    rod(
      0x555257,
      0.013,
      [-0.527, 0.976, s * 0.656],
      [-0.527, 1.682, s * 0.674],
    );
    rod(0x494345, 0.012, [-1.278, 1.694, s * 0.702], [0.794, 1.694, s * 0.702]);
    rod(red, 0.043, [1.055, 1.018, s * 0.552], [0.783, 1.695, s * 0.611]);
    rod(rubber, 0.016, [0.916, 1.276, s * 0.575], [0.883, 1.424, s * 0.827]);
    oval(rubber, 0.883, 1.436, s * 0.827, 0.042, 0.088, 0.058);
    // Headlamps and amber indicators inset into the front mask.
    box(rubber, 1.236, 0.855, s * 0.381, 0.092, 0.222, 0.38, 0.038);
    box(light, 1.29, 0.852, s * 0.325, 0.032, 0.153, 0.192, 0.014);
    box(amber, 1.28, 0.854, s * 0.49, 0.031, 0.152, 0.082, 0.012);
  }
  wheel(1.205, 0);
  box(red, 0.966, 0.66, 0, 0.39, 0.571, 1.254, 0.13, 0.33);
  box(red, 1.116, 0.922, 0, 0.28, 0.306, 1.281, 0.114);
  box(0x262729, 1.201, 0.956, 0, 0.103, 0.035, 1.226, 0.017);
  box(rubber, 0.953, 1.347, 0, 0.075, 0.689, 1.194, 0.035, 0.389);
  box(glass, 0.988, 1.356, 0, 0.039, 0.627, 1.105, 0.018, 0.389);
  box(0x728f9a, 0.928, 1.546, 0, 0.023, 0.138, 1.055, 0.012, 0.389);
  box(0x9aafb4, 0.959, 1.49, 0, 0.017, 0.016, 1.047, 0, 0.389);
  box(0x5c7076, 1.083, 1.152, 0, 0.012, 0.039, 1.067, 0, 0.389);
  box(0x4c1613, 1.248, 0.723, 0, 0.018, 0.021, 1.03);
  box(steel, 1.264, 0.967, 0, 0.014, 0.012, 1.052);
  rod(rubber, 0.012, [1.139, 1.084, -0.311], [1.054, 1.253, 0.306]);
  box(red, 0.801, 1.689, 0, 0.157, 0.094, 1.356, 0.041);
  box(red, 1.253, 0.535, 0, 0.579, 0.139, 0.297, 0.065, -0.127);
  rod(steel, 0.041, [1.194, 0.232, 0.077], [1.058, 0.613, 0.077]);
  rod(steel, 0.041, [1.194, 0.232, -0.077], [1.058, 0.613, -0.077]);
  box(light, 1.245, 1.003, 0, 0.024, 0.085, 0.316);
  rod(rubber, 0.022, [0.706, 0.981, -0.346], [0.706, 0.981, 0.346]);
  // Driver seated behind the windscreen with hands on the handlebars.
  const skin = 0x663927,
    shirt = 0xe5d8b9;
  oval(shirt, 0.24, 0.957, 0, 0.177, 0.311, 0.218);
  oval(skin, 0.296, 1.347, 0, 0.115, 0.15, 0.111);
  oval(rubber, 0.28, 1.439, 0, 0.121, 0.082, 0.114);
  oval(skin, 0.401, 1.336, 0, 0.031, 0.032, 0.022);
  box(0x231d1d, 0.38, 1.377, 0, 0.055, 0.033, 0.214, 0.014);
  rod(skin, 0.056, [0.28, 1.16, 0], [0.296, 1.323, 0]);
  for (const s of [-1, 1]) {
    oval(skin, 0.285, 1.335, 0.11 * s, 0.023, 0.037, 0.018);
    oval(skin, 0.703, 0.986, 0.291 * s, 0.053, 0.049, 0.049);
    oval(rubber, 0.592, 0.426, s * 0.153, 0.124, 0.05, 0.063);
    rod(shirt, 0.064, [0.244, 1.116, 0.157 * s], [0.421, 0.954, 0.256 * s]);
    rod(skin, 0.043, [0.421, 0.954, 0.256 * s], [0.704, 0.987, 0.285 * s]);
    rod(0x252c37, 0.081, [0.183, 0.739, s * 0.095], [0.561, 0.674, s * 0.139]);
    rod(0x252c37, 0.069, [0.561, 0.674, s * 0.139], [0.533, 0.421, s * 0.155]);
  }
  const bajaaj = finish();
  // Some taxis carry a fare in the open rear cabin.
  const coat = 0x356785;
  oval(coat, -0.498, 1.006, 0.21, 0.149, 0.302, 0.184);
  rod(skin, 0.055, [-0.47, 1.227, 0.21], [-0.447, 1.355, 0.21]);
  oval(skin, -0.454, 1.371, 0.21, 0.114, 0.15, 0.109);
  oval(rubber, -0.475, 1.449, 0.21, 0.12, 0.097, 0.113);
  for (const s of [-1, 1]) {
    const z = 0.21 + 0.125 * s;
    rod(coat, 0.055, [-0.48, 1.17, z], [-0.384, 0.891, z]);
    rod(skin, 0.041, [-0.384, 0.891, z], [-0.162, 0.819, z]);
    rod(0x29313d, 0.079, [-0.52, 0.769, z], [-0.199, 0.761, z]);
    rod(0x29313d, 0.06, [-0.199, 0.761, z], [-0.257, 0.432, z]);
    oval(0x272325, -0.209, 0.424, z, 0.133, 0.045, 0.063);
  }
  const rider = finish();
  // Separate rotating hubcaps share one draw call across all three wheels.
  for (const s of [-1, 1]) {
    add(
      new T.CylinderGeometry(0.122, 0.122, 0.014, 14).rotateX(Math.PI / 2),
      0x98989a,
      0,
      0,
      0.085 * s,
    );
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * Math.PI) / 5;
      box(
        0x383939,
        0.09 * Math.cos(a),
        0.09 * Math.sin(a),
        0.094 * s,
        0.031,
        0.021,
        0.005,
        0,
        a,
      );
    }
    add(
      new T.CylinderGeometry(0.044, 0.044, 0.018, 10).rotateX(Math.PI / 2),
      steel,
      0,
      0,
      0.095 * s,
    );
  }
  const hub = finish();
  box(red, -0.9, 0.64, 0, 0.94, 0.96, 1.34);
  box(red, -0.2, 0.31, 0, 2.35, 0.15, 1.31);
  box(cloth, -0.93, 1.36, 0, 0.83, 0.71, 1.33);
  box(red, 0.975, 0.719, 0, 0.455, 0.702, 1.27);
  box(glass, 0.932, 1.342, 0, 0.194, 0.679, 1.21, 0, 0.35);
  box(cloth, -0.248, 1.701, 0, 2.243, 0.196, 1.415);
  box(red, 0.801, 1.659, 0, 0.208, 0.151, 1.42);
  box(rubber, 1.21, 0.245, 0, 0.45, 0.49, 0.169);
  box(red, 1.26, 0.514, 0, 0.55, 0.139, 0.336);
  box(rubber, -0.88, 0.25, 0, 0.469, 0.5, 1.398);
  box(0x9b8974, 0.27, 1.016, 0, 0.32, 0.802, 0.33);
  const simple = finish();
  box(red, -0.05, 0.718, 0, 2.59, 1.199, 1.388);
  box(cloth, -0.24, 1.556, 0, 2.243, 0.43, 1.373);
  const distant = finish();
  function auto(bus) {
    const length = bus ? 6.9 : 4.28,
      w = bus ? 2.16 : 1.805,
      h = bus ? 1.2 : 0.756;
    box(0xfafafa, 0, 0.24 + h * 0.5, 0, length, h, w);
    box(
      glass,
      -0.114,
      h + 0.537,
      0,
      length * (bus ? 0.929 : 0.702),
      0.603,
      w * 0.92,
    );
    box(
      0xffffff,
      -0.132,
      h + 0.889,
      0,
      length * (bus ? 0.93 : 0.62),
      0.136,
      w * 0.936,
    );
    for (const s of [-1, 1]) {
      box(rubber, s * length * 0.315, 0.249, 0, 0.543, 0.491, w * 1.015);
      box(0xffb583, length * 0.501, h, 0.615 * s, 0.03, 0.169, 0.334);
    }
    return finish();
  }
  return {
    bajaaj,
    rider,
    hub,
    simple,
    distant,
    car: auto(false),
    bus: auto(true),
  };
}
