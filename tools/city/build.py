"""Rebuild local binary geometry from the pinned OpenFreeMap snapshot."""

import itertools
import math
import struct
import sys
from collections import Counter
from pathlib import Path

import mapbox_vector_tile
import numpy as np
import shapely as shp
from fetch import RADIUS, east, filename, south, tiles

root, output = map(Path, sys.argv[1:])
stats = Counter()
widths = {
    "motorway": 16,
    "trunk": 14,
    "primary": 13,
    "secondary": 10,
    "tertiary": 8,
    "minor": 5,
    "service": 4,
    "track": 3,
    "path": 2,
}
roads, worship, rings = {}, set(), {}
theta = math.radians(50.2)
c, s = math.cos(theta), math.sin(theta)


def excluded(x, z):
    a = (x + 77) * c + (z - 53) * s
    b = (z - 53) * c - (x + 77) * s
    return (
        math.hypot(x, z) > RADIUS
        or (-340 < a < 55 and abs(b) < 1650)
        or (-450 < a < -110 and -375 < b < -105)
        or (55 <= a < 205 and -1505 < b < -657)
        or (55 <= a < 230 and -1070 < b < -1014)
    )


def core(a, b, extent):
    # Clip the buffered tile linework at the tile edge. Assign each
    # boundary-spanning road one end point on the common metre grid.
    lo, hi = 0, 1
    for start, end in zip(a, b):
        d = end - start
        if not d:
            if not 0 <= start <= extent:
                return
        else:
            u, v = -start / d, (extent - start) / d
            lo, hi = max(lo, min(u, v)), min(hi, max(u, v))
    if lo < hi:
        return [[x + (y - x) * t for x, y in zip(a, b)] for t in (lo, hi)]


def load(tx, ty):
    tile = mapbox_vector_tile.decode(
        filename(root, tx, ty).read_bytes(), default_options={"y_coord_down": True}
    )
    for name in ("building", "transportation", "poi"):
        if name not in tile:
            continue
        extent = tile[name]["extent"]

        def project(p, extent=extent):
            return east(tx + p[0] / extent), south(ty + p[1] / extent)

        for feat in tile[name]["features"]:
            props = feat["properties"]
            geom = feat["geometry"]
            coords = geom["coordinates"]
            kind = geom["type"]
            if name == "poi":
                if (
                    kind == "Point"
                    and props.get("class") == "place_of_worship"
                    and props.get("subclass") == "muslim"
                ):
                    point = tuple(map(round, project(coords)))
                    if not excluded(*point):
                        worship.add(point)
            elif name == "transportation":
                w = widths.get(props.get("class"))
                if not w or kind not in ("LineString", "MultiLineString"):
                    continue
                for line in [coords] if kind == "LineString" else coords:
                    for a, b in itertools.pairwise(line):
                        segment = core(a, b, extent)
                        if segment is None:
                            continue
                        p, q = sorted(tuple(map(round, project(r))) for r in segment)
                        if p == q or excluded((p[0] + q[0]) / 2, (p[1] + q[1]) / 2):
                            continue
                        if (p, q) in roads:
                            stats["identical road segments"] += 1
                        roads[p, q] = max(w, roads.get((p, q), 0))
            elif kind in ("Polygon", "MultiPolygon"):
                for polygon in [coords] if kind == "Polygon" else coords:
                    # A tile feature ID can identify thousands of geometries.
                    # Normalize outer rings in decimetres before deduplication.
                    pts = [
                        (round(x * 10), round(z * 10))
                        for x, z in map(project, polygon[0][:-1])
                    ]
                    if len(pts) < 3:
                        continue
                    start = min(range(len(pts)), key=pts.__getitem__)
                    key = tuple(pts[start:] + pts[:start])
                    h = round(props.get("render_height") or 5)
                    if key in rings:
                        stats["identical rings"] += 1
                        h = max(h, rings[key])
                    rings[key] = h


for pair in tiles():
    load(*pair)
print("Loaded", len(rings), len(roads), len(worship), stats, flush=True)

mosques = []
for p in sorted(worship):
    if all(math.dist(p, other) >= 40 for other in mosques):
        mosques.append(p)

