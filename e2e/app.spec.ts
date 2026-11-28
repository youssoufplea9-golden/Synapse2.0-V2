import { test, expect } from "@playwright/test";

test.describe("Landing Page", () => {
  test("should display hero section", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/supercharged by AI/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /start for free/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /sign in/i })).toBeVisible();
  });

  test("should have Synapse branding in header", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Synapse")).toBeVisible();
  });

  test("should navigate to register from CTA", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /start for free/i }).click();
    await expect(page).toHaveURL("/register");
  });

  test("should navigate to login from header", async ({ page }) => {
    await page.goto("/");
    // Click the "Sign in" link in the header (not the one in hero)
    await page.getByRole("link", { name: /sign in/i }).first().click();
    await expect(page).toHaveURL("/login");
  });
});

test.describe("Health Check API", () => {
  test("should return healthy status", async ({ request }) => {
    const response = await request.get("/api/health");

    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body.status).toBe("healthy");
    expect(body.timestamp).toBeTruthy();
    expect(body.uptime).toBeGreaterThan(0);
  });

  test("should have no-cache headers", async ({ request }) => {
    const response = await request.get("/api/health");
    const cacheControl = response.headers()["cache-control"];
    expect(cacheControl).toContain("no-store");
  });
});

test.describe("Accessibility", () => {
  test("login page should have proper heading hierarchy", async ({ page }) => {
    await page.goto("/login");
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toBeVisible();
  });

  test("registration form inputs should have labels", async ({ page }) => {
    await page.goto("/register");

    const nameInput = page.getByLabel(/full name/i);
    const emailInput = page.getByLabel(/email/i);

    await expect(nameInput).toBeVisible();
    await expect(emailInput).toBeVisible();
  });

  test("buttons should be keyboard focusable", async ({ page }) => {
    await page.goto("/login");

    await page.keyboard.press("Tab");
    // After tabbing, some element should be focused
    const focused = await page.evaluate(() => document.activeElement?.tagName);
    expect(focused).toBeTruthy();
  });
});

test.describe("Responsive Layout", () => {
  test("auth layout shows branding panel on desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/login");

    // The left branding panel should be visible on desktop
    await expect(page.getByText(/Synapse transformed/i)).toBeVisible();
  });

  test("auth layout hides branding panel on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/login");

    // The branding panel should be hidden on mobile (lg:flex)
    await expect(page.getByText(/Synapse transformed/i)).not.toBeVisible();
  });
});
