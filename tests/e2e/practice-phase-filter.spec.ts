import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "desktop-1280", width: 1280, height: 800 },
  { name: "desktop-1920", width: 1920, height: 1080 },
  { name: "mobile-375", width: 375, height: 812 },
] as const;

for (const vp of VIEWPORTS) {
  test(`phase filter dropdown works without clipping at ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/dsa/practice", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle");

    const trigger = page.getByRole("combobox", { name: "Filter by phase" });
    await expect(trigger).toBeVisible();
    await expect(trigger).toContainText("All phases (1–18)");

    await trigger.click();

    const popup = page.locator('[data-slot="select-content"]');
    await expect(popup).toBeVisible();

    const options = page.getByRole("option");
    await expect(options).toHaveCount(19);
    await expect(options.first()).toContainText("All phases (1–18)");
    await expect(options.last()).toContainText(
      "Phase 18: Tries, Bit Manipulation & Shortest Paths",
    );

    // Check popup geometry, opacity, z-index, and no horizontal clipping
    const metrics = await popup.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      return {
        width: rect.width,
        height: rect.height,
        left: rect.left,
        right: rect.right,
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        zIndex: Number(style.zIndex) || 0,
        backgroundColor: style.backgroundColor,
      };
    });

    expect(metrics.zIndex).toBeGreaterThanOrEqual(50);
    expect(metrics.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(metrics.backgroundColor).not.toBe("transparent");
    expect(metrics.left).toBeGreaterThanOrEqual(0);
    expect(metrics.right).toBeLessThanOrEqual(vp.width);
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);

    if (vp.width >= 640) {
      expect(metrics.width).toBeGreaterThanOrEqual(288);
    }

    // Scroll to Phase 18 and select it
    const phase18Option = page.getByRole("option", {
      name: /Phase 18: Tries, Bit Manipulation & Shortest Paths/,
    });
    await phase18Option.scrollIntoViewIfNeeded();
    await expect(phase18Option).toBeVisible();
    await phase18Option.click();

    await expect(trigger).toContainText(
      "Phase 18: Tries, Bit Manipulation & Shortest Paths",
    );
    await expect(page.getByText("Showing 10 of 180 problems")).toBeVisible();

    // Sync with "By Phase" tab
    await page.getByRole("button", { name: "By Phase" }).click();
    await expect(page.getByText("Showing 10 of 180 problems")).toBeVisible();
    await expect(trigger).toContainText(
      "Phase 18: Tries, Bit Manipulation & Shortest Paths",
    );

    // Reset to All phases
    await trigger.click();
    await page.getByRole("option", { name: "All phases (1–18)" }).click();
    await expect(page.getByText("Showing 180 of 180 problems")).toBeVisible();
  });
}