# Repair occasional self-intersections. All Shapely operations here are
# performed in decimetres to match the exact geometry used for collisions.
features = []
for pts, h in rings.items():
    poly = shp.Polygon(pts)
    if not poly.is_valid:
        poly = poly.buffer(0)
    if poly.geom_type == "Polygon" and poly.area >= 1000:
        features.append((poly, h))
rings.clear()
polys = np.array([p for p, h in features], dtype=object)
areas = shp.area(polys)
tree = shp.STRtree(polys)
removed = set()
# Reserve space for the separately rendered hall so a generic building
# doesn't show through it. Preserve adjacent buildings.
for x, z in mosques:
    hall = shp.box(x * 10 - 90, z * 10 - 85, x * 10 + 90, z * 10 + 85)
    for i in tree.query(hall):
        if hall.intersection(polys[i]).area > 0.35 * min(hall.area, areas[i]):
            removed.add(i)
stats["hall conflicts"] = len(removed)

# Detect near-identical footprints, nested building parts and clipped
# neighbours across tile seams. Group by actual overlap, not by centroid.
left, right = tree.query(polys)
mask = left < right
left, right = left[mask], right[mask]
parent = list(range(len(features)))


def representative(i):
    while i != parent[i]:
        parent[i] = parent[parent[i]]
        i = parent[i]
    return i


for k in range(0, len(left), 20000):
    a, b = left[k : k + 20000], right[k : k + 20000]
    intersect = shp.area(shp.intersection(polys[a], polys[b]))
    matches = intersect > 0.18 * np.minimum(areas[a], areas[b])
    for i, j in zip(a[matches], b[matches]):
        i, j = representative(i), representative(j)
        if i == j or i in removed or j in removed:
            continue
        if areas[j] > areas[i]:
            i, j = j, i
        larger, h = features[i]
        smaller, h2 = features[j]
        combined = larger.union(smaller, grid_size=1)
        if combined.geom_type == "Polygon":
            # Keep real outer contours of both halves. Heights from surveyed
            # parts take precedence over the default 5 m value.
            features[i] = (combined, h if h2 == 5 else h2 if h == 5 else max(h, h2))
        parent[j] = i
        removed.add(j)
        stats["overlap conflicts"] += 1
print("Reconciled", stats, flush=True)


def building(poly, h):
    pts = [(round(x), round(z)) for x, z in poly.exterior.coords[:-1]]
    edges = list(zip(pts, pts[1:] + pts[:1]))
    if sum(x * v - z * u for (x, z), (u, v) in edges) < 0:
        pts.reverse()
    a, b = max(edges, key=lambda pair: math.dist(*pair))
    angle = math.atan2(b[1] - a[1], b[0] - a[0])
    cos, sin = math.cos(angle), math.sin(angle)
    u = [x * cos + z * sin for x, z in pts]
    v = [z * cos - x * sin for x, z in pts]
    w, d = round(max(u) - min(u)), round(max(v) - min(v))
    if w > 1600 or d > 1600 or w < 12 or d < 12:
        return
    m, n = (min(u) + max(u)) / 2, (min(v) + max(v)) / 2
    x, z = round((m * cos - n * sin) / 10), round((m * sin + n * cos) / 10)
    if excluded(x, z):
        return
    record = struct.pack("<6h", x, z, w, d, round(angle * 1000), h)
    outline = struct.pack("<h", len(pts)) + b"".join(
        struct.pack("<hh", u - x * 10, v - z * 10) for u, v in pts
    )
    return record, outline


blocks, outlines = bytearray(), bytearray()
for i, (poly, h) in enumerate(features):
    if i not in removed:
        result = building(poly, h)
        if result:
            blocks.extend(result[0])
            outlines.extend(result[1])
output.mkdir(parents=True, exist_ok=True)
(output / "blocks.bin").write_bytes(blocks)
(output / "outlines.bin").write_bytes(outlines)
(output / "roads.bin").write_bytes(
    b"".join(struct.pack("<5h", *p, *q, w) for (p, q), w in sorted(roads.items()))
)
(output / "mosques.bin").write_bytes(b"".join(struct.pack("<hh", *p) for p in mosques))
print(
    "Final buildings, segments, mosque sites:",
    len(blocks) // 12,
    len(roads),
    len(mosques),
)
