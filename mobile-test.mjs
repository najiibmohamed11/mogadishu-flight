import assert from "node:assert/strict";
import { chromium, devices } from "playwright-core";

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    ...devices["iPhone SE"],
    defaultBrowserType: undefined,
  });
  const errors = [];
  const downloads = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) =>
    downloads.push(new URL(request.url()).pathname),
  );
  await page.goto(process.argv[2] ?? "http://127.0.0.1:5197");
  const rotationScreen = page.locator("#rotate");
  await rotationScreen
    .getByRole("heading", { name: "Rotate your phone" })
    .waitFor();
  await rotationScreen.locator("svg").waitFor();
  await rotationScreen.getByText("Screen won’t rotate?").waitFor();
  assert.equal(
    downloads.some((path) => path.endsWith("/blocks.bin")),
    false,
  );
  await page.setViewportSize({ width: 667, height: 375 });
  await rotationScreen.waitFor({ state: "hidden" });
  const hint = page.locator("#hint");
  await hint
    .filter({ hasText: "Parking Brake Set" })
    .waitFor({ timeout: 90000 });
  assert.ok(downloads.includes("/mobile/mog.webp"));
  assert.ok(!downloads.includes("/mog.jpg"));
  assert.ok(
    await page
      .locator("#view")
      .evaluate((canvas) => canvas.width > innerWidth * 1.3),
  );

  const tap = (id) => page.locator(id).tap();
  const gear = page.locator('[data-key="KeyG"]');
  assert.ok(await gear.isVisible());
  assert.ok(
    await gear.isDisabled(),
    "Gear cannot be raised while on the ground",
  );
  for (const viewport of [
    { width: 844, height: 324 },
    { width: 568, height: 255 },
  ]) {
    await page.setViewportSize(viewport);
    for (const id of ["nav", "#launch", "#console"]) {
      const bounds = await page.locator(id).boundingBox();
      assert.ok(
        bounds.x >= 0 && bounds.x + bounds.width <= viewport.width,
        id + " fits the viewport",
      );
    }
    const consoleBox = await page.locator("#console").boundingBox();
    assert.ok(
      consoleBox.height <= 72,
      "The compact HUD leaves the flight scene visible",
    );
    assert.ok(consoleBox.y >= viewport.height * 0.65);
    assert.ok(
      await page.evaluate(
        () =>
          document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.id ===
          "view",
      ),
    );
  }
  await page.setViewportSize({ width: 667, height: 375 });
  await page.locator("#systemsExtra").waitFor({ state: "hidden" });
  await tap("#systemsToggle");
  await page.getByRole("button", { name: "Release brake" }).waitFor();
  assert.equal(
    await page.locator("#systemsToggle").getAttribute("aria-expanded"),
    "true",
  );
  await tap("#systemsToggle");
  await page.locator("#systemsExtra").waitFor({ state: "hidden" });
  await tap("#cockpit");
  await tap("#launch");
  await hint.filter({ hasText: "Rotate at 145 kt" }).waitFor();
  await page.locator("#manual").waitFor();

  const throttle = await page.locator("#power").boundingBox();
  await page.touchscreen.tap(throttle.x + throttle.width / 2, throttle.y + 4);
  await page.waitForFunction(
    () => document.querySelector("#power").valueAsNumber > 90,
  );
  const stick = await page.locator("#stick").boundingBox();
  assert.ok(throttle.x < 50 && stick.x > 500);
  const client = await page.context().newCDPSession(page);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [
      { x: stick.x + stick.width - 8, y: stick.y + stick.height / 2 },
    ],
  });
  await page.waitForFunction(() => {
    const instruments = document.querySelectorAll("#instruments span");
    return (
      Number(instruments[0].textContent) > 5 &&
      instruments[2].textContent !== "050"
    );
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await page.waitForFunction(
    () => !document.querySelector("#stick > div").style.transform,
  );

  await tap("#chart");
  await page.locator("#atlas").waitFor();
  await page.locator("#position").fill("Liido");
  await page.locator("#places button").first().tap();
  await tap("#set");
  assert.equal(await page.locator("#destination").textContent(), "Liido Beach");
  await page.setViewportSize({ width: 375, height: 667 });
  await page.locator("#rotate").waitFor();
  await page.setViewportSize({ width: 667, height: 375 });
  await hint.filter({ hasText: "Paused" }).waitFor();
  await tap("#launch");

  await tap("#help");
  await tap("#mobileApproach");
  await page.waitForFunction(
    () =>
      Number(document.querySelectorAll("#instruments span")[1].textContent) >
      500,
  );
  await tap("#trim");

  await tap("#help");
  await tap("#mobileRunway");
  await hint.filter({ hasText: "Rotate at 145 kt" }).waitFor();
  await page.touchscreen.tap(throttle.x + throttle.width / 2, throttle.y + 4);
  await hint
    .filter({ hasText: "Pull the Stick Down" })
    .waitFor({ timeout: 60000 });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [
      { x: stick.x + stick.width / 2, y: stick.y + stick.height - 5 },
    ],
  });
  await page.waitForFunction(
    () =>
      Number(document.querySelectorAll("#instruments span")[1].textContent) >
      10,
  );
  await client.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });

  await gear.getByText("Raise Gear").waitFor();
  await gear.tap();
  await gear.getByText("Raising…").waitFor();
  await gear.getByText("Lower Gear").waitFor();
  assert.equal(await gear.getAttribute("aria-pressed"), "false");
  await gear.tap();
  await gear.getByText("Lowering…").waitFor();
  await gear.getByText("Raise Gear").waitFor();
  assert.equal(await gear.getAttribute("aria-pressed"), "true");
  await page.setViewportSize({ width: 320, height: 568 });
  await page.reload();
  await page.getByRole("button", { name: "Play in Portrait" }).tap();
  await hint
    .filter({ hasText: "Parking Brake Set" })
    .waitFor({ timeout: 90000 });
  await tap("#launch");
  await hint.filter({ hasText: "Rotate at 145 kt" }).waitFor();
  for (const id of ["nav", "#console", "#stick", "#throttle"]) {
    const bounds = await page.locator(id).boundingBox();
    assert.ok(
      bounds.x >= 0 && bounds.x + bounds.width <= 320,
      id + " fits portrait",
    );
    assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= 568);
  }
  assert.ok(
    await page.evaluate(
      () =>
        document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.id ===
        "view",
    ),
  );
  await tap("#help");
  await tap("#mobileApproach");
  await gear.getByText("Raise Gear").waitFor();
  await gear.tap();
  await gear.getByText("Lower Gear").waitFor();
  await gear.tap();
  await gear.getByText("Raise Gear").waitFor();
  await tap("#chart");
  await page.locator("#atlas").waitFor();
  await tap("#back");
  await page.setViewportSize({ width: 568, height: 320 });
  await page.setViewportSize({ width: 320, height: 568 });
  await rotationScreen.waitFor({ state: "hidden" });
  assert.deepEqual(errors, []);
  console.log(
    "Mobile rotation, cockpit, touch throttle and steering, navigation, pause, practice approach, takeoff and gear cycling passed",
  );
} finally {
  await browser.close();
}
