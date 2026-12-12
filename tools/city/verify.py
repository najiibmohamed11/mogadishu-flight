"""Audit the final quantized data, independent of the game renderer."""

import sys
from pathlib import Path

import numpy as np
import shapely as shp

root = Path(sys.argv[1])
blocks = np.fromfile(root / "blocks.bin", "<i2").reshape(-1, 6)
outlines = np.fromfile(root / "outlines.bin", "<i2")
roads = np.fromfile(root / "roads.bin", "<i2").reshape(-1, 5)
mosques = np.fromfile(root / "mosques.bin", "<i2").reshape(-1, 2).astype(float)
assert len(roads) == len(
    {tuple(sorted((tuple(row[:2]), tuple(row[2:4])))) for row in roads}
)
assert all(
    np.linalg.norm(mosques[i + 1 :] - p, axis=1).min(initial=np.inf) >= 40
    for i, p in enumerate(mosques)
)
i = 0
shapes = []
for x, z, *rest in blocks.tolist():
    n = int(outlines[i])
    assert n >= 3
    i += 1
    pts = outlines[i : i + 2 * n].astype(float).reshape(n, 2) / 10 + [x, z]
    i += 2 * n
    shapes.append(shp.Polygon(pts))
assert i == len(outlines)
polygons = np.array(shapes)
assert shp.is_valid(polygons).all()
assert shp.is_ccw(shp.get_exterior_ring(polygons)).all()
tree = shp.STRtree(polygons)
left, right = tree.query(polygons)
keep = left < right
left, right = left[keep], right[keep]
areas = shp.area(polygons)
largest = 0
for k in range(0, len(left), 20000):
    a, b = left[k : k + 20000], right[k : k + 20000]
    intersections = shp.area(shp.intersection(polygons[a], polygons[b]))
    overlap = intersections / np.minimum(areas[a], areas[b])
    largest = max(largest, overlap.max(initial=0))
print(
    len(blocks),
    "valid footprints,",
    len(roads),
    "distinct road segments,",
    len(mosques),
    "mosque sites.",
)
print("Largest fractional overlap relative to smaller footprint:", largest)
assert largest < 0.2
