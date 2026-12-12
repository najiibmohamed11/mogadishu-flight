import { areas, places } from "./geography.js";
import { aprons, taxiways } from "./airfield.js";
import { bearing } from "./surface.js";

const polygon = (points) => {
  const path = new Path2D();
  for (const [x, z] of points) path.lineTo(x, z);
  path.closePath();
  return path;
};

// Retain the roads as vector paths by kilometre so street detail stays sharp
// on zoom and drawing a tile only visits the roads that intersect it.
export function cartography(roads, outline) {
  const coast = polygon(outline),
    boundaries = areas.map(([, points]) => polygon(points)),
    pavement = [...aprons, ...taxiways].map(polygon);
  const zones = new Map();
  const sector = (x) => Math.floor(x / 1000);
  for (let i = 0; i < roads.length; i += 5) {
    const x = roads[i],
      z = roads[i + 1],
      u = roads[i + 2],
      v = roads[i + 3],
      w = roads[i + 4];
    for (let a = sector(Math.min(x, u)); a <= sector(Math.max(x, u)); a++)
      for (let b = sector(Math.min(z, v)); b <= sector(Math.max(z, v)); b++) {
        const key = a * 100 + b;
        if (!zones.has(key))
          zones.set(key, [new Path2D(), new Path2D(), new Path2D()]);
        const path = zones.get(key)[w >= 10 ? 2 : w >= 6 ? 1 : 0];
        path.moveTo(x, z);
        path.lineTo(u, v);
      }
  }
  return (ctx, x, z, w, h) => {
    const { width, height } = ctx.canvas;
    const scale = width / w;
    ctx.save();
    ctx.setTransform(scale, 0, 0, height / h, -x * scale, (-z * height) / h);
    ctx.fillStyle = "#10445b";
    ctx.fillRect(x, z, w, h);
    ctx.strokeStyle = "#14627a";
    ctx.lineWidth = 120;
    ctx.stroke(coast);
    ctx.fillStyle = "#1a2e43";
    ctx.fill(coast);
    ctx.clip(coast);
    const paths = [];
    for (let a = sector(x - 20); a <= sector(x + w + 20); a++)
      for (let b = sector(z - 20); b <= sector(z + h + 20); b++) {
        const zone = zones.get(a * 100 + b);
        if (zone) paths.push(zone);
      }
    ctx.lineCap = "round";
    ["#344d65", "#466482", "#7595ad"].forEach((color, tier) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(
        [4, 7, 12][tier],
        [1.04, 1.45, 2.5][tier] / scale,
      );
      for (const group of paths) ctx.stroke(group[tier]);
    });
    ctx.strokeStyle = "#839db6";
    ctx.lineWidth = 1.6 / scale;
    ctx.setLineDash([6 / scale, 10 / scale]);
    for (const path of boundaries) ctx.stroke(path);
    ctx.setLineDash([]);
    ctx.translate(-77, 53);
    ctx.rotate(bearing);
    ctx.fillStyle = "#798fa2";
    for (const path of pavement) ctx.fill(path);
    ctx.fillStyle = "#d4e5f4";
    ctx.fillRect(-22.5, -1592, 45, 3184);
    ctx.fillStyle = "#213b57";
    for (let i = -1540; i < 1560; i += 58) ctx.fillRect(-3, i, 6, 29);
    ctx.restore();
  };
}

