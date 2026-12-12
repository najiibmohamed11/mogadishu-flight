import * as T from "three";

export function instrumentTexture(width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  draw?.(ctx);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

const tau = Math.PI * 2,
  ivory = "#f4f1de",
  gold = "#f9b354",
  green = "#96f3c1";
function line(c, x, y, u, v, w = 2, color = ivory) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.lineWidth = w;
  c.strokeStyle = color;
  c.stroke();
}
function circle(c, x, y, r, color) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = color;
  c.fill();
}
function box(c, x, y, w, h, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function text(c, s, x, y, size, color = ivory, font = "Arial") {
  c.fillStyle = color;
  c.font = "bold " + size + "px " + font;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(s, x, y);
}
function ring(c, r, start, end, w, col) {
  c.beginPath();
  c.arc(0, 0, r, start - Math.PI / 2, end - Math.PI / 2);
  c.lineWidth = w;
  c.strokeStyle = col;
  c.stroke();
}
function screw(c, x, y, angle) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  circle(c, 0, 0, 5, "#101519");
  circle(c, 0, 0, 4, "#778083");
  circle(c, 0, 1, 3.6, "#444a4f");
  line(c, -3, 0, 3, 0, 1.4, "#141a20");
  c.restore();
}
function bezel(c) {
  c.shadowColor = "#01060d";
  c.shadowOffsetY = 5;
  c.shadowBlur = 12;
  box(c, -90, -90, 180, 180, 15, "#17191c");
  c.shadowBlur = 0;
  c.shadowOffsetY = 0;
  box(c, -89, -89, 178, 177, 14, "#616869");
  box(c, -89, -87, 178, 175, 13, "#252a2e");
  for (const x of [-77, 77])
    for (const y of [-77, 77]) screw(c, x, y, x + 2 * y);
  const g = c.createLinearGradient(0, -90, 8, 90);
  ["#a3a5a0", "#33383d", "#14181d", "#070b0e", "#63696b"].forEach((col, i) =>
    g.addColorStop(i / 4, col),
  );
  circle(c, 0, 0, 87, g);
  circle(c, 0, 0, 84, "#15191c");
  circle(c, 0, 0, 81, "#54595b");
  circle(c, 0, 0, 80, "#090d12");
  const bg = c.createRadialGradient(-13, 27, 0, 0, 0, 78);
  bg.addColorStop(0, "#252b30");
  bg.addColorStop(0.89, "#141a20");
  bg.addColorStop(1, "#05090e");
  circle(c, 0, 0, 78, bg);
}
function scale(c, n, step, start, end, label, size = 13) {
  for (let i = 0; i <= n; i++) {
    c.save();
    const a = start + ((end - start) * i) / n;
    c.rotate(a);
    const big = i % step === 0;
    line(c, 0, -75, 0, big ? -64 : -69, big ? 2.7 : 1.35);
    if (big) {
      c.translate(0, -53);
      c.rotate(-a);
      text(c, label(i), 0, 0, size);
    }
    c.restore();
  }
}
function hand(c, angle, length = 65, col = ivory) {
  c.save();
  c.rotate(angle);
  c.shadowColor = "black";
  c.shadowBlur = 3;
  c.shadowOffsetX = 1;
  c.fillStyle = col;
  c.beginPath();
  for (const [x, y] of [
    [-3, 14],
    [-3, -length + 14],
    [0, -length],
    [3, -length + 14],
    [3, 14],
  ])
    c.lineTo(x, y);
  c.fill();
  c.restore();
  circle(c, 0, 0, 7, "#090f12");
  circle(c, 0, 0, 4, "#737877");
  circle(c, 0, 0, 2, "#22272a");
}
function counter(c, value, x, y, w = 44, size = 16, color = ivory) {
  box(
    c,
    x - w / 2 - 1,
    y - size * 0.65 - 1,
    w + 2,
    size * 1.3 + 2,
    2,
    "#525657",
  );
  box(c, x - w / 2, y - size * 0.65, w, size * 1.3, 2, "#080c0e");
  text(c, value, x, y + 1, size, color, "monospace");
}
function reflection(c) {
  const glass = c.createLinearGradient(-30, -80, 0, 25);
  glass.addColorStop(0, "#d3edfc3d");
  glass.addColorStop(0.61, "#c2e8ff0a");
  glass.addColorStop(0.62, "#c2e8ff00");
  glass.addColorStop(1, "#89b1d309");
  circle(c, 0, 0, 79, glass);
  ring(c, 76, -0.9, -0.3, 1.3, "#e0fbff49");
}
function attitude(c, f) {
  c.save();
  c.beginPath();
  c.arc(0, 0, 70, 0, tau);
  c.clip();
  c.rotate(-f.roll);
  c.translate(0, Math.min(100, Math.max(-100, f.pitch * 184)));
  c.fillStyle = "#438bc3";
  c.fillRect(-180, -190, 360, 190);
  c.fillStyle = "#9f6445";
  c.fillRect(-180, 0, 360, 190);
  line(c, -105, 0, 105, 0, 3);
  for (let i = -6; i <= 6; i++)
    if (i) {
      const w = i % 2 ? 11 : 23;
      line(c, -w, i * 16, w, i * 16, 1.7);
      if (i % 2 === 0) text(c, Math.abs(i * 5), w + 10, i * 16, 10);
    }
  c.restore();
  for (const a of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
    c.save();
    c.rotate((a * Math.PI) / 180);
    line(c, 0, -76, 0, a % 30 ? -70 : -64, 2);
    c.restore();
  }
  c.save();
  c.rotate(-f.roll);
  c.fillStyle = gold;
  c.beginPath();
  c.moveTo(0, -70);
  c.lineTo(-6, -59);
  c.lineTo(6, -59);
  c.fill();
  c.restore();
  for (const s of [-1, 1]) {
    line(c, s * 15, 0, s * 56, 0, 8, "#121b22");
    line(c, s * 15, 0, s * 56, 0, 3, gold);
    line(c, s * 16, 0, s * 16, 9, 4, gold);
  }
  circle(c, 0, 0, 5, "#202226");
  circle(c, 0, 0, 3, gold);
}
function heading(c, yaw, course) {
  c.save();
  c.rotate(-yaw);
  for (let i = 0; i < 72; i++) {
    c.save();
    c.rotate((i * tau) / 72);
    line(c, 0, -75, 0, i % 2 ? -70 : -66, i % 2 ? 1.2 : 2);
    if (i % 6 === 0)
      text(
        c,
        ["N", "3", "6", "E", "12", "15", "S", "21", "24", "W", "30", "33"][
          i / 6
        ],
        0,
        -55,
        15,
      );
    c.restore();
  }
  if (course != null) {
    c.rotate((course * Math.PI) / 180);
    line(c, 0, 62, 0, -64, 3, gold);
    line(c, -7, -48, 0, -65, 3, gold);
    line(c, 7, -48, 0, -65, 3, gold);
  }
  c.restore();
  line(c, 0, -28, 0, 27, 5);
  line(c, -26, -4, 26, -4, 5);
  line(c, -10, 21, 10, 21, 3);
  line(c, 0, -80, 0, -68, 5, gold);
}
const rows = ["N1", "EGT", "N2", "FUEL FLOW"];
function dials(c, paint) {
  for (let col = 0; col < 3; col++)
    for (let row = 0; row < 2; row++) {
      c.save();
      c.translate(106 + 194 * col, 103 + 193 * row);
      paint(row * 3 + col);
      c.restore();
    }
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 4; col++) {
      c.save();
      c.translate(668 + 123 * col, 61 + 112 * row);
      c.scale(0.58, 0.58);
      paint(6 + row, col);
      c.restore();
    }
}
function panel(c) {
  c.scale(1.5, 1.5);
  const g = c.createLinearGradient(0, 0, 0, 455);
  g.addColorStop(0, "#18222a");
  g.addColorStop(0.18, "#50616c");
  g.addColorStop(1, "#2b363f");
  c.fillStyle = g;
  c.fillRect(0, 0, 1100, 456);
  line(c, 600, 0, 600, 456, 3, "#151c24");
  dials(c, (i) => {
    bezel(c);
    if (i === 0) {
      scale(c, 50, 5, -2.46, 2.46, (k) => k * 10);
      ring(c, 77, -1.15, -0.45, 4, "#78cf86");
      ring(c, 77, 1.27, 2.46, 4, "#ef5649");
      text(c, "AIRSPEED", 0, -23, 12);
      text(c, "KNOTS", 0, 51, 11);
    } else if (i === 2) {
      scale(c, 49, 5, 0, tau * 0.98, (k) => k / 5, 16);
      text(c, "ALT", 0, -26, 13);
      text(c, "FEET", 0, 24, 11);
    } else if (i === 3) {
      scale(c, 12, 3, -1.1, 1.1, (k) => ["L", "", "2", "", "R"][k / 3], 16);
      text(c, "TURN", 0, -23, 12);
      text(c, "COORDINATOR", 0, 48, 10);
      ring(c, 36, 2.22, 4.06, 12, "#c8c7b3");
    } else if (i === 5) {
      scale(
        c,
        40,
        5,
        -Math.PI / 2 - 2.69,
        -Math.PI / 2 + 2.69,
        (k) => Math.abs(k - 20) / 5,
      );
      text(c, "CLIMB", 0, -24, 12);
      text(c, "1000 FT/MIN", 0, 22, 10);
      text(c, "UP", -32, -20, 9);
      text(c, "DN", -32, 20, 9);
    } else if (i >= 6) {
      scale(c, 24, 4, -2.43, 2.43, (k) => k * (i === 7 ? 3 : 0.5), 15);
      text(c, rows[i - 6], 0, -26, 14);
      ring(c, 76, 1.84, 2.44, 4, "#f96b4a");
    }
  });
  for (const [i, label] of ["AIRSPEED", "ATTITUDE", "ALTITUDE"].entries())
    text(c, label, 106 + 194 * i, 416, 12);
  text(c, "6O-SBS     •     BOEING 707", 300, 440, 14, "#cccac0");
}
// Shared sheet for both pilots. Static dial printing is cached independently of moving needles.
export function gauges() {
  const map = instrumentTexture(1650, 684);
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  map.anisotropy = 1;
  const c = map.image.getContext("2d"),
    base = document.createElement("canvas");
  base.width = 1650;
  base.height = 684;
  panel(base.getContext("2d"));
  function update(f, yaw, bearing) {
    c.drawImage(base, 0, 0);
    c.save();
    c.scale(1.5, 1.5);
    const kt = Math.abs(f.v) * 1.94384,
      alt = f.h * 3.28084,
      vs = f.vs * 196.85;
    dials(c, (i, col) => {
      if (i === 0) {
        hand(c, -2.46 + 4.92 * Math.min(kt / 500, 1));
        counter(c, Math.round(kt), 0, 26, 45, 18);
      } else if (i === 1) attitude(c, f);
      else if (i === 2) {
        hand(c, (alt * tau) / 10000, 43, gold);
        hand(c, (alt * tau) / 1000);
        counter(c, String(Math.round(alt)).padStart(5, "0"), 0, -10, 68, 17);
      } else if (i === 3) {
        c.save();
        c.rotate(f.roll * 0.7);
        line(c, -47, 0, 47, 0, 5);
        line(c, 0, -13, 0, 5, 6);
        c.restore();
        circle(c, -f.steering * 14, 36, 6, "#101618");
      } else if (i === 4) heading(c, yaw, bearing);
      else if (i === 5) {
        hand(c, -Math.PI / 2 + 2.69 * T.MathUtils.clamp(vs / 4000, -1, 1));
        counter(c, Math.round(vs / 10) * 10, 13, 3, 52, 14);
      } else {
        // Engine instruments are indicative. The flight model has a single spool state.
        const rpm = Math.min(1, (f.engine ? 0.23 : 0) + f.power * 0.77);
        const v = [rpm * 100, rpm * 645, Math.sqrt(rpm) * 99, rpm * rpm * 9.8][
          i - 6
        ];
        const n = v / [120, 720, 120, 12][i - 6];
        hand(c, -2.43 + 4.86 * n);
        counter(c, v.toFixed(i === 7 ? 0 : 1), 0, 32, 64, 19, green);
        text(c, col + 1, -26, -3, 12, "#a0b1be");
      }
      reflection(c);
    });
    c.restore();
    map.needsUpdate = true;
  }
  return { map, update };
}
