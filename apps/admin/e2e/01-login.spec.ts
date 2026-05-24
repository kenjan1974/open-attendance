import { test, expect } from "@playwright/test";
import { login, logout, ACCOUNTS } from "./fixtures/auth";

/**
 * TC-A-LOGIN-01 ~ TC-A-LOGIN-05
 * TC-A-MY-01 ~ TC-A-MY-04 (角色分離 / 登入後重定向)
 */

test.describe("一、登入頁", () => {
  test.beforeEach(async ({ page }) => {
    await logout(page);
  });

  // TC-A-LOGIN-01: 管理員登入後跳至 /approvals
  test("TC-A-LOGIN-01: 管理員帳密登入成功 → 跳轉 /approvals", async ({
    page,
  }) => {
    await login(page, ACCOUNTS.admin);
    await expect(page).toHaveURL(/\/approvals/, { timeout: 10000 });
    // 確認左側 menu 有管理員選單
    await expect(
      page.getByRole("menuitem", { name: "簽核中心" }),
    ).toBeVisible();
  });

  // TC-A-LOGIN-06 (新增): 一般員工登入後跳至 /my/leave-requests
  test("TC-A-LOGIN-06: 一般員工登入 → 跳轉 /my/leave-requests", async ({
    page,
  }) => {
    await login(page, ACCOUNTS.emp);
    await expect(page).toHaveURL(/\/my\/leave-requests/, { timeout: 10000 });
    // 確認 menu 只有自助選單
    await expect(
      page.getByRole("menuitem", { name: "我的請假" }),
    ).toBeVisible();
    await expect(
      page.getByRole("menuitem", { name: "簽核中心" }),
    ).not.toBeVisible();
  });

  // TC-A-LOGIN-02: 帳密錯誤
  test("TC-A-LOGIN-02: 帳密錯誤 → 顯示錯誤提示", async ({ page }) => {
    await page.goto("/login");
    await page.getByPlaceholder("員工編號").fill("ADMIN001");
    await page.getByPlaceholder("密碼").fill("WrongPassword");
    await page.getByRole("button", { name: "登入" }).click();
    await expect(
      page.locator(".ant-message-error, .ant-message-notice-content"),
    ).toBeVisible({ timeout: 5000 });
    await expect(page).toHaveURL(/\/login/);
  });

  // TC-A-LOGIN-03: 空白欄位
  test("TC-A-LOGIN-03: 空白欄位 → 必填提示", async ({ page }) => {
    await page.goto("/login");
    await page.locator('button[type="submit"]').click();
    await expect(page.getByText("請輸入員工編號")).toBeVisible({
      timeout: 3000,
    });
    await expect(page.getByText("請輸入密碼")).toBeVisible({ timeout: 3000 });
  });

  // TC-A-LOGIN-04: 未登入保護
  test("TC-A-LOGIN-04: 未登入直接存取受保護頁面 → 跳轉 /login", async ({
    page,
  }) => {
    await page.evaluate(() => localStorage.clear());
    await page.goto("/approvals");
    await expect(page).toHaveURL(/\/login/, { timeout: 8000 });
  });

  // TC-A-LOGIN-05: 登出
  test("TC-A-LOGIN-05: 登出後 → 跳轉登入頁，token 清除", async ({ page }) => {
    await login(page, ACCOUNTS.admin);
    await expect(page).toHaveURL(/\/approvals/, { timeout: 10000 });
    // 點右上角使用者選單登出
    await page.getByText("系統管理員").first().click();
    await page.getByRole("menuitem", { name: /登出/ }).click({ timeout: 5000 });
    await expect(page).toHaveURL(/\/login/, { timeout: 8000 });
    const token = await page.evaluate(() =>
      localStorage.getItem("access_token"),
    );
    expect(token).toBeNull();
  });
});

test.describe("十五-1、角色分離與存取控制", () => {
  // TC-A-MY-02: 管理員登入看到完整選單
  test("TC-A-MY-02: 管理員登入 → 顯示管理員選單", async ({ page }) => {
    await logout(page);
    await login(page, ACCOUNTS.admin);
    await expect(page).toHaveURL(/\/approvals/, { timeout: 10000 });
    await expect(
      page.getByRole("menuitem", { name: "我的請假" }),
    ).toBeVisible();
    await expect(
      page.getByRole("menuitem", { name: "簽核中心" }),
    ).toBeVisible();
    await expect(
      page.getByRole("menuitem", { name: "員工管理" }),
    ).toBeVisible();
  });

  // TC-A-MY-03: 一般員工不能存取 /approvals
  test("TC-A-MY-03: 一般員工存取 /approvals → 重定向 /my/leave-requests", async ({
    page,
  }) => {
    await logout(page);
    await login(page, ACCOUNTS.emp);
    await expect(page).toHaveURL(/\/my\/leave-requests/, { timeout: 10000 });
    await page.goto("/approvals");
    await expect(page).toHaveURL(/\/my\/leave-requests/, { timeout: 8000 });
  });

  // TC-A-MY-04: 未登入存取 /my/leave-requests → /login
  test("TC-A-MY-04: 未登入存取 /my 路徑 → /login", async ({ page }) => {
    await page.goto("/login");
    await page.evaluate(() => localStorage.clear());
    await page.goto("/my/leave-requests");
    await expect(page).toHaveURL(/\/login/, { timeout: 8000 });
  });
});
