import { expect, test, type Page } from "@playwright/test";

async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

async function signInViaModal(page: Page, email: string, expectedRedirectPath: string) {
  await page.getByTestId("auth-sign-in-button").click();
  const modal = page.getByTestId("auth-modal");
  await expect(modal).toBeVisible();

  await page.getByTestId("auth-email-input").fill(email);
  const requestLinkPromise = page.waitForResponse(
    (res) =>
      res.url().includes("/api/auth/request-link") && res.request().method() === "POST",
  );
  await page.getByTestId("auth-send-link-button").click();

  const requestLinkRes = await requestLinkPromise;
  expect(requestLinkRes.status()).toBe(200);
  const body = (await requestLinkRes.json()) as { ok?: boolean; devMagicLink?: string };
  expect(body.ok).toBe(true);
  expect(body.devMagicLink).toBeTruthy();

  await expect(modal.getByText(email)).toBeVisible();

  const verifyResponsePromise = page.waitForResponse(
    (res) => res.url().includes("/api/auth/verify") && res.status() === 302,
  );
  await page.goto(body.devMagicLink!);
  const verifyRes = await verifyResponsePromise;
  expect(verifyRes.status()).toBe(302);

  await page.waitForLoadState("networkidle");
  await expect(page).toHaveURL(new RegExp(`${expectedRedirectPath}$`));
  await expect(page.getByTestId("auth-sign-out-button")).toBeVisible();
}

test.describe("Authentication & Guest Gate E2E", () => {
  test.setTimeout(90_000);

  test("Guest browses /dsa, /backend, /ai-engineer at 0% with Guest View pill, gets AuthModal on click, and direct API writes return 401", async ({
    page,
  }) => {
    // 1. /dsa guest view
    await open(page, "/dsa");
    await expect(page.getByText("0/180 solved")).toBeVisible();
    await expect(page.getByTestId("auth-sign-in-button")).toBeVisible();
    await expect(
      page.getByTestId("guest-view-pill").or(page.getByTestId("guest-view-pill-compact")),
    ).toBeVisible();

    // 2. /ai-engineer guest view
    await open(page, "/ai-engineer");
    await expect(page.getByText(/0 of \d+ topics/)).toBeVisible();
    await expect(page.getByTestId("auth-sign-in-button")).toBeVisible();

    // 3. /backend guest view + click checkbox opens AuthModal without mutation
    await open(page, "/backend");
    await expect(page.getByText(/0 of \d+ topics/)).toBeVisible();
    await expect(page.getByTestId("auth-sign-in-button")).toBeVisible();

    const firstTopicRow = page.locator("main section ul li").first();
    await firstTopicRow.getByRole("button").click();
    await expect(page.getByText("Subtopic checklist")).toBeVisible();

    const firstCheckbox = page.getByRole("checkbox").first();
    await expect(firstCheckbox).not.toBeChecked();
    await firstCheckbox.click();

    await expect(page.getByTestId("auth-modal")).toBeVisible();
    await expect(firstCheckbox).not.toBeChecked();

    // 4. Direct API mutating calls return 401 when unauthenticated
    const subtopicRes = await page.request.patch("/api/subtopics/be-1-1", {
      data: { done: true },
    });
    expect(subtopicRes.status()).toBe(401);

    const problemRes = await page.request.patch("/api/dsa/problems/1", {
      data: { status: "solved_clean" },
    });
    expect(problemRes.status()).toBe(401);

    const lessonRes = await page.request.post("/api/dsa/lessons/p1-topic-hashing", {
      data: { action: "complete", sectionId: "overview" },
    });
    expect(lessonRes.status()).toBe(401);
  });

  test("Magic Link login from /backend, persistence, cross-track global session, sign out, and multi-user isolation", async ({
    page,
  }) => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const user1Email = `e2e-user1-${suffix}@example.com`;
    const user2Email = `e2e-user2-${suffix}@example.com`;

    // 1. Login via Magic Link from /backend
    await open(page, "/backend");
    await signInViaModal(page, user1Email, "/backend");

    // 2. Tick a subtopic on /backend and verify reload persistence
    const firstTopicRow = page.locator("main section ul li").first();
    await firstTopicRow.getByRole("button").click();
    await expect(page.getByText("Subtopic checklist")).toBeVisible();

    const firstCheckbox = page.getByRole("checkbox").first();
    const patchPromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/subtopics/") && res.request().method() === "PATCH",
    );
    await firstCheckbox.click();
    const patchRes = await patchPromise;
    expect(patchRes.status()).toBe(200);
    await expect(firstCheckbox).toBeChecked();

    await page.reload();
    await page.waitForLoadState("networkidle");
    await page.locator("main section ul li").first().getByRole("button").click();
    await expect(page.getByRole("checkbox").first()).toBeChecked();

    // 3. Cross-track global session on /ai-engineer and /dsa without re-login
    await open(page, "/ai-engineer");
    await expect(page.getByTestId("auth-sign-out-button")).toBeVisible();
    await expect(page.getByTestId("auth-sign-in-button")).toHaveCount(0);

    await open(page, "/dsa/practice?problem=1");
    await expect(page.getByTestId("auth-sign-out-button")).toBeVisible();
    await expect(page.getByTestId("auth-sign-in-button")).toHaveCount(0);

    const statusTrigger = page.getByRole("combobox", { name: /Problem status/i });
    await statusTrigger.click();
    await page.getByRole("option", { name: "Solved Clean" }).click();
    await page.getByRole("button", { name: /Close problem drawer/i }).click();
    await expect(page.getByText("1/180 solved")).toBeVisible();

    // 4. Sign out -> returns to Guest View at 0%
    await page.getByTestId("auth-sign-out-button").click();
    await expect(page.getByTestId("auth-sign-in-button")).toBeVisible();
    await expect(page.getByText("0/180 solved")).toBeVisible();

    await open(page, "/backend");
    await expect(page.getByTestId("auth-sign-in-button")).toBeVisible();
    await page.locator("main section ul li").first().getByRole("button").click();
    await expect(page.getByRole("checkbox").first()).not.toBeChecked();

    // 5. Second user signs in and is completely isolated from first user's ticks
    await open(page, "/backend");
    await signInViaModal(page, user2Email, "/backend");
    await page.locator("main section ul li").first().getByRole("button").click();
    await expect(page.getByRole("checkbox").first()).not.toBeChecked();

    await open(page, "/dsa");
    await expect(page.getByText("0/180 solved")).toBeVisible();
  });
});
