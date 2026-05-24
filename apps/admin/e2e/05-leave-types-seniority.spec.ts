import { test, expect } from "@playwright/test";
import { login, logout, ACCOUNTS } from "./fixtures/auth";

/**
 * TC-A-LT-01 ~ TC-A-LT-04 (假別設定)
 * TC-A-LS-01 ~ TC-A-LS-04 (年資特休規則)
 */

test.describe("十、假別設定", () => {
  // 確保「進修假」處於啟用狀態，使 TC-A-LT-04 可正確測試切換
  test.beforeAll(async ({ request }) => {
    const loginRes = await request.post(
      "http://localhost:3000/api/v1/auth/login",
      {
        data: { empNo: "ADMIN001", password: "Admin@1234" },
      },
    );
    const token = (await loginRes.json()).data?.accessToken;
    if (!token) return;

    const res = await request.get("http://localhost:3000/api/v1/leave-types", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const lt = (await res.json()).data?.find(
      (x: { name: string; id: string; isActive: boolean }) =>
        x.name === "進修假",
    );
    if (lt && !lt.isActive) {
      await request.patch(
        `http://localhost:3000/api/v1/leave-types/${lt.id}/toggle`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
    }
  });

  test.beforeEach(async ({ page }) => {
    await logout(page);
    await login(page, ACCOUNTS.admin);
    await expect(page).toHaveURL(/\/approvals/, { timeout: 10000 });
    await page.getByRole("menuitem", { name: "假別設定" }).click();
    await expect(page).toHaveURL(/\/leave-types/, { timeout: 5000 });
  });

  // TC-A-LT-01: 查看假別列表
  test("TC-A-LT-01: 查看假別列表", async ({ page }) => {
    await expect(
      page.locator(".ant-table-tbody .ant-table-row").first(),
    ).toBeVisible({ timeout: 8000 });
    expect(
      await page.locator(".ant-table-tbody .ant-table-row").count(),
    ).toBeGreaterThan(0);
  });

  // TC-A-LT-02: 新增假別（若「進修假」已存在則直接驗證）
  test("TC-A-LT-02: 新增假別「進修假」", async ({ page, request }) => {
    await expect(
      page.locator(".ant-table-tbody .ant-table-row").first(),
    ).toBeVisible({ timeout: 8000 });
    const loginRes = await request.post(
      "http://localhost:3000/api/v1/auth/login",
      {
        data: { empNo: "ADMIN001", password: "Admin@1234" },
      },
    );
    const token = (await loginRes.json()).data?.accessToken;
    if (!token) {
      throw new Error("無法取得管理員 access token");
    }

    const listRes = await request.get(
      "http://localhost:3000/api/v1/leave-types",
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    const leaveTypes = (await listRes.json()).data as Array<{
      id: string;
      name: string;
      code: string;
      maxDays: number | null;
      minUnit: string;
      minUnitValue: number;
      payType: string;
      approvalLevels: number;
      needsApproval: boolean;
      isBackendGranted: boolean;
      allowConsecutive: boolean;
      requiresAttachment: boolean;
      sortOrder: number;
      isActive: boolean;
    }>;

    const existing = leaveTypes.find((item) => item.name === "進修假");

    if (!existing) {
      const createRes = await request.post(
        "http://localhost:3000/api/v1/leave-types",
        {
          headers: { Authorization: `Bearer ${token}` },
          data: {
            name: "進修假",
            code: "training",
            maxDays: null,
            minUnit: "day",
            minUnitValue: 1,
            payType: "full",
            approvalLevels: 1,
            needsApproval: true,
            isBackendGranted: false,
            allowConsecutive: false,
            requiresAttachment: false,
            sortOrder: 0,
          },
        },
      );
      expect(createRes.ok()).toBeTruthy();
      await page.reload();
      await expect(
        page.locator(".ant-table-tbody .ant-table-row").first(),
      ).toBeVisible({ timeout: 8000 });
    }

    await expect(
      page.locator(".ant-table-tbody .ant-table-row", { hasText: "進修假" }),
    ).toBeVisible({ timeout: 8000 });
  });

  // TC-A-LT-03: 編輯假別（標籤為「最多天數」）
  test("TC-A-LT-03: 編輯假別「進修假」", async ({ page }) => {
    const row = page.locator(".ant-table-tbody .ant-table-row", {
      hasText: "進修假",
    });
    await row.getByRole("button", { name: /編輯/ }).click();
    await expect(page.locator(".ant-modal")).toBeVisible({ timeout: 5000 });
    const maxDaysField = page.locator(".ant-modal").getByLabel(/最多天數/);
    await maxDaysField.clear();
    await maxDaysField.fill("10");
    await page.locator(".ant-modal-footer button.ant-btn-primary").click();
    await expect(page.locator(".ant-modal")).not.toBeVisible({ timeout: 8000 });
    await expect(
      page.locator(".ant-table-tbody .ant-table-row", { hasText: "進修假" }),
    ).toBeVisible({ timeout: 5000 });
  });

  // TC-A-LT-04: 切換啟停用（操作欄按鈕，文字顯示「停用」或「啟用」）
  test("TC-A-LT-04: 切換假別啟停用", async ({ page }) => {
    const row = page.locator(".ant-table-tbody .ant-table-row", {
      hasText: "進修假",
    });
    // 操作列中的啟停用按鈕（文字為「停用」表示目前啟用中，點擊後變成「啟用」）
    const toggleBtn = row.getByRole("button", { name: /^停用$|^啟用$/ });
    const beforeText = await toggleBtn.textContent();
    await toggleBtn.click();
    // 等待 API 完成後確認按鈕文字改變
    const afterText = beforeText?.trim() === "停用" ? "啟用" : "停用";
    await expect(row.getByRole("button", { name: afterText })).toBeVisible({
      timeout: 8000,
    });
  });
});

test.describe("十一、年資特休規則", () => {
  test.beforeEach(async ({ page }) => {
    await logout(page);
    await login(page, ACCOUNTS.admin);
    await expect(page).toHaveURL(/\/approvals/, { timeout: 10000 });
    await page.getByRole("menuitem", { name: "年資特休" }).click();
    await expect(page).toHaveURL(/\/leave-seniority/, { timeout: 5000 });
  });

  // TC-A-LS-01: 查看年資規則
  test("TC-A-LS-01: 查看年資規則列表", async ({ page }) => {
    await expect(
      page.locator(".ant-table-tbody .ant-table-row").first(),
    ).toBeVisible({ timeout: 8000 });
    expect(
      await page.locator(".ant-table-tbody .ant-table-row").count(),
    ).toBeGreaterThan(0);
  });

  // TC-A-LS-02: 新增年資規則
  test("TC-A-LS-02: 新增 240 月以上 → 30 天", async ({ page }) => {
    await page.getByRole("button", { name: /新增/ }).click();
    const inputs = page.locator(
      '.ant-modal input[type="number"], .ant-modal .ant-input-number-input',
    );
    await inputs.nth(0).fill("240");
    // 結束月數留空
    await inputs.nth(2).fill("30"); // days
    await page.locator(".ant-modal-footer button.ant-btn-primary").click();
    // 確認新規則顯示在列表
    await expect(
      page
        .locator(".ant-table-tbody .ant-table-row")
        .filter({ hasText: "240" })
        .first(),
    ).toBeVisible({ timeout: 8000 });
  });

  // TC-A-LS-03: 年資預覽計算
  test("TC-A-LS-03: 年資預覽 36 個月", async ({ page }) => {
    const previewInput = page.locator(".ant-input-number-input").first();
    await previewInput.fill("36");
    await page.getByRole("button", { name: "查詢可享天數" }).click();
    await expect(page.locator(".ant-alert")).toContainText("年資 36 個月");
    await expect(page.locator(".ant-alert")).toContainText(/14 天|15 天/);
  });

  // TC-A-LS-04: 編輯年資規則
  test("TC-A-LS-04: 編輯 36-60 月規則天數", async ({ page, request }) => {
    // 前置：確保 36-60 月規則存在，若不存在則先 API 建立
    const loginRes = await request.post(
      "http://localhost:3000/api/v1/auth/login",
      { data: { empNo: "ADMIN001", password: "Admin@1234" } },
    );
    const token = (await loginRes.json()).data?.accessToken as string;

    const listRes = await request.get(
      "http://localhost:3000/api/v1/leave-seniority-rules",
      { headers: { Authorization: `Bearer ${token}` } },
    );
    const rules = (await listRes.json()).data as Array<{
      id: string;
      seniorityMonthsFrom: number;
      seniorityMonthsTo: number | null;
    }>;
    let targetRule = rules.find(
      (r) => r.seniorityMonthsFrom === 36 && r.seniorityMonthsTo === 60,
    );
    if (!targetRule) {
      await request.post("http://localhost:3000/api/v1/leave-seniority-rules", {
        headers: { Authorization: `Bearer ${token}` },
        data: {
          seniorityMonthsFrom: 36,
          seniorityMonthsTo: 60,
          daysEntitled: 14,
        },
      });
      const refreshedListRes = await request.get(
        "http://localhost:3000/api/v1/leave-seniority-rules",
        { headers: { Authorization: `Bearer ${token}` } },
      );
      targetRule = (
        (await refreshedListRes.json()).data as Array<{
          id: string;
          seniorityMonthsFrom: number;
          seniorityMonthsTo: number | null;
        }>
      ).find((r) => r.seniorityMonthsFrom === 36 && r.seniorityMonthsTo === 60);
      await page.reload();
      await expect(
        page.locator(".ant-table-tbody .ant-table-row").first(),
      ).toBeVisible({ timeout: 8000 });
    }

    if (!targetRule) {
      throw new Error("找不到 36-60 月的年資規則");
    }

    const row = page.locator(
      `.ant-table-tbody .ant-table-row[data-row-key="${targetRule.id}"]`,
    );
    await expect(row).toBeVisible({ timeout: 5000 });
    await row.getByRole("button", { name: "編輯" }).click();

    await expect(page.locator(".ant-modal")).toBeVisible({ timeout: 5000 });
    await expect(page.locator(".ant-modal-title")).toContainText(
      "編輯年資規則",
    );

    // 取得目前天數欄位值，決定要改成什麼（在 14 和 15 之間切換，避免累積副作用）
    const daysInput = page.locator(".ant-modal .ant-input-number-input").last();
    const currentVal = await daysInput.inputValue();
    const newVal = currentVal.trim() === "14" ? "15" : "14";

    await daysInput.click({ clickCount: 3 });
    await daysInput.fill(newVal);

    await page.locator(".ant-modal-footer button.ant-btn-primary").click();
    await expect(page.locator(".ant-modal")).not.toBeVisible({ timeout: 8000 });

    // 確認列表中 36 月規則天數已更新
    const updatedRow = page.locator(
      `.ant-table-tbody .ant-table-row[data-row-key="${targetRule.id}"]`,
    );
    await expect(updatedRow).toContainText(
      new RegExp(`${newVal}(?:\\.0)?\\s*天`),
      {
        timeout: 5000,
      },
    );
  });
});
