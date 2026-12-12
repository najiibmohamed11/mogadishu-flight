# Mogadishu Flight

A browser flight simulator set in Mogadishu, starting at Aden Adde International Airport. Fly a Somali Airlines Boeing 707-inspired aircraft using an exterior camera or interactive cockpit.

[Play the simulator](https://somaliairline.abdinajib.dev)

## Run locally

Use Node.js 22.12+ or 24+.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. Run `npm test` for the flight, terrain, navigation and traffic tests, and `npm run build` for a production build.

On desktop, press **H** for controls. On mobile, rotate for a wider view or tap **Play in Portrait**. Tap **Runway 05** to line up. Apply full throttle and pull back briefly at 145 kt. Use **Raise Gear** after takeoff and **Lower Gear** before landing.

[Scenery credits, data sources and asset build instructions](./CITY.md)
