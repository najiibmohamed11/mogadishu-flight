import { coastline, bearing } from "./surface.js";
export { bearing };
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { localImagery } from "./imagery.js";
import * as T from "three";
import { addAirport } from "./airport.js";
export const runway = new T.Group();

runway.rotation.y = -bearing;
runway.position.set(-77, 0, 53);
export async function scenery(scene, gpu, mobile) {
  const loader = new T.TextureLoader();
  const textures = mobile ? "/mobile" : "";
  const [sky, ground, coast, gltf] = await Promise.all([
    loader.loadAsync(textures + "/sky.jpg"),
    loader.loadAsync(mobile ? "/mobile/mog.webp" : "/mog.jpg"),
    fetch("/coast.json").then((r) => r.json()),
    new GLTFLoader().loadAsync("/terminal.glb"),
  ]);
  sky.mapping = T.EquirectangularReflectionMapping;
  sky.colorSpace = ground.colorSpace = T.SRGBColorSpace;
  ground.anisotropy = mobile ? 4 : 8;
  scene.environment = sky;
  scene.environmentIntensity = 0.45;
  scene.fog = new T.FogExp2(0xc8deec, 0.000148);
  const dome = new T.Mesh(
    new T.SphereGeometry(25000, 64, 40),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { sky: { value: sky }, mist: { value: scene.fog.color } },
      vertexShader: `
 varying vec3 v;
 void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
 varying vec3 v;uniform sampler2D sky;uniform vec3 mist;
 void main(){vec3 d=normalize(v);vec2 uv=vec2(atan(d.z,d.x)/6.283185+.5,asin(d.y)/3.14159+.5);
 vec3 c=texture2D(sky,uv).rgb;
 gl_FragColor=vec4(mix(mist,c*1.08,smoothstep(.012,.16,d.y)),1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  dome.renderOrder = -10;
  scene.add(dome, new T.HemisphereLight(0xe4efff, 0xc8ae92, 1.65));
  const sun = new T.DirectionalLight(0xffefd6, 2.25);
  sun.castShadow = !mobile;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -108,
    right: 108,
    top: 108,
    bottom: -108,
    near: 1,
    far: 375,
  });
  sun.shadow.normalBias = 0.035;
  sun.shadow.bias = -0.00014;
  scene.add(sun, sun.target);
  const outline = [
    ...coast,
    [45000, -22000],
    [45000, -45000],
    [-45000, -45000],
    [-45000, 24000],
  ];
  const geo = new T.ShapeGeometry(
    new T.Shape(outline.map(([x, z]) => new T.Vector2(x, -z))),
  );
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, 0.5 + uv.getX(i) / 40000, 0.5 + uv.getY(i) / 40000);
  const land = new T.Mesh(
    geo,
    new T.MeshLambertMaterial({ map: ground, color: 0xeadfcf }),
  );
  land.rotation.x = -Math.PI / 2;
  land.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
 #include <map_fragment>
 vec2 cell=floor(vMapUv*140000.);
 float grain=fract(sin(dot(mod(cell,2048.),vec2(12.9898,78.233)))*43758.5453);
 diffuseColor.rgb*=.87+(grain-.5)*.19*(1.-smoothstep(100.,650.,vViewPosition.z));
 `,
    );
  };
  land.receiveShadow = true;
  land.name = "MogadishuTerrain";
  scene.add(land);
  if (gpu) {
    const scrub = loader.load("/scrub.jpg");
    scrub.colorSpace = T.SRGBColorSpace;
    scrub.wrapS = scrub.wrapT = T.RepeatWrapping;
    scrub.anisotropy = 8;
    land.userData.scrub = scrub;
  }
  const refresh = localImagery(land, mobile);
  const time = { value: 0 };
  const sea = new T.Mesh(
    new T.PlaneGeometry(90000, 90000),
    new T.ShaderMaterial({
      uniforms: {
        time,
        mist: { value: scene.fog.color },
        sat: { value: ground },
      },
      vertexShader: `
 #include <common>
 #include <logdepthbuf_pars_vertex>
 varying vec3 p; void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 #include <logdepthbuf_vertex>
 }`,
      fragmentShader: `
 #include <logdepthbuf_pars_fragment>
 varying vec3 p;uniform float time;uniform vec3 mist;uniform sampler2D sat;
 float hash(vec2 v){return fract(sin(dot(v,vec2(41.31,71.17)))*43758.545);}
 float noise(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
 #include <logdepthbuf_fragment>
 vec3 eye=cameraPosition-p;float dist=length(eye);vec2 q=p.xz;
 vec3 satColor=texture2D(sat,vec2(.5)+vec2(q.x,-q.y)/40000.).rgb;
 float reef=smoothstep(.04,.48,satColor.g);
 float n=noise(q*vec2(.16,.6)+time*.5)*.65+noise(q*vec2(.4,1.1)-time*.34)*.35;
 float facing=abs(normalize(eye).y);
 vec3 c=mix(vec3(.009,.135,.215),vec3(.02,.58,.54),reef);
 c=mix(c,satColor,.32)+vec3(.045,.115,.14)*(n-.4)+pow(n,14.)*.8;
 c=mix(c,mist,.42*pow(1.-facing,4.));
 gl_FragColor=vec4(mix(c,mist,1.-exp(-dist*dist*2.2e-8)),1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.45;
  const animateSea = gpu?.environment({ sky, ground, dome, land, sea, scene });
  scene.add(sea, runway);
  addAirport(runway, mobile);
  gltf.scene.position.set(-60, 0, -35);
  gltf.scene.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  runway.add(gltf.scene);

  runway.traverse((o) => {
    if (o.isMesh) o.receiveShadow = true;
  });
  return {
    ground,
    outline,
    isWater: coastline(coast),
    update(camera, plane, t, dx, dz, inspect) {
      time.value = t;
      animateSea?.(t);
      refresh(plane.position, t, dx, dz, inspect);
      dome.position.copy(camera.position);
      sun.target.position.copy(plane.position);
      sun.position.copy(plane.position).add(new T.Vector3(-110, 144, 84));
    },
  };
}
