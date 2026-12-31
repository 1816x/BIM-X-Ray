import { test, expect } from "@playwright/test";
for (const [version, count] of [
  ["A", 222],
  ["B", 223],
  ["Legacy", 222],
] as const) {
  test("sample performance " + version, async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("90 min")).toBeVisible();
    const name = "Atlas_" + version + ".ifc";
    const start = await page.evaluate(() => performance.now());
    await page.locator("input[multiple]").setInputFiles("public/" + name);
    await expect(page.locator("footer")).toContainText(count + " elements");
    await expect(page.locator("canvas")).toBeVisible();
    const stats = await page.evaluate(async (start) => {
      const frame = () =>
        new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      await frame();
      await frame();
      const load = performance.now() - start;
      const heap = (
        performance as Performance & { memory: { usedJSHeapSize: number } }
      ).memory.usedJSHeapSize;
      const canvas = document.querySelector("canvas")!;
      const t = performance.now();
      for (let i = 0; i < 24; i++) {
        canvas.dispatchEvent(
          new WheelEvent("wheel", {
            deltaY: i % 2 ? 50 : -50,
            clientX: 650,
            clientY: 450,
            cancelable: true,
          }),
        );
        await frame();
      }
      return {
        loadMs: Math.round(load),
        pageHeapMiB: (heap / 1048576).toFixed(1),
        zoomFPS: (24000 / (performance.now() - t)).toFixed(1),
      };
    }, start);
    console.log(name, stats);
  });
}
