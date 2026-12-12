import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const w = 1360,
    h = 840;
  const p = await b.newPage({ viewport: { width: w, height: h } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error" && /THREE|Shader|WebGPU/.test(m.text()))
      errors.push(m.text().slice(0, 150));
  });
  await p.goto(
    process.argv.find((arg) => arg.startsWith("http")) ||
      "http://localhost:5190",
  );
  const hint = p.locator("#hint");
  const wait = async (text) =>
    hint.filter({ hasText: text }).waitFor({ timeout: 20000 });
  const assertSeated = async () =>
    assert.equal(
      await p.locator("#cockpit").getAttribute("aria-pressed"),
      "true",
    );
  const target = async (x, y, regex) => {
    await p.mouse.move(x, y);
    const msg = await p.locator("#deckTip").textContent();
    assert.match(msg, regex);
  };
  await wait(/Parking brake/);
  await p.locator("#cockpit").click();
  await wait(/Choose Runway/);
  await assertSeated();
  console.log(await p.locator("#info").textContent());
  await target(486, 450, /parking/);
  await p.mouse.click(486, 450);
  await wait(/Taxi/);
  await p.mouse.click(486, 450);
  await wait(/Choose Runway/);
  await p.locator("#launch").click();
  await wait(/145 kt/);
  await p.locator("#sound").click();
  await target(350, 581, /navigation/);
  await p.mouse.click(350, 581);
  await p.locator("#atlas").waitFor();
  await p.keyboard.press("Escape");
  await target(1143, 692, /thrust/);
  await p.mouse.down();
  await p.mouse.move(1143, 531, { steps: 5 });
  await p.mouse.up();
  await p.waitForFunction(
    () => document.querySelector("#power").valueAsNumber > 95,
  );
  await p.waitForFunction(
    () => Number(document.querySelector("#instruments span").textContent) > 5,
  );
  await target(680, 777, /steer/);
  await p.mouse.down();
  await p.mouse.move(773, 777, { steps: 3 });
  await p.waitForFunction(
    () =>
      document.querySelectorAll("#instruments span")[2].textContent !== "050",
  );
  await p.mouse.up();
  await p.keyboard.press("1");
  await p.keyboard.down("w");
  await p.waitForFunction(
    () => document.querySelector("#power").valueAsNumber > 20,
  );
  await p.keyboard.up("w");
  await assertSeated();
  if (process.argv.includes("--takeoff")) {
    await p.keyboard.down("w");
    await p.waitForFunction(
      () =>
        Number(document.querySelector("#instruments span").textContent) >= 145,
      null,
      { timeout: 65000 },
    );
    await p.keyboard.up("w");
    await target(676, 730, /steer/);
    await p.mouse.down();
    await p.mouse.move(676, 823);
    await p.waitForFunction(
      () =>
        Number(document.querySelectorAll("#instruments span")[1].textContent) >=
        1,
      null,
      { timeout: 5000 },
    );
    await p.mouse.up();
    await p.waitForFunction(
      () =>
        Number(document.querySelectorAll("#instruments span")[1].textContent) >
        60,
      null,
      { timeout: 12000 },
    );
    await assertSeated();
    console.log(
      "Manual takeoff and initial climb passed",
      await hint.textContent(),
    );
  }
  await p.keyboard.press("f");
  await wait(/bank/i);
  await target(682, 443, /landing/);
  await p.mouse.click(682, 443);
  await p.waitForFunction(
    () => document.querySelector('[data-key="KeyG"]').dataset.active === "true",
  );
  await p.mouse.move(710, 250);
  await p.mouse.down();
  await p.mouse.move(370, 280, { steps: 6 });
  await p.mouse.up();
  await p.mouse.wheel(0, -160);
  await p.keyboard.press("Home");
  await assertSeated();
  await p.locator("#sight").click();
  assert.equal(await p.locator("#sight").getAttribute("aria-pressed"), "true");
  await p.locator("#assist").click();
  await p.locator("#stick").waitFor();
  await p.keyboard.press("k");
  await p.locator("#mini").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Cockpit switches, navigation, thrust, steering, seat persistence, gear, sound, head movement and exit passed",
  );
} finally {
  await b.close();
}
