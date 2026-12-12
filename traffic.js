import * as T from "three";
import { hash } from "./palette.js";
import { bearing } from "./surface.js";
import { vehicleGeometry } from "./bajaaj.js";

const sin = Math.sin(bearing),
  cos = Math.cos(bearing);
function airport(x, z) {
  const a = (x + 77) * cos + (z - 53) * sin,
    b = (z - 53) * cos - (x + 77) * sin;
  return Math.abs(b) < 1670 && a > -372 && a < (b < -650 ? 235 : 70);
}

// Stitch consecutive OSM line segments into streets. Prefer the straight
// continuation at junctions, leaving intersecting roads independent.
export function trafficRoutes(roads) {
  const edges = [],
    junctions = new Map();
  function endpoint(x, z) {
    const id = x * 65536 + z;
    if (!junctions.has(id)) junctions.set(id, { x, z, edges: [] });
    return junctions.get(id);
  }
  for (let i = 0; i < roads.length; i += 5) {
    const x = roads[i],
      z = roads[i + 1],
      u = roads[i + 2],
      v = roads[i + 3],
      w = roads[i + 4];
    if (w < 5) continue;
    const length = Math.hypot(u - x, v - z);
    // Only occasional traffic on narrow residential streets.
    if (w === 5 && (length < 120 || hash(x, z) % 29 !== 1)) continue;
    if (airport(x, z) || airport(u, v) || airport((x + u) / 2, (z + v) / 2))
      continue;
    const a = endpoint(x, z),
      b = endpoint(u, v);
    const edge = { a, b, w, length };
    edges.push(edge);
    a.edges.push(edge);
    b.edges.push(edge);
  }
  function extend(points, width) {
    while (true) {
      const from = points.at(-2),
        at = points.at(-1);
      let next,
        best = 0.74;
      const length = Math.hypot(at.x - from.x, at.z - from.z);
      for (const e of at.edges) {
        if (e.taken || Math.abs(width - e.w) > 2) continue;
        const p = e.a === at ? e.b : e.a;
        const dot =
          ((at.x - from.x) * (p.x - at.x) + (at.z - from.z) * (p.z - at.z)) /
          (length * e.length);
        if (dot > best) {
          next = e;
          best = dot;
        }
      }
      if (!next) return;
      next.taken = true;
      points.push(next.a === at ? next.b : next.a);
    }
  }
  const routes = [];
  for (const e of edges) {
    if (e.taken) continue;
    e.taken = true;
    const points = [e.a, e.b];
    extend(points, e.w);
    points.reverse();
    extend(points, e.w);
    const closed = points[0] === points.at(-1);
    // With positive Z south, a positive signed area means clockwise.
    if (
      closed &&
      points
        .slice(1)
        .reduce((sum, p, i) => sum + points[i].x * p.z - p.x * points[i].z, 0) >
        0
    )
      points.reverse();
    const segments = [];
    let length = 0,
      x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity;
    for (let i = 0; i < points.length; i++) {
      const { x, z } = points[i];
      x0 = Math.min(x, x0);
      x1 = Math.max(x, x1);
      z0 = Math.min(z, z0);
      z1 = Math.max(z, z1);
      if (!i) continue;
      const a = points[i - 1],
        d = Math.hypot(x - a.x, z - a.z);
      segments.push({
        x: a.x,
        z: a.z,
        at: length,
        dx: (x - a.x) / d,
        dz: (z - a.z) / d,
      });
      length += d;
    }
    if (length < 54) continue;
    const w = e.w,
      seed = hash(e.a.x, e.a.z);
    const lane = w === 5 ? 1.09 : w * 0.227;
    const margin = closed ? 0 : lane + (w >= 8 ? 10 : 3);
    const straight = length - 2 * margin,
      bend = Math.PI * lane;
    const loop = closed ? length : 2 * (straight + bend);
    const dense = Math.hypot((x0 + x1) / 2 - 1800, (z0 + z1) / 2 + 3100) < 6600;
    const spacing =
      w === 5 ? 240 : dense ? 75 + (seed % 26) : 150 + (seed % 55);
    const count = Math.floor(loop / spacing + (seed % 100) / 100);
    if (count === 0) continue;
    const vehicles = [];
    for (let k = 0; k < count; k++) {
      const id = hash(seed, k + 1);
      vehicles.push({
        offset: ((k + 0.23 + (id % 51) * 0.01) * loop) / count,
        kind:
          id % 100 < 28 ? "bajaaj" : id % 9 === 0 && w >= 10 ? "bus" : "car",
        id,
      });
    }
    routes.push({
      x0,
      x1,
      z0,
      z1,
      segments,
      lane,
      straight,
      bend,
      loop,
      vehicles,
      w,
      closed,
      margin,
      speed: closed ? 5.8 : (w === 5 ? 3.5 : 5.3) + (seed % 43) / 10,
    });
  }
  return routes;
}