export function movingMap(canvas, paint) {
  const ctx = canvas.getContext("2d"),
    base = document.createElement("canvas");
  base.width = 1000;
  base.height = 1000;
  // Preserve true bearings even when the panel changes aspect ratio.
  new ResizeObserver(([{ contentRect: r }]) => {
    if (r.width)
      canvas.height = Math.round((canvas.width * r.height) / r.width);
  }).observe(canvas);
  let origin = null,
    scale;
  return (position, yaw, target) => {
    const { x, z } = position;
    // Repaint the cached neighbourhood only after ~1.5 km of travel.
    const w = canvas.width,
      h = canvas.height;
    scale = w / 6800;
    if (
      !origin ||
      Math.abs(origin.x - x) * scale > 230 ||
      Math.abs(origin.z - z) * scale > 230
    ) {
      origin = { x, z };
      paint(
        base.getContext("2d"),
        x - 500 / scale,
        z - 500 / scale,
        1000 / scale,
        1000 / scale,
      );
    }
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.drawImage(
      base,
      (origin.x - x) * scale - 500,
      (origin.z - z) * scale - 500,
    );
    ctx.shadowColor = "#071422";
    ctx.shadowBlur = 5;
    ctx.textAlign = "center";
    ctx.fillStyle = "white";
    ctx.font = "bold 20px Inter";
    ctx.fillText("N", 26 - w / 2, 41 - h / 2);
    ctx.font = "600 21px Inter";
    const used = [
      [-30, -28, 30, 28],
      [-w / 2, -h / 2, 45 - w / 2, 54 - h / 2],
      [w / 2 - 78, -h / 2, w / 2, 76 - h / 2],
    ];
    for (const p of places) {
      const a = (p.x - x) * scale,
        b = (p.z - z) * scale;
      if (Math.abs(a) > w / 2 || Math.abs(b) > h / 2 - 20) continue;
      const radius = ctx.measureText(p.name).width / 2 + 10;
      const left = Math.max(-w / 2 + radius, Math.min(w / 2 - radius, a));
      if (
        used.some(
          ([l, t, r, d]) =>
            left + radius > l && left - radius < r && b + 15 > t && b - 15 < d,
        )
      )
        continue;
      used.push([left - radius, b - 15, left + radius, b + 15]);
      ctx.fillStyle = p.district ? "#d1e0f2" : "#fff";
      ctx.fillText(p.name, left, b + 6);
    }
    if (target) {
      const dx = (target.x - x) * scale,
        dz = (target.z - z) * scale;
      const ratio = Math.max(
        1,
        Math.abs(dx) / (w / 2 - 15),
        Math.abs(dz) / (h / 2 - 15),
      );
      ctx.strokeStyle = ctx.fillStyle = "#ffd078";
      ctx.lineWidth = 4;
      ctx.setLineDash([11, 8]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(dx, dz);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(dx / ratio, dz / ratio, 9, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.rotate(yaw);
    ctx.fillStyle = "#75eeea";
    ctx.strokeStyle = "#071e33";
    ctx.lineWidth = 4;
    ctx.lineJoin = "round";
    const arrow = new Path2D("M0 -25 L19 20 L0 12 L-19 20Z");
    ctx.stroke(arrow);
    ctx.fill(arrow);
    ctx.restore();
  };
}

export function compass(canvas) {
  const ctx = canvas.getContext("2d");
  ctx.textAlign = "center";
  return (yaw, delta) => {
    ctx.clearRect(0, 0, 720, 100);
    for (let tick = Math.floor(yaw / 5) * 5 - 55; tick < yaw + 55; tick += 5) {
      const x = 360 + 7 * (tick - yaw),
        n = ((tick % 360) + 360) % 360;
      ctx.fillStyle = n % 15 ? "#ffffffaf" : "white";
      ctx.fillRect(x, 65, 2, n % 15 ? 9 : 17);
      if (n % 15 === 0 && Math.abs(x - 360) > 90) {
        ctx.font = n % 45 === 0 ? "700 29px Inter" : "550 23px Inter";
        ctx.fillText(
          ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][n / 45] ?? n,
          x,
          49,
        );
      }
    }
    if (delta != null) {
      const x = 360 + 7 * Math.max(-40, Math.min(40, delta));
      ctx.fillStyle = "#ffd078";
      ctx.beginPath();
      ctx.moveTo(x, 69);
      ctx.lineTo(x + 10, 82);
      ctx.lineTo(x, 95);
      ctx.lineTo(x - 10, 82);
      ctx.fill();
    }
  };
}
