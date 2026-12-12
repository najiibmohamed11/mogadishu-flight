import * as T from "three";

const V = T.Vector3;
const clamp = (x) => Math.max(0, Math.min(1, x));
const rand = (lo, hi) => lo + (hi - lo) * Math.random();
const tau = Math.PI * 2;
const up = new V(0, 1, 0);

// Turbulent density and temperature fields for the visible fluid layers.
// All maps are generated once and shared by both renderers.
function textures() {
  const lut = Float32Array.from({ length: 256 * 256 }, () => Math.random());
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y);
    const u = x - i,
      v = y - j,
      a = u * u * (3 - 2 * u),
      b = v * v * (3 - 2 * v);
    const p = (dx, dy) => lut[((j + dy) & 255) * 256 + ((i + dx) & 255)];
    return (
      (p(0, 0) * (1 - a) + p(1, 0) * a) * (1 - b) +
      (p(0, 1) * (1 - a) + p(1, 1) * a) * b
    );
  }
  const n = 256,
    maps = {};
  for (const key of ["flame", "ash", "mist", "glow", "wave", "scorch"]) {
    const tex = new T.DataTexture(new Uint8Array(n * n * 4), n, n);
    tex.colorSpace = T.SRGBColorSpace;
    tex.magFilter = T.LinearFilter;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    maps[key] = tex;
  }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const u = (i * 2) / n - 1,
        v = (j * 2) / n - 1,
        r = Math.hypot(u, v);
      if (r >= 1) continue;
      let density = 0;
      const warp = noise(4 * u, 4 * v) - 0.5;
      for (let s = 3, weight = 0.52; s <= 192; s *= 2, weight *= 0.5)
        density += weight * noise((u + warp * 0.23) * s, (v + warp * 0.17) * s);
      const edge = clamp((1 - r) * 6);
      const d = (density - 0.5) * 0.9 + 0.8 - r;
      const heat = clamp(0.2 + d * 0.92 + (density - 0.48) * 1.45);
      const gray = 105 + 135 * density + 30 * v;
      const pixel = (key, R, G, B, A) =>
        maps[key].image.data.set(
          [
            Math.min(255, R),
            Math.min(255, G),
            Math.min(255, B),
            255 * clamp(A) * edge,
          ],
          4 * (j * n + i),
        );
      pixel(
        "flame",
        175 + heat * 165,
        27 + heat * 197,
        5 + 125 * heat ** 3,
        d * 4,
      );
      pixel("ash", gray, gray, gray, clamp(d * 2.7) * (0.4 + density));
      pixel("mist", 232, 247, 255, clamp(d * 3) * density * 1.65);
      pixel("glow", 255, 255, 255, (1 - r) ** 3);
      pixel(
        "wave",
        255,
        255,
        255,
        Math.exp(-((r - 0.78 + warp * 0.05) ** 2) * 370) * density * 1.8,
      );
      pixel("scorch", 31, 19, 11, clamp(d * 2) * (0.64 + density * 0.43));
    }
  return maps;
}

