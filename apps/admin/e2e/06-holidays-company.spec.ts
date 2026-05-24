import { test, expect } from "@playwright/test";
import { login, logout, ACCOUNTS } from "./fixtures/auth";

/**
 * TC-A-HOL-01 ~ TC-A-HOL-04 (行事曆)
 * TC-A-CS-01 ~ TC-A-CS-03 (公司設定)
 */

test.describe("十三、行事曆", () => {
  // 清除可能殘留的 '國慶日測試'
  test.beforeAll(async ({ request }) => {
    const loginRes = await request.post(
      "http://localhost:3000/api/v1/auth/login",
      {
        data: { empNo: "ADMIN001", password: "Admin@1234" },
      },
    );
    const token = (await loginRes.json()).data?.accessToken;
    if (!token) return;

    const res = await request.get(
      "http://localhost:3000/api/v1/holidays?year=2026",
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    const holidays = (await res.json()).data ?? [];
    for (const h of holidays) {
      if (h.name === "國慶日測試") {
        await request.delete(`http://localhost:3000/api/v1/holidays/${h.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
      }
      if (h.name === "春節補班測試") {
        await request
          .delete(`http://localhost:3000/api/v1/holidays/${h.id}`, {
            headers: { Authorization: `Bearer ${token}` },
          })
          .catch(() => {});
      }
    }
  });

  test.beforeEach(async ({ page }) => {
    await logout(page);
    await login(page, ACCOUNTS.admin);
    await expect(page).toHaveURL(/\/approvals/, { timeout: 10000 });
    await page.getByRole("menuitem", { name: "行事曆" }).click();
    await expect(page).toHaveURL(/\/holidays/, { timeout: 5000 });
  });

  // TC-A-HOL-01: 查看行事曆
  test("TC-A-HOL-01: 查看行事曆列表", async ({ page }) => {
    await page.waitForSelector(".ant-table-tbody .ant-table-row, .ant-empty", {
      timeout: 8000,
    });
    // 確認頁面有載入（有表格或空狀態皆可）
    const hasContent = await page
      .locator(".ant-table-tbody .ant-table-row, .ant-empty")
      .count();
    expect(hasContent).toBeGreaterThan(0);
  });

  // TC-A-HOL-02: 新增國定假日
  // 注意：holidays 同一日期有唯一性限制，使用 2026-11-11（無現有假日的日期）
  test("TC-A-HOL-02: 新增國定假日「國慶日測試 2026-11-11」", async ({
    page,
  }) => {
    await page.getByRole("button", { name: /新增/ }).click();
    await expect(page.locator(".ant-modal")).toBeVisible({ timeout: 5000 });
    // 日期（使用 keyboard.type + Tab 讓 antd DatePicker 正確解析 YYYY-MM-DD）
    const dateInput = page.locator(".ant-modal .ant-picker input").first();
    await dateInput.click();
    await page.keyboard.type("2026-11-11");
    await page.keyboard.press("Tab");
    await page.waitForTimeout(200);
    // 名稱
    const nameInput = page
      .locator(".ant-modal .ant-form-item")
      .filter({ hasText: "名稱" })
      .locator("input");
    await nameInput.fill("國慶日測試");
    // 類型（antd v6 Select 用 .ant-select-item-option-content）
    const typeSelect = page.locator(".ant-modal .ant-select").first();
    await typeSelect.click();
    await page
      .locator(".ant-select-item-option-content", { hasText: "國定假日" })
      .click();
    await page.locator(".ant-modal-footer button.ant-btn-primary").click();
    await expect(page.locator(".ant-modal")).not.toBeVisible({ timeout: 8000 });
    await expect(
      page.locator(".ant-table-tbody .ant-table-row", {
        hasText: "國慶日測試",
      }),
    ).toBeVisible({ timeout: 8000 });
  });

  // TC-A-HOL-03: 新增補班日
  test("TC-A-HOL-03: 新增補班日「春節補班測試」", async ({ page }) => {
    await page.getByRole("button", { name: /新增/ }).click();
    await expect(page.locator(".ant-modal")).toBeVisible({ timeout: 5000 });
    const dateInput = page.locator(".ant-modal .ant-picker input").first();
    await dateInput.click();
    await page.keyboard.type("2026-02-07");
    await page.keyboard.press("Tab");
    const nameInput = page
      .locator(".ant-modal .ant-form-item")
      .filter({ hasText: "名稱" })
      .locator("input");
    await nameInput.fill("春節補班測試");
    const typeSelect = page.locator(".ant-modal .ant-select").first();
    await typeSelect.click();
    await page
      .locator(".ant-select-item-option-content", { hasText: "補班日" })
      .click();
    await page.locator(".ant-modal-footer button.ant-btn-primary").click();
    await expect(page.locator(".ant-modal")).not.toBeVisible({ timeout: 8000 });
    await expect(
      page.locator(".ant-table-tbody .ant-table-row", {
        hasText: "春節補班測試",
      }),
    ).toContainText("補班日", { timeout: 8000 });
  });

  // TC-A-HOL-04: 刪除假日
  test("TC-A-HOL-04: 刪除假日「國慶日測試」", async ({ page }) => {
    const row = page.locator(".ant-table-tbody .ant-table-row", {
      hasText: "國慶日測試",
    });
    await row.getByRole("button", { name: /刪除/ }).click();
    await page
      .locator(".ant-modal-confirm-btns button.ant-btn-dangerous")
      .click();
    await expect(
      page.locator(".ant-table-tbody .ant-table-row", {
        hasText: "國慶日測試",
      }),
    ).not.toBeVisible({ timeout: 8000 });
  });
});

test.describe("六、公司設定", () => {
  test.beforeEach(async ({ page }) => {
    await logout(page);
    await login(page, ACCOUNTS.admin);
    await expect(page).toHaveURL(/\/approvals/, { timeout: 10000 });
    await page.getByRole("menuitem", { name: "公司設定" }).click();
    await expect(page).toHaveURL(/\/company/, { timeout: 5000 });
  });

  // TC-A-CS-01: 查看公司設定
  test("TC-A-CS-01: 查看公司設定頁面載入", async ({ page }) => {
    // 表單應該有值（公司名稱欄位）
    await expect(page.locator("input, .ant-form-item").first()).toBeVisible({
      timeout: 8000,
    });
  });

  // TC-A-CS-02: 更新公司設定
  test("TC-A-CS-02: 更新公司名稱", async ({ page }) => {
    const nameInput = page.getByLabel(/公司名稱/);
    await nameInput.clear();
    await nameInput.fill("台灣測試有限公司");
    await page.getByRole("button", { name: /儲存/ }).click();
    // 確認成功訊息
    await expect(
      page.locator(".ant-message-success, .ant-message-notice-content").first(),
    ).toBeVisible({ timeout: 8000 });
  });

  // TC-A-CS-03: 必填驗證
  test("TC-A-CS-03: 清空公司名稱 → 必填提示", async ({ page }) => {
    const nameInput = page.getByLabel(/公司名稱/);
    await nameInput.clear();
    await page.getByRole("button", { name: /儲存/ }).click();
    await expect(page.getByText(/必填|請輸入/)).toBeVisible({ timeout: 5000 });
  });
});
