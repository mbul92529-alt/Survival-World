import { chromium } from "playwright";

const url = "https://mbul92529-alt.github.io/Survival-World/";
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
page.on("pageerror", error => pageErrors.push(error.message));

try {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.locator("#startBtn").waitFor({ state: "visible", timeout: 60000 });
  await page.locator("#gameCanvas canvas").waitFor({ state: "attached", timeout: 90000 });

  const canvas = await page.locator("#gameCanvas canvas").evaluate(el => ({
    width: el.width, height: el.height
  }));
  if (!canvas.width || !canvas.height) throw new Error("3D canvas has zero size.");

  await page.locator("#startBtn").click();
  await page.locator("#storyPanel:not(.hidden)").waitFor({ timeout: 10000 });

  for (let i = 0; i < 12; i++) {
    if (await page.locator("#storyPanel").evaluate(el => el.classList.contains("hidden"))) break;
    await page.locator("#storyNext").click();
    await page.waitForTimeout(150);
  }
  await page.locator("#storyPanel.hidden").waitFor({ timeout: 5000 });

  await page.keyboard.down("w");
  await page.waitForTimeout(350);
  await page.keyboard.up("w");
  await page.keyboard.press("1");
  await page.keyboard.press("r");
  await page.waitForTimeout(500);

  if (pageErrors.length) throw new Error("Browser runtime errors: " + pageErrors.join(" | "));
  console.log("PASS: 3D canvas loaded, Start button worked, story completed, and laptop keyboard inputs were accepted.");
} finally {
  await browser.close();
}
