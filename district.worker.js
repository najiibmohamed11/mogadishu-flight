import * as T from "three";
import { shadeColor, hash, roofColor, finishes } from "./palette.js";
// ShapeGeometry triangulation handles concave neighbourhood blocks. Each
// detailed cell shares one draw call and is freed when the player moves on.
function district(
  cell,
  buildings,
  outlines,
  offsets,
  heights,

  finishes,
) {
  const positions = [],
    normals = [],
    uv = [],
    colors = [],
    indices = [];
  let n = 0;
  function point(x, y, z, u, v, color, nx, ny, nz) {
    positions.push(x, y, z);
    uv.push(u, v);
    colors.push(color.r * 255, color.g * 255, color.b * 255);
    normals.push(nx, ny, nz);
    return n++;
  }
  for (const i of cell.indices) {
    const x = buildings[i],
      z = buildings[i + 1],
      seed = hash(x, z),
      h = heights[i / 6];
    const offset = offsets[i / 6],
      count = outlines[offset];
    const ring = [];
    for (let k = 0; k < count; k++)
      ring.push(
        new T.Vector2(
          x + outlines[offset + 1 + 2 * k] / 10,
          z + outlines[offset + 2 + 2 * k] / 10,
        ),
      );
    const floors = Math.max(1, Math.round(h / 3.3));
    const paint = finishes[seed % finishes.length];
    const pitched = count === 4 && h < 13 && seed % 5 < 3;
    const top = pitched ? h - Math.min(1.8, buildings[i + 3] * 0.016) : h;
    const edge =
      ring[0].distanceToSquared(ring[1]) > ring[1].distanceToSquared(ring[2])
        ? 0
        : 1;
    const roof = roofColor(seed);
    for (let j = 0; j < count; j++) {
      const a = ring[j],
        b = ring[(j + 1) % count],
        dx = b.x - a.x,
        dz = b.y - a.y,
        w = Math.hypot(dx, dz);
      if (w < 0.01) continue;
      const cols = Math.max(1, Math.round(w / 3.15));
      const nx = dz / w,
        nz = -dx / w;
      let p = n;
      point(a.x, 0, a.y, 0, 0, paint, nx, 0, nz);
      point(a.x, top, a.y, 0, floors, paint, nx, 0, nz);
      point(b.x, top, b.y, cols, floors, paint, nx, 0, nz);
      point(b.x, 0, b.y, cols, 0, paint, nx, 0, nz);
      indices.push(p, p + 1, p + 2, p, p + 2, p + 3);
      if (!pitched) {
        // Cap the wall, with a darker band where the parapet shades the roof.
        p = n;
        const cap = Math.min(0.5, w * 0.12);
        const c = paint;
        point(a.x, h, a.y, a.x, a.y, c, 0, 1, 0);
        point(
          a.x + dx * 0.037 - nx * cap,
          h,
          a.y + dz * 0.037 - nz * cap,
          a.x,
          a.y,
          c,
          0,
          1,
          0,
        );
        point(
          b.x - dx * 0.037 - nx * cap,
          h,
          b.y - dz * 0.037 - nz * cap,
          b.x,
          b.y,
          c,
          0,
          1,
          0,
        );
        point(b.x, h, b.y, b.x, b.y, c, 0, 1, 0);
        indices.push(p, p + 1, p + 2, p, p + 2, p + 3);
        p = n;
        point(a.x, h, a.y, a.x, a.y, shadeColor, -nx, 0, -nz);
        point(a.x, h - 0.47, a.y, a.x, a.y, shadeColor, -nx, 0, -nz);
        point(b.x, h - 0.47, b.y, b.x, b.y, shadeColor, -nx, 0, -nz);
        point(b.x, h, b.y, b.x, b.y, shadeColor, -nx, 0, -nz);
        indices.push(p, p + 1, p + 2, p, p + 2, p + 3);
      }
      if (pitched) {
        const tip = ring[(j + edge) % 2 ? j : (j + 3) % 4],
          far = ring[(j + edge) % 2 ? (j + 1) % 4 : j];
        const u = 0.33 * (tip.x + far.x) + 0.34 * x,
          v = 0.33 * (tip.y + far.y) + 0.34 * z;
        const slope =
          (h - top) / Math.max(1, Math.abs((u - a.x) * nx + (v - a.y) * nz));
        const s = 1 / Math.hypot(1, slope);
        p = n;
        function panel(X, Y, Z) {
          point(X, Y, Z, X, Z, roof, nx * slope * s, s, nz * slope * s);
        }
        panel(a.x, top, a.y);
        panel(u, h, v);
        panel(b.x, top, b.y);
        indices.push(p, p + 1, p + 2);
        if ((j + edge) % 2 === 0) {
          const adj = ring[(j + 2) % 4];
          panel(
            0.33 * (b.x + adj.x) + 0.34 * x,
            h,
            0.33 * (b.y + adj.y) + 0.34 * z,
          );
          indices.push(p + 2, p + 1, p + 3);
        }
      }
    }
    if (!pitched) {
      const base = n;
      for (const p of ring) point(p.x, h - 0.4, p.y, p.x, p.y, roof, 0, 1, 0);
      const faces = T.ShapeUtils.triangulateShape(ring, []);
      for (const [a, b, c] of faces) indices.push(base + a, base + c, base + b);
    }
  }
  return {
    position: new Float32Array(positions),
    normal: new Float32Array(normals),
    uv: new Float32Array(uv),
    color: new Uint8Array(colors),
    index: n < 65535 ? new Uint16Array(indices) : new Uint32Array(indices),
  };
}
let data;
self.onmessage = ({ data: message }) => {
  if (message.buildings) {
    data = message;
    return;
  }
  const { buildings, outlines, offsets, heights } = data;
  const buffers = district(
    message,
    buildings,
    outlines,
    offsets,
    heights,
    finishes,
  );
  self.postMessage(
    { id: message.id, buffers },
    Object.values(buffers).map((a) => a.buffer),
  );
};
