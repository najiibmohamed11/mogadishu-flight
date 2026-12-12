import assert from "node:assert/strict";
import {
  places,
  roadPoints,
  pointAt,
  locationOf,
  locationName,
  course,
  districtAt,
  searchPlaces,
  degrees,
  distance,
} from "./geography.js";
import { coastline } from "./surface.js";
import coast from "./public/coast.json" with { type: "json" };

const water = coastline(coast);
const origin = { x: 0, z: 0 };
assert.equal(places.filter((p) => p.district).length, 17);
for (const p of [...places, ...roadPoints]) {
  assert.ok(distance(origin, p) < 17500, p.name);
  assert.ok(distance(p, pointAt(...locationOf(p.x, p.z))) < 0.01, p.name);
  if (p.district) assert.equal(districtAt(p), p.name);
}
for (const [query, name] of [
  ["lido", "Liido Beach"],
  ["Mogadishu Stadium", "Garoonka Muqdisho"],
  ["Hamar Weyne", "Xamar Weyne"],
  ["Medina", "Wadajir"],
  ["Digfer", "Digfer Road"],
]) {
  assert.equal(searchPlaces(query)[0].name, name);
}
assert.equal(locationName(pointAt(2.034, 45.338), water), "Xamar Weyne");
assert.equal(locationName({ x: 0, z: 4000 }, water), "Indian Ocean");
assert.equal(locationName(searchPlaces("KM4")[0], water), "KM4");
assert.equal(course(origin, { x: 0, z: -1000 }, 354).turn, "Right 6°");
assert.equal(course(origin, { x: 0, z: -1000 }, 7).turn, "Left 7°");
assert.equal(course(origin, { x: 0, z: -1000 }, 359).turn, "On course");
assert.equal(course(origin, origin, 0).turn, "Arrived");
assert.equal(degrees(course(origin, { x: -1000, z: 0 }, 0).bearing), "270°");
console.log(
  places.length +
    " places and districts, " +
    roadPoints.length +
    " streets, geographic lookup and guidance passed",
);
