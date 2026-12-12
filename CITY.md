# Mogadishu scenery

The derived geographic database in `public/outlines.bin`, `public/mosques.bin`, `public/blocks.bin`, `public/roads.bin` and `public/coast.json` is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), via [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/), planet snapshot 20261122_124456_pt.

Coordinates use a local metre grid with positive X east and Z south, centred on 2.01444° N, 45.30472° E. Projection factors are 111250 m/degree longitude and 110575 m/degree latitude. The airport strip is excluded to allow the separately modelled airport.

The scenery uses 194 zoom-14 tiles covering the 17.5 km flight radius and a 200 m margin. Tile coordinates span X 10246–10261 and Y 8093–8107. Map coverage varies by neighbourhood. A missing or recently constructed home may be absent, and map outlines can differ from the photographs. The airport, including the ocean-side apron and hangars, has its own models.

- **393,679 building outlines.** The generator removes repeated outer rings, merges substantially overlapping polygons at tile seams, and clears generic buildings directly under separately modelled mosque halls. This snapshot has no pair of output footprints overlapping by 20% or more of the smaller area. Small overlaps remain. Courtyards and other internal holes are omitted. Features under 10 m², narrower than 1.2 m or spanning more than 160 m along either local axis are filtered out. Heights, roof shapes and finishes are approximate. The common 5 m height is a tile default.
- **98,932 road segments.** The generator clips transportation lines to tile boundaries and stores each undirected segment once. Width is estimated by road class.
- **64 mosque sites.** Muslim places of worship are deduplicated within 40 m. Architectural details and trees are procedural.
- The shoreline combines ocean polygon boundaries from tiles 9/320/253 and 12/2563/2025 ordered southwest to northeast.

All four binary files use little-endian signed 16-bit integers. In `blocks.bin`, each record stores X and Z in metres, width and depth in decimetres, orientation in milliradians and height in metres. Each corresponding `outlines.bin` record stores a vertex count and X/Z offsets from that centre in decimetres. Each `roads.bin` record stores X1, Z1, X2, Z2 and width in metres. Each `mosques.bin` record stores X and Z in metres.

### Rebuilding the four binary files

The game includes prebuilt data. These optional commands regenerate it from the project root using Python 3.13 and curl. Keep the cache if you need to reproduce this version after the tile provider retires the snapshot. The renderer and shoreline file are independent of these commands.

```sh
python3.13 -m venv /tmp/mogadishu-geo
source /tmp/mogadishu-geo/bin/activate
python -m pip install -r tools/city/requirements.txt
python -B tools/city/fetch.py /tmp/mogadishu-tiles-20261122
python -B tools/city/build.py /tmp/mogadishu-tiles-20261122 public
python -B tools/city/verify.py public
```

### Imagery and 3D assets

