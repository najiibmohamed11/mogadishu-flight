"""Cache all zoom-14 OpenFreeMap tiles touching the Mogadishu flight area."""

import math
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

SNAPSHOT = "20261122_124456_pt"
ZOOM = 14
N = 2**ZOOM
RADIUS = 17500
LAT, LON = 2.01444, 45.30472
EAST, SOUTH = 111250, 110575


def east(u):
    return (u / N * 360 - 180 - LON) * EAST


def south(v):
    return (LAT - math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * v / N))))) * SOUTH


def tiles():
    # 200 m extra for outlines and clipped road segments at the scene limit.
    x0 = int((180 + LON) / 360 * N)
    y0 = int((1 - math.asinh(math.tan(math.radians(LAT))) / math.pi) / 2 * N)
    for x in range(x0 - 9, x0 + 10):
        for y in range(y0 - 9, y0 + 10):
            dx = max(east(x), -east(x + 1), 0)
            dz = max(south(y), -south(y + 1), 0)
            if math.hypot(dx, dz) < RADIUS + 200:
                yield x, y


def filename(root, x, y):
    return root / f"{ZOOM}_{x}_{y}.pbf"


def download(pair):
    x, y = pair
    target = filename(root, x, y)
    if target.is_file() and target.stat().st_size:
        return
    url = f"https://tiles.openfreemap.org/planet/{SNAPSHOT}/{ZOOM}/{x}/{y}.pbf"
    part = target.with_suffix(".pbf.partial")
    subprocess.run(
        [
            "curl",
            "--compressed",
            "--max-time",
            "45",
            "--retry",
            "3",
            "-fsSL",
            url,
            "-o",
            str(part),
        ],
        check=True,
    )
    part.replace(target)


if __name__ == "__main__":
    root = Path(sys.argv[1])
    root.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(4) as executor:
        print("Tiles", len(list(executor.map(download, tiles()))))
