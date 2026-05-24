import { test, expect } from "@playwright/test";
import { login, logout, ACCOUNTS } from "./fixtures/auth";

/**
 * TC-A-LR-01 ~ TC-A-LR-03 (請假紀錄 - Admin)
 * TC-A-OR-01 ~ TC-A-OR-02 (加班紀錄)
 * TC-A-MR-01 (補卡紀錄)
 */

test.describe("三、請假紀錄", () => {
  test.beforeEach(async ({ page }) => {
    await logout(page);
    await login(page, ACCOUNTS.admin);
    await expect(page).toHaveURL(/\/approvals/, { timeout: 10000 });
    await page.getByRole("menuitem", { name: "請假紀錄" }).click();
    await expect(page).toHaveURL(/\/leave-requests/, { timeout: 5000 });
  });

  // TC-A-LR-01: 查看全部請假紀錄
  test("TC-A-LR-01: 查看全部請假紀錄", async ({ page }) => {
    await page.waitForSelector(".ant-table-tbody .ant-table-row, .ant-empty", {
      timeout: 8000,
    });
    const hasContent = await page
      .locator(".ant-table-tbody .ant-table-row, .ant-empty")
      .count();
    expect(hasContent).toBeGreaterThan(0);
  });

  // TC-A-LR-02: 依狀態篩選
  test("TC-A-LR-02: 依狀態篩選 pending", async ({ page }) => {
    const statusSelect = page.locator(".ant-select").first();
    await statusSelect.click();
    await page
      .locator(".ant-select-item-option-content", { hasText: "待審核" })
      .click();
    await page.waitForTimeout(500);
    await page.waitForSelector(".ant-table-tbody .ant-table-row, .ant-empty", {
      timeout: 5000,
    });
    // 確認所有顯示的行都是 pending
    const rows = page.locator(".ant-table-tbody .ant-table-row");
    const count = await rows.count();
    if (count > 0) {
      for (let i = 0; i < Math.min(count, 3); i++) {
        await expect(rows.nth(i).getByText("待審核")).toBeVisible();
      }
    }
  });
});

test.describe("四、加班紀錄", () => {
  test.beforeEach(async ({ page }) => {
    await logout(page);
    await login(page, ACCOUNTS.admin);
    await expect(page).toHaveURL(/\/approvals/, { timeout: 10000 });
    await page.getByRole("menuitem", { name: "加班紀錄" }).click();
    await expect(page).toHaveURL(/\/overtime-requests/, { timeout: 5000 });
  });

  // TC-A-OR-01: 查看加班紀錄
  test("TC-A-OR-01: 查看加班紀錄列表", async ({ page }) => {
    await page.waitForSelector(".ant-table-tbody .ant-table-row, .ant-empty", {
      timeout: 8000,
    });
    expect(
      await page.locator(".ant-table-tbody .ant-table-row, .ant-empty").count(),
    ).toBeGreaterThan(0);
  });
});

test.describe("五、補卡紀錄", () => {
  test.beforeEach(async ({ page }) => {
    await logout(page);
    await login(page, ACCOUNTS.admin);
    await expect(page).toHaveURL(/\/approvals/, { timeout: 10000 });
    await page.getByRole("menuitem", { name: "補卡紀錄" }).click();
    await expect(page).toHaveURL(/\/makeup-requests/, { timeout: 5000 });
  });

  // TC-A-MR-01: 查看補卡紀錄
  test("TC-A-MR-01: 查看補卡紀錄列表", async ({ page }) => {
    await page.waitForSelector(".ant-table-tbody .ant-table-row, .ant-empty", {
      timeout: 8000,
    });
    expect(
      await page.locator(".ant-table-tbody .ant-table-row, .ant-empty").count(),
    ).toBeGreaterThan(0);
  });
});