// Reuse the actual airframe's UVs, materials and liveries. Split triangle
// indices at structural seams while leaving the original meshes intact.
function fracture(plane, root) {
  const parts = [];
  const sections = [
    [0, 0, -16],
    [0, 0, -6],
    [0, 0, 4],
    [0, 1, 17],
    [-13, 0, 5],
    [13, 0, 5],
    [-7, -2, -2],
    [7, -2, -2],
    [-14, -1, 2],
    [14, -1, 2],
  ];
  for (const pivot of sections) {
    const body = new T.Group();
    root.add(body);
    parts.push({
      body,
      pivot: new V(...pivot),
      velocity: new V(),
      spin: new V(),
      rest: false,
    });
  }
  for (const mesh of plane.children) {
    if (!mesh.isMesh) continue;
    const geo = mesh.geometry;
    const p = geo.attributes.position;
    const list = geo.index?.array;
    const groups = sections.map(() => []);
    for (let i = 0; i < (list?.length ?? p.count); i += 3) {
      const a = list ? list[i] : i,
        b = list ? list[i + 1] : i + 1,
        c = list ? list[i + 2] : i + 2;
      const x = (p.getX(a) + p.getX(b) + p.getX(c)) / 3;
      const y = (p.getY(a) + p.getY(b) + p.getY(c)) / 3;
      const z = (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3;
      const side = x > 0 ? 1 : 0;
      let index = z < -10 ? 0 : z < 0 ? 1 : z < 11 ? 2 : 3;
      if (Math.abs(x) > 3 && z < 14) {
        index = 4 + side;
        if (y < -1.23 && Math.abs(Math.abs(x) - 7.15) < 1.08) index = 6 + side;
        if (y < -0.6 && Math.abs(Math.abs(x) - 14.4) < 1.08) index = 8 + side;
      }
      groups[index].push(a, b, c);
    }
    const material = mesh.material.clone();
    material.side = T.DoubleSide;
    if (material.color) material.color.multiplyScalar(0.47);
    for (const [index, triangles] of groups.entries()) {
      if (!triangles.length) continue;
      const g = new T.BufferGeometry();
      for (const [name, attribute] of Object.entries(geo.attributes))
        g.setAttribute(name, attribute);
      g.setIndex(triangles);
      const piece = new T.Mesh(g, material);
      piece.position.copy(parts[index].pivot).negate();
      piece.castShadow = true;
      parts[index].body.add(piece);
    }
  }
  return parts;
}

function impactSound(ctx, water) {
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime;
  const bus = ctx.createGain();
  bus.gain.value = 0.39;
  bus.connect(ctx.destination);
  const duration = 4.5;
  const sound = ctx.createBuffer(
    1,
    Math.round(ctx.sampleRate * duration),
    ctx.sampleRate,
  );
  const samples = sound.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = rand(-1, 1);
  const voices = [];
  for (const [delay, amp, cutoff, decay] of water
    ? [
        [0, 0.8, 2400, 2.7],
        [0.15, 1.6, 470, 4],
      ]
    : [
        [0, 0.84, 7800, 0.28],
        [0.01, 2.4, 840, 2],
        [0.18, 3.3, 280, 4],
        [0.39, 0.4, 2400, 1.2],
      ]) {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      vol = ctx.createGain();
    src.buffer = sound;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff, t + delay);
    filter.frequency.exponentialRampToValueAtTime(
      cutoff * 0.19,
      t + delay + decay,
    );
    vol.gain.setValueAtTime(0, t + delay);
    vol.gain.linearRampToValueAtTime(amp, t + delay + 0.012);
    vol.gain.exponentialRampToValueAtTime(0.001, t + delay + decay);
    src.connect(filter).connect(vol).connect(bus);
    src.start(t + delay);
    src.stop(t + delay + decay);
    voices.push(src);
  }
  const boom = ctx.createOscillator(),
    env = ctx.createGain();
  boom.frequency.setValueAtTime(water ? 66 : 122, t);
  boom.frequency.exponentialRampToValueAtTime(28, t + 0.54);
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(water ? 0.22 : 0.66, t + 0.025);
  env.gain.exponentialRampToValueAtTime(0.001, t + 1.38);
  boom.connect(env).connect(bus);
  boom.start(t);
  boom.stop(t + 1.4);
  voices.push(boom);
  return () => {
    bus.disconnect();
    for (const node of voices) node.stop();
  };
}

