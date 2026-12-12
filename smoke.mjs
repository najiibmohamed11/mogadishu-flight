import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error" && msg.text().includes("THREE"))
      errors.push(msg.text());
  });
  await page.goto(process.argv[2] || "http://localhost:5190");
  const hint = page.locator("#hint");
  const wait = async (s) =>
    hint.filter({ hasText: s }).waitFor({ timeout: 20000 });
  await wait(/Parking brake/);
  await page.locator("#launch").click();
  await wait(/145 kt/);
  await page.keyboard.down("w");
  await page.waitForFunction(() => document.querySelector("#power").value > 20);
  await page.keyboard.up("w");
  await page.keyboard.down("d");
  await page.waitForFunction(
    () =>
      document.querySelectorAll("#instruments span")[2].textContent !== "050",
  );
  await page.keyboard.up("d");
  await page.keyboard.press("r");
  await page.keyboard.press("v");
  await page.locator("#region canvas").first().waitFor();
  assert.equal(
    await page.locator("#location").textContent(),
    "Aden Adde Airport",
  );
  await page.getByRole("button", { name: "Districts", exact: true }).click();
  assert.equal(await page.locator("#places button").count(), 17);
  await page.locator("#places button").filter({ hasText: "Hodan" }).click();
  assert.equal(await page.locator("#selected").textContent(), "Hodan");
  await page.locator("#satellite").click();
  assert.equal(
    await page.locator("#satellite").getAttribute("aria-pressed"),
    "true",
  );
  await page.locator("#streets").click();
  await page.locator("#region").click({ position: { x: 275, y: 235 } });
  assert.equal(await page.locator("#selection").isVisible(), true);
  await page.locator("#position").fill("0, 0");
  await page.locator("#find button").click();
  assert.equal(await page.locator("#selection").isHidden(), true);
  await page.locator("#position").fill("lido");
  await page.locator("#places button").first().click();
  await page
    .locator("#region path[stroke='#ffd078'][stroke-width='3']")
    .first()
    .waitFor();
  await page.locator("#set").click();
  assert.equal(await page.locator("#destination").textContent(), "Liido Beach");
  await page.locator("#turn").filter({ hasText: /Right/ }).waitFor();
  await wait(/Parking brake/);
  await page.locator("#mini").click();
  assert.equal(
    await page.getByRole("button", { name: /Bajaaj cam/i }).count(),
    0,
  );
  assert.equal(await page.locator("#action").textContent(), "Clear course");
  await page.locator("#position").fill("2.034, 45.338");
  await page.locator("#find button").click();
  assert.match(await page.locator("#coords").textContent(), /2.034000/);
  await page.locator("#inspect").click();
  await wait(/Aerial view/);
  assert.equal(await page.locator("#location").textContent(), "Xamar Weyne");
  await page.locator("#clear").click();
  assert.equal(await page.locator("#guidance").isHidden(), true);
  await page.keyboard.press("p");
  await wait(/Pitch/);
  await page.keyboard.down("ArrowLeft");
  await page.waitForFunction(
    () =>
      !document.querySelector("#hint").textContent.includes("Bank 0°") &&
      document.querySelector("#hint").textContent.includes("Bank"),
  );
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.press("l");
  await page.waitForFunction(
    () => document.querySelectorAll("#instruments span")[1].textContent < 680,
  );
  await page.keyboard.press("r");
  await wait(/Parking brake/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#chart").click();
  await page
    .getByRole("button", { name: "Streets", exact: true })
    .last()
    .click();
  await page.locator("#position").fill("Digfer");
  await page.locator("#places button").first().click();
  await page.locator("#set").click();
  assert.equal(await page.locator("#destination").textContent(), "Digfer Road");
  assert.deepEqual(errors, []);
  console.log(
    "Browser controls, steering, location search, aerial inspection, flight and reset passed",
  );
} finally {
  await browser.close();
}
