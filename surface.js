import { pavedAt, parked, hangars, tower } from "./airfield.js";
export const bearing = (50.2 * Math.PI) / 180;
export function coastline(coast) {
  const outline = [
    ...coast,
    [45000, -22000],
    [45000, -45000],
    [-45000, -45000],
    [-45000, 24000],
  ];
  return function isWater(x, z) {
    let inside = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const [a, b] = outline[i],
        [c, d] = outline[j];
      if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a)
        inside = !inside;
    }
    return !inside;
  };
}
export function terrain(city, world) {
  const cos = Math.cos(bearing),
    sin = Math.sin(bearing);
  function surface(x, z) {
    const east = x * cos - z * sin - 77,
      south = x * sin + z * cos + 53;
    let height = city.heightAt(east, south);
    if (x < -316 && x > -381 && z > -350 && z < -152) height = 13;
    if (x < -381 && x > -417 && z > -294 && z < -208) height = 33;
    const dx = Math.abs(x - tower[0]),
      dz = Math.abs(z - tower[1]);
    if (dx <= 22 && dz <= 20) height = Math.hypot(dx, dz) < 10 ? 44 : 8;
    for (const [a, b, w, d] of hangars)
      if (Math.abs(x - a) < w / 2 && Math.abs(z - b) < d / 2) height = 14;
    for (const [a, b] of parked)
      if (Math.abs(x - a) < 19 && Math.abs(z - b) < 16) height = 10;
    const paved = pavedAt(x, z);
    return { paved, height, water: !paved && world.isWater(east, south) };
  }
  return surface;
}