The 40 km ground texture is a crop of [Sentinel-2 L2A true colour imagery](https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/38/N/NH/2026/1/S2C_38NNH_20260123_0_L2A/TCI.tif) from 23 January 2026, tile 38NNH, at 10 m per pixel. Contains modified Copernicus Sentinel data (2026). The background sky uses [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy) from Poly Haven (CC0). Airport layout follows the [SCAA aerodrome chart](https://aip.scaa.gov.so/graphics/eAIP/AD_CHART-HCMM.pdf). The airport structures and 707 are original approximations.

The apron uses [Asphalt 02](https://polyhaven.com/a/asphalt_02) (Poly Haven, CC0). The map and scenery stream [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer), with imagery from Esri, Maxar, Earthstar Geographics and the GIS User Community. Viewing a location makes tile requests to the imagery provider. The local Sentinel image remains available offline. Neither source guarantees current photos or coverage of a particular property.

Run `npm ci` and `npm run dev` in this folder. Open the printed address in a WebGL 2 browser. Run `npm test`, then `npm run smoke` with Chrome installed and the local server running. Rebuild the terminal with `blender -b --factory-startup --python terminal.py`. This regenerates the editable Blender scene and GLB.

Press H for controls. Use B to release parking, W briefly to taxi, A/D to steer and Space to brake. The apron faces toward the northeast end of the airport. Turn right onto the yellow exit toward the runway. Use 1 to line up directly on runway 05. Hold W to set full thrust, pull back with the down arrow for about 1.2 seconds at 145 kt, then release. Gear is G, reduce flaps with Z and trim with N. Use L to practice landing. V opens the map. Select a pin and inspect from overhead or start a flight there. P resumes from inspection.

The simulation covers a 17.5 km radius with flat terrain. The physics and damage are approximations for entertainment. Obstacle checks sample the airframe against mapped buildings and selected airport structures. Trees, small vehicles and street furniture are decorative. Urban roads and beaches count as rough ground. Hiding buildings does not disable collisions. The sea ends a flight on contact.

### Rendering and controls

The simulator requests WebGPU on a hardware adapter. The upper left shows the active renderer. Add `?renderer=webgl` to the URL to force the legacy path. A worker uses the same mapped outlines as collision detection to build close-up walls and roofs. The renderer keeps distant geometry visible during that work, then substitutes the detailed meshes. Aerial image detail depends on network speed and coverage. The WebGPU ground shader uses [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock) by Poly Haven (CC0).

Press U to hide or restore the instruments. Press V to search by coordinates or one of the listed Somali names, including Garoonka Muqdisho, Suuqa Bakaaraha and Liido Beach. The map label locations and stadium centre come from OpenStreetMap via OpenFreeMap. The stadium stands and track are approximations. A flyover begins about ten seconds before the pin where space allows. Inspect Pin looks straight down at the selected point. Crash effects are visual approximations including a separate water impact. R clears wreckage and restores the aircraft.

### Navigation

The offline street chart uses the same road geometry, runway and coastline as the scenery. Names in `geography.js` and `streets.json` come from the OpenStreetMap extract credited above. Street pins represent the midpoint of a long mapped segment, so they do not locate specific addresses. Run `python -B tools/city/navigation.py /tmp/mogadishu-tiles-20261122` with the tile cache to regenerate street points.

The district layer in `districts.json` is adapted from [geoBoundaries gbOpen Somalia ADM2](https://www.geoboundaries.org/api/current/gbOpen/SOM/ADM2/), © Global Polio Eradication Initiative (GPEI), Frank Salet, 2022, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It includes 17 Banaadir districts and portions of two adjacent districts. The source is clipped, renamed and projected onto the local grid by `python tools/city/districts.py`. It may differ from newer boundaries. Nearby landmarks take priority over the district name on the flight display.

Open the map with V. Select a result or click the map, then choose **Set course**. The gold marker indicates the direct bearing. Steer manually. The timer estimates travel time at current speed, without turns or a landing pattern. **Inspect pin** and **Fly over pin** reposition the aircraft. These are simulation features only.

### Street traffic

Occasional bajaaj, cars and minibuses follow connected paths built from the local road data. Traffic is sparser on residential streets. These are generated traffic patterns. The vehicle mix, speed and number of passengers are artistic choices. Vehicles follow loops and do not simulate junction priorities or collisions.

### Mobile flight

On phones and tablets, rotate for a wider view or choose **Play in Portrait** to start upright. After takeoff, tap **Raise Gear** to retract the wheels. Tap **Lower Gear** before landing. Tap **Runway 05**, raise the throttle to full power, then pull the stick down briefly when the airspeed reaches 145 kt. Move the stick sideways to bank or steer, and use **Trim** to level pitch. **Flight controls** opens shortcuts for the apron, runway and practice approach.

The touch layout targets 30 FPS with adaptive render resolution, sharper WebP scenery textures and detailed building geometry at low altitude. Throttle is on the left and the flight stick is on the right. The map and collision model use the full geography. Run `npm run mobile -- http://localhost:5190` with Chrome installed to check touch controls and rotation.
