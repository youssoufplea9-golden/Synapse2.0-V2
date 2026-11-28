import { test, expect } from "@playwright/test";

test.describe("Authentication Flows", () => {
  test.describe("Login Page", () => {
    test("should display login form with all elements", async ({ page }) => {
      await page.goto("/login");

      await expect(page.getByRole("heading", { name: /welcome back/i })).toBeVisible();
      await expect(page.getByLabel(/email/i)).toBeVisible();
      await expect(page.getByLabel(/password/i)).toBeVisible();
      await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
      await expect(page.getByText(/forgot password/i)).toBeVisible();
      await expect(page.getByText(/sign up/i)).toBeVisible();
    });

    test("should show social login buttons", async ({ page }) => {
      await page.goto("/login");

      await expect(page.getByRole("button", { name: /google/i })).toBeVisible();
      await expect(page.getByRole("button", { name: /github/i })).toBeVisible();
      await expect(page.getByRole("button", { name: /microsoft/i })).toBeVisible();
      await expect(page.getByRole("button", { name: /linkedin/i })).toBeVisible();
    });

    test("should show magic link option", async ({ page }) => {
      await page.goto("/login");
      await expect(page.getByText(/magic link/i)).toBeVisible();
    });

    test("should show validation error for empty submission", async ({ page }) => {
      await page.goto("/login");
      await page.getByRole("button", { name: /sign in/i }).click();

      // Browser native validation should prevent submission
      const emailInput = page.getByLabel(/email/i);
      const validationMessage = await emailInput.evaluate(
        (el: HTMLInputElement) => el.validationMessage
      );
      expect(validationMessage).toBeTruthy();
    });

    test("should show error for invalid credentials", async ({ page }) => {
      await page.goto("/login");
      await page.getByLabel(/email/i).fill("wrong@test.com");
      await page.getByLabel(/password/i).fill("wrongpassword");
      await page.getByRole("button", { name: /sign in/i }).click();

      // Should show error message (Supabase returns "Invalid login credentials")
      await expect(page.getByText(/invalid|error|incorrect/i)).toBeVisible({ timeout: 10000 });
    });

    test("should navigate to register page", async ({ page }) => {
      await page.goto("/login");
      await page.getByRole("link", { name: /sign up/i }).click();
      await expect(page).toHaveURL("/register");
    });

    test("should navigate to forgot password page", async ({ page }) => {
      await page.goto("/login");
      await page.getByRole("link", { name: /forgot password/i }).click();
      await expect(page).toHaveURL("/forgot-password");
    });
  });

  test.describe("Registration Page", () => {
    test("should display registration form", async ({ page }) => {
      await page.goto("/register");

      await expect(page.getByRole("heading", { name: /create an account/i })).toBeVisible();
      await expect(page.getByLabel(/full name/i)).toBeVisible();
      await expect(page.getByLabel(/email/i)).toBeVisible();
      await expect(page.getByLabel(/^password$/i)).toBeVisible();
      await expect(page.getByLabel(/confirm password/i)).toBeVisible();
    });

    test("should show password requirements hint", async ({ page }) => {
      await page.goto("/register");
      await expect(page.getByText(/uppercase.*lowercase.*number.*special/i)).toBeVisible();
    });

    test("should navigate back to login", async ({ page }) => {
      await page.goto("/register");
      await page.getByRole("link", { name: /sign in/i }).click();
      await expect(page).toHaveURL("/login");
    });
  });

  test.describe("Magic Link Page", () => {
    test("should display magic link form", async ({ page }) => {
      await page.goto("/magic-link");

      await expect(page.getByRole("heading", { name: /magic link/i })).toBeVisible();
      await expect(page.getByLabel(/email/i) || page.getByPlaceholder(/email/i)).toBeVisible();
      await expect(page.getByRole("button", { name: /send magic link/i })).toBeVisible();
    });

    test("should have back to sign in link", async ({ page }) => {
      await page.goto("/magic-link");
      await page.getByText(/back to sign in/i).click();
      await expect(page).toHaveURL("/login");
    });
  });

  test.describe("Forgot Password Page", () => {
    test("should display forgot password form", async ({ page }) => {
      await page.goto("/forgot-password");

      await expect(page.getByRole("heading", { name: /reset password/i })).toBeVisible();
      await expect(page.getByRole("button", { name: /send reset link/i })).toBeVisible();
    });
  });

  test.describe("Route Protection", () => {
    test("should redirect /dashboard to /login when unauthenticated", async ({ page }) => {
      await page.goto("/dashboard");
      await expect(page).toHaveURL(/\/login/);
    });

    test("should redirect /settings to /login when unauthenticated", async ({ page }) => {
      await page.goto("/settings");
      await expect(page).toHaveURL(/\/login/);
    });
  });
});
