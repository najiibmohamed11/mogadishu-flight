"""Convert the pinned geoBoundaries Somalia 2022 ADM2 snapshot to the game's metre grid."""
import json
from pathlib import Path
import subprocess
from shapely.geometry import shape, box

url = "https://www.geoboundaries.org/data/snapshots/1c423398df24ddf6e730b116567d2181c9782778d0459c3f3b76ca2f9f12b6bc/gbOpen/SOM/ADM2/geoBoundaries-SOM-ADM2.geojson"
names = {
    "AFGOI": "Afgooye", "BALAD": "Balcad", "SHANGANI": "Shingaani",
    "HAMAR JABJAB": "Xamar Jajab", "WARDEGLY": "Wardhiigley", "YAQSHID": "Yaaqshiid",
    "HELIWA": "Heliwa", "KARAN": "Kaaraan", "KAHDA": "Kahda", "DANYILE": "Dayniile",
    "SHIBIS": "Shibis", "HODAN": "Hodan", "ABDUL AZIZ": "Cabdulcasiis",
    "HAWAL WADAG": "Howlwadaag", "MADINA": "Wadajir", "HAMAR WEYN": "Xamar Weyne",
    "BONDERE": "Boondheere", "WABERI": "Waaberi", "DHARKENLY": "Dharkeynley"
}
areas = {}
for item in json.loads(subprocess.check_output(["curl", "-fsSL", url]))["features"]:
    name = names.get(item['properties']['shapeName'])
    if name:
        polygon = shape(item["geometry"]).intersection(
            box(45.13, 1.84, 45.48, 2.19))
        areas[name] = [[round((lon-45.30472)*111250), round((2.01444-lat)*110575)]
                       for lon, lat in polygon.exterior.coords]
assert len(areas) == len(names)
Path("districts.json").write_text(json.dumps(areas, ensure_ascii=False))
