// Loaded only after the browser offers a hardware adapter. WebGL uses its
// existing GLSL materials, with the same geometry and geographic coordinates.
import {
  WebGPURenderer,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  MeshLambertNodeMaterial,
  BackSide,
} from "three/webgpu";
import {
  uniform,
  texture,
  positionWorld,
  positionGeometry,
  normalGeometry,
  normalWorld,
  uv,
  color,
  vec2,
  vec3,
  float,
  smoothstep,
  mix,
  equirectUV,
  cameraPosition,
  attribute,
  wgslFn,
} from "three/tsl";

export async function create(canvas, antialias) {
  const renderer = new WebGPURenderer({
    canvas,
    antialias,
    reversedDepthBuffer: true,
    powerPreference: "high-performance",
  });
  await renderer.init();
  return renderer;
}
function aerial(photo, coordinates, base) {
  if (photo.wide) base = aerial(photo.wide, coordinates, base);
  const bounds = uniform(photo.bounds);
  const st = coordinates.sub(bounds.xy).div(bounds.zw);
  const tile = texture(photo.tex, st);
  const edge = st.min(st.oneMinus());
  return mix(
    base,
    tile.rgb.mul(1.12),
    smoothstep(0, 0.14, edge.x.min(edge.y)).mul(tile.a),
  );
}
const geoUV = () => positionWorld.xz.mul(vec2(1, -1)).div(40000).add(0.5);
export function environment({ sky, ground, dome, land, sea, scene }) {
  const skyMat = new MeshBasicNodeMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
  });
  const direction = positionWorld.sub(cameraPosition).normalize();
  skyMat.colorNode = mix(
    color(scene.fog.color),
    texture(sky, equirectUV(direction)).rgb.mul(1.08),
    smoothstep(0.012, 0.16, direction.y),
  );
  dome.material = skyMat;
  const terrain = new MeshLambertNodeMaterial();
  const aerialBase = aerial(
    land.userData.photo,
    uv(),
    texture(ground, uv()).rgb.mul(vec3(0.73, 0.66, 0.57)),
  );
  const scrub = texture(land.userData.scrub, positionWorld.xz.div(37)).rgb;
  const fine = texture(land.userData.scrub, positionWorld.zx.div(8.5)).rgb;
  const variation = scrub.g.mul(0.83).add(fine.g.mul(0.42)).add(0.78);
  const detail = positionWorld.sub(cameraPosition).length();
  terrain.colorNode = aerialBase.mul(
    mix(variation, float(1), smoothstep(90, 550, detail)),
  );
  land.material = terrain;
  const water = new MeshBasicNodeMaterial();
  const clock = uniform(0);
  const ripple = wgslFn(`fn ocean(p:vec2f,t:f32,eye:vec3f,base:vec3f)->vec3f{
 let wave=sin(p.y*1.7+t+sin(p.x*.65+t*.65))+sin(p.x*.74-p.y*.91+t*.52)+sin(p.y*4.8+p.x*.47+t*1.3);
 let reef=smoothstep(.035,.48,base.g);
 let depth=mix(vec3f(.004,.12,.21),vec3f(.015,.55,.50),reef);
 let sparkle=pow(max(0.,wave/3.),8.)*(1.-smoothstep(420.,2400.,length(eye)));
 return mix(mix(depth,base,.31)+vec3f(.006,.018,.019)*wave+vec3f(sparkle*.58),vec3f(.60,.73,.85),.47*pow(1.-abs(normalize(eye).y),4.));
 }`);
  water.colorNode = ripple(
    positionWorld.xz,
    clock,
    cameraPosition.sub(positionWorld),
    texture(ground, geoUV()).rgb,
  );
  sea.material = water;
  return (t) => {
    clock.value = t;
  };
}
export function road() {
  const mat = new MeshLambertNodeMaterial();
  const size = attribute("laneSize", "vec2");
  const paint = wgslFn(`fn roadpaint(coord:vec2f,w:f32,d:f32)->vec3f{
   let side=w*.5-abs(coord.y);
   let mask=1.-smoothstep(200.,880.,d);
   var value=vec3f(1.);
   if(w>=8.){
     if(side<.74){value=vec3f(2.7,2.35,2.1);}
     if(abs(side-1.08)<.08 || (abs(coord.y)<.11&&fract(coord.x*.125)<.45)){value=vec3f(6.,6.,4.6);}
     if(w>11.&&abs(coord.y)<.42){value=vec3f(3.6,2.5,1.67);}
   }
   let fleck=fract(sin(dot(floor(coord*52.),vec2f(11.27,7.13)))*1112.);
   let wear=sin(coord.y*2.7+sin(coord.x*.18)*.32)*.045;
   let surface=1.+(.22*(fleck-.5)+wear)*(1.-smoothstep(13.,65.,d));
   return mix(vec3f(1.),value*surface,mask);
 }`);
  mat.colorNode = paint(
    uv().sub(0.5).mul(size),
    size.y,
    positionWorld.sub(cameraPosition).length(),
  );
  return mat;
}
export function envelope() {
  const mat = new MeshLambertNodeMaterial();
  mat.colorNode = mix(
    vec3(0.95, 0.86, 0.74),
    vec3(1),
    smoothstep(0.35, 0.65, normalWorld.y),
  );
  return mat;
}
export function facade(photo) {
  const mat = new MeshLambertNodeMaterial();
  const plaster = wgslFn(`fn windows(u:vec2f,tint:vec3f,dist:f32)->vec3f{
 let p=fract(u);
 let d=abs(p-vec2f(.5,.53));
 let id=fract(dot(floor(u),vec2f(.23,.71))+tint.x*3.);
 let trim=tint*.51+vec3f(.20,.17,.13);
 var wall=tint*(.78+.22*p.y);
 let w=.16+.10*fract(tint.r*17.+tint.b*11.);
 if(p.y<.09||p.y>.96||d.x>.472){wall=trim*.83;}
 if(d.x<w+.048&&d.y<.28){wall=trim;}
 if(d.x<w&&d.y<.235){wall=mix(vec3f(.013,.022,.032),vec3f(.12,.16,.19),id)*(.61+p.y);}
 if(d.x<.014&&d.y<.24){wall=trim*.68;}
 if(p.y<.28&&p.y>.21&&d.x<w+.05){wall=trim*.6;}
 if(p.y<.18&&d.x<.40&&tint.g>.5){wall=select(tint*.48,trim*1.4,fract(p.x*14.)>.87||p.y>.14);}
 return mix(wall,tint*.83,smoothstep(480.,1650.,dist));
 }`);
  const paint = attribute("color", "vec3");
  const walls = plaster(
    uv(),
    paint,
    positionWorld.sub(cameraPosition).length(),
  );
  mat.colorNode = mix(
    walls,
    aerial(photo, geoUV(), paint),
    smoothstep(0.3, 0.55, normalWorld.y),
  );
  return mat;
}
export function wing(material, controls) {
  const mat = new MeshStandardNodeMaterial({
    map: material.map,
    metalness: material.metalness,
    roughness: material.roughness,
  });
  const animate =
    wgslFn(`fn bend(p:vec3f,n:vec3f,u:f32,flaps:f32,spoiler:f32,bank:f32)->vec3f{
 var q=p;
 let span=abs(p.x);
 if(p.z<12.&&span>2.5){
 let extend=1.-smoothstep(14.,16.,span);
 let chord=10.6-.41*span;
 let trailing=max(0.,u-.76)*chord;
 q.y-=trailing*(flaps*extend+bank*sign(p.x)*(1.-extend));
 q.z+=trailing*.32*flaps*extend;
 if(n.y>0.&&u>.55&&u<.76){q.y+=spoiler*(u-.55)*chord*.72*extend;}
 }
 return q;
 }`);
  mat.positionNode = animate(
    positionGeometry,
    normalGeometry,
    uv().x,
    ...controls.map((v) => uniform(float(0)).onRenderUpdate(() => v.value)),
  );
  return mat;
}
