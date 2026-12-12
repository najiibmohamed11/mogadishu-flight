"""Pick a representative point and local tangent on each named road."""
import json
import math
import sys
from pathlib import Path

import mapbox_vector_tile
from shapely.geometry import LineString, Point, shape
from shapely import transform

from fetch import east, filename, south, tiles


def extract(root):
    roads = {}
    limit = Point(0, 0).buffer(17490)
    for tx, ty in tiles():
        tile = mapbox_vector_tile.decode(
            filename(root, tx, ty).read_bytes(), default_options={"y_coord_down": True}
        )
        layer = tile.get("transportation_name")
        if not layer:
            continue
        extent = layer["extent"]

        def project(coords):
            return [(east(tx+x/extent), south(ty+y/extent)) for x, y in coords]

        for feature in layer["features"]:
            props = feature["properties"]
            name = props.get("name:latin") or props.get("name")
            if not name or not any(c.isalpha() for c in name) or props["class"] in ("rail", "ferry"):
                continue
            geom = transform(
                shape(feature["geometry"]), project).intersection(limit)
            for line in getattr(geom, "geoms", [geom]):
                if not isinstance(line, LineString) or line.length < 60:
                    continue
                if name in roads and line.length < roads[name][0]:
                    continue
                middle = line.length / 2
                a, b = (line.interpolate(middle + d) for d in (-24, 24))
                p = line.interpolate(middle)
                angle = math.degrees(math.atan2(b.y-a.y, b.x-a.x))
                roads[name] = (round(line.length), round(
                    p.x), round(p.y), round((angle+90) % 180-90))
    return sorted([[n, *values] for n, values in roads.items()], key=lambda item: -item[1])


if __name__ == "__main__":
    Path("streets.json").write_text(json.dumps(
        extract(Path(sys.argv[1])), ensure_ascii=False))
