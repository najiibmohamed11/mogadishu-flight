import streets from "./streets.json" with { type: "json" };
import districts from "./districts.json" with { type: "json" };
export const locationOf = (x, z) => [
  2.01444 - z / 110575,
  45.30472 + x / 111250,
];
// OSM neighbourhood and landmark points, from the same OpenFreeMap snapshot.
const landmarks = [
  [
    "Aden Adde Airport",
    2.013958,
    45.304028,
    "HCMM MGQ Aden Abdulle Adan Ade airport",
  ],
  ["Garoonka Muqdisho", 2.06755, 45.33549, "Mogadishu Stadium"],
  ["Liido Beach", 2.041823, 45.364126, "Lido"],
  ["Suuqa Bakaaraha", 2.04903, 45.32034, "Bakara Market Bakaara"],
  ["KM4", 2.031674663, 45.31071782, "KM 4 Mohammed Abdullah Hassan Monument"],
  ["Taallada Xaawo Taako", 2.0372555, 45.3382158],
  ["Garoonka Eng. Yariisow", 2.042177, 45.356621, "Stadium"],
  ["Beerta Xamar", 2.06569, 45.325153],
  ["Siinka Dheer", 2.072118, 45.223149],
  ["Nimoow", 1.964853, 45.198896],
  ["Xamar Weyne", 2.032506, 45.338972],
  ["Xamar Jajab", 2.029144, 45.329134],
  ["Wadajir", 2.026244, 45.285199, "Medina Madina"],
  ["Hodan", 2.03897, 45.30605],
  ["Waaberi", 2.031074, 45.321704],
  ["Boondheere", 2.04616, 45.341166],
  ["Yaaqshiid", 2.056861, 45.344921],
  ["Shibis", 2.04737, 45.349889],
  ["Dayniile", 2.05762, 45.28532],
  ["Dharkeynley", 2.03145, 45.26422],
  ["Kahda", 2.04998, 45.23971, "Kaxda"],
  ["Shingaani", 2.03603, 45.34764],
  ["Kaaraan", 2.050969, 45.36798, "Karan"],
  ["Howlwadaag", 2.050293, 45.323442],
  ["Heliwa", 2.083815, 45.386667, "Huriwa Huriwaa"],
  ["Cabdulcasiis", 2.040451, 45.36],
  ["Wardhiigley", 2.05247, 45.3319, "Warta Nabadda"],
  ["Daru-Salaam", 2.13391, 45.320299, "Darusalaam Darussalam Daar Salaam"],
  ["Beerta Nabadda", ...locationOf(3387, -2274), "Peace Garden"],
  ["Taalada SYL", ...locationOf(3442, -2389)],
  [
    "Daljirka Dahsoon",
    ...locationOf(4147, -2733),
    "Tomb of the Unknown Soldier",
  ],
  ["Taalada Sayyidka", ...locationOf(2783, -2491)],
  ["Somali National Museum", ...locationOf(3714, -2571), "Matxafka Qaranka"],
  ["Freedom Square", ...locationOf(4216, -2249), "Arch of Umberto"],
  [
    "Garoonka Jaamacadda Muqdisho",
    ...locationOf(-1165, -3107),
    "Mogadishu University Stadium",
  ],
  ["Isgoyska Bakaaraha", 2.045651, 45.319762],
  ["Kax Shiiqaal", 2.029975, 45.233899],
  ["Guryaha Ruushka", 2.046884, 45.310412],
  ["Raas Sif", 2.021478, 45.328394],
  ["Zamzam University", ...locationOf(-4527, -6239)],
  ["Jazeera University", ...locationOf(-525, -2897)],
  [
    "Somali National University",
    ...locationOf(1004, -1416),
    "Jaamacadda Ummadda",
  ],
];
export const pointAt = (lat, lng) => ({
  x: (lng - 45.30472) * 111250,
  z: (2.01444 - lat) * 110575,
});
export const places = landmarks.map(([name, lat, lng, aliases = ""]) => ({
  name,
  ...pointAt(lat, lng),
  district: Object.hasOwn(districts, name),
  keywords: (name + " " + aliases).toLowerCase().replaceAll("xamar", "hamar"),
}));
export const roadPoints = streets.map(([name, length, x, z, angle]) => ({
  name,
  x,
  z,
  length,
  angle,
  road: true,
  keywords: name.toLowerCase(),
}));
const directory = [...places, ...roadPoints];
export const searchPlaces = (query) =>
  directory.filter((p) =>
    p.keywords.includes(
      query.trim().toLowerCase().replaceAll("xamar", "hamar"),
    ),
  );
export const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
export const formatRange = (metres) =>
  metres >= 1000
    ? (metres / 1000).toFixed(1) + " km"
    : Math.round(metres) + " m";
export const heading = (degrees) => ((Math.round(degrees) % 360) + 360) % 360;
export const degrees = (angle) => String(heading(angle)).padStart(3, "0") + "°";
export function course(from, to, yaw) {
  const bearing = (Math.atan2(to.x - from.x, from.z - to.z) * 180) / Math.PI;
  const delta = heading(bearing - yaw + 180) - 180;
  const range = distance(from, to);
  return {
    bearing,
    delta,
    range,
    turn:
      range < 260
        ? "Arrived"
        : Math.abs(delta) <= 3
          ? "On course"
          : (delta > 0 ? "Right " : "Left ") + Math.abs(delta) + "°",
  };
}

export const areas = Object.entries(districts);
export function districtAt({ x, z }) {
  for (const [name, polygon] of areas) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const [a, b] = polygon[i],
        [c, d] = polygon[j];
      if (b > z !== d > z && x < a + ((z - b) * (c - a)) / (d - b))
        inside = !inside;
    }
    if (inside) return name;
  }
}
export function locationName(position, isWater) {
  const { x, z } = position;
  if (isWater(x, z)) return "Indian Ocean";
  const district = districtAt(position);
  let nearest = 240,
    point;
  for (const p of places) {
    const d = distance(position, p);
    if (!p.district && d < nearest) {
      nearest = d;
      point = p;
    }
  }
  if (point) return point.name;
  return district || "Banaadir coast";
}
