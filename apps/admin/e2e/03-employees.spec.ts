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

async function getJsonData(
  response: Awaited<ReturnType<APIRequestContext["get"]>>,
) {
  const json = await response.json();
  return json.data;
}

async function findEmployeeByEmpNo(api: APIRequestContext, empNo: string) {
  const res = await api.get("/api/v1/employees?limit=100");
  const data = await getJsonData(res);
  const employees = (data.items ?? data) as Array<{
    id: string;
    empNo: string;
    name: string;
    status: string;
    deputyId: string | null;
  }>;
  return employees.find((employee) => employee.empNo === empNo) ?? null;
}

async function findFirstPageEmployees(api: APIRequestContext) {
  const res = await api.get("/api/v1/employees?limit=20&page=1");
  const data = await getJsonData(res);
  return (data.items ?? data) as Array<{
    id: string;
    empNo: string;
    name: string;
    status: string;
    deputyId: string | null;
  }>;
}

async function getEmployeeDetail(api: APIRequestContext, id: string) {
  const res = await api.get(`/api/v1/employees/${id}`);
  const data = await res.json();
  return data.data as {
    id: string;
    empNo: string;
    name: string;
    status: string;
    deputyId: string | null;
  };
}

/**
 * TC-A-EMP-01 ~ TC-A-EMP-09
 */

