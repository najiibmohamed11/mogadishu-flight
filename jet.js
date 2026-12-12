import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const pi = Math.PI;
const sides = [-1, 1];

function painted(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function polygon(c, points, color) {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

// Map each side independently so the airline titles read correctly on both.
function livery(side) {
  return painted(4096, 512, (c) => {
    c.setTransform(4096 / 46.6, 0, 0, 512 / 6, 2048, 256);
    const gradient = c.createLinearGradient(0, -3, 0, 3);
    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(0.59, "#f3f5f6");
    gradient.addColorStop(0.61, "#c6cdd2");
    gradient.addColorStop(0.82, "#e1e5e7");
    gradient.addColorStop(1, "#aeb6be");
    c.fillStyle = gradient;
    c.fillRect(-24, -3, 48, 6);
    polygon(
      c,
      [
        [-22, 0.23],
        [-17, -0.65],
        [16, -0.65],
        [21, -0.25],
        [16, 0.08],
        [-17, 0.08],
      ],
      "#1062ac",
    );
    c.lineWidth = 0.009;
    c.strokeStyle = "#28384440";
    for (let z = -20; z < 21; z += 1.08) c.strokeRect(z, -3, 1.08, 6);
    for (let y = -2.4; y < 3; y += 0.94) c.strokeRect(-24, y, 48, 0.94);
    function label(str, z, y, size, width) {
      c.save();
      c.translate(z, y);
      c.scale(-side, 1);
      c.fillStyle = "#101924";
      c.font = "bold " + size + "px Arial, sans-serif";
      c.textAlign = "center";
      c.fillText(str, 0, 0, width);
      c.restore();
    }
    label("SOMALI AIRLINES", -10, -0.87, 0.97, 9.4);
    label("الخطوط الجوية الصومالية", 4.6, -0.86, 0.95, 10.3);
    label("6O-SBS", 15.55, -0.86, 0.52, 2.3);
    label("Boeing 707", 14.5, 0.51, 0.43, 2.6);
    function panel(x, y, w, h, r, fill, stroke, l) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fillStyle = fill;
      c.fill();
      c.lineWidth = l;
      c.strokeStyle = stroke;
      c.stroke();
    }
    const glass = c.createLinearGradient(0, -0.5, 0, 0);
    glass.addColorStop(0, "#061421");
    glass.addColorStop(0.65, "#203244");
    glass.addColorStop(1, "#657c8b");
    for (let x = -15.65; x < 16.7; x += 0.525) {
      if (Math.abs(x + 0.95) < 0.89 || Math.abs(x - 9) < 0.59) continue;
      panel(x - 0.135, -0.512, 0.27, 0.425, 0.102, glass, "#96acbf", 0.02);
    }
    for (const z of [-17, -0.95, 9, 17.45]) {
      panel(z - 0.45, -0.946, 0.9, 1.97, 0.12, "#ffffff09", "#36414e", 0.023);
      panel(z - 0.075, -0.45, 0.15, 0.19, 0.07, glass, "#c5d3db", 0.018);
      panel(z - 0.19, 0.21, 0.38, 0.09, 0.04, "#83909e", "#374250", 0.015);
      c.fillStyle = "#a22e1d";
      c.fillRect(z - 0.09, 0.35, 0.18, 0.04);
    }
    for (const z of [-14, 10.2])
      panel(z, 1.05, 2.2, 1.36, 0.1, "#eeeeee0d", "#66737c", 0.018);
    const panes = [
      [
        [-22.17, -2.98],
        [-21.39, -2.98],
        [-20.87, -1.08],
        [-21.68, -1.04],
      ],
      [
        [-21.61, -0.96],
        [-20.8, -1.02],
        [-20.17, -0.55],
        [-21.06, -0.37],
      ],
      [
        [-20.98, -0.31],
        [-20.09, -0.46],
        [-19.44, -0.41],
        [-19.68, -0.02],
      ],
      [
        [-20.97, -1.32],
        [-20.5, -1.21],
        [-20.28, -0.87],
        [-20.79, -1.105],
      ],
    ];
    for (const p of panes) polygon(c, p, "#102234");
  });
}

function finArt() {
  return painted(1024, 1024, (c) => {
    c.fillStyle = "#0a5aad";
    c.fillRect(0, 0, 1024, 1024);
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.moveTo(515, 885);
    c.bezierCurveTo(270, 650, 650, 550, 530, 266);
    c.bezierCurveTo(756, 551, 406, 624, 515, 885);
    c.fill();
    polygon(
      c,
      Array.from({ length: 10 }, (_, i) => {
        const a = (i * pi) / 5,
          r = i % 2 ? 40 : 92;
        const y = 155 - r * Math.cos(a);
        const down = (y * 7.45) / 1024 - 0.22;
        const leading = 19.87 - down * 0.908;
        const chord = 3.29 + down * 0.711;
        return [
          (1024 * (21.18 + (r * Math.sin(a) * 7.45) / 1024 - leading)) / chord,
          y,
        ];
      }),
      "white",
    );
    c.fillStyle = "#102e5d99";
    c.fillRect(762, 0, 4, 1024);
    c.fillStyle = "#e2e6ea";
    c.fillRect(0, 0, 1024, 21);
    c.fillRect(0, 0, 24, 1024);
  });
}

function wingArt() {
  return painted(1024, 1024, (c) => {
    const g = c.createLinearGradient(0, 0, 1024, 0);
    for (const [n, v] of [
      [0, "#8696a1"],
      [0.05, "#eff4fa"],
      [0.1, "#a0adb8"],
      [0.11, "#e5e9ec"],
      [0.19, "#e3e7ec"],
      [0.2, "#abb7bf"],
      [0.66, "#c1cbd1"],
      [0.67, "#e8edf2"],
      [1, "#c4cdd4"],
    ])
      g.addColorStop(n, v);
    c.fillStyle = g;
    c.fillRect(0, 0, 1024, 1024);
    c.fillStyle = "#485663a1";
    for (const x of [109, 198, 684, 784, 916]) c.fillRect(x, 0, 4, 1024);
    for (let y = 0; y < 1024; y += 64) {
      c.fillStyle = "#3e4d6038";
      c.fillRect(0, y, 1024, 1);
      c.fillStyle = "#2b3947a1";
      c.fillRect(680, y, 344, 2);
    }
    c.fillRect(940, 610, 5, 350);
    c.fillStyle = "#125a9e";
    c.fillRect(0, 0, 1024, 10);
  });
}

// Loft rings with shared normals along the section curves.
function loft(rows, n, point, reverse = false) {
  const positions = [],
    uv = [],
    indices = [];
  rows.forEach((row, i) => {
    for (let k = 0; k <= n; k++) {
      const [x, y, z, u, v] = point(row, k / n);
      positions.push(x, y, z);
      uv.push(u, v);
      if (i && k) {
        const a = i * (n + 1) + k,
          b = a - n - 1;
        indices.push(
          ...(reverse
            ? [b - 1, a - 1, b, b, a - 1, a]
            : [b - 1, b, a - 1, b, a, a - 1]),
        );
      }
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createJet(gpu) {
  const model = new T.Group();
  const fixed = new Map();
  const gearParts = [];
  const strobes = [];
  const fans = [];
  const paint = (color, metalness = 0.13, roughness = 0.36, map = null) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, map });
  const silver = paint(0xc4d1dc, 0.49, 0.23);
  const white = paint(0xf5f8fc);
  const steel = paint(0x657685, 0.48);
  const soot = paint(0x20262d, 0.23);
  const rubber = paint(0x16181a, 0.03, 0.82);
  const wings = paint(0xffffff, 0.25, 0.36, wingArt());
  const tail = paint(0xffffff, 0.13, 0.32, finArt());
  function add(geo, material, parent = model) {
    if (parent === model) {
      if (!fixed.has(material)) fixed.set(material, []);
      fixed.get(material).push(geo);
    } else parent.add(new T.Mesh(geo, material));
  }
  function oval(x, y, z, w, h, l, mat, parent) {
    add(
      new T.SphereGeometry(1, 20, 12).scale(w, h, l).translate(x, y, z),
      mat,
      parent,
    );
  }
  function strut(a, b, r, mat, parent) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b);
    const dir = end.clone().sub(start);
    const q = new T.Quaternion().setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      dir.clone().normalize(),
    );
    add(
      new T.CylinderGeometry(r, r, dir.length(), 14)
        .applyQuaternion(q)
        .translate(...start.lerp(end, 0.5).toArray()),
      mat,
      parent,
    );
  }
  function lamp(x, y, z, color, pulse) {
    const bulb = new T.MeshBasicMaterial({ color });
    oval(x, y, z, 0.105, 0.083, 0.14, bulb);
    if (pulse) strobes.push(bulb);
  }
  const fuselage = [
    [-23.3, 0.008, -0.43],
    [-23.24, 0.29, -0.43],
    [-23.02, 0.58, -0.43],
    [-22.65, 0.87, -0.4],
    [-22.15, 1.18, -0.32],
    [-21.6, 1.39, -0.225],
    [-20.52, 1.72, -0.06],
    [-19.65, 1.82, 0],
    [-18, 1.88, 0],
    [-16, 1.89, 0],
    [12.5, 1.89, 0],
    [14.5, 1.86, 0.034],
    [16, 1.75, 0.12],
    [18, 1.5, 0.32],
    [19.7, 1.19, 0.57],
    [21, 0.89, 0.8],
    [22.7, 0.48, 1.09],
    [23.18, 0.296, 1.15],
    [23.3, 0.02, 1.16],
  ];
  for (const s of sides) {
    add(
      loft(
        fuselage,
        48,
        ([z, r, h], t) => {
          const a = (t - 0.5) * pi;
          return [
            s * r * Math.cos(a),
            h + r * Math.sin(a) * 1.065,
            z,
            0.5 + z / 46.6,
            t,
          ];
        },
        s < 0,
      ),
      paint(0xffffff, 0.09, 0.29, livery(s)),
    );
  }
  // Taper the airfoils around a rounded leading edge and a sharp trailing edge.
  function foil(stations, s, vertical, material) {
    for (const face of sides) {
      add(
        loft(
          stations,
          28,
          ([span, height, start, chord, depth], t) => {
            const u = (1 - Math.cos(t * pi)) * 0.5;
            const d = face * depth * 2.6 * Math.sqrt(u) * (1 - u);
            const z = start + u * chord;
            return vertical
              ? [d, span, z, u, (span - 1.45) / 7.45]
              : [s * span, height + d, z, u, span / 22.22];
          },
          vertical ? face > 0 : s * face < 0,
        ),
        material,
      );
    }
  }
  foil(
    [
      [1.45, 0, 9.6, 12.18, 0.36],
      [1.91, 0, 12.96, 8.9, 0.33],
      [2.9, 0, 14.62, 7.4, 0.31],
      [8.68, 0, 19.87, 3.29, 0.119],
      [8.9, 0, 20.23, 2.83, 0.06],
    ],
    1,
    true,
    tail,
  );
  oval(0, 8.91, 21.54, 0.115, 0.105, 1.71, silver);
  oval(0, -1.38, 1.25, 2.25, 0.856, 7.15, white);
  for (const s of sides) {
    foil(
      [
        [0.65, -1.03, -5.68, 11.3, 0.84],
        [3.6, -1, -3.64, 9.01, 0.68],
        [8.5, -0.65, -0.28, 6.75, 0.45],
        [15, 0.01, 4.18, 4.34, 0.27],
        [21.85, 0.81, 8.88, 1.96, 0.11],
        [22.22, 0.86, 9.3, 1.41, 0.02],
      ],
      s,
      false,
      wings,
    );
    foil(
      [
        [0.42, 0.8, 15.38, 6.36, 0.38],
        [7.63, 1.73, 20.57, 1.95, 0.117],
        [7.91, 1.77, 20.92, 1.47, 0.03],
      ],
      s,
      false,
      wings,
    );
    for (const x of [5.4, 9.6, 13, 16.9])
      oval(s * x, -1.76 + x * 0.101, 4.1 + x * 0.26, 0.15, 0.245, 1.43, silver);
    lamp(22.16 * s, 0.87, 9.56, s === 1 ? 0x00ff88 : 0xff1620, false);
    lamp(22.16 * s, 0.87, 10.52, 0xffffff, true);
    for (const [x, y, z] of [
      [7.15, -2.38, -3.12],
      [14.4, -1.69, 1.74],
    ]) {
      // Engine stations run from the fan recess, over the lip and back into the exhaust.
      function shell(rows, mat) {
        add(
          loft(rows, 40, ([dz, r], t) => [
            s * x + Math.cos(t * 2 * pi) * r,
            y + Math.sin(t * 2 * pi) * r,
            z + dz,
            t,
            0,
          ]),
          mat,
        );
      }
      shell(
        [
          [-1.48, 0.79],
          [-2.28, 0.82],
          [-2.39, 0.864],
          [-2.39, 0.911],
          [-2.26, 0.965],
          [-1.95, 0.987],
        ],
        silver,
      );
      shell(
        [
          [-1.95, 0.987],
          [-1.64, 1],
          [-0.44, 1],
          [-0.4, 0.989],
        ],
        white,
      );
      shell(
        [
          [-0.45, 1.004],
          [-0.405, 1.004],
          [0.65, 0.946],
          [1.49, 0.803],
          [1.57, 0.741],
        ],
        silver,
      );
      shell(
        [
          [1.57, 0.741],
          [1.64, 0.68],
          [2.34, 0.596],
          [2.39, 0.562],
          [2.39, 0.48],
          [1.66, 0.43],
        ],
        soot,
      );
      shell(
        [
          [1.67, 0.44],
          [2.36, 0.27],
          [2.66, 0.04],
        ],
        steel,
      );
      oval(s * x, y, z - 1.46, 0.81, 0.81, 0.08, soot);
      oval(s * x, y, z - 1.62, 0.235, 0.235, 0.33, steel);
      const rotor = new T.Group();
      rotor.position.set(s * x, y, z - 1.57);
      model.add(rotor);
      fans.push(rotor);
      add(
        mergeGeometries(
          Array.from({ length: 24 }, (_, i) =>
            new T.BoxGeometry(0.09, 0.58, 0.035)
              .rotateY(0.65)
              .translate(0, 0.5, 0)
              .rotateZ((i * pi) / 12),
          ),
        ),
        steel,
        rotor,
      );
      oval(s * x, y + 0.82, z + 1.29, 0.239, 0.826, 2.87, silver);
      strut(
        [s * x, y + 0.81, z - 1.01],
        [s * x, y + 1.49, z + 2.85],
        0.199,
        white,
      );
    }
  }
  lamp(0, 2.02, 1, 0xff2723, true);
  lamp(0, 1.18, 23.29, 0xffffff, false);
  for (const s of sides) {
    oval(
      s * 3.4,
      -0.91,
      -3.82,
      0.234,
      0.13,
      0.149,
      new T.MeshBasicMaterial({ color: 0xfff6cb }),
    );
    oval(s * 2.87, -1.238, 3.75, 0.6, 0.48, 2.39, white);
  }
  for (const [x, y, z] of [
    [0, -1.44, -16.11],
    [-3.15, -1.32, 2.55],
    [3.15, -1.32, 2.55],
  ]) {
    const group = new T.Group();
    group.position.set(x, y, z);
    gearParts.push(group);
    model.add(group);
    const radius = x ? 0.595 : 0.419;
    const axle = -4.3 + radius - y;
    strut([0, 0, 0], [0, axle, 0], 0.107, silver, group);
    strut([0, 0.12, 0], [0, axle * 0.66, 0], 0.155, steel, group);
    strut([0, 0, 1.15], [0, axle * 0.82, 0], 0.076, silver, group);
    strut([-0.19, axle, 0.16], [-0.19, axle + 0.5, 0.32], 0.049, steel, group);
    if (x) {
      strut([0, axle, -0.74], [0, axle, 0.74], 0.16, steel, group);
      strut(
        [-Math.sign(x) * 1.12, 0, 0],
        [0, axle * 0.68, 0],
        0.09,
        white,
        group,
      );
    }
    for (const dz of x ? [-0.68, 0.68] : [0]) {
      strut([-0.47, axle, dz], [0.47, axle, dz], 0.16, steel, group);
      for (const s of sides) {
        const dx = s * (x ? 0.422 : 0.288);
        add(
          new T.TorusGeometry(radius * 0.7, radius * 0.3, 12, 28)
            .scale(1, 1, 1.22)
            .rotateY(pi / 2)
            .translate(dx, axle, dz),
          rubber,
          group,
        );
        strut(
          [dx - 0.33 * radius, axle, dz],
          [dx + 0.33 * radius, axle, dz],
          radius * 0.43,
          silver,
          group,
        );
        strut(
          [dx - 0.37 * radius, axle, dz],
          [dx + 0.37 * radius, axle, dz],
          radius * 0.25,
          steel,
          group,
        );
      }
    }
    const batches = new Map();
    for (const mesh of group.children) {
      if (!batches.has(mesh.material)) batches.set(mesh.material, []);
      batches.get(mesh.material).push(mesh.geometry);
    }
    group.clear();
    for (const [mat, parts] of batches) add(mergeGeometries(parts), mat, group);
  }
  for (const [mat, parts] of fixed)
    model.add(new T.Mesh(mergeGeometries(parts), mat));
  model.traverse((obj) => {
    if (obj.isMesh) obj.castShadow = true;
  });
  let previous = 0;
  // The wing texture uses chord fraction as U. Bend the trailing edge around
  // its hinge and raise the spoiler panels independently of the flaps.
  const deflection = { value: 0 },
    spoiler = { value: 0 },
    bank = { value: 0 };
  wings.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { deflection, spoiler, bank });
    shader.vertexShader =
      "uniform float deflection,spoiler,bank;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
    #include <begin_vertex>
    float span=abs(position.x);
    if(position.z<12. && span>2.5){
      float extend=1.-smoothstep(14.,16.,span);
      float chord=10.6-.41*span;
      float edge=max(0.,uv.x-.76)*chord;
      transformed.y-=edge*(deflection*extend+bank*sign(position.x)*(1.-extend));
      transformed.z+=edge*.32*deflection*extend;
      if(normal.y>0. && uv.x>.55 && uv.x<.76)
        transformed.y+=spoiler*(uv.x-.55)*chord*.72*extend;
    }
    `,
      );
  };
  if (gpu) {
    const animated = gpu.wing(wings, [deflection, spoiler, bank]);
    model.traverse((o) => {
      if (o.material === wings) o.material = animated;
    });
  }
  function update(time, gear, throttle, flaps = 0, spoilers = false, roll = 0) {
    const dt = Math.max(0, Math.min(time - previous, 0.1));
    previous = time;
    deflection.value += (flaps * 0.21 - deflection.value) * dt * 1.6;
    spoiler.value += (Number(spoilers) - spoiler.value) * dt * 4;
    bank.value = roll * 0.4;
    for (const part of gearParts) {
      part.visible = gear > 0.015;
      part.scale.setScalar(0.29 + 0.71 * gear);
      const angle = (1 - gear) * 1.49;
      if (part.position.x)
        part.rotation.z = -Math.sign(part.position.x) * angle;
      else part.rotation.x = -angle;
    }
    for (const rotor of fans) rotor.rotation.z += dt * (4 + throttle * 82);
    const phase = time % 1.32;
    for (const light of strobes)
      light.visible = phase < 0.065 || (phase > 0.155 && phase < 0.21);
  }
  return { model, update, groundHeight: 4.3 };
}