// Outbound and inbound lanes form one closed circuit with a semicircular
// turn at each end. A shared speed per route keeps headways constant.
export function pose(route, vehicle, time, out) {
  const { loop, straight, segments, lane, bend } = route;
  const d = (vehicle.offset + time * route.speed) % loop;
  const reverse = d >= straight + bend;
  const local = reverse ? d - straight - bend : d;
  const along =
    route.margin +
    (reverse ? Math.max(0, straight - local) : Math.min(local, straight));
  let lo = 0,
    hi = segments.length;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (segments[mid].at <= along) lo = mid;
    else hi = mid;
  }
  const p = segments[lo],
    sign = reverse ? -1 : 1;
  let dx = p.dx,
    dz = p.dz;
  // Ease the heading and lane offset over the last metres of a junction.
  const after = segments[lo + 1] || (route.closed ? segments[0] : null);
  const before = segments[lo - 1] || (route.closed ? segments.at(-1) : null);
  const end = segments[lo + 1]?.at ?? straight + 2 * route.margin;
  const next =
    after && end - along < 3
      ? after
      : before && along - p.at < 3
        ? before
        : null;
  if (next) {
    const k = (3 - (next === after ? end - along : along - p.at)) / 6;
    dx += (next.dx - dx) * k;
    dz += (next.dz - dz) * k;
    const n = Math.hypot(dx, dz);
    dx /= n;
    dz /= n;
  }
  const a = Math.max(0, local - straight) / lane;
  const c = Math.cos(a),
    s = Math.sin(a);
  out.x = p.x + (along - p.at) * p.dx + sign * lane * (dx * s - dz * c);
  out.z = p.z + (along - p.at) * p.dz + sign * lane * (dz * s + dx * c);
  out.dx = sign * (dx * c + dz * s);
  out.dz = sign * (dz * c - dx * s);
  return out;
}

