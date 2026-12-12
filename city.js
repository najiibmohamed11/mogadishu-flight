import { addTraffic } from "./traffic.js";
import { stadium, stadiumHeight } from "./stadium.js";
import { hash, roofColor } from "./palette.js";
import * as T from "three";

// In the immediate neighbourhood extrude the original OpenMapTiles outer
// rings. Beyond that, render the simpler oriented envelopes from blocks.bin.
function plaster(detailed = false, scene) {
  const material = new T.MeshLambertMaterial({ vertexColors: detailed });
  material.customProgramCacheKey = () => (detailed ? "outer-ring" : "envelope");
  material.onBeforeCompile = (shader) => {
    // The same streamed, georeferenced canvas as the terrain. Roof UVs are
    // metre positions, so even non-rectangular roofs align across tile seams.
    const photo =
      detailed &&
      scene?.parent?.getObjectByName("MogadishuTerrain")?.userData.photo;
    if (photo) {
      shader.uniforms.roofPhoto = { value: photo.tex };
      shader.uniforms.roofBounds = { value: photo.bounds };
    }
    shader.vertexShader =
      "varying vec3 facade;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
 #include <begin_vertex>
 ${
   detailed
     ? "facade=vec3(uv,normal.y);"
     : `
 float span=length(instanceMatrix[abs(normal.x)>.5 ? 2 : 0].xyz);
 facade=vec3(uv*max(vec2(1.),floor(vec2(span/3.,length(instanceMatrix[1].xyz)/3.3))),normal.y);
 `
 }
 `,
      );
    shader.fragmentShader =
      (photo ? "uniform sampler2D roofPhoto;uniform vec4 roofBounds;\n" : "") +
      "varying vec3 facade;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
 #include <color_fragment>
 vec2 p=fract(facade.xy);
 float visibility=1.-smoothstep(480.,2300.,vViewPosition.z);
 float variant=fract(diffuseColor.r*18.+diffuseColor.b*13.);
 if(facade.z<.48){
   vec2 s=abs(p-vec2(.5,.51));
   vec3 wall=${detailed ? "diffuseColor.rgb" : "mix(diffuseColor.rgb,vec3(.58,.46,.36),.78)"};
   float wide=step(.48,variant);
   float width=.19+.095*wide;
   vec3 trim=wall*.45+vec3(.22,.19,.16);
   vec3 paint=wall;
   if(p.y<.075||p.y>.97)paint=trim*.8;
   if(p.x<.035||p.x>.965)paint=wall*(.77+.17*wide);
   if(s.x<width+.045&&s.y<.285)paint=trim;
   if(s.x<width&&s.y<.24){
     float tint=fract(dot(floor(facade.xy),vec2(.38,.615))+variant);
     paint=mix(vec3(.016,.026,.029),vec3(.097,.145,.17),tint)*(.62+p.y);
     if(s.x<.014||p.y>.67&&p.y<.69)paint=trim*.53;
   }
   if(p.y<.303&&p.y>.26&&s.x<width+.06)paint=trim*1.24;
   if(p.y<.26&&p.y>.205&&s.x<width+.05)paint=wall*.53;
   if(wide>.5&&p.y<.18&&s.x<.38){
     paint=wall*.45;
     if(p.y>.145||fract(p.x*14.)>.87)paint=trim;
   }
   diffuseColor.rgb=mix(wall*.77,paint,visibility)*(.79+.21*p.y);
 }else{
   ${
     photo
       ? `
   vec2 roofUv=(vec2(.5)+vec2(facade.x,-facade.y)/40000.-roofBounds.xy)/roofBounds.zw;
   vec4 tile=texture2D(roofPhoto,roofUv);
   vec2 edge=min(roofUv,1.-roofUv);
   float cover=smoothstep(0.,.15,min(edge.x,edge.y))*tile.a;
   diffuseColor.rgb=mix(diffuseColor.rgb,tile.rgb*1.05,.88*cover);
   `
       : ""
   }
   float ridge=step(.92,fract(facade.x*3.3));
   float grit=fract(sin(dot(floor(facade.xy*3.),vec2(41.73,81.27)))*5734.);
   diffuseColor.rgb*=1.+visibility*(.12*(grit-.5)-.18*ridge);
 }
 `,
      );
  };
  return material;
}

