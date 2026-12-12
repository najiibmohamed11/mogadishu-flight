import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { trafficRoutes, pose } from "./traffic.js";
import { bearing, coastline } from "./surface.js";
import { places } from "./geography.js";
const roads = new Int16Array(readFileSync("public/roads.bin").buffer);
const routes = trafficRoutes(roads);
const km4 = places.find((p) => p.name === "KM4");
const isWater = coastline(JSON.parse(readFileSync("public/coast.json")));
const p = {},
  q = {};
let count = 0,
  total = 0,
  nearKM4 = 0;
for (const r of routes) {
  for (const v of r.vehicles) {
    total++;
    if (v.kind !== "bajaaj") continue;
    count++;
    pose(r, v, 10, p);
    assert.ok(Math.abs(Math.hypot(p.dx, p.dz) - 1) < 1e-6);
    const x = (p.x + 77) * Math.cos(bearing) + (p.z - 53) * Math.sin(bearing);
    const z = -(p.x + 77) * Math.sin(bearing) + (p.z - 53) * Math.cos(bearing);
    assert.ok(Math.abs(x) > 50 || Math.abs(z) > 1600);
    assert.ok(!isWater(p.x, p.z));
    if (Math.hypot(p.x - km4.x, p.z - km4.z) < 350) nearKM4++;
  }
  // Seam and U-turn continuity. A vehicle should never jump back to the
  // opposite end of its road as its path loops.
  for (const offset of [0, r.straight, r.straight + r.bend, r.loop - r.bend]) {
    const s = offset / r.speed;
    pose(r, { offset: 0 }, r.loop / r.speed + s - 0.001, p);
    pose(r, { offset: 0 }, r.loop / r.speed + s + 0.001, q);
    assert.ok(Math.hypot(p.x - q.x, p.z - q.z) < 0.1);
  }
}
assert.ok(nearKM4 > 0);
assert.ok(count < 2500, "Keep bajaaj traffic sparse across the city");
assert.ok(count < total / 3, "Bajaaj should be a minority of road traffic");
console.log(
  count +
    " simulated bajaaj, route continuity, traffic near KM4 and airport clearance passed",
);
