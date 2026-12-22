import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: process.env.CHROME });
const p = await b.newPage({
  viewport: { width: 1366, height: 900 },
  deviceScaleFactor: 0.5,
});
await p.goto("http://127.0.0.1:5173/");
await p.waitForTimeout(400);
await p.screenshot({ path: "home-check.png" });
await p.locator(".actions a").last().click();
const dt = await p.evaluateHandle(() => {
  let d = new DataTransfer();
  d.items.add(new File(["1. e4 Nh6"], "test.pgn"));
  return d;
});
await p.locator("textarea").dispatchEvent("drop", { dataTransfer: dt });
await p.locator(".loaded").waitFor();
await p.locator(".entry .primary").click();
await p.locator("pre").waitFor();
const r = await p.locator(".squares").boundingBox();
await p.mouse.move(r.x + 40, r.y + 40);
await p.mouse.click(r.x + 40, r.y + 40, { button: "right" });
await p.waitForTimeout(300);
await p.mouse.down({ button: "right" });
await p.mouse.move(r.x + 260, r.y + 260);
await p.mouse.up({ button: "right" });
await p.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
await p.screenshot({ path: "tool-check.png", fullPage: true });
for (let width of [375, 768, 900, 1024]) {
  await p.setViewportSize({ width, height: 600 });
  console.log(
    width,
    await p.evaluate(() => [
      document.body.scrollWidth,
      document.body.scrollHeight,
    ]),
  );
}
await b.close();
