import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const THEME_STORAGE_KEY = "backend-roadmap-theme";
const HAS_E2B_KEY = Boolean(process.env.E2B_API_KEY?.trim());

async function open(page: Page, path: string, theme?: "black" | "purple" | "light") {
  if (theme) {
    await page.addInitScript(
      ({ key, value }) => window.localStorage.setItem(key, value),
      { key: THEME_STORAGE_KEY, value: theme },
    );
  }
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

async function mockExecuteEndpointIfNeeded(page: Page) {
  if (HAS_E2B_KEY) return;

  await page.route("**/api/dsa/mock-interviews/execute", async (route) => {
    const request = route.request();
    const body = (request.postDataJSON() ?? {}) as { mode?: "run" | "submit" };
    const isSubmit = body.mode === "submit";

    const testResults = isSubmit
      ? [
          {
            name: "Sample 1",
            passed: true,
            expected: "[0, 1]",
            actual: "[0, 1]",
            error: null,
          },
          {
            name: "Sample 2",
            passed: true,
            expected: "[1, 2]",
            actual: "[1, 2]",
            error: null,
          },
          {
            name: "Hidden 1",
            passed: true,
            expected: "True",
            actual: "True",
            error: null,
          },
          {
            name: "Hidden 2",
            passed: true,
            expected: "42",
            actual: "42",
            error: null,
          },
        ]
      : [
          {
            name: "Sample 1",
            passed: true,
            expected: "[0, 1]",
            actual: "[0, 1]",
            error: null,
          },
          {
            name: "Sample 2",
            passed: true,
            expected: "[1, 2]",
            actual: "[1, 2]",
            error: null,
          },
        ];

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          passedAll: true,
          passedCount: testResults.length,
          totalCount: testResults.length,
          testResults,
          stdout: "",
          stderr: "",
          runtimeMs: isSubmit ? 64 : 38,
          timedOut: false,
        },
      }),
    });
  });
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

test.describe("DSA Sandbox Mock Interview E2E", () => {
  test.setTimeout(90_000);

  test("Start timed mock interview, run samples, submit Python code, verify score & persistence across reload", async ({
    page,
  }) => {
    await mockExecuteEndpointIfNeeded(page);
    await open(page, "/dsa/analytics");

    await expect(
      page.getByRole("heading", { name: /Timed E2B sandbox simulator/i }),
    ).toBeVisible();

    const historyHeading = page.getByRole("heading", { name: /Past mock sessions/i });
    const initialHistoryText = await historyHeading.textContent();
    const initialCountMatch = initialHistoryText?.match(/\((\d+)\)/);
    const initialCount = initialCountMatch ? Number(initialCountMatch[1]) : 0;

    // Select 30m (1 problem) and start timed mock interview
    await page.getByRole("button", { name: "30m", exact: true }).click();
    await page.getByRole("button", { name: /Start 30m mock interview/i }).click();

    await expect(page.getByText("Live sandbox")).toBeVisible();
    await expect(page.getByRole("tab", { name: /Q1/i })).toBeVisible();

    const editor = page.getByRole("textbox", { name: "Python solution editor" });
    await expect(editor).toBeVisible();
    const starter = await editor.inputValue();
    expect(starter.length).toBeGreaterThan(0);

    // Edit code in sandbox editor
    await editor.fill(`${starter}\n# verified E2E submission`);
    await expect(page.getByRole("button", { name: /Reset to starter/i })).toBeEnabled();

    // Run sample tests
    await page.getByRole("button", { name: /Run Sample Tests/i }).click();
    await expect(page.getByText(/Sample Run: 2\/2 passed/i)).toBeVisible();

    // Submit & grade in E2B
    await page.getByRole("button", { name: /Submit & Grade in E2B/i }).click();
    await expect(page.getByText(/E2B Grade: 4\/4 passed/i)).toBeVisible();
    await expect(page.getByText(/Verified 4\/4/i)).toBeVisible();
    await expect(page.getByText(/Verified 1\/1 solved · Auto-score 100%/i)).toBeVisible();

    // Add reflection notes and save session
    await page
      .locator("#mock-session-notes")
      .fill("Solved cleanly with optimal time and space complexity.");
    await page.getByRole("button", { name: /Save Session/i }).click();

    // Verify latest session result card & persisted history
    await expect(page.getByText("Latest session result")).toBeVisible();
    await expect(page.getByText(/Score: 100% \(1\/1 solved\)/i)).toBeVisible();

    const expectedCount = initialCount + 1;
    await expect(
      page.getByRole("heading", { name: `Past mock sessions (${expectedCount})` }),
    ).toBeVisible();

    // Reload and verify persistence from dsa_mock_interviews / local store
    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect(
      page.getByRole("heading", { name: `Past mock sessions (${expectedCount})` }),
    ).toBeVisible();
  });

  for (const theme of ["black", "purple", "light"] as const) {
    test(`Active timed sandbox (${theme} theme): desktop 1440x900 & mobile 375x812 zero-overflow + Axe`, async ({
      page,
    }) => {
      await mockExecuteEndpointIfNeeded(page);

      await page.setViewportSize({ width: 1440, height: 900 });
      await open(page, "/dsa/analytics", theme);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

      await page.getByRole("button", { name: "30m", exact: true }).click();
      await page.getByRole("button", { name: /Start 30m mock interview/i }).click();
      await expect(page.getByText("Live sandbox")).toBeVisible();

      await page.getByRole("button", { name: /Run Sample Tests/i }).click();
      await expect(page.getByText(/Sample Run: 2\/2 passed/i)).toBeVisible();

      // Desktop 1440x900 check
      await assertNoHorizontalOverflow(page, `${theme} active sandbox 1440x900`);
      await assertNoSeriousAxeViolations(page, `${theme} active sandbox 1440x900`);

      // Mobile 375x812 check
      await page.setViewportSize({ width: 375, height: 812 });
      await assertNoHorizontalOverflow(page, `${theme} active sandbox 375x812`);
      await assertNoSeriousAxeViolations(page, `${theme} active sandbox 375x812`);

      await page.getByRole("button", { name: /Discard/i }).click();
    });
  }
});
