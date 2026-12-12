import * as T from "three";
import L from "leaflet";
import { locationOf } from "./geography.js";
export const source =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
// Two overlapping aerial scales. Keep the current atlas on screen while
// newly visible tiles decode. Upload a complete neighbourhood once per move.
function atlas() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1280;
  const ctx = canvas.getContext("2d"),
    tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const bounds = new T.Vector4(0, 0, 1, 1);
  let last = "",
    cache = new Map(),
    timer,
    version = 0;
  function update(lat, lon, z) {
    const n = 2 ** z;
    const x = Math.floor((n * (lon + 180)) / 360) - 2,
      y =
        Math.floor(
          (n * (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI)) / 2,
        ) - 2;
    const key = [x, y, z].join(":");
    if (key === last) return;
    last = key;
    const token = ++version;
    clearTimeout(timer);
    const west = ((x / n) * 360 - 180 - 45.30472) * 111250;
    const north = (row) =>
      ((Math.atan(Math.sinh(Math.PI * (1 - (2 * row) / n))) * 180) / Math.PI -
        2.01444) *
      110575;
    const next = new Map(),
      tiles = [];
    function commit() {
      if (token !== version) return;
      if (!tiles.some((t) => t.img.naturalWidth)) return;
      bounds.set(
        0.5 + west / 40000,
        0.5 + north(y + 5) / 40000,
        (((5 * 360) / n) * 111250) / 40000,
        (north(y) - north(y + 5)) / 40000,
      );
      ctx.clearRect(0, 0, 1280, 1280);
      for (const { a, b, img } of tiles)
        if (img.complete && img.naturalWidth)
          ctx.drawImage(img, a * 256, b * 256);
      tex.needsUpdate = true;
    }
    for (let a = 0; a < 5; a++)
      for (let b = 0; b < 5; b++) {
        const url = L.Util.template(source, { z, x: x + a, y: y + b });
        let entry = cache.get(url);
        if (!entry) {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.src = url;
          entry = { img, ready: img.decode().catch(() => null) };
        }
        next.set(url, entry);
        tiles.push({ a, b, ...entry });
      }
    cache = next;
    timer = setTimeout(commit, 950);
    Promise.all(tiles.map((t) => t.ready)).then(() => {
      if (token === version) {
        clearTimeout(timer);
        commit();
      }
    });
  }
  return { tex, bounds, update };
}
export function localImagery(land, mobile) {
  const detail = atlas(),
    wide = atlas();
  land.userData.photo = { ...detail, wide };
  const previous = land.material.onBeforeCompile;
  land.material.onBeforeCompile = (shader) => {
    previous(shader);
    for (const [key, grid] of [
      ["far", wide],
      ["near", detail],
    ]) {
      shader.uniforms[key + "Air"] = { value: grid.tex };
      shader.uniforms[key + "Bounds"] = { value: grid.bounds };
    }
    shader.fragmentShader =
      `
 uniform sampler2D farAir, nearAir;
 uniform vec4 farBounds,nearBounds;
 vec3 aerialLayer(vec3 base,sampler2D photo,vec4 bounds,vec2 coord){
 vec2 st=(coord-bounds.xy)/bounds.zw;
 vec4 tile=texture2D(photo,st);
 vec2 edge=min(st,1.-st);
 return mix(base,tile.rgb*1.12,tile.a*smoothstep(.0,.14,min(edge.x,edge.y)));
 }
 ` +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
 #include <map_fragment>
 diffuseColor.rgb=aerialLayer(diffuseColor.rgb,farAir,farBounds,vMapUv);
 diffuseColor.rgb=aerialLayer(diffuseColor.rgb,nearAir,nearBounds,vMapUv);
 `,
      );
  };
  let lastTime = -1,
    px = Infinity,
    pz = Infinity;
  let wasInspecting = false;
  return (p, t, dx, dz, inspect) => {
    const minimumInterval = mobile ? 0.85 : 0.42;
    if (
      inspect === wasInspecting &&
      t >= lastTime &&
      t - lastTime < minimumInterval &&
      Math.hypot(p.x - px, p.z - pz) < 180
    )
      return;
    wasInspecting = inspect;
    lastTime = t;
    px = p.x;
    pz = p.z;
    const [lat, lon] = locationOf(p.x + dx * 1.5, p.z + dz * 1.5);
    wide.update(lat, lon, 15);
    detail.update(lat, lon, inspect || p.y < 60 ? 18 : p.y < 650 ? 17 : 16);
  };
}