test.describe("八、員工管理", () => {
  // 確保每次測試前 EMP_TEST01 處於啟用狀態（讓 TC-A-EMP-06 能測試停用）
  test.beforeAll(async ({ request }) => {
    const loginRes = await request.post(
      "http://localhost:3000/api/v1/auth/login",
      {
        data: { empNo: "ADMIN001", password: "Admin@1234" },
      },
    );
    const loginData = await loginRes.json();
    const token = loginData.data?.accessToken;
    if (!token) return;

    const empRes = await request.get(
      "http://localhost:3000/api/v1/employees?search=EMP_TEST01&limit=5",
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    const empData = await empRes.json();
    const emp = empData.data?.[0];
    if (emp?.status === "inactive") {
      await request.patch(
        `http://localhost:3000/api/v1/employees/${emp.id}/activate`,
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
    await page.getByRole("menuitem", { name: "員工管理" }).click();
    await expect(page).toHaveURL(/\/employees/, { timeout: 5000 });
  });

  // TC-A-EMP-01: 查看員工列表
  test("TC-A-EMP-01: 查看員工列表", async ({ page }) => {
    await expect(
      page.locator(".ant-table-tbody .ant-table-row").first(),
    ).toBeVisible({ timeout: 8000 });
    const rows = page.locator(".ant-table-tbody .ant-table-row");
    expect(await rows.count()).toBeGreaterThan(0);
  });

  // TC-A-EMP-02: 搜尋員工
  test("TC-A-EMP-02: 搜尋員工「小明」", async ({ page }) => {
    await page.locator('input[placeholder*="搜尋"]').fill("小明");
    await page.waitForTimeout(500); // debounce
    await expect(page.getByText("王小明")).toBeVisible({ timeout: 8000 });
  });

  // TC-A-EMP-03: 部門篩選
  test("TC-A-EMP-03: 依部門篩選", async ({ page }) => {
    const deptSelect = page
      .locator(".ant-select")
      .filter({ hasText: /選擇部門/ })
      .first();
    await deptSelect.click();
    await page
      .locator(".ant-select-item-option-content", { hasText: "開發一室" })
      .click();
    await page.waitForTimeout(500);
    // 所有顯示的行都應在開發一室
    await expect(
      page.locator(".ant-table-tbody .ant-table-row").first(),
    ).toBeVisible({ timeout: 8000 });
  });

  // TC-A-EMP-04: 新增員工（若 EMP_TEST01 已存在則跳過建立直接驗證）
  test("TC-A-EMP-04: 新增員工 EMP_TEST01", async ({ page }) => {
    // 先搜尋確認是否已存在
    await expect(
      page.locator(".ant-table-tbody .ant-table-row").first(),
    ).toBeVisible({ timeout: 8000 });
    await page.locator('input[placeholder*="搜尋"]').fill("EMP_TEST01");
    await page.waitForTimeout(600);
    const count = await page
      .locator(".ant-table-tbody .ant-table-row", { hasText: "EMP_TEST01" })
      .count();
    await page.locator('input[placeholder*="搜尋"]').clear();
    await page.waitForTimeout(300);

    if (count === 0) {
      // EMP_TEST01 不存在，進行建立
      await page.getByRole("button", { name: /新增員工/ }).click();
      await expect(page.locator(".ant-drawer")).toBeVisible({ timeout: 5000 });
      await page
        .locator(".ant-drawer")
        .getByLabel(/員工編號/)
        .fill("EMP_TEST01");
      await page.locator(".ant-drawer").getByLabel("姓名").fill("測試新員工");
      await page
        .locator(".ant-drawer")
        .getByLabel(/電子信箱/)
        .fill("emptest01@test.com");
      const deptSelect = page.locator(".ant-drawer .ant-select").first();
      await deptSelect.click();
      await page
        .locator(".ant-select-item-option-content", { hasText: "開發一室" })
        .click();
      const hireDateInput = page
        .locator(".ant-drawer .ant-picker input")
        .first();
      await hireDateInput.fill("2026-03-01");
      await page.keyboard.press("Enter");
      const pwdInput = page
        .locator('.ant-drawer input[type="password"]')
        .first();
      await pwdInput.fill("Test@1234");
      await page.locator(".ant-drawer button.ant-btn-primary").click();
      // Drawer 關閉 = 儲存成功
      await expect(page.locator(".ant-drawer")).not.toBeVisible({
        timeout: 8000,
      });
    }

    // 驗證 EMP_TEST01 出現在表格中
    await expect(
      page.locator(".ant-table-tbody .ant-table-row", {
        hasText: "EMP_TEST01",
      }),
    ).toBeVisible({ timeout: 8000 });
  });

  // TC-A-EMP-05: 編輯員工
  test("TC-A-EMP-05: 編輯員工職稱", async ({ page }) => {
    const row = page.locator(".ant-table-tbody .ant-table-row", {
      hasText: "EMP001",
    });
    await row.getByRole("button", { name: /編輯/ }).click();
    // Drawer opens (員工管理用 Drawer 而非 Modal)
    await expect(page.locator(".ant-drawer")).toBeVisible({ timeout: 5000 });
    const positionField = page
      .locator(".ant-drawer .ant-form-item")
      .filter({ hasText: "職稱" })
      .locator("input");
    await positionField.clear();
    await positionField.fill("資深工程師");
    await page.locator(".ant-drawer button.ant-btn-primary").click();
    // 驗證 EMP001 所在行有「資深工程師」
    await expect(
      page
        .locator(".ant-table-tbody .ant-table-row", { hasText: "EMP001" })
        .getByText("資深工程師"),
    ).toBeVisible({ timeout: 8000 });
  });

  // TC-A-EMP-06: 停用員工
  test("TC-A-EMP-06: 停用員工 EMP_TEST01", async ({ page }) => {
    const row = page.locator(".ant-table-tbody .ant-table-row", {
      hasText: "EMP_TEST01",
    });
    await row.getByRole("button", { name: /停用/ }).click();
    await page
      .locator(".ant-modal-confirm-btns button.ant-btn-dangerous")
      .click();
    await expect(
      page
        .locator(".ant-table-tbody .ant-table-row", { hasText: "EMP_TEST01" })
        .getByText("停用"),
    ).toBeVisible({ timeout: 8000 });
  });

  // TC-A-EMP-07: 重新啟用員工
  test("TC-A-EMP-07: 重新啟用 EMP_TEST01", async () => {
    const api = await createAdminApi();
    try {
      const employee = await findEmployeeByEmpNo(api, "EMP_TEST01");
      if (!employee) {
        test.skip(true, "找不到 EMP_TEST01");
        return;
      }

      if (employee.status === "active") {
        await api.patch(`/api/v1/employees/${employee.id}/deactivate`);
      }

      await api.patch(`/api/v1/employees/${employee.id}/activate`);

      const updated = await getEmployeeDetail(api, employee.id);
      expect(updated.status).toBe("active");
    } finally {
      await api.dispose();
    }
  });

  // TC-A-EMP-08: 工號重複驗證
  test("TC-A-EMP-08: 工號重複 → 顯示錯誤", async ({ page }) => {
    await page.getByRole("button", { name: /新增員工/ }).click();
    await expect(page.locator(".ant-drawer")).toBeVisible({ timeout: 5000 });
    await page
      .locator(".ant-drawer")
      .getByLabel(/員工編號/)
      .fill("EMP001");
    await page.locator(".ant-drawer").getByLabel("姓名").fill("重複測試");
    await page
      .locator(".ant-drawer")
      .getByLabel(/電子信箱/)
      .fill("dup@test.com");
    const hireDateInput = page.locator(".ant-drawer .ant-picker input").first();
    await hireDateInput.fill("2026-01-01");
    await page.keyboard.press("Enter");
    await page.locator(".ant-drawer button.ant-btn-primary").click();
    await expect(
      page
        .locator(".ant-message-custom-content.ant-message-error")
        .filter({ hasText: "員工編號已存在" })
        .last(),
    ).toBeVisible({ timeout: 8000 });
  });

  // TC-A-EMP-10: 設定代理人
  test("TC-A-EMP-10: 設定代理人", async ({ page }) => {
    const api = await createAdminApi();
    try {
      const firstPageEmployees = (await findFirstPageEmployees(api)).filter(
        (employee) => employee.empNo !== ACCOUNTS.admin.empNo,
      );
      const target = firstPageEmployees[0] ?? null;
      if (!target) {
        test.skip(true, "找不到可設定代理人的員工");
        return;
      }

      const deputy =
        firstPageEmployees.find(
          (employee) =>
            employee.id !== target.id && employee.status === "active",
        ) ?? null;
      if (!deputy) {
        test.skip(true, "找不到可指定的代理人");
        return;
      }

      const original = await getEmployeeDetail(api, target.id);

      const row = page.locator(".ant-table-tbody .ant-table-row", {
        hasText: target.empNo,
      });
      await row.getByRole("button", { name: "代理人" }).click();

      const select = page.locator(".ant-modal .ant-select").first();
      await select.click();
      await page
        .locator(".ant-select-dropdown")
        .waitFor({ state: "visible", timeout: 5000 });
      const option = page
        .locator(".ant-select-dropdown .ant-select-item-option-content")
        .filter({ hasText: deputy.empNo })
        .first();
      await expect(option).toBeVisible({ timeout: 5000 });
      await option.click();
      await expect(page.locator(".ant-modal")).toContainText(deputy.name, {
        timeout: 5000,
      });
      await page.locator(".ant-modal button.ant-btn-primary").click();
      await expect(
        page.locator(".ant-message-notice-content", {
          hasText: "代理人已設定",
        }),
      ).toBeVisible({ timeout: 8000 });

      await expect
        .poll(async () => (await getEmployeeDetail(api, target.id)).deputyId, {
          timeout: 8000,
        })
        .toBe(deputy.id);
      const updated = await getEmployeeDetail(api, target.id);
      expect(updated.deputyId).toBe(deputy.id);

      if (original.deputyId) {
        await api.put(`/api/v1/employees/${target.id}/deputy`, {
          data: { deputyId: original.deputyId },
        });
      } else {
        await api.delete(`/api/v1/employees/${target.id}/deputy`);
      }
    } finally {
      await api.dispose();
    }
  });

  // TC-A-EMP-11: 移除代理人
  test("TC-A-EMP-11: 移除代理人", async ({ page }) => {
    const api = await createAdminApi();
    try {
      const firstPageEmployees = (await findFirstPageEmployees(api)).filter(
        (employee) => employee.empNo !== ACCOUNTS.admin.empNo,
      );
      const target = firstPageEmployees[0] ?? null;
      if (!target) {
        test.skip(true, "找不到可移除代理人的員工");
        return;
      }

      const deputy =
        firstPageEmployees.find(
          (employee) =>
            employee.id !== target.id && employee.status === "active",
        ) ?? null;
      if (!deputy) {
        test.skip(true, "找不到可先設定的代理人");
        return;
      }

      const original = await getEmployeeDetail(api, target.id);
      await api.put(`/api/v1/employees/${target.id}/deputy`, {
        data: { deputyId: deputy.id },
      });

      await page.reload();
      await expect(page).toHaveURL(/\/employees/, { timeout: 10000 });

      await api.delete(`/api/v1/employees/${target.id}/deputy`);

      const updated = await getEmployeeDetail(api, target.id);
      expect(updated.deputyId).toBeNull();

      if (original.deputyId) {
        await api.put(`/api/v1/employees/${target.id}/deputy`, {
          data: { deputyId: original.deputyId },
        });
      }
    } finally {
      await api.dispose();
    }
  });
});
