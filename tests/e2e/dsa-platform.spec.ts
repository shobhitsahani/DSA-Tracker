import fs from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const THEME_STORAGE_KEY = "backend-roadmap-theme";

async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

async function signInWithDevMagicLink(page: Page, email: string, nextPath: string) {
  const response = await page.request.post("/api/auth/request-link", {
    data: { email, next: nextPath },
  });
  expect(response.status()).toBe(200);
  const body = (await response.json()) as { devMagicLink?: string };
  expect(body.devMagicLink).toBeTruthy();
  await page.goto(body.devMagicLink!);
  await expect(page).toHaveURL(
    new RegExp(`${nextPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`),
  );
  await expect(page.getByTestId("auth-sign-out-button")).toBeVisible();
}

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth - window.innerWidth;
  });
  expect(overflow, `${label}: horizontal overflow of ${overflow}px`).toBeLessThanOrEqual(
    1,
  );
}

async function assertNoSeriousAxeViolations(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const serious = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(
    serious,
    `${label}: ${serious.map((v) => `${v.id} (${v.nodes.length})`).join(", ")}`,
  ).toEqual([]);
}

test.describe("DSA Platform E2E", () => {
  test.setTimeout(90_000);

  test("Section 19 full E2E journey: roadmap -> Phase 1 -> Arrays & Hashing -> Contains Duplicate -> Attempted -> Note -> Solved -> Revision -> Reload persists", async ({
    page,
  }) => {
    await signInWithDevMagicLink(
      page,
      `dsa-e2e-journey-${Date.now()}@example.com`,
      "/dsa",
    );
    // 1. Open /dsa
    await open(page, "/dsa");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "DSA & Algorithms roadmap",
    );

    // 2. View roadmap & open Phase 1 (Arrays & Hashing)
    const phase1Section = page.locator("#dsa-phase-1");
    await expect(phase1Section).toBeVisible();
    await expect(phase1Section).toContainText("Arrays & Hashing");

    // 3. Open Arrays & Hashing 15-section lesson
    await phase1Section.getByRole("link", { name: /15-Section Lesson/i }).click();
    await page.waitForLoadState("networkidle");
    await expect(page).toHaveURL(/\/dsa\/topics\/p1-topic-hashing$/);

    // 4. Read 15-section lesson
    await expect(page.locator("#section-overview")).toBeVisible();
    await expect(page.locator("#section-pythonTemplate")).toBeVisible();
    await expect(page.locator("#section-summaryTakeaways")).toBeVisible();

    // 5. Open Contains Duplicate (#1) from Practice Bridge
    await page.getByRole("link", { name: /#1 Contains Duplicate/i }).click();
    await page.waitForLoadState("networkidle");
    await expect(page).toHaveURL(/\/dsa\/practice\?problem=1$/);
    await expect(
      page.getByRole("heading", { name: /#1 Contains Duplicate/i }),
    ).toBeVisible();

    // 6. Mark Attempted
    const statusTrigger = page.getByRole("combobox", { name: /Problem status/i });
    await statusTrigger.click();
    await page.getByRole("option", { name: "Attempted" }).click();
    await expect(statusTrigger).toContainText(/attempted/i);

    // 7. Add personal note & save
    const noteText = "Use a Python set for O(1) membership check in single pass.";
    const noteField = page.getByPlaceholder("Personal notes, invariants, edge cases...");
    await noteField.fill(noteText);
    await page.getByRole("button", { name: /Save Notes & Code/i }).click();
    await expect(page.getByText("Notes and snippet saved.")).toBeVisible();

    // 8. Mark Solved Clean
    await statusTrigger.click();
    await page.getByRole("option", { name: "Solved Clean" }).click();
    await expect(statusTrigger).toContainText(/solved_clean|solved clean/i);

    // Close drawer and verify overall progress updates
    await page.getByRole("button", { name: /Close problem drawer/i }).click();
    await expect(page.getByText("1/180 solved")).toBeVisible();

    // 9. Verify Phase 1 progress updated on roadmap
    await open(page, "/dsa/roadmap");
    await expect(page.locator("#dsa-phase-1")).toContainText("1 / 10 problems");

    // 10. Verify Contains Duplicate enters /dsa/revision queue
    await open(page, "/dsa/revision");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Revision queue");
    await page.getByRole("button", { name: /Solved without hints/i }).click();
    await expect(page.getByText("Contains Duplicate")).toBeVisible();

    // 11. Reload and verify all changes persist
    await page.reload();
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: /Solved without hints/i }).click();
    await expect(page.getByText("Contains Duplicate")).toBeVisible();

    await open(page, "/dsa/practice?problem=1");
    await expect(page.getByRole("combobox", { name: /Problem status/i })).toContainText(
      /solved_clean|solved clean/i,
    );
    await expect(
      page.getByPlaceholder("Personal notes, invariants, edge cases..."),
    ).toHaveValue(noteText);
  });

  test("Kadane's Algorithm lesson and interactive visualizer stepping", async ({
    page,
  }) => {
    await open(page, "/dsa/topics/p4-topic-kadane");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Kadane's Algorithm",
    );

    const visualizer = page.locator(
      '[role="region"][aria-label*="interactive visualizer"]',
    );
    await expect(visualizer).toBeVisible();
    await expect(visualizer).toContainText(/Step 1 \//);

    await visualizer.getByRole("button", { name: "Next step" }).click();
    await expect(visualizer).toContainText(/Step 2 \//);

    await visualizer.getByRole("button", { name: "Next step" }).click();
    await expect(visualizer).toContainText(/Step 3 \//);

    await visualizer.getByRole("button", { name: "Previous step" }).click();
    await expect(visualizer).toContainText(/Step 2 \//);

    await visualizer.getByRole("button", { name: "Reset visualizer" }).click();
    await expect(visualizer).toContainText(/Step 1 \//);
  });

  test("Dashboard, Timeline, Analytics (readiness + mock interview), and Settings (export/import)", async ({
    page,
  }) => {
    await signInWithDevMagicLink(
      page,
      `dsa-e2e-analytics-${Date.now()}@example.com`,
      "/dsa/dashboard",
    );
    // Dashboard
    await open(page, "/dsa/dashboard");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // Timeline
    await open(page, "/dsa/timeline");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // Analytics: readiness + mock interview
    await open(page, "/dsa/analytics");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Interview readiness",
    );
    await expect(page.getByText("Overall readiness")).toBeVisible();

    const startMockBtn = page.getByRole("button", {
      name: /Start \d+m mock interview/i,
    });
    await startMockBtn.click();
    await expect(page.getByRole("button", { name: /Discard/i })).toBeVisible();
    await page.getByRole("button", { name: /Discard/i }).click();

    // Settings: export & import JSON
    await open(page, "/dsa/settings");
    await expect(
      page.getByRole("heading", { name: "Export, import & reset" }),
    ).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Export DSA JSON/i }).click();
    const download = await downloadPromise;
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();

    const raw = fs.readFileSync(downloadPath!, "utf-8");
    const parsed = JSON.parse(raw) as { format?: string; version?: number };
    expect(parsed.format).toBe("dsa-tracker-backup");
    expect(parsed.version).toBe(1);

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(downloadPath!);
    await expect(page.getByText(/imported/i).first()).toBeVisible();
  });

  test("Backward compatibility: existing routes render cleanly", async ({ page }) => {
    const legacyRoutes = [
      { path: "/", heading: /3 tracks/i },
      { path: "/backend", heading: /Backend Engineer roadmap/i },
      { path: "/ai-engineer", heading: /AI Engineer roadmap/i },
      { path: "/journey", heading: /3 tracks, one field plan/i },
      { path: "/settings", heading: /Settings/i },
    ];

    for (const route of legacyRoutes) {
      await open(page, route.path);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(route.heading);
    }
  });

  test("Responsive viewports have zero horizontal overflow across DSA screens", async ({
    page,
  }) => {
    const viewports = [
      { width: 1440, height: 900 },
      { width: 1280, height: 800 },
      { width: 768, height: 1024 },
      { width: 375, height: 812 },
    ];
    const paths = ["/dsa", "/dsa/practice", "/dsa/dashboard", "/dsa/analytics"];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      for (const path of paths) {
        await open(page, path);
        await assertNoHorizontalOverflow(page, `${path} @ ${vp.width}x${vp.height}`);
      }
    }
  });

  for (const theme of ["black", "purple", "light"] as const) {
    test(`Theme (${theme}) and Axe accessibility checks on DSA routes`, async ({
      page,
    }) => {
      const routes = [
        "/dsa",
        "/dsa/practice",
        "/dsa/revision",
        "/dsa/dashboard",
        "/dsa/analytics",
        "/dsa/settings",
      ];

      await page.addInitScript(
        ({ key, value }) => window.localStorage.setItem(key, value),
        { key: THEME_STORAGE_KEY, value: theme },
      );

      for (const route of routes) {
        await open(page, route);
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await assertNoSeriousAxeViolations(page, `${theme} ${route}`);
      }
    });
  }
});