export function createCrash(scene) {
  const maps = textures();
  const root = new T.Group();
  // Draw particles after the transparent runway shoulder and tyre decals.
  root.renderOrder = 10;
  root.visible = false;
  root.name = "Impact";
  const flash = new T.PointLight(0xff842b, 0, 61, 2);
  scene.add(root, flash);
  const puffs = [];
  const forward = new V();
  let age = 0,
    water = false,
    energy = 1,
    stopSound,
    parts;
  function billboard(key, additive = false) {
    const mat = new T.SpriteMaterial({
      map: maps[key],
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      blending: additive ? T.AdditiveBlending : T.NormalBlending,
    });
    const sprite = new T.Sprite(mat);
    root.add(sprite);
    return sprite;
  }
  const halo = billboard("glow", true);
  halo.material.color.set(0xffb04a);
  halo.renderOrder = 5;
  const disk = (key, colour) => {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(),
      new T.MeshBasicMaterial({
        map: maps[key],
        color: colour,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    root.add(mesh);
    return mesh;
  };
  const ring = disk("wave", 0xffffff),
    scorch = disk("scorch", 0xffffff),
    foam = disk("mist", 0xdfffff);
  for (let i = 0; i < 85; i++) {
    const kind =
      i < 21 ? "burst" : i < 48 ? "smoke" : i < 64 ? "dust" : "flame";
    puffs.push({
      sprite: billboard("ash"),
      kind,
      offset: new V(),
      drift: new V(),
    });
  }
  const n = 210;
  const streaks = new T.InstancedMesh(
    new T.ConeGeometry(0.5, 1, 5),
    new T.MeshBasicMaterial({ toneMapped: false }),
    n,
  );
  streaks.frustumCulled = false;
  streaks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(streaks);
  const particles = Array.from({ length: n }, () => ({
    position: new V(),
    velocity: new V(),
  }));
  const dummy = new T.Object3D(),
    direction = new V(),
    tint = new T.Color();
  function reset() {
    root.visible = false;
    flash.intensity = 0;
    stopSound?.();
    stopSound = undefined;
  }
  function start(plane, f, speed, audio) {
    reset();
    age = 0;
    water = f.end === "Water impact";
    energy = 0.6 + 0.55 * clamp(Math.abs(speed || 0) / 115);
    root.position.copy(plane.position);
    root.visible = true;
    forward.set(0, 0, -1).applyQuaternion(plane.quaternion);
    forward.y = 0;
    forward.normalize();
    flash.position.copy(root.position);
    flash.position.y += 3;
    parts ??= fracture(plane, root);
    for (const [i, part] of parts.entries()) {
      const { body, pivot, velocity, spin } = part;
      body.visible = true;
      body.position.copy(pivot).applyQuaternion(plane.quaternion);
      body.quaternion.copy(plane.quaternion);
      velocity.copy(body.position).multiplyScalar(rand(0.16, 0.42));
      velocity.addScaledVector(
        forward,
        rand(0.085, 0.16) * Math.min(Math.abs(speed || 0), 140),
      );
      velocity.y = rand(2, 9) * energy;
      if (water) velocity.y *= 0.25;
      spin
        .set(rand(-1, 1), rand(-1, 1), rand(-1, 1))
        .multiplyScalar(i < 4 ? 0.42 : i < 6 ? 0.84 : 3);
      part.rest = false;
      part.clearance = i < 4 ? 1.85 : i < 6 ? 0.64 : 1;
    }
    ring.position.y = (water ? -0.38 : 0.2) - root.position.y;
    foam.position.y = ring.position.y + 0.015;
    ring.material.color.set(water ? 0xd4faff : 0xcda880);
    scorch.position.y = 0.14 - root.position.y;
    scorch.visible = !water && root.position.y < 20;
    scorch.scale.setScalar(energy * 51);
    halo.visible = !water;
    for (const p of puffs) {
      const { kind, sprite, offset, drift } = p;
      const a = rand(0, tau);
      const radius = rand(1, kind === "smoke" ? 7 : 12) * energy;
      offset.set(Math.cos(a) * radius, rand(-2, 2), Math.sin(a) * radius);
      const outward =
        kind === "dust"
          ? rand(10, 23)
          : kind === "burst"
            ? rand(2, 10)
            : rand(0.4, 1.6);
      drift.set(Math.cos(a) * outward, rand(4, 11), Math.sin(a) * outward);
      if (kind === "dust") {
        offset.y = ring.position.y + rand(0.3, 1.6);
        drift.y = rand(1, 3);
      }
      if (water) {
        offset.y = ring.position.y + 0.8;
        drift.y = kind === "dust" ? rand(2, 7) : rand(7, 27);
      }
      p.start =
        kind === "burst"
          ? rand(0, 0.24)
          : kind === "flame"
            ? rand(0.1, 1.3)
            : kind === "smoke"
              ? rand(0.13, 2.2)
              : rand(0, 0.32);
      p.life =
        kind === "burst"
          ? rand(0.87, 1.9)
          : kind === "flame"
            ? rand(0.6, 1.53)
            : kind === "smoke"
              ? rand(4, 7)
              : rand(1.6, 3.6);
      p.size =
        energy *
        (kind === "burst"
          ? rand(12, 22)
          : kind === "flame"
            ? rand(5, 12)
            : kind === "smoke"
              ? rand(14, 29)
              : rand(6, 13));
      p.angle = rand(0, tau);
      p.spin = rand(-0.85, 0.85);
      sprite.material.map = water
        ? maps.mist
        : kind === "burst" || kind === "flame"
          ? maps.flame
          : maps.ash;
      sprite.renderOrder = kind === "dust" ? 0 : 1;
    }
    for (const [i, p] of particles.entries()) {
      const a = rand(0, tau),
        v = energy * rand(5, water ? 22 : 39);
      p.position.set(
        rand(-6, 6),
        water ? ring.position.y : rand(-2, 2),
        rand(-6, 6),
      );
      p.velocity
        .set(Math.sin(a) * v, rand(2, water ? 29 : 24), Math.cos(a) * v)
        .addScaledVector(forward, energy * 6);
      p.life = rand(0.4, water ? 3.8 : 2.5);
      p.width = rand(0.025, 0.105) * (water ? 1.6 : 1);
      streaks.setColorAt(
        i,
        tint.set(water ? 0xe7faff : i % 4 ? 0xffb224 : 0xffffab),
      );
    }
    streaks.instanceColor.needsUpdate = true;
    stopSound = impactSound(audio, water);
    update(0);
  }
  function update(dt) {
    if (!root.visible) return;
    age += dt;
    const blast = Math.exp(-age * 5.5);
    flash.intensity = water
      ? 0
      : energy *
        (blast * 11000 +
          Math.max(0, 1 - age / 20) * (420 + 120 * Math.sin(age * 17)));
    halo.scale.setScalar(energy * (38 + age * 62));
    halo.material.opacity = Math.min(1, blast * 2.9);
    halo.visible = !water && age < 1.7;
    foam.visible = water && age < 9;
    foam.scale.setScalar(energy * (22 + Math.sqrt(age) * 28));
    foam.material.opacity = clamp(1 - age / 9) * 0.95;
    ring.visible = age < (water ? 6 : 1.65);
    ring.material.opacity = clamp(1 - age / (water ? 6 : 1.65));
    ring.scale.setScalar(energy * (9 + Math.sqrt(age) * (water ? 41 : 76)));
    for (const part of parts) {
      const { body, velocity, spin, clearance } = part;
      if (!body.visible || part.rest) continue;
      const floor = clearance - root.position.y;
      const submerged = water && body.position.y < floor;
      velocity.y -= dt * (submerged ? 2 : 9.81);
      velocity.multiplyScalar(Math.exp(-dt * (submerged ? 1.05 : 0.13)));
      body.position.addScaledVector(velocity, dt);
      body.rotation.x += dt * spin.x;
      body.rotation.y += dt * spin.y;
      body.rotation.z += dt * spin.z;
      if (water) {
        body.visible = body.position.y > floor - 12;
        continue;
      }
      if (body.position.y < floor) {
        body.position.y = floor;
        velocity.y = Math.abs(velocity.y) * 0.22;
        const friction = Math.exp(-dt * 4);
        velocity.x *= friction;
        velocity.z *= friction;
        spin.multiplyScalar(friction);
        if (velocity.lengthSq() < 0.01 && spin.lengthSq() < 0.001)
          part.rest = true;
        body.rotation.x *= friction;
        body.rotation.z *= friction;
      }
    }
    for (const p of puffs) {
      const { sprite, kind, offset, drift, life } = p;
      let t = age - p.start;
      const repeat = !water && (kind === "smoke" || kind === "flame");
      if (repeat && age < 24) t %= life;
      sprite.visible = t >= 0 && t < life;
      if (!sprite.visible) continue;
      const u = t / life;
      const grow = 1 - Math.exp(-5 * u);
      const fade = clamp((1 - u) * 2.2) * clamp(u * 8);
      const scale = p.size * (0.21 + 0.79 * grow);
      const mat = sprite.material;
      mat.rotation = p.angle + p.spin * t;
      sprite.position
        .copy(offset)
        .addScaledVector(drift, kind === "dust" ? 1.5 * grow : t);
      sprite.position.x += 1.2 * t * t * 0.5;
      if (!water && kind !== "dust")
        sprite.position.addScaledVector(forward, Math.min(8, age * 4) * energy);
      if (water) {
        sprite.position.y -= 4.905 * t * t;
        // Flatten spray into the wave as the water falls back.
        const sprayHeight = clamp(
          (sprite.position.y - ring.position.y + 1) / (scale * 0.78),
        );
        const nearWater = Math.max(0.12, sprayHeight);
        sprite.position.y = Math.max(ring.position.y, sprite.position.y);
        sprite.visible = sprayHeight > 0;
        sprite.scale.set(
          scale * (0.93 - 0.35 * nearWater),
          scale * (1.6 - u) * nearWater,
          1,
        );
        mat.rotation = p.spin * 0.3;
        mat.color.set(0xe4f7ff);
        mat.opacity =
          fade * clamp(sprayHeight * 2) * (kind === "smoke" ? 0.37 : 0.72);
      } else if (kind === "smoke") {
        sprite.scale.setScalar(scale);
        mat.color.setRGB(0.075 + 0.35 * u, 0.058 + 0.34 * u, 0.05 + 0.33 * u);
        mat.opacity = fade * 0.91;
      } else if (kind === "dust") {
        sprite.scale.setScalar(scale);
        mat.color.set(0xcfbaa1);
        mat.opacity = fade * 0.54;
      } else {
        sprite.scale.set(scale, scale * (kind === "flame" ? 1.35 : 1.1), 1);
        mat.color.setRGB(1.6 - u, 1.27 - 0.94 * u, 0.89 - 0.83 * u);
        mat.opacity = fade;
      }
      if (repeat) mat.opacity *= clamp((24 - age) / 5);
    }
    streaks.visible = age < 4;
    if (!streaks.visible) return;
    for (const [i, p] of particles.entries()) {
      p.velocity.y -= 9.81 * dt;
      p.velocity.multiplyScalar(Math.exp(-0.48 * dt));
      p.position.addScaledVector(p.velocity, dt);
      const fade = clamp((p.life - age) * 2);
      dummy.position.copy(p.position);
      dummy.quaternion.setFromUnitVectors(
        up,
        direction.copy(p.velocity).normalize(),
      );
      if (fade <= 0 || p.position.y < ring.position.y) dummy.scale.setScalar(0);
      else
        dummy.scale.set(
          p.width * fade,
          p.velocity.length() * 0.064 * fade,
          p.width * fade,
        );
      dummy.updateMatrix();
      streaks.setMatrixAt(i, dummy.matrix);
    }
    streaks.instanceMatrix.needsUpdate = true;
  }
  return { start, update, reset };
}
