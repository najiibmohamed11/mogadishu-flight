import { chromium } from "playwright-core";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  let logs = 0;
  p.on("pageerror", (e) => console.log(e.stack?.slice(0, 800)));
  p.on("console", (m) => {
    if (["warning", "error"].includes(m.type()) && logs++ < 8)
      console.log(m.text().slice(0, 850));
  });
  await p.addInitScript(() => {
    window.slowFrames = [];
    if (
      PerformanceObserver.supportedEntryTypes.includes("long-animation-frame")
    ) {
      new PerformanceObserver((entries) => {
        for (const e of entries.getEntries()) {
          if (e.duration > 60)
            window.slowFrames.push([
              Math.round(e.duration),
              ...e.scripts
                .slice(0, 3)
                .map((s) => [s.sourceFunctionName, Math.round(s.duration)]),
            ]);
        }
      }).observe({ type: "long-animation-frame", buffered: true });
    }
  });
  await p.goto(process.argv[2] || "http://localhost:5190");
  await p.waitForFunction(() =>
    document.querySelector("#hint").textContent.includes("Parking"),
  );
  console.log(
    await p.locator("#info").textContent(),
    await p.evaluate(
      async () => (await navigator.gpu?.requestAdapter())?.info.vendor,
    ),
  );
  for (const k of ["r", "f"]) {
    await p.keyboard.press(k);
    await p.waitForTimeout(1800);
    await p.evaluate(() => (window.slowFrames = []));
    const result = await p.evaluate(
      () =>
        new Promise((resolve) => {
          let t0 = performance.now(),
            last = t0,
            times = [];
          function step(now) {
            if (now > last) times.push(now - last);
            last = now;
            if (now - t0 < 5500) requestAnimationFrame(step);
            else {
              times.sort((a, b) => a - b);
              resolve([
                (times.length * 1000) / (now - t0),
                times[Math.floor(times.length * 0.95)],
                times.at(-1),
              ]);
            }
          }
          requestAnimationFrame(step);
        }),
    );
    console.log(
      k,
      result,
      JSON.stringify(await p.evaluate(() => window.slowFrames.slice(0, 6))),
    );
    await p.screenshot({
      path: "/tmp/mg-" + (process.argv[3] || "new") + k + ".jpg",
    });
  }
} finally {
  await b.close();
}
