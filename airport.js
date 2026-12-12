import * as T from "three";
import {
  aprons,
  taxiways,
  connections,
  parked,
  hangars,
  tower,
} from "./airfield.js";

// Local metres, looking towards 05 along -Z. Layout based on SCAA HCMM
// aerodrome chart AIRAC 02/25. Architecture and dressing are illustrative.
export function addAirport(scene, mobile = false) {
  let seed = 71;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const batches = new Map();
  const block = new T.BoxGeometry();
  const round = new T.CylinderGeometry(0.5, 0.5, 1, 12);

  const light = new T.SphereGeometry(0.5, 8, 6);
  function shape(geo, color, x, y, z, w, h, d, ry = 0, rz = 0, rx = 0) {
    if (!batches.has(geo)) batches.set(geo, []);
    const matrix = new T.Matrix4().makeRotationFromEuler(
      new T.Euler(rx, ry, rz, "YXZ"),
    );
    matrix.scale(new T.Vector3(w, h, d)).setPosition(x, y, z);
    batches.get(geo).push([matrix, new T.Color(color)]);
  }
  const box = (...args) => shape(block, ...args);
  function canvas(w, h, draw) {
    const el = document.createElement("canvas");
    el.width = w;
    el.height = h;
    draw(el.getContext("2d"), w, h);
    const tex = new T.CanvasTexture(el);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 8;
    return tex;
  }
  function grain(ctx, w, h, amount) {
    const im = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < im.data.length; i += 4) {
      const f = (rand() + rand() - 1) * amount;
      for (let j = i; j < i + 3; j++) im.data[j] += f;
    }
    ctx.putImageData(im, 0, 0);
  }
  function surface(tex, x, y, z, w, d, u = 1, v = 1, order = 1, yaw = 0) {
    const g = new T.PlaneGeometry(w, d);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
    const mesh = new T.Mesh(
      g,
      new T.MeshLambertMaterial({
        map: tex,
        polygonOffset: true,
        polygonOffsetFactor: -order,
        polygonOffsetUnits: -order,
      }),
    );
    mesh.position.set(x, y, z);
    mesh.rotation.set(-Math.PI / 2, yaw, 0, "YXZ");
    mesh.renderOrder = order;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }
  // The aerial texture remains visible between pavement edges. Taper
  // the shoulders so the runway blends with local sand and dry grass.
  const sand = canvas(512, 512, (c, w, h) => {
    c.fillStyle = "#b9a27d";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2300; i++) {
      c.fillStyle = rand() > 0.52 ? "#63552611" : "#f2e4c81c";
      c.fillRect(rand() * w, rand() * h, rand() * 24, rand() * 44);
    }
    grain(c, w, h, 58);
    const fade = c.createLinearGradient(0, 0, w, 0);
    fade.addColorStop(0, "transparent");
    fade.addColorStop(0.24, "white");
    fade.addColorStop(0.76, "white");
    fade.addColorStop(1, "transparent");
    c.globalCompositeOperation = "destination-in";
    c.fillStyle = fade;
    c.fillRect(0, 0, w, h);
  });
  const shoulder = surface(sand, 0, 0.006, 0, 92, 3190, 1, 36);
  shoulder.renderOrder = -5;
  shoulder.material.transparent = true;
  shoulder.material.depthWrite = false;
  shoulder.material.polygonOffset = false;
  const loader = new T.TextureLoader();
  const concrete = loader.load(mobile ? "/mobile/apron.webp" : "/apron.jpg"),
    normal = loader.load(mobile ? "/mobile/normal.webp" : "/normal.jpg");
  for (const tex of [normal, concrete]) {
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 12;
  }
  concrete.colorSpace = T.SRGBColorSpace;
  // Use the very same polygon paths for wheel contact and rendering.
  function paving(points, y, tone) {
    const geometry = new T.ShapeGeometry(
      new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z))),
    );
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) / 19, uv.getY(i) / 19);
    const mesh = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({
        map: concrete,
        normalMap: normal,
        roughness: 0.9,
        color: tone,
        normalScale: new T.Vector2(0.32, 0.32),
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  aprons.forEach((points, i) =>
    paving(points, 0.018 + i * 0.0003, i === 0 ? "#dddfe2" : "#ffffff"),
  );
  taxiways.forEach((points) => paving(points, 0.026, "#e1dfd6"));

  const amber = "#ecc051";
  function line(a, b, width = 0.22, color = amber, y = 0.061) {
    const [x, z] = a,
      [u, v] = b;
    box(
      color,
      (x + u) / 2,
      y,
      (z + v) / 2,
      Math.hypot(u - x, v - z) + 0.023,
      0.008,
      width,
      Math.atan2(z - v, u - x),
    );
  }
  function path(points, width, color, y) {
    for (let i = 1; i < points.length; i++)
      line(points[i - 1], points[i], width, color, y);
  }
  function corner(start, knee, end) {
    const curve = new T.QuadraticBezierCurve(
      ...[start, knee, end].map(([x, z]) => new T.Vector2(x, z)),
    );
    path(curve.getPoints(17).map((v) => [v.x, v.y]));
  }
  // Local airport location signs use the taxiway letter on black. The
  // two civil exits also have centreline turns and holding bars.
  function sign(letter, x, z, yaw) {
    const tex = canvas(256, 128, (c) => {
      c.fillStyle = "#17181b";
      c.fillRect(0, 0, 256, 128);
      c.lineWidth = 6;
      c.strokeStyle = c.fillStyle = "#ffcf4c";
      c.strokeRect(5, 5, 246, 118);
      c.font = "bold 112px Arial";
      c.textAlign = "center";
      c.fillText(letter, 128, 103);
    });
    const face = new T.Mesh(
      new T.PlaneGeometry(2.04, 1.02),
      new T.MeshBasicMaterial({ map: tex }),
    );
    face.position.set(x, 0.68, z);
    face.rotation.y = yaw;
    const back = face.clone();
    back.rotation.y += Math.PI;
    scene.add(face, back);
    for (const dir of [-1, 1])
      box(
        "#65676b",
        x + dir * 0.73 * Math.cos(yaw),
        0.125,
        z - dir * 0.73 * Math.sin(yaw),
        0.081,
        0.25,
        0.081,
      );
  }
  for (const [letter, z, end, width] of connections) {
    const dir = Math.sign(end),
      civil = letter === "A" || letter === "B";
    line([dir * 33, z], [end, z]);
    for (const side of [-1, 1]) {
      corner([dir * 33, z], [0, z], [0, z + side * 33]);
      const edge = z + side * (width / 2 - 0.5);
      const to = civil ? -170 : end;
      for (const j of [0, 0.38])
        line([dir * 44, edge - side * j], [to, edge - side * j], 0.14);
      for (let x = 44; x < Math.abs(to); x += 18) {
        shape(
          light,
          "#5099ff",
          dir * x,
          0.19,
          edge + side * 0.75,
          0.21,
          0.16,
          0.21,
        );
        box("#6c7073", dir * x, 0.104, edge + side * 0.75, 0.085, 0.19, 0.085);
      }
      if (civil) sign(letter, -43, edge + side * 5, side < 0 ? 0 : Math.PI);
    }
    if (civil) {
      sign(letter, -83, z + width / 2 + 3, -Math.PI / 2);
      for (const a of [-88, -87.4])
        line([a, z - width / 2 + 1], [a, z + width / 2 - 1], 0.25);
      for (const a of [-86.8, -86.2])
        for (let v = 1; v < width - 1; v += 1.9)
          line([a, z - width / 2 + v], [a, z - width / 2 + v + 0.94], 0.25);
    }
  }
  // Main apron through lane and radiused lead-ins at A and B.
  path([
    [-130, 59],
    [-212, 64],
    [-218, 61],
    [-221, 58],
    [-224, 50],
    [-224, -122],
    [-223, -126],
    [-216, -146],
    [-214, -155],
    [-214, -477],
  ]);
  corner([-200, -137], [-214, -137], [-214, -155]);
  corner([-200, -137], [-224, -137], [-224, -114]);
  corner([-197, -377], [-214, -377], [-214, -357]);
  corner([-197, -377], [-214, -377], [-214, -397]);
  line([-265, -213], [-265, -338]);
  corner([-265, -338], [-265, -377], [-226, -377]);
  line([-226, -377], [-197, -377]);
  path([
    [51, -722],
    [108, -1416],
    [112, -1461],
  ]);
  corner([112, -1461], [112, -1488], [93, -1488]);
  path([
    [-132, -1285],
    [-133, -1137],
  ]);
  // A backtrack loop at each threshold.
  for (const side of [-1, 1]) {
    line([0, side * 1479], [21 * side, 1520 * side]);
    corner(
      [21 * side, 1520 * side],
      [28 * side, 1533 * side],
      [28 * side, 1543 * side],
    );
    corner(
      [28 * side, 1543 * side],
      [28 * side, 1560 * side],
      [14 * side, 1560 * side],
    );
    corner([14 * side, 1560 * side], [0, 1560 * side], [0, 1543 * side]);
  }
  function runway(end) {
    const length = end ? 152 : 180;
    return canvas(1024, 3072, (c, w, h) => {
      c.scale(w / 45, h / length);
      c.fillStyle = "#59585a";
      c.fillRect(0, 0, 45, length);
      for (let j = 0; j < 5200; j++) {
        c.fillStyle = rand() > 0.54 ? "#251f1a0b" : "#ede3c50a";
        c.fillRect(rand() * 45, rand() * length, rand() * 2, rand() * 9);
      }
      for (let i = 0; i <= 45; i += 4.5) {
        c.fillStyle = "#27262c51";
        c.fillRect(i, 0, 0.053, length);
        c.fillStyle = "#f6eacf17";
        c.fillRect(i + 0.04, 0, 0.07, length);
      }
      c.fillStyle = "#e7e5db";
      c.fillRect(0.3, 0, 0.72, length);
      c.fillRect(44, 0, 0.72, length);
      for (let y = 0; y < (end ? 55 : length); y += 60)
        c.fillRect(22.08, y, 0.84, 31);
      if (end) {
        for (const side of [-1, 1]) {
          for (let i = 0; i < 6; i++)
            c.fillRect(22.5 + side * (2.8 + i * 3.15) - 0.9, 112, 1.8, 30);
        }
        c.fillRect(0, 145, 45, 1.8);
        c.save();
        c.translate(22.5, 91);
        c.scale(1, 2.3);
        c.font = "900 12px Arial";
        c.textAlign = "center";
        c.fillText(end, 0, 0);
        c.restore();
      }
      for (let i = 0; i < (end ? 100 : 580); i++) {
        const x =
          22.5 + (rand() > 0.5 ? 1 : -1) * (2 + rand() * 5 + rand() * 2 - 1);
        const y = rand() * (end ? 56 : length);
        c.fillStyle = "rgba(26,22,22," + (0.015 + rand() * 0.09) + ")";
        c.fillRect(x, y, 0.05 + rand() * 0.42, rand() * 40);
      }
      grain(c, w, h, 40);
    });
  }
  surface(runway("05"), 0, 0.035, 1516, 45, 152, 1, 1, 3);
  surface(runway("23"), 0, 0.035, -1516, 45, 152, 1, 1, 3, Math.PI);
  surface(runway(), 0, 0.035, 0, 45, 2880, 1, 16, 3);
  // Rubber accumulates unevenly over the two touchdown regions.
  const scuff = canvas(512, 2048, (c, w, h) => {
    for (let i = 0; i < 1900; i++) {
      const x =
        w * 0.5 +
        (rand() > 0.5 ? 1 : -1) * (62 + rand() * 83 + rand() * 45 - 30);
      const y = ((rand() + rand() + rand()) * h) / 3;
      const length = rand() * rand() * 220;
      const fade = c.createLinearGradient(0, y, 0, y + length);
      fade.addColorStop(0, "#231f2366");
      fade.addColorStop(1, "#14141600");
      c.fillStyle = fade;
      c.fillRect(x, y, 0.4 + rand() * 4.1, length);
    }
  });
  for (const sign of [-1, 1]) {
    const rubber = surface(
      scuff,
      0,
      0.046,
      sign * 1155,
      22,
      684,
      1,
      1,
      4,
      sign > 0 ? Math.PI : 0,
    );
    rubber.renderOrder = -4;
    rubber.material.transparent = true;
    rubber.material.depthWrite = false;
    rubber.material.opacity = 0.66;
  }
  const white = "#e5e3da",
    glass = "#285268",
    metal = "#a7acae",
    ink = "#30343b";
  for (const s of [-1, 1]) {
    for (const sign of [-1, 1]) {
      for (const dist of [158, 315, 458, 608, 758]) {
        const aim = dist === 315;
        const count = dist === 158 ? 3 : dist === 458 ? 2 : 1;
        for (let i = 0; i < count; i++)
          box(
            white,
            s * (aim ? 11 : 9 + i * 2.7),
            0.05,
            sign * (1592 - dist),
            aim ? 6 : 1.55,
            0.018,
            aim ? 46 : 23,
          );
      }
      for (let i = 0; i < 7; i++)
        shape(
          light,
          "#73ffc8",
          s * (2 + i * 3),
          0.16,
          sign * 1591,
          0.55,
          0.29,
          0.55,
        );
    }
    for (let z = -1590; z <= 1590; z += 30) {
      if (
        s * z > 1470 ||
        (s === 1 && z >= 1000 && z <= 1105) ||
        connections.some(
          ([, station, x, w]) =>
            Math.sign(x) === s && Math.abs(station - z) < w / 2 + 17,
        )
      )
        continue;
      box("#d59c36", s * 23.3, 0.18, z, 0.19, 0.35, 0.19);
      shape(
        light,
        Math.abs(z) > 1000 ? "#ffcd61" : "#fff8da",
        s * 23.3,
        0.43,
        z,
        0.54,
        0.37,
        0.54,
      );
    }
  }
  // Control tower.
  const [tx, tz] = tower;
  box(white, tx, 4, tz, 44, 8, 40);
  shape(round, "#dfd6c1", tx, 18, tz, 10, 36, 10);
  for (const y of [10, 16, 22, 28, 33, 39])
    shape(round, white, tx, y, tz, y >= 33 ? 18 : 11, 1, y >= 33 ? 18 : 11);
  shape(new T.CylinderGeometry(8.7, 6.9, 5, 12), glass, tx, 36, tz, 1, 1, 1);
  shape(round, metal, tx, 43, tz, 0.32, 10, 0.32);
  shape(light, "#ff3535", tx, 48, tz, 0.7, 0.7, 0.7);
  for (const [x, z, w, d] of hangars) {
    const face = x - (Math.sign(x) * w) / 2;
    box("#cdc7ba", x, 6, z, w, 12, d);
    box("#747d80", face, 5, z, 1, 10, d * 0.8);
    for (const side of [-1, 1])
      box(
        "#b3b9bd",
        x,
        12.85,
        z + (side * d) / 4,
        w + 2,
        0.43,
        d / 2 + 1,
        0,
        0,
        side * 0.11,
      );
    for (let j = -3; j <= 3; j++)
      box(ink, face - Math.sign(x) * 0.55, 5, z + j * d * 0.125, 0.2, 10, 0.16);
  }
  for (const [x, z] of parked) {
    const lane = z > -130 ? -224 : -214;
    line([x - 19, z], [lane, z]);
    line([x - 19, z - 3], [x - 19, z + 3]);
    for (const side of [-1, 1])
      line([x - 24, z + side * 21], [x + 20, z + side * 21], 0.15, "#b94a3e");
  }
  for (const side of [-1, 1])
    line(
      [-296 + side * 0.27, -349],
      [-296 + side * 0.27, -150],
      0.16,
      "#ece6ca",
    );
  line([-296, -349], [-296, -150], 0.34, "#bc3939");
  // Static regional jets share the existing instance batches.
  const hull = new T.SphereGeometry(0.5, 24, 16);
  for (const [x, z, tail] of parked) {
    shape(round, white, x, 3.5, z, 3.6, 24, 3.6, 0, 0, Math.PI / 2);
    shape(hull, white, x - 12, 3.5, z, 10, 3.6, 3.6);
    shape(hull, white, x + 12, 3.5, z, 15, 3.6, 3.6);
    shape(hull, glass, x - 15.3, 4.1, z, 2, 1.2, 2.6);
    box(tail, x + 14.6, 7, z, 4.7, 8, 0.44, 0, -0.48);
    box(ink, x - 11, 0.85, z, 0.74, 1.7, 0.65);
    for (const side of [-1, 1]) {
      for (let j = -11; j < 12; j++)
        box(glass, x + j, 3.8, z + side * 1.78, 0.39, 0.46, 0.06);
      box(metal, x + 3, 2.75, z + side * 8.6, 4.3, 0.51, 17.4, side * 0.39);
      box(tail, x + 6.2, 3.48, z + side * 16.5, 1.75, 2, 0.15, 0, -0.36);
      box(white, x + 15.6, 4.71, z + side * 3.9, 2.5, 0.32, 8, side * 0.45);
      shape(
        round,
        tail,
        x - 1,
        1.85,
        z + side * 5.2,
        2.15,
        3.8,
        2.15,
        0,
        0,
        Math.PI / 2,
      );
      shape(
        round,
        ink,
        x - 2.93,
        1.85,
        z + side * 5.2,
        1.83,
        0.11,
        1.83,
        0,
        0,
        Math.PI / 2,
      );
      box(ink, x + 2, 1.23, z + side * 2, 1.18, 2.46, 0.83);
    }
  }
  for (const [geo, parts] of batches) {
    const mat =
      geo === light ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial();
    const mesh = new T.InstancedMesh(geo, mat, parts.length);
    mesh.castShadow = geo !== light;
    parts.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    scene.add(mesh);
  }
}
