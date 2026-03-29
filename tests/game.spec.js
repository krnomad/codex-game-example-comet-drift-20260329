const { test, expect } = require("@playwright/test");

async function startRun(page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Launch Run" }).click();
  await expect.poll(async () => page.evaluate(() => window.__COMET_DRIFT__.getState().mode)).toBe("playing");
  await page.evaluate(() => {
    window.__COMET_DRIFT__.setAutospawn(false);
    window.__COMET_DRIFT__.clearEntities();
  });
}

test("keyboard input starts a run and moves the ship", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#game-root")).toHaveAttribute("data-state", "start");

  const before = await page.evaluate(() => window.__COMET_DRIFT__.getState().ship.y);
  await page.keyboard.press("Enter");
  await expect(page.locator("#game-root")).toHaveAttribute("data-state", "playing");
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(250);
  await page.keyboard.up("ArrowUp");

  const after = await page.evaluate(() => window.__COMET_DRIFT__.getState().ship.y);
  expect(after).toBeLessThan(before - 5);
});

test("collecting a ring increases score and refills fuel", async ({ page }) => {
  await startRun(page);

  await page.evaluate(() => {
    const debug = window.__COMET_DRIFT__;
    const { ship } = debug.getState();
    debug.setFuel(52);
    debug.spawnRing({ x: ship.x + 8, y: ship.y, speed: 0 });
  });

  await expect.poll(async () => page.evaluate(() => window.__COMET_DRIFT__.getState().score)).toBe(100);

  const state = await page.evaluate(() => window.__COMET_DRIFT__.getState());
  expect(state.ringsCollected).toBe(1);
  expect(state.fuel).toBeGreaterThan(52);
});

test("fuel drains over time and debris collisions remove lives", async ({ page }) => {
  await startRun(page);

  const startingFuel = await page.evaluate(() => window.__COMET_DRIFT__.getState().fuel);
  await expect.poll(async () => page.evaluate(() => window.__COMET_DRIFT__.getState().fuel), {
    timeout: 2500
  }).toBeLessThan(startingFuel - 0.2);

  await page.evaluate(() => {
    const debug = window.__COMET_DRIFT__;
    const { ship } = debug.getState();
    debug.spawnDebris({ x: ship.x + 2, y: ship.y, speed: 0, driftY: 0, radius: 20 });
  });

  await expect.poll(async () => page.evaluate(() => window.__COMET_DRIFT__.getState().lives)).toBe(2);
  await expect.poll(async () => page.evaluate(() => window.__COMET_DRIFT__.getState().fuel)).toBeLessThan(startingFuel - 10);
});

test("winning a run shows the end screen and restart resets state", async ({ page }) => {
  await startRun(page);

  await page.evaluate(() => {
    const debug = window.__COMET_DRIFT__;
    const { ship } = debug.getState();
    debug.setScore(800);
    debug.setFuel(79);
    debug.spawnRing({ x: ship.x + 8, y: ship.y, speed: 0 });
  });

  await expect(page.locator("#game-root")).toHaveAttribute("data-state", "end");
  await expect(page.locator("#end-title")).toHaveText("Drift Secured");
  await expect(page.locator("#final-score")).toHaveText("900");

  await page.getByRole("button", { name: "Play Again" }).click();
  await expect(page.locator("#game-root")).toHaveAttribute("data-state", "playing");

  const state = await page.evaluate(() => window.__COMET_DRIFT__.getState());
  expect(state.score).toBe(0);
  expect(state.lives).toBe(3);
  expect(state.fuel).toBeGreaterThan(99);
});