function roadMaterial() {
  const paving = new T.MeshLambertMaterial({
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  paving.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 lane;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
 #include <begin_vertex>
 float width=length(instanceMatrix[2].xyz)+.01;
 lane=vec3(position.x*length(instanceMatrix[0].xyz),position.z*width,width);
 `,
      );
    shader.fragmentShader =
      "varying vec3 lane;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
 #include <color_fragment>
 float side=lane.z*.5-abs(lane.y);
 float mask=1.-smoothstep(200.,900.,vViewPosition.z);
 if(lane.z>=8.){
   if(side<.78)diffuseColor.rgb=vec3(.31,.26,.21);
   if(side<.86&&side>.72)diffuseColor.rgb=vec3(.056,.043,.038);
   if(abs(side-1.12)<.086||(abs(lane.y)<.115&&fract(lane.x*.125)<.45))
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.79,.75,.58),mask);
   if(lane.z>11.&&abs(lane.y)<.42)diffuseColor.rgb=vec3(.37,.23,.12);
 }
 float grain=fract(sin(dot(floor(lane.xy*8.),vec2(11.27,7.13)))*1112.);
 diffuseColor.rgb*=1.+.2*mask*(grain-.5);
 `,
      );
  };
  return paving;
}

async function read(name) {
  const r = await fetch(name);
  if (!r.ok) throw new Error("Missing map data " + name);
  return new Int16Array(await r.arrayBuffer());
}
export async function addCity(scene, gpu, mobile = false) {
  const [buildings, roads, mosques, outlines] = await Promise.all([
    read("blocks.bin"),
    read("roads.bin"),
    read("mosques.bin"),
    read("outlines.bin"),
  ]);
  if (typeof document !== "undefined") stadium(scene);
  const cube = new T.BoxGeometry(),
    flat = new T.PlaneGeometry().rotateX(-Math.PI / 2);
  const walls = gpu ? gpu.envelope() : plaster(),
    paving = gpu ? gpu.road() : roadMaterial();
  const shadow = new T.MeshBasicMaterial({
    color: 0x241d27,
    transparent: true,
    opacity: 0.47,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -3,
  });
  const matrix = new T.Matrix4(),
    scale = new T.Vector3();
  function place(mesh, i, x, y, z, w, h, d, t) {
    mesh.setMatrixAt(
      i,
      matrix
        .makeRotationY(-t)
        .scale(scale.set(w, h, d))
        .setPosition(x, y, z),
    );
  }
  // Schematic mosque silhouettes on mapped worship points.
  const limestone = new T.MeshLambertMaterial({ color: 0xeee0c4 });
  const glazed = new T.MeshLambertMaterial({ color: 0x559b93 });
  const tower = new T.InstancedMesh(
    new T.CylinderGeometry(1.15, 1.6, 1, 10),
    limestone,
    mosques.length,
  );
  const balcony = new T.InstancedMesh(
    new T.CylinderGeometry(2, 1.7, 1, 10),
    limestone,
    mosques.length,
  );
  const cap = new T.InstancedMesh(
    new T.ConeGeometry(1.3, 5, 10),
    glazed,
    mosques.length,
  );
  const dome = new T.InstancedMesh(
    new T.SphereGeometry(1, 12, 8),
    glazed,
    mosques.length / 2,
  );
  const hall = new T.InstancedMesh(cube, limestone, mosques.length / 2);
  for (let i = 0; i < mosques.length; i += 2) {
    const x = mosques[i],
      z = mosques[i + 1],
      h = 24 + Math.abs(x % 13);
    place(hall, i / 2, x, 6, z, 18, 12, 17, 0);
    place(dome, i / 2, x, 12, z, 5, 5.8, 5, 0);
    for (let j = 0; j < 2; j++) {
      const u = x + (j ? 8 : -8);
      place(tower, i + j, u, h / 2, z + 7, 1, h, 1, 0);
      place(balcony, i + j, u, h - 5, z + 7, 1, 1.7, 1, 0);
      place(cap, i + j, u, h + 2.5, z + 7, 1, 1, 1, 0);
    }
  }
  scene.add(tower, balcony, cap, dome, hall);
  const crown = new T.IcosahedronGeometry(1, 0);
  // Shared clusters have irregular leaf edges, with highlights on the canopy.
  const leafColors = [];
  const vertex = crown.getAttribute("position");
  for (let i = 0; i < vertex.count; i++) {
    const x = vertex.getX(i),
      y = vertex.getY(i),
      z = vertex.getZ(i);
    const tone = 0.72 + 0.29 * y + 0.19 * Math.sin(x * 43 + y * 19 + z * 31);
    leafColors.push(tone, tone, tone);
    const radius = 0.97 + 0.18 * Math.cos(x * 25 + z * 12 - y * 3);
    vertex.setXYZ(i, x * radius, y * radius, z * radius);
  }
  crown.setAttribute("color", new T.Float32BufferAttribute(leafColors, 3));
  crown.computeVertexNormals();
  const leaves = new T.MeshLambertMaterial({ vertexColors: true });
  const greens = [0x426139, 0x55734b, 0x2d4926, 0x365746].map(
    (c) => new T.Color(c),
  );

  const roadCount = mobile
    ? roads.filter((width, index) => index % 5 === 4 && width >= 8).length
    : roads.length / 5;
  const roadGeometry = flat.clone();
  const laneSize = new T.InstancedBufferAttribute(
    new Float32Array(roadCount * 2),
    2,
  );
  if (gpu) roadGeometry.setAttribute("laneSize", laneSize);
  const streets = new T.InstancedMesh(roadGeometry, paving, roadCount);
  const colors = [0xb29c7f, 0x927e6b, 0x66615e, 0x535252].map(
    (c) => new T.Color(c),
  );
  for (let i = 0, j = 0; i < roads.length; i += 5) {
    const x = roads[i],
      z = roads[i + 1],
      dx = roads[i + 2] - x,
      dz = roads[i + 3] - z,
      w = roads[i + 4];
    if (mobile && w < 8) continue;
    place(
      streets,
      j,
      x + dx / 2,
      0.025 + w * 0.003,
      z + dz / 2,
      Math.hypot(dx, dz) + w * 0.4,
      1,
      w,
      Math.atan2(dz, dx),
    );
    laneSize.setXY(j, Math.hypot(dx, dz) + w * 0.4, w);
    streets.setColorAt(j++, colors[w >= 10 ? 3 : w >= 8 ? 2 : w >= 5 ? 1 : 0]);
  }
  // Close up, show lane markings and kerbs. With increasing altitude
  // let the photographed roads, junctions and medians show through.
  paving.transparent = true;
  paving.depthWrite = false;
  streets.renderOrder = -2;
  streets.receiveShadow = true;
  scene.add(streets);
  const updateTraffic = addTraffic(scene, roads, mobile);
  const cells = new Map(),
    size = 460,
    grid = new Map();
  const offsets = new Uint32Array(buildings.length / 6),
    heights = new Float32Array(offsets.length);
  const gridID = (x, z) => Math.floor(x / 64) + 1000 * Math.floor(z / 64);
  let q = 0;
  for (let i = 0; i < buildings.length; i += 6) {
    const x = buildings[i],
      z = buildings[i + 1],
      a = (x + 77) * 0.64 + (z - 53) * 0.768,
      b = (z - 53) * 0.64 - (x + 77) * 0.768;
    offsets[i / 6] = q;
    q += outlines[q] * 2 + 1;
    if (a > -450 && a < -110 && b > -375 && b < -105) continue;
    const cx = Math.floor(x / size),
      cz = Math.floor(z / size),
      id = cx + 100 * cz;
    if (!cells.has(id))
      cells.set(id, {
        x: (cx + 0.5) * size,
        z: (cz + 0.5) * size,
        indices: [],
      });
    cells.get(id).indices.push(i);
    const seed = hash(x, z),
      w = buildings[i + 2] / 10,
      d = buildings[i + 3] / 10;
    const h =
      buildings[i + 5] === 5
        ? 3.75 +
          3.23 *
            Math.floor(
              Math.pow((seed % 997) / 997, 2.4) * Math.min(9, (w * d) / 64),
            )
        : buildings[i + 5] || 4;
    heights[i / 6] = h;
    const radius = Math.hypot(w, d) * 0.5 + 1;
    for (
      let X = Math.floor((x - radius) / 64);
      X <= Math.floor((x + radius) / 64);
      X++
    )
      for (
        let Z = Math.floor((z - radius) / 64);
        Z <= Math.floor((z + radius) / 64);
        Z++
      ) {
        const key = X + Z * 1000;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(i);
      }
  }
  let nearWalls;
  const water = new T.CylinderGeometry(0.76, 0.8, 1.64, 7);
  const tanks = new T.MeshLambertMaterial({ color: 0x464744 });
  const importance = (i) =>
    buildings[i + 2] * buildings[i + 3] * heights[i / 6];
  for (const cell of cells.values()) {
    cell.indices.sort((a, b) => importance(b) - importance(a));
    const ids = mobile ? cell.indices.slice(0, 600) : cell.indices;
    const homes = new T.InstancedMesh(cube, walls, ids.length);
    const shade = new T.InstancedMesh(flat, shadow, mobile ? 0 : ids.length);
    const trees = new T.InstancedMesh(
      crown,
      leaves,
      mobile ? 0 : Math.ceil(ids.length / 5) * 3,
    );
    const equipment = new T.InstancedMesh(
      water,
      tanks,
      mobile ? 0 : Math.ceil(ids.length / 7),
    );
    let treeCount = 0;
    ids.forEach((i, j) => {
      const x = buildings[i],
        z = buildings[i + 1],
        w = buildings[i + 2] / 10,
        d = buildings[i + 3] / 10,
        t = buildings[i + 4] / 1000;
      const seed = hash(x, z),
        h = heights[i / 6];
      // Leave the entire airfield and its approaches unobstructed.
      const cross = (x + 77) * 0.64 + (z - 53) * 0.768,
        along = (z - 53) * 0.64 - (x + 77) * 0.768;
      if (
        !mobile &&
        j % 5 === 0 &&
        (Math.abs(along) > 1900 || cross < -510 || cross > 380)
      ) {
        const r = 2.1 + (seed % 31) / 10;
        for (let k = 0; k < 3; k++) {
          const a = t + k * 2.09;
          const ix = treeCount++;
          place(
            trees,
            ix,
            x + (w / 2 + 1) * Math.cos(t) + r * 0.43 * Math.sin(a),
            r * (k === 1 ? 1.42 : 0.93),
            z + (w / 2 + 1) * Math.sin(t) + r * 0.49 * Math.cos(a),
            r * 0.79,
            r * 0.89,
            r * 0.83,
            a,
          );
          trees.setColorAt(ix, greens[(seed + k) % 4]);
        }
      }
      if (!mobile && j % 7 === 0)
        place(equipment, j / 7, x, h + 0.69, z, 1, 1, 1, t);
      place(homes, j, x, h / 2, z, w, h, d, t);
      homes.setColorAt(j, roofColor(seed));
      if (!mobile)
        place(
          shade,
          j,
          x + h * 0.44,
          0.11,
          z - h * 0.34,
          w + 1 + h * 0.36,
          1,
          d + 1 + h * 0.29,
          t,
        );
    });
    trees.count = treeCount;
    // Compute conservative bounds before changing instance counts for LOD.
    const radius = new T.Sphere(
      new T.Vector3(cell.x, 12, cell.z),
      size * 0.72 + 150,
    );
    for (const obj of [homes, shade, trees, equipment])
      obj.boundingSphere = radius;
    scene.add(homes, shade, trees, equipment);
    Object.assign(cell, { trees, homes, shade, equipment });
  }
  // Send immutable geography once. Keep drawing the lightweight envelopes
  // while the worker triangulates the next cells ahead of the flight.
  const worker =
    typeof Worker === "undefined"
      ? null
      : new Worker(new URL("./district.worker.js", import.meta.url), {
          type: "module",
        });
  const detailRange = mobile ? 750 : 1580;
  const releaseRange = mobile ? 1000 : 2180;
  let pending = 0,
    lastX = Infinity,
    lastZ = Infinity,
    lastAltitude = Infinity;
  if (worker) {
    worker.postMessage({ buildings, outlines, offsets, heights });
    worker.onmessage = ({ data: { id, buffers } }) => {
      const cell = cells.get(id);
      pending--;
      cell.busy = false;
      if (cell.range > releaseRange) return;
      const g = new T.BufferGeometry();
      for (const [name, size] of [
        ["position", 3],
        ["normal", 3],
        ["color", 3],
        ["uv", 2],
      ])
        g.setAttribute(
          name,
          new T.BufferAttribute(buffers[name], size, name === "color"),
        );
      g.setIndex(new T.BufferAttribute(buffers.index, 1));
      g.boundingSphere = cell.homes.boundingSphere;
      nearWalls ??= gpu
        ? gpu.facade(
            scene.parent.getObjectByName("MogadishuTerrain").userData.photo,
          )
        : plaster(true, scene);
      cell.detailed = new T.Mesh(g, nearWalls);
      cell.homes.visible = false;
      scene.add(cell.detailed);
    };
  }
  let queue = [];
  function updateCity(x, z, dx = 0, dz = 0, altitude = 0, time = 0) {
    updateTraffic(x, z, altitude, time);
    paving.opacity =
      1 -
      0.87 * T.MathUtils.smoothstep(altitude, 70, 450) -
      0.13 * T.MathUtils.smoothstep(altitude, 450, 1100);
    streets.visible = altitude < 1100;
    if (
      Math.hypot(x - lastX, z - lastZ) > 65 ||
      (mobile && Math.abs(altitude - lastAltitude) > 80)
    ) {
      lastX = x;
      lastZ = z;
      lastAltitude = altitude;

      queue = [];
      for (const [id, cell] of cells) {
        const range = Math.hypot(cell.x - x, cell.z - z);
        const heightOffset = mobile ? altitude * 2 : 0;
        cell.range = Math.hypot(range, heightOffset);
        if (cell.detailed && cell.range > releaseRange) {
          scene.remove(cell.detailed);
          cell.detailed.geometry.dispose();
          cell.detailed = null;
        }
        const ahead = Math.hypot(
          cell.x - x - dx * 3,
          cell.z - z - dz * 3,
          heightOffset,
        );
        if (
          !cell.detailed &&
          !cell.busy &&
          Math.min(cell.range, ahead) < detailRange
        )
          queue.push({ cell, id, priority: cell.range + ahead });
        // Keep all silhouettes out to 3 km. Cull smaller structures first
        // only once haze and the aerial base take over in the distance.
        const fade = T.MathUtils.smoothstep(
          range,
          mobile ? 1100 : 3000,
          mobile ? 4600 : 8300,
        );
        cell.homes.count = Math.ceil(
          cell.homes.instanceMatrix.count * (1 - fade) ** 2,
        );
        cell.homes.visible = !cell.detailed && cell.homes.count > 0;
        cell.shade.visible = !mobile && range < 3100;
        cell.trees.visible = range < 2050 && cell.trees.count > 0;
        cell.equipment.visible = !mobile && range < 1250;
      }
      queue.sort((a, b) => b.priority - a.priority);
    }
    while (worker && queue.length && pending < 1) {
      const { id, cell } = queue.pop();
      worker.postMessage({
        id,
        indices: mobile
          ? cell.indices.slice(0, cell.homes.instanceMatrix.count)
          : cell.indices,
      });
      cell.busy = true;
      pending++;
    }
  }
  updateCity.heightAt = (x, z) => {
    let max = stadiumHeight(x, z);
    for (const i of grid.get(gridID(x, z)) ?? []) {
      const X = (x - buildings[i]) * 10,
        Z = (z - buildings[i + 1]) * 10;
      const offset = offsets[i / 6],
        n = outlines[offset];
      let inside = false;
      for (let a = 0, b = n - 1; a < n; b = a++) {
        const k = offset + 1 + 2 * a,
          l = offset + 1 + 2 * b;
        const z1 = outlines[k + 1],
          z2 = outlines[l + 1];
        if (
          z1 > Z !== z2 > Z &&
          X < outlines[k] + ((outlines[l] - outlines[k]) * (Z - z1)) / (z2 - z1)
        )
          inside = !inside;
      }
      if (inside) max = Math.max(max, heights[i / 6]);
    }
    for (let i = 0; i < mosques.length; i += 2) {
      const dx = Math.abs(x - mosques[i]),
        dz = z - mosques[i + 1];
      if (dx <= 9 && Math.abs(dz) <= 8.5)
        max = Math.max(max, Math.hypot(dx, dz) < 5 ? 17.8 : 12);
      if (Math.abs(dx - 8) < 1.6 && Math.abs(dz - 7) < 1.6)
        max = Math.max(max, 29 + Math.abs(mosques[i] % 13));
    }
    return max;
  };
  updateCity.roads = roads;
  return updateCity;
}
