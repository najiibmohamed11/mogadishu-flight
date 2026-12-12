import { terrain, coastline } from "./surface.js";
import { addCity } from "./city.js";
import { start, advance } from "./flight.js";
import * as T from "three";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
globalThis.fetch = async (name) => new Response(readFileSync("public/" + name));
const city = await addCity(new T.Group());
const surface = terrain(city, {
  isWater: coastline(JSON.parse(readFileSync("public/coast.json"))),
});
for (const approach of [false, true]) {
  const f = start(approach);
  for (let i = 0; i < 90 * (approach ? 76 : 38); i++) {
    const keys = new Set(
      approach
        ? f.landed
          ? ["Space"]
          : []
        : i < 26 * 90
          ? ["KeyW"]
          : i < 27.2 * 90
            ? ["ArrowDown"]
            : [],
    );
    advance(f, keys, 1 / 90, surface);
    if (f.end) break;
  }
  console.log(f.end || "OK", f.z, f.h, f.v, f.damage);
  assert.ok(!f.end && (approach ? f.landed && f.v === 0 : f.h > 35));
}
assert.ok(surface(-340, -230).height > 0);
assert.ok(surface(1600, 1200).water);
