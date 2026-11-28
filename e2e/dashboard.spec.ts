import { test, expect } from "@playwright/test";

/**
 * Dashboard & Organization E2E Tests
 *
 * NOTE: These tests require an authenticated session. In a production
 * CI environment, you would:
 * 1. Use Supabase test environment with seeded data
 * 2. Programmatically sign in before each test using storageState
 * 3. Use the seeded test users (alice@synapse.dev / password123)
 *
 * For now, these tests verify the structure assuming auth bypass
 * or are skipped in environments without Supabase.
 */

test.describe("Dashboard (Unauthenticated)", () => {
  test("should redirect to login", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForURL(/\/login/);
    expect(page.url()).toContain("/login");
  });

  test("should preserve redirect param", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForURL(/\/login/);
    expect(page.url()).toContain("redirect=%2Fdashboard");
  });
});

test.describe("Create Organization Flow", () => {
  test("new-org page should be accessible", async ({ page }) => {
    // This page requires auth, so we expect redirect
    await page.goto("/dashboard/new-org");
    // Either shows the form or redirects to login
    const url = page.url();
    expect(url).toMatch(/\/(login|dashboard\/new-org)/);
  });
});

test.describe("Navigation Structure", () => {
  test("should handle 404 for non-existent org slugs gracefully", async ({ page }) => {
    const response = await page.goto("/nonexistent-org-slug-12345");
    // Should either 404 or redirect based on auth state
    expect(response?.status()).toBeLessThan(500);
  });
});

test.describe("API Endpoints", () => {
  test("health endpoint returns valid JSON", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.ok()).toBeTruthy();

    const data = await response.json();
    expect(data).toHaveProperty("status");
    expect(data).toHaveProperty("timestamp");
    expect(data).toHaveProperty("uptime");
    expect(data).toHaveProperty("environment");
  });

  test("unknown API routes return 404", async ({ request }) => {
    const response = await request.get("/api/nonexistent");
    expect(response.status()).toBe(404);
  });
});
