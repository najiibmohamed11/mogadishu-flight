// Runway-local metre grid. Main apron and ramp outlines simplified from
// OpenStreetMap contributors via OpenFreeMap (ODbL, see CITY.md).
// The SCAA AIRAC 02/25 HCMM-14 chart supplies secondary apron positions,
// runway turning heads and taxiway lettering. Stand paint is illustrative.
// https://aip.scaa.gov.so/graphics/eAIP/AD_CHART-HCMM.pdf
export const aprons = [
  // Terminal 1, with its stepped inner edge and southern service spur.
  [
    [-318, -357],
    [-179, -357],
    [-179, -334],
    [-153, -334],
    [-151, -181],
    [-175, -180],
    [-173, 36],
    [-131, 33],
    [-131, 27],
    [-83, 25],
    [-80, 85],
    [-128, 87],
    [-128, 83],
    [-265, 89],
    [-267, 70],
    [-285, 27],
    [-286, -97],
    [-288, -105],
    [-296, -114],
    [-303, -118],
    [-303, -148],
    [-318, -152],
  ],
  [
    [-276, -357],
    [-276, -484],
    [-258, -502],
    [-171, -501],
    [-167, -357],
  ],
  // Aprons 2, 3 and 4.
  [
    [-160, -751],
    [-102, -751],
    [-102, -829],
    [-161, -829],
  ],
  [
    [-162, -874],
    [-105, -874],
    [-105, -936],
    [-162, -936],
  ],
  [
    [-112, -1196],
    [-119, -1190],
    [-119, -1148],
    [-114, -1137],
    [-153, -1137],
    [-148, -1148],
    [-146, -1244],
    [-163, -1244],
    [-160, -1328],
    [-78, -1322],
    [-85, -1245],
  ],
  // North ramp, ocean side.
  [
    [106, -1497],
    [151, -1492],
    [202, -1482],
    [197, -1427],
    [202, -1427],
    [181, -1219],
    [84, -1227],
  ],
  [
    [62, -973],
    [70, -1076],
    [153, -1068],
    [144, -967],
  ],
  [
    [40, -677],
    [59, -889],
    [150, -881],
    [128, -670],
  ],
  [
    [40, -677],
    [87, -1230],
    [110, -1228],
    [62, -675],
  ],
  // Paved turning heads on opposite sides at the two ends.
  [
    [22, 1592],
    [39, 1592],
    [39, 1507],
    [22, 1476],
  ],
  [
    [-22, -1592],
    [-39, -1592],
    [-39, -1507],
    [-22, -1476],
  ],
  [
    [22, 1000],
    [29, 1020],
    [29, 1082],
    [22, 1105],
  ],
];
export const connections = [
  // Taxi letter, longitudinal station, centreline endpoint, pavement width.
  ["A", -137, -200, 31],
  ["B", -377, -197, 36],
  ["C", -790, -132, 21],
  ["D", -905, -132, 21],
  ["E", -1223, -133, 44],
  ["F", -1488, 112, 24],
  ["G", -1275, 97, 24],
  ["H", -1150, 91, 20],
  ["I", -1052, 77, 21],
  ["J", -854, 78, 22],
  ["K", -722, 64, 21],
];
export const taxiways = connections.map(([, z, end, width]) => {
  const s = Math.sign(end),
    h = width / 2;
  return [
    [s * 22, z - h - 19],
    [s * 26, z - h - 10],
    [s * 32, z - h - 4],
    [s * 43, z - h],
    [end, z - h],
    [end, z + h],
    [s * 43, z + h],
    [s * 32, z + h + 4],
    [s * 26, z + h + 10],
    [s * 22, z + h + 19],
  ];
});
export const parked = [
  [-252, -451, "#2884bb"],
  [-258, -80, "#d84035"],
  [-266, -176, "#2884bb"],
  [-256, -15, "#358c74"],
];
export const hangars = [
  [-198, -1292, 62, 57],
  [-197, -1159, 65, 64],
  [142, -1126, 62, 50],
  [133, -912, 54, 46],
  [196, -1041, 58, 54],
];
export const tower = [-304, 28];
const bounds = [...aprons, ...taxiways].map((points) => {
  const xs = points.map((p) => p[0]),
    zs = points.map((p) => p[1]);
  return {
    points,
    x0: Math.min(...xs),
    x1: Math.max(...xs),
    z0: Math.min(...zs),
    z1: Math.max(...zs),
  };
});
export function pavedAt(x, z) {
  if (Math.abs(x) <= 22.5 && Math.abs(z) <= 1592) return true;
  if (x < -320 || x > 205 || Math.abs(z) > 1592) return false;
  for (const { points, x0, x1, z0, z1 } of bounds) {
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [a, b] = points[i],
        [c, d] = points[j];
      if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a)
        inside = !inside;
    }
    if (inside) return true;
  }
  return false;
}
