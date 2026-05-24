import { test, expect, type APIRequestContext } from "@playwright/test";
import { login, logout, ACCOUNTS } from "./fixtures/auth";

async function ensureShift(
  request: APIRequestContext,
  token: string,
  payload: Record<string, unknown>,
) {
  const shiftsRes = await request.get("http://localhost:3000/api/v1/shifts", {
    headers: { Authorization: `Bearer ${token}` },
  });
  const shifts = (await shiftsRes.json()).data ?? [];
  const exists = shifts.find(
    (shift: { name: string }) => shift.name === payload.name,
  );
  if (!exists) {
    await request.post("http://localhost:3000/api/v1/shifts", {
      headers: { Authorization: `Bearer ${token}` },
      data: payload,
    });
  }
}

/**
 * TC-A-SHIFT-01 ~ TC-A-SHIFT-06
 */

test.describe("九、班別設定", () => {
  // 測試前清除可能殘留的「測試早班」
  test.beforeAll(async ({ request }) => {
    const loginRes = await request.post(
      "http://localhost:3000/api/v1/auth/login",
      {
        data: { empNo: "ADMIN001", password: "Admin@1234" },
      },
    );
    const token = (await loginRes.json()).data?.accessToken;
    if (!token) return;

    const shiftsRes = await request.get("http://localhost:3000/api/v1/shifts", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const shifts = (await shiftsRes.json()).data ?? [];
    for (const shift of shifts) {
      if (shift.name === "測試早班") {
        await request.delete(
          `http://localhost:3000/api/v1/shifts/${shift.id}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
      }
      if (shift.name === "測試彈性班") {
        await request
          .delete(`http://localhost:3000/api/v1/shifts/${shift.id}`, {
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
    await page.getByRole("menuitem", { name: "班別設定" }).click();
    await expect(page).toHaveURL(/\/shifts/, { timeout: 5000 });
  });

  // TC-A-SHIFT-01: 查看班別列表
  test("TC-A-SHIFT-01: 查看班別列表", async ({ page }) => {
    await expect(
      page.locator(".ant-table-tbody .ant-table-row").first(),
    ).toBeVisible({ timeout: 8000 });
    const rows = page.locator(".ant-table-tbody .ant-table-row");
    expect(await rows.count()).toBeGreaterThan(0);
  });

  // TC-A-SHIFT-02: 新增固定班
  // 班別類型使用 Radio.Group（非 Select），'固定班' 為預設值，不需額外點擊
  test("TC-A-SHIFT-02: 新增固定班「早班」", async ({ page }) => {
    await page.getByRole("button", { name: /新增/ }).click();
    await expect(page.locator(".ant-modal")).toBeVisible({ timeout: 5000 });
    await page.locator(".ant-modal").getByLabel("班別名稱").fill("測試早班");
    // 類型預設已是「固定班」(Radio initialValue="fixed")，不需切換
    // 填上下班時間（TimePicker，format=HH:mm, minuteStep=5）
    const timeInputs = page.locator(".ant-modal .ant-picker input");
    await timeInputs.first().fill("07:00");
    await page.keyboard.press("Enter");
    await timeInputs.last().fill("16:00");
    await page.keyboard.press("Enter");
    await page.locator(".ant-modal-footer button.ant-btn-primary").click();
    // 等待 Modal 關閉並驗證新班別出現
    await expect(page.locator(".ant-modal")).not.toBeVisible({ timeout: 8000 });
    await expect(
      page.locator(".ant-table-tbody .ant-table-row", { hasText: "測試早班" }),
    ).toBeVisible({ timeout: 8000 });
  });

  // TC-A-SHIFT-03: 新增彈性班
  test("TC-A-SHIFT-03: 新增彈性班「測試彈性班」", async ({ page }) => {
    await page.getByRole("button", { name: /新增/ }).click();
    await expect(page.locator(".ant-modal")).toBeVisible({ timeout: 5000 });
    await page.locator(".ant-modal").getByLabel("班別名稱").fill("測試彈性班");
    await page
      .locator(".ant-modal .ant-radio-wrapper")
      .filter({ hasText: "彈性班" })
      .click();
    const minHoursField = page
      .locator(".ant-modal .ant-form-item")
      .filter({ hasText: "最低工時" })
      .locator(".ant-input-number-input");
    await minHoursField.fill("7");
    await page.locator(".ant-modal-footer button.ant-btn-primary").click();
    await expect(page.locator(".ant-modal")).not.toBeVisible({ timeout: 8000 });
    await expect(
      page.locator(".ant-table-tbody .ant-table-row", {
        hasText: "測試彈性班",
      }),
    ).toContainText(/最低 7(\.00)? 小時/, { timeout: 8000 });
  });

  // TC-A-SHIFT-04: 編輯班別
  test("TC-A-SHIFT-04: 編輯班別", async ({ page, request }) => {
    const loginRes = await request.post(
      "http://localhost:3000/api/v1/auth/login",
      {
        data: {
          empNo: ACCOUNTS.admin.empNo,
          password: ACCOUNTS.admin.password,
        },
      },
    );
    const token = (await loginRes.json()).data?.accessToken;
    await ensureShift(request, token, {
      name: "測試早班",
      shiftType: "fixed",
      startTime: "07:00",
      endTime: "16:00",
      flexMinutes: 15,
      isDefault: false,
    });
    await page.reload();

    const row = page.locator(".ant-table-tbody .ant-table-row", {
      hasText: "測試早班",
    });
    await row.getByRole("button", { name: /編輯/ }).click();
    await expect(page.locator(".ant-modal")).toBeVisible({ timeout: 5000 });
    const flexField = page
      .locator(".ant-modal .ant-form-item")
      .filter({ hasText: "彈性分鐘" })
      .locator(".ant-input-number-input");
    await flexField.clear();
    await flexField.fill("30");
    await page.locator(".ant-modal-footer button.ant-btn-primary").click();
    await expect(page.locator(".ant-modal")).not.toBeVisible({ timeout: 8000 });
    await expect(
      page.locator(".ant-table-tbody .ant-table-row", { hasText: "測試早班" }),
    ).toBeVisible({ timeout: 5000 });
  });

  // TC-A-SHIFT-05: 刪除班別（有員工使用）
  test("TC-A-SHIFT-05: 刪除有員工使用的班別應失敗", async ({
    page,
    request,
  }) => {
    const loginRes = await request.post(
      "http://localhost:3000/api/v1/auth/login",
      {
        data: {
          empNo: ACCOUNTS.admin.empNo,
          password: ACCOUNTS.admin.password,
        },
      },
    );
    const token = (await loginRes.json()).data?.accessToken;
    const shiftsRes = await request.get("http://localhost:3000/api/v1/shifts", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const shifts = (await shiftsRes.json()).data ?? [];
    const employeesRes = await request.get(
      "http://localhost:3000/api/v1/employees?limit=100&status=active",
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    const employeeData = (await employeesRes.json()).data;
    const employees = employeeData.items ?? employeeData ?? [];
    const countsByShift = new Map<string, number>();
    for (const employee of employees) {
      if (employee.shiftId) {
        countsByShift.set(
          employee.shiftId,
          (countsByShift.get(employee.shiftId) ?? 0) + 1,
        );
      }
    }
    const usedShift = shifts.find(
      (shift: { id: string; name: string }) =>
        (countsByShift.get(shift.id) ?? 0) > 0,
    );
    test.skip(!usedShift, "找不到有員工使用中的班別");

    const row = page.locator(".ant-table-tbody .ant-table-row", {
      hasText: usedShift.name,
    });
    await row.getByRole("button", { name: /刪除/ }).click();
    await page
      .locator(".ant-modal-confirm-btns button.ant-btn-dangerous")
      .click();
    await expect(
      page.locator(".ant-message-custom-content.ant-message-error"),
    ).toContainText(/有 \d+ 位員工使用此班別，無法刪除/, {
      timeout: 8000,
    });
  });

  // TC-A-SHIFT-06: 刪除未使用的班別
  test("TC-A-SHIFT-06: 刪除未使用的班別「測試早班」", async ({
    page,
    request,
  }) => {
    const loginRes = await request.post(
      "http://localhost:3000/api/v1/auth/login",
      {
        data: {
          empNo: ACCOUNTS.admin.empNo,
          password: ACCOUNTS.admin.password,
        },
      },
    );
    const token = (await loginRes.json()).data?.accessToken;
    await ensureShift(request, token, {
      name: "測試早班",
      shiftType: "fixed",
      startTime: "07:00",
      endTime: "16:00",
      flexMinutes: 15,
      isDefault: false,
    });
    await page.reload();

    const row = page.locator(".ant-table-tbody .ant-table-row", {
      hasText: "測試早班",
    });
    await expect(row).toBeVisible({ timeout: 8000 });
    await row.getByRole("button", { name: /刪除/ }).click();
    await page
      .locator(".ant-modal-confirm-btns button.ant-btn-dangerous")
      .click();
    await expect(
      page.locator(".ant-table-tbody .ant-table-row", { hasText: "測試早班" }),
    ).not.toBeVisible({ timeout: 8000 });
  });
});
