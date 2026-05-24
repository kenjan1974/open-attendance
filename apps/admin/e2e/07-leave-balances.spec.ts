import {
  test,
  expect,
  request,
  type APIRequestContext,
} from "@playwright/test";
import { login, logout, ACCOUNTS } from "./fixtures/auth";

async function createAdminApi(): Promise<APIRequestContext> {
  const loginApi = await request.newContext({
    baseURL: "http://localhost:3000",
  });
  const loginRes = await loginApi.post("/api/v1/auth/login", {
    data: { empNo: ACCOUNTS.admin.empNo, password: ACCOUNTS.admin.password },
  });
  const loginData = await loginRes.json();
  const token = loginData.data?.accessToken as string | undefined;

  await loginApi.dispose();

  if (!token) {
    throw new Error("無法取得管理員 access token");
  }

  return request.newContext({
    baseURL: "http://localhost:3000",
    extraHTTPHeaders: { Authorization: `Bearer ${token}` },
  });
}

/**
 * TC-A-LB-01 ~ TC-A-LB-03 (假期額度 - Admin)
 */

test.describe("十二、假期額度（管理員）", () => {
  test.beforeEach(async ({ page }) => {
    await logout(page);
    await login(page, ACCOUNTS.admin);
    await expect(page).toHaveURL(/\/approvals/, { timeout: 10000 });
    await page.getByRole("menuitem", { name: "假期額度" }).click();
    await expect(page).toHaveURL(/\/leave-balances/, { timeout: 5000 });
  });

  // TC-A-LB-01: 查看假期額度
  test("TC-A-LB-01: 查看假期額度頁面", async ({ page }) => {
    await page.waitForSelector(".ant-table-tbody .ant-table-row, .ant-empty", {
      timeout: 8000,
    });
    const hasContent = await page
      .locator(".ant-table-tbody .ant-table-row, .ant-empty")
      .count();
    expect(hasContent).toBeGreaterThan(0);
  });

  // TC-A-LB-02: 批次初始化特休（若還未執行）
  test("TC-A-LB-02: 批次初始化 2026 年特休", async ({ page }) => {
    const targetYear = 2026;
    const api = await createAdminApi();

    try {
      const yearSelect = page.locator(".ant-select").first();
      await expect(yearSelect).toBeVisible({ timeout: 8000 });
      await yearSelect.click();
      await page
        .locator(".ant-select-item-option-content", {
          hasText: `${targetYear} 年`,
        })
        .click();

      const initBtn = page
        .locator("button")
        .filter({ hasText: "初始化特休額度" })
        .first();
      await expect(initBtn).toBeVisible({ timeout: 8000 });
      await initBtn.click();

      await expect(page.locator(".ant-modal-confirm-title")).toContainText(
        `${targetYear} 年特休額度`,
        { timeout: 5000 },
      );
      await page
        .locator(".ant-modal-confirm-btns button.ant-btn-primary")
        .click();

      await expect(page.locator(".ant-message-notice-content")).toContainText(
        /已初始化 \d+ 位員工的特休額度/,
        { timeout: 8000 },
      );

      await expect
        .poll(
          async () => {
            const balancesRes = await api.get(
              `/api/v1/leave-balances?year=${targetYear}`,
            );
            const balances = (await balancesRes.json()).data as Array<{
              leaveType?: { name?: string };
            }>;
            return balances.filter(
              (balance) => balance.leaveType?.name === "特休",
            ).length;
          },
          { timeout: 8000 },
        )
        .toBeGreaterThan(0);
    } finally {
      await api.dispose();
    }
  });
});
