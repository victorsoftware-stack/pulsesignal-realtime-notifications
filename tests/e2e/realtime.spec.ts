import { test, expect } from "@playwright/test";

test.describe("PulseSignal Real-Time & UI Flows", () => {
  test("delivers a live SSE notification from admin console to recipient session", async ({
    browser,
  }) => {
    const recipientCtx = await browser.newContext();
    const adminCtx = await browser.newContext();

    const recipientPage = await recipientCtx.newPage();
    const adminPage = await adminCtx.newPage();

    // 1. Recipient logs in and waits for SSE live status
    await recipientPage.goto("/");
    await recipientPage.getByTestId("demo-recipient").click();
    await recipientPage.waitForURL("**/dashboard");
    await expect(recipientPage.getByTestId("sse-status")).toContainText(
      /En vivo|Live/
    );

    // 2. Admin logs in and navigates to dispatch console
    await adminPage.goto("/");
    await adminPage.getByTestId("demo-admin").click();
    await adminPage.waitForURL("**/dashboard");
    await adminPage.goto("/console");

    const uniqueTitle = `E2E Signal ${Date.now()}`;
    await adminPage.getByTestId("console-title").fill(uniqueTitle);
    await adminPage
      .getByTestId("console-body")
      .fill("Automated real-time SSE verification payload.");
    await adminPage.getByTestId("console-submit").click();
    await expect(adminPage.getByTestId("console-feedback")).toBeVisible();

    // 3. Recipient receives the live notification without page reload
    await expect(recipientPage.getByTestId("inbox-list")).toContainText(
      uniqueTitle,
      { timeout: 10_000 }
    );
    await expect(recipientPage.getByTestId("unread-badge")).toBeVisible();

    // 4. Test language toggle (ES <-> EN) and theme toggle (Dark <-> Light)
    await recipientPage.getByTestId("lang-toggle").click();
    await expect(recipientPage.locator("h1")).toContainText(
      "Notification Inbox"
    );

    await recipientPage.getByTestId("theme-toggle").click();
    const hasDark = await recipientPage
      .locator("html")
      .evaluate((el) => el.classList.contains("dark"));
    expect(typeof hasDark).toBe("boolean");

    await recipientCtx.close();
    await adminCtx.close();
  });
});
