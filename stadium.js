// Garoonka Muqdisho. Centre from the mapped pitch, alignment and footprint
// approximated from imagery. The straights are tangent to semicircular ends.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const x0 = 3423,
  z0 = -5871,
  yaw = 0.137;
const c = Math.cos(yaw),
  s = Math.sin(yaw);
export function stadiumHeight(x, z) {
  const a = x - x0,
    b = z - z0;
  if (Math.abs(a) > 120 || Math.abs(b) > 150) return 0;
  const r = Math.hypot(
    a * c - b * s,
    Math.max(0, Math.abs(a * s + b * c) - 42),
  );
  return r < 51 || r > 80 ? 0 : 3 + (r - 51) * 0.51;
}
export function stadium(scene) {
  const group = new T.Group();
  group.position.set(x0, 0, z0);
  group.rotation.y = yaw;
  const positions = [],
    colors = [];
  const tint = new T.Color();
  function vertex(r, h, i) {
    const a = ((i % 49) * Math.PI) / 48 + (i >= 49 ? Math.PI : 0);
    positions.push(r * Math.cos(a), h, (i >= 49 ? -42 : 42) + r * Math.sin(a));
    colors.push(tint.r, tint.g, tint.b);
  }
  function strip(r, h, next, y, col) {
    tint.set(col);
    for (let i = 0; i < 98; i++) {
      const j = (i + 1) % 98;
      vertex(r, h, i);
      vertex(r, h, j);
      vertex(next, y, i);
      vertex(next, y, i);
      vertex(r, h, j);
      vertex(next, y, j);
    }
  }
  strip(0, 0.15, 41, 0.15, 0x929468);
  strip(41, 0.16, 51, 0.16, 0xae6850);
  for (let n = 0; n < 8; n++)
    strip(41 + n * 1.22, 0.18, 41.11 + n * 1.22, 0.18, 0xe4c9b6);
  strip(51, 0.15, 51, 2.8, 0xb9b5a6);
  for (let i = 0; i < 30; i++) {
    const r = 51 + i * 0.93,
      y = 2.8 + i * 0.48;
    strip(
      r,
      y,
      r + 0.93,
      y,
      i % 10 === 0 ? 0xb8b7ad : i > 19 ? 0x93a7b6 : 0xcbc5b8,
    );
    strip(r + 0.93, y, r + 0.93, y + 0.48, 0x8e8980);
  }
  strip(78.9, 17.2, 80, 17.2, 0xeee9dc);
  strip(80, 17.2, 80, 0, 0xb7ad9a);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  group.add(
    new T.Mesh(
      geo,
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    ),
  );
  const parts = [];
  function box(x, y, z, w, h, d, angle = 0) {
    parts.push(new T.BoxGeometry(w, h, d).rotateX(angle).translate(x, y, z));
  }
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      box(a * 59, 19, b * 99, 0.9, 38, 0.9);
      box(a * 59, 38, b * 99, 9, 5, 0.55);
      for (let i = -3; i <= 3; i++)
        box(a * 59 + i * 1.28, 38, b * 99 - 0.46 * b, 0.76, 3.6, 0.5);
    }
    for (let z = -40; z <= 40; z += 8) box(80 * a, 8, z, 1.3, 16, 1.6);
    for (let i = -3; i <= 3; i++)
      box(i * 1.3, 1.42, a * 52.5, 0.12, 2.55, 0.12);
    box(0, 2.7, a * 52.5, 8, 0.16, 0.16);
  }
  group.add(
    new T.Mesh(
      mergeGeometries(parts),
      new T.MeshLambertMaterial({ color: 0xdedbd2 }),
    ),
  );
  const canvas = document.createElement("canvas");
  canvas.width = 680;
  canvas.height = 1050;
  const ctx = canvas.getContext("2d");
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = i % 2 ? "#346546" : "#3b704f";
    ctx.fillRect(0, i * 75, 680, 75);
  }
  ctx.strokeStyle = "#ede8d8";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 678, 1048);
  ctx.strokeRect(0, 0, 680, 525);
  ctx.beginPath();
  ctx.arc(340, 525, 91, 0, 2 * Math.PI);
  ctx.stroke();
  for (const d of [-1, 1]) {
    const z = d < 0 ? 1050 : 0;
    ctx.strokeRect(138, z, 404, 165 * d);
    ctx.strokeRect(248, z, 184, 55 * d);
    ctx.beginPath();
    ctx.arc(
      340,
      z + 110 * d,
      91,
      d > 0 ? 0.65 : Math.PI + 0.65,
      d > 0 ? Math.PI - 0.65 : 2 * Math.PI - 0.65,
    );
    ctx.stroke();
  }
  const grass = new T.CanvasTexture(canvas);
  grass.colorSpace = T.SRGBColorSpace;
  const field = new T.Mesh(
    new T.PlaneGeometry(68, 105),
    new T.MeshLambertMaterial({ map: grass }),
  );
  field.rotation.x = -Math.PI / 2;
  field.position.y = 0.21;
  group.add(field);
  scene.add(group);
}
