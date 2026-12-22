import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
});
try {
  const p = await browser.newPage({
    permissions: ["clipboard-read", "clipboard-write"],
    viewport: { width: 1366, height: 900 },
  });
  p.setDefaultTimeout(9000);
  p.on("pageerror", console.error);
  await p.goto("http://127.0.0.1:5173/");
  await p.locator(".landing img").waitFor();
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: "preview.png" });
  await p.locator(".actions a").first().click();
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.locator("textarea").fill("A");
  await click("Encrypt message");
  await p.getByText("Ply 1 of 2", { exact: true }).waitFor();
  assert.equal(await p.locator(".entry .primary").count(), 0);
  const board = await p.locator(".squares").boundingBox();
  const toggle = () =>
    p.mouse.click(board.x + 30, board.y + 30, { button: "right" });
  const red = p.locator('.squares [style*="239, 112, 93"]');
  await toggle();
  await red.first().waitFor();
  await toggle();
  await red.first().waitFor({ state: "detached" });
  await click("Next move");
  assert.equal(await p.locator(".groups .selected span").textContent(), "0001");
  await click("Previous move");
  await click("Copy PGN");
  assert.match(
    await p.evaluate(() => navigator.clipboard.readText()),
    /1. e4 Nh6/,
  );
  const [d] = await Promise.all([
    p.waitForEvent("download"),
    click("Download"),
  ]);
  await p.locator(".tabs a").last().click();
  assert.equal(await p.locator(".entry .primary").count(), 1);
  await p.locator("input[type=file]").setInputFiles({
    name: "game.pgn",
    mimeType: "text/plain",
    buffer: await (await import("node:fs/promises")).readFile(await d.path()),
  });
  await p.locator(".loaded").waitFor();
  assert.equal(await p.locator("pre").count(), 0);
  await click("Decrypt PGN");
  await p.locator("pre").waitFor();
  assert.equal(await p.locator("pre").textContent(), "A");
  await p.setViewportSize({ width: 380, height: 830 });
  assert.equal(await p.evaluate(() => document.body.scrollWidth), 380);
  assert.equal(await p.locator(".entry .primary").count(), 0);
  await click("Decrypt another PGN");
  await p.locator("textarea").fill("1. a4");
  await click("Decrypt PGN");
  await p.getByRole("alert").waitFor();
  await p.locator(".tabs a").first().click();
  await click("Encrypt another message");
  await p.locator("textarea").fill("A".repeat(70));
  await click("Encrypt message");
  await p.locator("select").selectOption("2");
  await click("End");
  await click("Moves");
  await click("Copy PGN");
  const games = await p.evaluate(() => navigator.clipboard.readText());
  await p.locator(".tabs a").last().click();
  await p.locator("textarea").fill(games);
  await click("Decrypt PGN");
  await p.locator("pre").waitFor();
  assert.equal(await p.locator("pre").textContent(), "A".repeat(70));
  console.log("Browser checks passed");
} finally {
  await browser.close();
}
