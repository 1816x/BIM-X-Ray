import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("open, inspect, compare, filter, export and recover from malformed input", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByText("90 min")).toBeVisible();
  await page.locator("input[multiple]").setInputFiles("public/Atlas_A.ifc");
  await expect(page.getByText(/222 elements/)).toBeVisible();
  await page.getByPlaceholder("Search elements…").fill("Exterior Wall");
  await page.locator(".branch").filter({ hasText: "Level 03" }).last().click();
  await page.locator(".leaf").click();
  await expect(page.getByText("3150 mm")).toBeVisible();
  await page.getByLabel("Compare with B").setInputFiles("public/Atlas_B.ifc");
  await expect(page.getByText("90 min")).toBeVisible();
  if (process.env.SCREENSHOT)
    await page.screenshot({ path: "docs/comparison.png" });
  await page.locator(".legend .Added").click();
  await expect(page.locator(".result:visible")).toHaveCount(3);
  await page.getByRole("button", { name: /Meeting Room Return/ }).click();
  await expect(page.getByText("Only in version B")).toBeVisible();
  await page.getByTitle("Show all (Esc)").click();
  for (const format of ["JSON data", "HTML report"]) {
    await page.getByText("Export report").click();
    const pending = page.waitForEvent("download");
    await page.getByText(format).click();
    const data = await readFile(await (await pending).path(), "utf8");
    if (format.startsWith("JSON"))
      expect(JSON.parse(data).totals).toEqual({
        Added: 3,
        Removed: 2,
        Modified: 5,
        Unchanged: 215,
      });
    else expect(data).toContain("Precast concrete");
  }
  await page
    .locator("input[multiple]")
    .setInputFiles({
      name: "bad.ifc",
      mimeType: "text/plain",
      buffer: Buffer.from("not STEP"),
    });
  await expect(page.getByRole("alert")).toContainText("Invalid or truncated");
  await expect(page.locator("canvas")).toBeVisible();
  expect(errors).toEqual([]);
});
