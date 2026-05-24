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

/**
 * TC-A-DEPT-01 ~ TC-A-DEPT-06
 * 部門管理 (/departments) — ADMIN001 操作
 */

test.describe("七、部門管理", () => {
  test.beforeEach(async ({ page }) => {
    await logout(page);
    await login(page, ACCOUNTS.admin);
    await expect(page).toHaveURL(/\/approvals/, { timeout: 10000 });
    await page.getByRole("menuitem", { name: "部門管理" }).click();
    await expect(page).toHaveURL(/\/departments/, { timeout: 5000 });
  });

  // TC-A-DEPT-01: 查看部門列表
  test("TC-A-DEPT-01: 查看部門列表", async ({ page }) => {
    await expect(
      page.locator(".ant-table-tbody .ant-table-row").first(),
    ).toBeVisible({ timeout: 8000 });
    const rows = page.locator(".ant-table-tbody .ant-table-row");
    const count = await rows.count();
    expect(count).toBeGreaterThan(0);
  });

  // TC-A-DEPT-02: 新增部門
  test("TC-A-DEPT-02: 新增部門「測試行銷部」", async ({ page }) => {
    // 點新增按鈕
    await page.getByRole("button", { name: /新增/ }).click();
    await page.getByLabel("部門名稱").fill("測試行銷部");
    await page.locator(".ant-modal-footer button.ant-btn-primary").click();
    await expect(page.getByText("測試行銷部")).toBeVisible({ timeout: 8000 });
  });

  // TC-A-DEPT-03: 編輯部門名稱
  test("TC-A-DEPT-03: 編輯部門名稱", async ({ page }) => {
    // 找到「測試行銷部」的編輯按鈕
    const row = page.locator(".ant-table-tbody .ant-table-row", {
      hasText: "測試行銷部",
    });
    await row.getByRole("button", { name: /編輯/ }).click();
    await page.getByLabel("部門名稱").fill("測試行銷企劃部");
    await page.locator(".ant-modal-footer button.ant-btn-primary").click();
    await expect(page.getByText("測試行銷企劃部")).toBeVisible({
      timeout: 8000,
    });
  });

  // TC-A-DEPT-04: 設定部門主管
  test("TC-A-DEPT-04: 設定部門主管", async ({ page }) => {
    const api = await createAdminApi();
    let departmentId = "";
    let originalManagerId: string | null = null;

    try {
      const departmentsRes = await api.get("/api/v1/departments");
      const departments = (await getJsonData(departmentsRes)) as Array<{
        id: string;
        name: string;
        managerId: string | null;
      }>;
      const employeesRes = await api.get(
        "/api/v1/employees?limit=100&status=active",
      );
      const employeesData = await getJsonData(employeesRes);
      const employees = (employeesData.items ?? employeesData) as Array<{
        id: string;
        name: string;
        empNo: string;
        departmentId?: string | null;
      }>;

      const targetDepartment = departments.find((department) => {
        const peopleInDepartment = employees.filter(
          (employee) => employee.departmentId === department.id,
        );
        return peopleInDepartment.length > 1;
      });
      if (!targetDepartment) {
        test.skip(true, "找不到可設定主管的部門");
        return;
      }

      departmentId = targetDepartment.id;
      originalManagerId = targetDepartment.managerId ?? null;

      const candidate =
        employees.find(
          (employee) =>
            employee.departmentId === departmentId &&
            employee.empNo === "ADMIN001",
        ) ??
        employees.find(
          (employee) =>
            employee.departmentId === departmentId &&
            employee.id !== originalManagerId,
        ) ??
        employees.find((employee) => employee.empNo === "ADMIN001");

      if (!candidate) {
        test.skip(true, "找不到可設定的主管員工");
        return;
      }

      const row = page.locator(".ant-table-tbody .ant-table-row", {
        hasText: targetDepartment.name,
      });
      await row.getByRole("button", { name: /編輯/ }).click();
      await expect(page.locator(".ant-modal")).toBeVisible({ timeout: 5000 });

      const managerSelect = page
        .locator(".ant-modal .ant-form-item")
        .filter({ hasText: "部門主管" })
        .locator(".ant-select")
        .first();
      await managerSelect.click();
      await page
        .locator(".ant-select-item-option-content", { hasText: candidate.name })
        .click();
      await page.locator(".ant-modal-footer button.ant-btn-primary").click();

      await expect(page.locator(".ant-modal")).not.toBeVisible({
        timeout: 8000,
      });
      await expect(
        page
          .locator(".ant-table-tbody .ant-table-row", {
            hasText: targetDepartment.name,
          })
          .getByText(candidate.name),
      ).toBeVisible({ timeout: 8000 });
    } finally {
      if (departmentId) {
        await api
          .patch(`/api/v1/departments/${departmentId}`, {
            data: { managerId: originalManagerId },
          })
          .catch(() => {});
      }
      await api.dispose();
    }
  });

  // TC-A-DEPT-05: 刪除部門（有員工）
  test("TC-A-DEPT-05: 刪除有員工的部門應失敗", async ({ page }) => {
    const api = await createAdminApi();

    try {
      const departmentsRes = await api.get("/api/v1/departments");
      const departments = (await getJsonData(departmentsRes)) as Array<{
        id: string;
        name: string;
      }>;

      const employeesRes = await api.get(
        "/api/v1/employees?limit=100&status=active",
      );
      const employeesData = await getJsonData(employeesRes);
      const employees = (employeesData.items ?? employeesData) as Array<{
        departmentId?: string | null;
      }>;
      const countsByDepartment = new Map<string, number>();
      for (const employee of employees) {
        if (employee.departmentId) {
          countsByDepartment.set(
            employee.departmentId,
            (countsByDepartment.get(employee.departmentId) ?? 0) + 1,
          );
        }
      }

      const targetDepartment = departments.find(
        (department) => (countsByDepartment.get(department.id) ?? 0) > 0,
      );
      if (!targetDepartment) {
        test.skip(true, "找不到有員工的部門");
        return;
      }

      const row = page.locator(".ant-table-tbody .ant-table-row", {
        hasText: targetDepartment.name,
      });
      await row.locator("button").filter({ hasText: "刪除" }).click();
      await page
        .locator(".ant-modal-confirm-btns button.ant-btn-dangerous")
        .click();
      await expect(
        page.locator(".ant-message-custom-content.ant-message-error"),
      ).toContainText(/有 \d+ 位員工在此部門，無法刪除/, { timeout: 8000 });
    } finally {
      await api.dispose();
    }
  });

  // TC-A-DEPT-06: 刪除空部門（測試行銷企劃部 無員工）
  test("TC-A-DEPT-06: 刪除無員工的部門", async ({ page }) => {
    const row = page.locator(".ant-table-tbody .ant-table-row", {
      hasText: "測試行銷企劃部",
    });
    await row.getByRole("button", { name: /刪除/ }).click();
    // Modal.confirm dialog — footer:null, buttons in .ant-modal-confirm-btns
    await page
      .locator(".ant-modal-confirm-btns button.ant-btn-dangerous")
      .click();
    await expect(
      page.locator(".ant-table-cell").filter({ hasText: "測試行銷企劃部" }),
    ).not.toBeVisible({ timeout: 8000 });
  });
});