const palette = [
  0xffffff, 0xffe3d6, 0xfacbc7, 0xf4eded, 0xf6f4f0, 0xfff7db,
].map((c) => new T.Color(c));
const cars = [0xece7df, 0x4c6674, 0xada79c, 0xefe1c9, 0x737980].map(
  (c) => new T.Color(c),
);
export function addTraffic(scene, roads, mobile = false) {
  const routes = trafficRoutes(roads);
  const paint = new T.MeshLambertMaterial({ vertexColors: true });
  const models = vehicleGeometry();
  function batch(geometry, capacity, mat = paint) {
    const m = new T.InstancedMesh(geometry, mat, capacity);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.count = 0;
    m.frustumCulled = false;
    scene.add(m);
    return m;
  }
  const detail = batch(
    models.bajaaj,
    96,
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.13,
      roughness: 0.59,
    }),
  );
  const rider = batch(models.rider, 96),
    hub = batch(models.hub, 288);
  const wheels = [
      [1.205, 0],
      [-0.931, 0.618],
      [-0.931, -0.618],
    ],
    spin = new T.Matrix4(),
    axle = new T.Matrix4();
  const mid = batch(models.simple, 1152),
    far = batch(models.distant, 9000);
  const car = batch(models.car, 2600),
    bus = batch(models.bus, 480);
  // Feather the contact patch rather than projecting a solid rectangle.
  const pixels = new Uint8Array(48 * 48 * 4);
  for (let i = 0; i < 48 * 48; i++) {
    const x = ((i % 48) - 23.5) / 24,
      z = (Math.floor(i / 48) - 23.5) / 24;
    pixels.set(
      [
        255,
        255,
        255,
        Math.round(255 * Math.max(0, 1 - x ** 4 - z ** 4) ** 1.5),
      ],
      4 * i,
    );
  }
  const texture = new T.DataTexture(pixels, 48, 48);
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.needsUpdate = true;
  detail.castShadow = true;
  const shadow = batch(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    11000,
    new T.MeshBasicMaterial({
      map: texture,
      color: 0x190f14,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    }),
  );
  shadow.renderOrder = -1;
  const batches = [detail, rider, hub, mid, far, car, bus, shadow];
  const point = {},
    matrix = new T.Matrix4(),
    upScale = new T.Vector3();
  const drawRadius = mobile ? 750 : 1900;
  const routeRadius = drawRadius + 200;
  let local = [],
    cx = Infinity,
    cz = Infinity;
  function update(x, z, altitude, time) {
    if (Math.abs(x - cx) > 150 || Math.abs(z - cz) > 150) {
      cx = x;
      cz = z;
      local = routes.filter(
        (r) =>
          r.x1 > x - routeRadius &&
          r.x0 < x + routeRadius &&
          r.z1 > z - routeRadius &&
          r.z0 < z + routeRadius,
      );
    }
    for (const m of batches) m.count = 0;
    if (altitude < drawRadius)
      for (const r of local) {
        for (const vehicle of r.vehicles) {
          pose(r, vehicle, time, point);
          const dx = point.x - x,
            dz = point.z - z,
            d2 = dx * dx + dz * dz + altitude * altitude;
          if (d2 > drawRadius ** 2) continue;
          const tuk = vehicle.kind === "bajaaj";
          const m = tuk
            ? d2 < 84 * 84
              ? detail
              : d2 < 400 * 400
                ? mid
                : far
            : vehicle.kind === "bus"
              ? bus
              : car;
          if (m.count >= m.instanceMatrix.count) continue;
          const pal = tuk ? palette : cars;
          matrix.set(
            point.dx,
            0,
            -point.dz,
            point.x,
            0,
            1,
            0,
            0.027 + r.w * 0.003,
            point.dz,
            0,
            point.dx,
            point.z,
            0,
            0,
            0,
            1,
          );
          m.setMatrixAt(m.count, matrix);
          m.setColorAt(m.count++, pal[vehicle.id % pal.length]);
          if (m === detail) {
            if (vehicle.id % 3 !== 0) rider.setMatrixAt(rider.count++, matrix);
            spin.makeRotationZ((-time * r.speed) / 0.25);
            for (const [x, z] of wheels) {
              axle
                .makeTranslation(x, 0.253, z)
                .multiply(spin)
                .premultiply(matrix);
              hub.setMatrixAt(hub.count++, axle);
            }
          }
          if (
            !mobile &&
            shadow.count < shadow.instanceMatrix.count &&
            d2 < 1000 * 1000
          ) {
            matrix.scale(
              upScale.set(
                tuk ? 3.85 : m === bus ? 8.2 : 5.3,
                1,
                tuk ? 1.94 : 2.65,
              ),
            );
            matrix.setPosition(point.x + 0.08, 0.088, point.z - 0.025);
            shadow.setMatrixAt(shadow.count++, matrix);
          }
        }
      }
    for (const m of batches) {
      m.visible = m.count > 0;
      if (!m.visible) continue;
      for (const attr of [m.instanceMatrix, m.instanceColor]) {
        if (!attr) continue;
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, m.count * attr.itemSize);
        attr.needsUpdate = true;
      }
    }
  }
  return update;
}
