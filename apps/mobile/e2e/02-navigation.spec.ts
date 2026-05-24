import { test, expect } from "@playwright/test";
import { ACCOUNTS, loginWithPassword, logout } from "./fixtures/auth";

test.describe("APP Web Navigation", () => {
  test.beforeEach(async ({ page }) => {
    await loginWithPassword(page, ACCOUNTS.emp);
  });

  test("TC-APP-WEB-REQ-01: 申請單首頁三個 tab 顯示與切換", async ({ page }) => {
    await page.getByRole("button", { name: /申請單 Tab 2 of 5/ }).click();
    await expect(page.getByRole("heading", { name: "申請單" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "請假" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "加班" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "補卡" })).toBeVisible();

    await page.getByRole("tab", { name: "加班" }).click();
    await expect(page.getByRole("tabpanel").first()).toBeVisible();

    const emptyOvertime = page.getByText("目前沒有加班申請紀錄");
    const overtimeItem = page.getByRole("button", { name: /加班/ }).first();
    if (await emptyOvertime.count()) {
      await expect(emptyOvertime).toBeVisible();
    } else {
      await expect(overtimeItem).toBeVisible();
    }

    await page.getByRole("tab", { name: "補卡" }).click();
    await expect(page.getByRole("tabpanel").first()).toBeVisible();

    const emptyMakeup = page.getByText("目前沒有補卡申請紀錄");
    const makeupItem = page.getByRole("button", { name: /補/ }).first();
    if (await emptyMakeup.count()) {
      await expect(emptyMakeup).toBeVisible();
    } else {
      await expect(makeupItem).toBeVisible();
    }
  });

  test("TC-APP-WEB-PROF-01: 個人頁快捷入口與登出", async ({ page }) => {
    await page.getByRole("button", { name: /個人 Tab 5 of 5/ }).click();
    await expect(page.getByRole("group", { name: /王小明/ })).toBeVisible();
    await expect(page.getByText("我的申請紀錄")).toBeVisible();
    await expect(page.getByText("月出勤報表")).toBeVisible();

    await page.getByText("我的申請紀錄").click();
    await expect(page.getByRole("heading", { name: "申請單" })).toBeVisible();

    await page.getByRole("button", { name: /個人 Tab 5 of 5/ }).click();
    await logout(page);
  });

  test("TC-APP-WEB-PROF-04: LINE 綁定入口", async ({ page }) => {
    await page.getByRole("button", { name: /個人 Tab 5 of 5/ }).click();
    await expect(page.getByRole("group", { name: /王小明/ })).toBeVisible();

    await expect(
      page.getByText(/LINE 已綁定|LINE 尚未綁定|立即綁定/).first(),
    ).toBeVisible({ timeout: 15000 });

    if (await page.getByText("LINE 尚未綁定").count()) {
      // 未綁定時應顯示「立即綁定」按鈕
      await expect(
        page.getByRole("button", { name: "立即綁定" }),
      ).toBeVisible();
    }
  });
});
