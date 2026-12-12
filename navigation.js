import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { createElement, MapPin, Map as MapIcon, Route, Plane } from "lucide";
import { Vector3 } from "three";
import { source } from "./imagery.js";
import {
  areas,
  roadPoints,
  places,
  searchPlaces,
  pointAt,
  locationOf,
  locationName,
  districtAt,
  degrees,
  course,
  distance,
  formatRange,
} from "./geography.js";
import { cartography, movingMap, compass } from "./cartography.js";

const get = (id) => document.getElementById(id);
const latLng = (p) => locationOf(p.x, p.z);
const text = (id, value) => {
  const node = get(id);
  if (node.textContent !== value) node.textContent = value;
};

export function navigation(world, roads, plane, camera, jump) {
  const paint = cartography(roads, world.outline);
  const mini = movingMap(get("map"), paint),
    tape = compass(get("tape"));
  const dialog = get("atlas"),
    position = plane.position,
    marker = new Vector3();
  let target,
    show,
    yaw = 0,
    location;
  get("clear").onclick = () => setCourse(null);
  function setCourse(p) {
    target = p;
    get("guidance").hidden = !target;
    get("waypoint").hidden = true;
    text("destination", p?.name || "");
    dialog.close();
  }
  function update(radians, f) {
    yaw = (radians * 180) / Math.PI;
    const airport = f.x > -425 && f.x < 215 && Math.abs(f.z) < 1600;
    location = airport
      ? "Aden Adde Airport"
      : locationName(position, world.isWater);
    const area = districtAt(position);
    text("location", location);
    text(
      "locality",
      airport
        ? "MGQ · Runway 05/23"
        : area && location !== area && location !== "Indian Ocean"
          ? area
          : location,
    );
    text("heading", degrees(yaw));
    const nav = target && course(position, target, yaw);
    tape(yaw, nav?.delta);
    mini(position, radians, target);
    text("dist", nav ? formatRange(nav.range) : "");
    if (!nav) return;
    const { range, bearing, turn } = nav;
    const seconds = Math.round(range / Math.max(1, f.v));
    const eta =
      f.v > 15 && range >= 260
        ? " · " +
          Math.floor(seconds / 60) +
          ":" +
          String(seconds % 60).padStart(2, "0") +
          " ETA"
        : "";
    text("range", formatRange(range) + " · " + degrees(bearing) + eta);
    text("turn", turn);
    camera.updateMatrixWorld();
    marker.set(target.x, 20, target.z).project(camera);
    const visible =
      range >= 260 &&
      marker.z < 1 &&
      marker.z > 0 &&
      Math.abs(marker.x) < 0.82 &&
      marker.y > -0.45 &&
      marker.y < 0.59 &&
      !f.end;
    const pin = get("waypoint");
    pin.hidden = !visible;
    if (visible) {
      pin.style.left = (marker.x + 1) * 50 + "%";
      pin.style.top = (1 - marker.y) * 50 + "%";
      pin.firstElementChild.textContent =
        target.name + " · " + formatRange(range);
    }
  }
  function open() {
    dialog.showModal();
    show ??= initialize();
    show();
  }
  function initialize() {
    const map = L.map("region", {
      maxBounds: [locationOf(-20000, 20000), locationOf(20000, -20000)],
      minZoom: 12,
      maxZoom: 19,
      attributionControl: false,
      zoomControl: false,
    });
    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.control.scale({ imperial: false, maxWidth: 80 }).addTo(map);
    const Chart = L.GridLayer.extend({
      createTile(coords) {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 512;
        const corner = (offset) => {
          const p = map.unproject(
            [coords.x * 256 + offset, coords.y * 256 + offset],
            coords.z,
          );
          return pointAt(p.lat, p.lng);
        };
        const a = corner(0),
          b = corner(256);
        paint(canvas.getContext("2d"), a.x, a.z, b.x - a.x, b.z - a.z);
        return canvas;
      },
    });
    new Chart({ keepBuffer: 1 }).addTo(map);
    const photos = L.tileLayer(source, {
      maxNativeZoom: 18,
      maxZoom: 19,
      keepBuffer: 1,
    });
    const satellite = (on) => {
      if (on) photos.addTo(map);
      else photos.remove();
      get("satellite").setAttribute("aria-pressed", on);
      get("streets").setAttribute("aria-pressed", !on);
    };
    get("satellite").onclick = () => satellite(true);
    get("streets").onclick = () => satellite(false);
    const jet = createElement(Plane);
    const here = L.marker(latLng(position), {
      interactive: false,
      zIndexOffset: 1200,
      icon: L.divIcon({ className: "craft", iconSize: [38, 38], html: jet }),
    });
    const pin = L.circleMarker([0, 0], {
      color: "#472e0d",
      fillColor: "#ffd078",
      fillOpacity: 1,
      weight: 3,
      radius: 9,
      interactive: false,
    });
    const line = L.polyline([], {
      color: "#ffd078",
      weight: 3,
      dashArray: "8 7",
      interactive: false,
    });
    const boundary = L.circle(locationOf(0, 0), {
      radius: 17500,
      weight: 2,
      color: "#ffd078",
      dashArray: "7 9",
      fill: false,
      interactive: false,
    });
    const highlighted = L.polygon([], {
      color: "#84ebe7",
      weight: 1.5,
      opacity: 0.68,
      fillOpacity: 0.09,
      interactive: false,
    });
    const caption = L.tooltip({
      permanent: true,
      direction: "top",
      offset: [0, -13],
      className: "pin-label",
    });
    const ocean = L.marker(locationOf(4900, 980), {
      icon: L.divIcon({
        className: "ocean-label",
        html: "INDIAN OCEAN",
        iconSize: [190, 20],
      }),
      interactive: false,
      keyboard: false,
    });
    const directory = [...places, ...roadPoints];
    const labels = directory.map((p) => {
      const span = document.createElement("span");
      span.textContent = p.name;
      if (p.road) span.style.transform = "rotate(" + p.angle + "deg)";
      return L.marker(latLng(p), {
        title: p.name,
        icon: L.divIcon({
          className:
            "place " + (p.road ? "road" : p.district ? "district" : "landmark"),
          html: span,
          iconSize: [0, 0],
        }),
      }).on("click", () => select(p));
    });
    let point;
    function drawLabels() {
      if (map.getZoom() <= 14) ocean.addTo(map);
      else ocean.remove();
      const rects = [];
      function reserve(p, radius) {
        const { x, y } = map.latLngToLayerPoint(latLng(p));
        if (
          rects.some(
            ([a, b, w]) => Math.abs(x - a) < radius + w && Math.abs(y - b) < 35,
          )
        )
          return false;
        rects.push([x, y, radius]);
        return true;
      }
      reserve(position, 31);
      if (point) {
        const { x, y } = map.latLngToLayerPoint(latLng(point));
        rects.push([x, y - 16, point.name.length * 4 + 19]);
      }
      directory.forEach((p, i) => {
        const zoom = p.road
          ? p.length > 1300
            ? 15
            : 16
          : i < 5
            ? 12
            : i < 28
              ? 13
              : 15;
        const show =
          map.getZoom() >= zoom && reserve(p, p.name.length * 4.6 + 15);
        if (show) labels[i].addTo(map);
        else labels[i].remove();
      });
    }
    map.on("zoomend", drawLabels);
    new ResizeObserver(() => {
      if (dialog.open) map.invalidateSize({ pan: false });
    }).observe(get("region"));
    const input = get("position"),
      list = get("places");
    let groupName = "Places";
    for (const tab of get("groups").children)
      tab.onclick = () => {
        groupName = tab.textContent;
        results();
        list.scrollTop = 0;
      };
    function results() {
      const searching = !!input.value.trim();
      get("groups").hidden = searching;
      for (const tab of get("groups").children)
        tab.setAttribute("aria-pressed", tab.textContent === groupName);
      const matches = searchPlaces(input.value);
      list.replaceChildren();
      for (const category of ["Places", "Districts", "Streets"]) {
        const group = matches.filter(
          (p) =>
            (p.road ? "Streets" : p.district ? "Districts" : "Places") ===
            category,
        );
        if (!group.length || (!searching && category !== groupName)) continue;
        if (category !== "Places")
          group.sort((a, b) => a.name.localeCompare(b.name));
        const heading = document.createElement("div");
        heading.className = "eyebrow";
        heading.textContent = category;
        if (searching) list.append(heading);
        for (const p of group) {
          const btn = document.createElement("button"),
            range = document.createElement("span");
          range.textContent = formatRange(distance(position, p));
          btn.setAttribute("aria-pressed", point === p);
          btn.append(
            createElement(p.road ? Route : p.district ? MapIcon : MapPin),
            p.name,
            range,
          );
          btn.onclick = () => select(p, true);
          list.append(btn);
        }
      }
      text(
        "notice",
        matches.length || /\d[.,]/.test(input.value)
          ? ""
          : "No match. Try KM4, Liido or a district.",
      );
    }
    function select(p, focus = false) {
      if (distance({ x: 0, z: 0 }, p) > 17500) {
        clearSelection();
        text("notice", "Choose a point within 17.5 km of MGQ.");
        return;
      }
      point = p;
      const dest = latLng(p);
      if (!input.value.trim() && directory.includes(p))
        groupName = p.road ? "Streets" : p.district ? "Districts" : "Places";
      pin.setLatLng(dest).addTo(map);
      caption.setLatLng(dest).setContent(p.name).addTo(map);
      line.setLatLngs([latLng(position), dest]).addTo(map);
      get("selection").hidden = false;
      text(
        "kind",
        p === target
          ? "Active course"
          : p.district
            ? "District"
            : p.road
              ? "Street"
              : "Destination",
      );
      text("selected", p.name);
      text("coords", dest.map((n) => n.toFixed(6)).join(", "));
      const { range, bearing, turn } = course(position, p, yaw);
      text(
        "courseInfo",
        formatRange(range) + "  ·  " + degrees(bearing) + "  ·  " + turn,
      );
      text("action", p === target ? "Clear course" : "Set course");
      results();
      text("notice", "");
      if (focus) {
        const view = L.latLngBounds([latLng(position), dest]);
        map.fitBounds(view, { padding: [72, 75], maxZoom: 16, animate: false });
      }
      drawLabels();
      get("selection").parentElement.scrollTop = 0;
    }
    function clearSelection() {
      point = null;
      caption.remove();
      pin.remove();
      line.remove();
      get("selection").hidden = true;
      results();
      drawLabels();
    }
    function custom(lat, lng, focus) {
      const p = pointAt(lat, lng);
      p.name = locationName(p, world.isWater) + " pin";
      select(p, focus);
    }
    map.on("click", ({ latlng }) => custom(latlng.lat, latlng.lng, false));
    input.oninput = () => {
      clearSelection();
      list.scrollTop = 0;
    };
    get("find").onsubmit = (e) => {
      e.preventDefault();
      const parts = input.value
        .trim()
        .split(/[,\s]+/)
        .map(Number);
      const matches = searchPlaces(input.value);
      const match =
        matches.find(
          (p) => p.name.toLowerCase() === input.value.trim().toLowerCase(),
        ) || matches[0];
      if (parts.length === 2 && parts.every(Number.isFinite))
        custom(...parts, true);
      else if (input.value.trim() && match) select(match, true);
      else text("notice", "Enter a place or latitude and longitude.");
    };
    get("set").onclick = () => setCourse(point === target ? null : point);
    for (const id of ["inspect", "flyover"])
      get(id).onclick = () => {
        dialog.close();
        jump(point, id === "inspect");
      };
    get("back").onclick = () => dialog.close();
    get("center").onclick = () => map.setView(latLng(position), 15);
    return () => {
      input.value = "";
      map.invalidateSize({ pan: false });
      map.setView(latLng(position), 14, { animate: false });
      jet.style.transform = "rotate(" + (yaw - 45) + "deg)";
      here.setLatLng(latLng(position)).addTo(map);
      boundary.addTo(map);
      const district =
        location === "Indian Ocean" ? null : districtAt(position);
      const area = areas.find(([name]) => name === district);
      if (area)
        highlighted
          .setLatLngs(area[1].map(([x, z]) => locationOf(x, z)))
          .addTo(map)
          .bringToBack();
      else highlighted.remove();
      text(
        "you",
        location + (district && location !== district ? " · " + district : ""),
      );
      get("back").focus({ preventScroll: true });
      if (target) select(target, true);
      else {
        clearSelection();
        // Frame the urban area as well as the airfield on first open.
        if (distance(position, places[0]) < 1900)
          map.fitBounds(
            [
              latLng(position),
              latLng(places[1]),
              latLng(places[2]),
              latLng(places.find((p) => p.name === "Wadajir")),
            ],
            { padding: [45, 45], maxZoom: 14, animate: false },
          );
      }
      list.scrollTop = 0;
    };
  }
  return {
    open,
    update,
    get bearing() {
      return target ? course(position, target, yaw).bearing : null;
    },
  };
}
