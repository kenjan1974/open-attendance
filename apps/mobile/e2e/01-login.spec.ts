import { test, expect } from "@playwright/test";
import { ACCOUNTS, gotoLogin, loginWithPassword } from "./fixtures/auth";

test.describe("APP Web Login", () => {
  test("TC-APP-WEB-LOGIN-01: 帳密登入成功", async ({ page }) => {
    await loginWithPassword(page, ACCOUNTS.emp);
    await expect(page).toHaveURL(/#\/home$/);
    await expect(
      page.getByRole("button", { name: /申請單 Tab 2 of 5/ }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /通知/ })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /個人 Tab 5 of 5/ }),
    ).toBeVisible();
  });

  test("TC-APP-WEB-LOGIN-02: 錯誤帳密提示", async ({ page }) => {
    await gotoLogin(page);
    const empNoInput = page.getByRole("textbox", { name: "員工編號" });
    await empNoInput.click();
    await empNoInput.fill("");
    await empNoInput.pressSequentially(ACCOUNTS.emp.empNo);

    const passwordInput = page.getByRole("textbox", { name: "密碼" });
    await passwordInput.click();
    await passwordInput.fill("");
    await passwordInput.pressSequentially("WrongPassword");

    await page.getByRole("button", { name: "登入", exact: true }).click();

    await expect(page.getByText(/登入失敗/).first()).toBeVisible();
    await expect(page).toHaveURL(/#\/login$/);
  });

  test("TC-APP-WEB-LOGIN-03: 空白欄位驗證", async ({ page }) => {
    await gotoLogin(page);
    await page.getByRole("button", { name: "登入", exact: true }).click();

    await expect(
      page.locator("span").filter({ hasText: "請輸入員工編號" }),
    ).toBeVisible();
    await expect(
      page.locator("span").filter({ hasText: "請輸入密碼" }),
    ).toBeVisible();
    await expect(page).toHaveURL(/#\/login$/);
  });

  test("TC-APP-WEB-LOGIN-04: 密碼顯示與隱藏", async ({ page }) => {
    await gotoLogin(page);

    const passwordInput = page.getByRole("textbox", { name: "密碼" });
    await passwordInput.click();
    await passwordInput.fill("");
    await passwordInput.pressSequentially("Emp@1234");
    await expect(passwordInput).toHaveValue("Emp@1234");

    const toggleButton = page.getByRole("button", {
      name: /顯示密碼|隱藏密碼|Show password|Hide password/i,
    });

    await expect(toggleButton).toBeVisible();
    await expect(passwordInput).toHaveAttribute("type", "password");
    await toggleButton.click();
    await expect(passwordInput).toHaveAttribute("type", "text");
    await toggleButton.click();
    await expect(passwordInput).toHaveAttribute("type", "password");
    await expect(passwordInput).toHaveValue("Emp@1234");
  });
});
