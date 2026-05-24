import {
  test,
  expect,
  request,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import dayjs from "dayjs";
import { login, logout, ACCOUNTS } from "./fixtures/auth";

type RequestKind = "leave" | "overtime" | "makeup";

interface ManagedRequest {
  id: string;
  type: RequestKind;
  summary: string;
  historySummary: string;
  owner: "emp" | "emp2";
}

interface MakeupSlot {
  date: string;
  type: "clock_in" | "clock_out";
  time: string;
}

async function createAuthedApi(account: {
  empNo: string;
  password: string;
}): Promise<APIRequestContext> {
  const authApi = await request.newContext({
    baseURL: "http://localhost:3000",
  });
  const loginRes = await authApi.post("/api/v1/auth/login", {
    data: { empNo: account.empNo, password: account.password },
  });
  const loginJson = await loginRes.json();
  const token = loginJson.data?.accessToken as string | undefined;
  await authApi.dispose();

  if (!token) {
    throw new Error(`無法取得 ${account.empNo} 的 access token`);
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

async function ensureApprovalActors() {
  const adminApi = await createAuthedApi(ACCOUNTS.admin);
  try {
    const employeeRes = await adminApi.get("/api/v1/employees?limit=50");
    const employeeData = await getJsonData(employeeRes);
    const employees = (employeeData.items ?? employeeData) as Array<{
      id: string;
      empNo: string;
      departmentId?: string | null;
      isTopManager?: boolean;
    }>;

    const admin = employees.find(
      (employee) => employee.empNo === ACCOUNTS.admin.empNo,
    );
    const boss = employees.find(
      (employee) => employee.empNo === ACCOUNTS.boss.empNo,
    );
    const emp = employees.find(
      (employee) => employee.empNo === ACCOUNTS.emp.empNo,
    );

    if (!admin || !boss || !emp?.departmentId) {
      throw new Error(
        "簽核測試前置資料不足，找不到 ADMIN001 / BOSS001 / EMP001 或其部門",
      );
    }

    if (!boss.isTopManager) {
      await adminApi.patch(`/api/v1/employees/${boss.id}`, {
        data: { isTopManager: true },
      });
    }

    const deptRes = await adminApi.get(
      `/api/v1/departments/${emp.departmentId}`,
    );
    const dept = (await getJsonData(deptRes)) as {
      id: string;
      managerId?: string | null;
    };
    if (dept.managerId !== admin.id) {
      await adminApi.patch(`/api/v1/departments/${dept.id}`, {
        data: { managerId: admin.id },
      });
    }
  } finally {
    await adminApi.dispose();
  }
}

async function getLeaveTypeIdByName(api: APIRequestContext, name: string) {
  const leaveTypeRes = await api.get("/api/v1/leave-types");
  const leaveTypes = (await getJsonData(leaveTypeRes)) as Array<{
    id: string;
    name: string;
    isActive: boolean;
  }>;
  const leaveType = leaveTypes.find(
    (item) => item.name === name && item.isActive,
  );
  if (!leaveType) {
    throw new Error(`找不到啟用中的假別：${name}`);
  }
  return leaveType.id;
}

async function findAvailableMakeupSlots(
  empApi: APIRequestContext,
): Promise<MakeupSlot[]> {
  const todayRes = await empApi.get("/api/v1/attendance/today");
  const todayData = await getJsonData(todayRes);
  const serverToday = dayjs(todayData.date);

  const candidateDates = [1, 2, 3].map((days) =>
    serverToday.subtract(days, "day").format("YYYY-MM-DD"),
  );
  const months = [...new Set(candidateDates.map((date) => date.slice(0, 7)))];
  const attendanceByDate = new Map<
    string,
    { clockIn?: string | null; clockOut?: string | null }
  >();

  for (const monthKey of months) {
    const [year, month] = monthKey.split("-");
    const monthlyRes = await empApi.get(
      `/api/v1/attendance/monthly?year=${year}&month=${Number(month)}`,
    );
    const monthlyData = await getJsonData(monthlyRes);
    const records = (monthlyData.records ?? []) as Array<{
      date: string;
      clockIn?: string | null;
      clockOut?: string | null;
    }>;
    for (const record of records) {
      attendanceByDate.set(record.date, {
        clockIn: record.clockIn,
        clockOut: record.clockOut,
      });
    }
  }

  const makeupRes = await empApi.get(
    `/api/v1/makeup-requests?startDate=${candidateDates[candidateDates.length - 1]}&endDate=${candidateDates[0]}&limit=50`,
  );
  const makeupRequests = (await getJsonData(makeupRes)) as Array<{
    date: string;
    overallStatus: string;
  }>;
  const existingCountByDate = new Map<string, number>();

  for (const item of makeupRequests) {
    if (item.overallStatus === "pending" || item.overallStatus === "approved") {
      existingCountByDate.set(
        item.date,
        (existingCountByDate.get(item.date) ?? 0) + 1,
      );
    }
  }

  const slots: MakeupSlot[] = [];

  for (const date of candidateDates) {
    if ((existingCountByDate.get(date) ?? 0) >= 2) continue;

    const attendance = attendanceByDate.get(date);
    if (!attendance?.clockIn) {
      slots.push({ date, type: "clock_in", time: "09:05" });
    }
    if (!attendance?.clockOut) {
      slots.push({ date, type: "clock_out", time: "18:05" });
    }
  }

  if (slots.length === 0) {
    throw new Error("找不到可建立補卡申請的日期");
  }

  return slots;
}

async function createPendingLeaveRequest(
  empApi: APIRequestContext,
  dayOffset: number,
): Promise<ManagedRequest> {
  const leaveTypeId = await getLeaveTypeIdByName(empApi, "事假");
  const date = dayjs().add(dayOffset, "day").format("YYYY-MM-DD");
  const createRes = await empApi.post("/api/v1/leave-requests", {
    data: {
      leaveTypeId,
      startDate: date,
      endDate: date,
      unit: "day",
      hours: 8,
      reason: `E2E APPR leave ${date}`,
    },
  });
  const created = await getJsonData(createRes);
  return {
    id: created.id,
    type: "leave",
    summary: `事假 ${date}~${date}`,
    historySummary: `事假 ${date}~${date}`,
    owner: "emp",
  };
}

async function createPendingOvertimeRequest(
  empApi: APIRequestContext,
  dayOffset: number,
): Promise<ManagedRequest> {
  const date = dayjs().add(dayOffset, "day").format("YYYY-MM-DD");
  const minute = String((dayjs().second() % 12) * 5).padStart(2, "0");
  const startTime = `09:${minute}`;
  const endTime = `17:${minute}`;
  const createRes = await empApi.post("/api/v1/overtime-requests", {
    data: {
      date,
      startTime,
      endTime,
      hours: 8,
      overtimeType: "weekend",
      reason: `E2E APPR overtime ${date}`,
    },
  });
  const created = await getJsonData(createRes);
  return {
    id: created.id,
    type: "overtime",
    summary: `weekend 加班 ${date} ${startTime}:00~${endTime}:00`,
    historySummary: `weekend 加班 ${date}`,
    owner: "emp",
  };
}

async function createPendingMakeupRequest(
  empApi: APIRequestContext,
  owner: "emp" | "emp2",
): Promise<ManagedRequest> {
  const slots = await findAvailableMakeupSlots(empApi);
  let lastError = "";

  for (const slot of slots) {
    const createRes = await empApi.post("/api/v1/makeup-requests", {
      data: {
        date: slot.date,
        makeupTime: slot.time,
        type: slot.type,
        reason: `E2E APPR makeup ${slot.type} ${slot.date} ${slot.time}`,
      },
    });

    if (createRes.ok()) {
      const created = await getJsonData(createRes);
      return {
        id: created.id,
        type: "makeup",
        summary: `補${slot.type === "clock_in" ? "上班" : "下班"}卡 ${slot.date} ${slot.time}`,
        historySummary: `補${slot.type === "clock_in" ? "上班" : "下班"}卡 ${slot.date}`,
        owner,
      };
    }

    lastError = await createRes.text().catch(() => "補卡申請失敗");
  }

  throw new Error(`補卡申請建立失敗: ${lastError}`);
}

async function getRequestDetail(api: APIRequestContext, item: ManagedRequest) {
  const pathMap: Record<RequestKind, string> = {
    leave: "leave-requests",
    overtime: "overtime-requests",
    makeup: "makeup-requests",
  };
  const res = await api.get(`/api/v1/${pathMap[item.type]}/${item.id}`);
  return getJsonData(res);
}

async function cleanupPendingRequests(
  apiMap: Record<"emp" | "emp2", APIRequestContext>,
  items: ManagedRequest[],
) {
  const pathMap: Record<RequestKind, string> = {
    leave: "leave-requests",
    overtime: "overtime-requests",
    makeup: "makeup-requests",
  };

  for (const item of items) {
    const ownerApi = apiMap[item.owner];
    const detail = await getRequestDetail(ownerApi, item);
    if (detail.overallStatus === "pending") {
      await ownerApi.put(`/api/v1/${pathMap[item.type]}/${item.id}/cancel`);
    }
  }
}

async function openApprovalCenter(page: Page) {
  await logout(page);
  await login(page, ACCOUNTS.admin);
  await expect(page).toHaveURL(/\/approvals/, { timeout: 10000 });
  await expect(
    page.locator(".ant-card-head-title").filter({ hasText: "簽核中心" }),
  ).toBeVisible({ timeout: 8000 });
}

async function switchToHistoryTab(page: Page) {
  await page.locator(".ant-tabs-tab").filter({ hasText: "已簽核" }).click();
  await page.waitForTimeout(400);
}

test.describe("二、簽核中心", () => {
  test.beforeAll(async () => {
    await ensureApprovalActors();
  });

  test("TC-A-APPR-01: 查看待簽核列表", async ({ page }) => {
    const empApi = await createAuthedApi(ACCOUNTS.emp);
    const emp2Api = await createAuthedApi(ACCOUNTS.emp2);
    const createdItems: ManagedRequest[] = [];

    try {
      createdItems.push(await createPendingLeaveRequest(empApi, 9));
      createdItems.push(await createPendingOvertimeRequest(empApi, 10));
      try {
        createdItems.push(await createPendingMakeupRequest(empApi, "emp"));
      } catch {
        createdItems.push(await createPendingMakeupRequest(emp2Api, "emp2"));
      }

      await openApprovalCenter(page);

      for (const item of createdItems) {
        await expect(
          page
            .locator(".ant-table-tbody .ant-table-row")
            .filter({ hasText: item.summary })
            .first(),
        ).toBeVisible({ timeout: 8000 });
      }
      await expect(
        page
          .locator(".ant-table-tbody .ant-table-row")
          .filter({ hasText: "王小明" })
          .first(),
      ).toBeVisible();
    } finally {
      await cleanupPendingRequests(
        { emp: empApi, emp2: emp2Api },
        createdItems,
      );
      await empApi.dispose();
      await emp2Api.dispose();
    }
  });

  test("TC-A-APPR-02: 核准請假單", async ({ page }) => {
    const empApi = await createAuthedApi(ACCOUNTS.emp);
    const adminApi = await createAuthedApi(ACCOUNTS.admin);
    let leaveRequest: ManagedRequest | null = null;

    try {
      leaveRequest = await createPendingLeaveRequest(empApi, 11);
      await openApprovalCenter(page);

      const row = page
        .locator(".ant-table-tbody .ant-table-row")
        .filter({ hasText: leaveRequest.summary })
        .first();
      await expect(row).toBeVisible({ timeout: 8000 });
      await row.getByRole("button", { name: "核准" }).click();

      await page.locator(".ant-modal textarea").fill("准，注意交接");
      await page.getByRole("button", { name: "確認核准" }).click();
      await expect(
        page
          .locator(".ant-table-tbody .ant-table-row")
          .filter({ hasText: leaveRequest.summary }),
      ).toHaveCount(0, { timeout: 8000 });

      await switchToHistoryTab(page);
      await expect(
        page
          .locator(".ant-table-tbody .ant-table-row")
          .filter({ hasText: leaveRequest.summary })
          .first(),
      ).toBeVisible({ timeout: 8000 });

      const detail = await getRequestDetail(adminApi, leaveRequest);
      expect(detail.overallStatus).toBe("approved");
      expect(detail.step1Status).toBe("approved");
      expect(detail.step1Note).toBe("准，注意交接");
    } finally {
      if (leaveRequest) {
        await cleanupPendingRequests({ emp: empApi, emp2: empApi }, [
          leaveRequest,
        ]);
      }
      await empApi.dispose();
      await adminApi.dispose();
    }
  });

  test("TC-A-APPR-03: 駁回加班單", async ({ page }) => {
    const empApi = await createAuthedApi(ACCOUNTS.emp);
    const adminApi = await createAuthedApi(ACCOUNTS.admin);
    let overtimeRequest: ManagedRequest | null = null;

    try {
      overtimeRequest = await createPendingOvertimeRequest(empApi, 12);
      await openApprovalCenter(page);

      const row = page
        .locator(".ant-table-tbody .ant-table-row")
        .filter({ hasText: overtimeRequest.summary })
        .first();
      await expect(row).toBeVisible({ timeout: 8000 });
      await row.getByRole("button", { name: "駁回" }).click();

      await page.locator(".ant-modal textarea").fill("當天不需加班");
      await page.getByRole("button", { name: "確認駁回" }).click();
      await expect(
        page
          .locator(".ant-table-tbody .ant-table-row")
          .filter({ hasText: overtimeRequest.summary }),
      ).toHaveCount(0, { timeout: 8000 });

      await switchToHistoryTab(page);
      await expect(
        page
          .locator(".ant-table-tbody .ant-table-row")
          .filter({ hasText: overtimeRequest.historySummary })
          .first(),
      ).toBeVisible({ timeout: 8000 });

      const detail = await getRequestDetail(adminApi, overtimeRequest);
      expect(detail.overallStatus).toBe("rejected");
      expect(detail.step1Status).toBe("rejected");
      expect(detail.step1Note).toBe("當天不需加班");
    } finally {
      if (overtimeRequest) {
        await cleanupPendingRequests({ emp: empApi, emp2: empApi }, [
          overtimeRequest,
        ]);
      }
      await empApi.dispose();
      await adminApi.dispose();
    }
  });

  test("TC-A-APPR-04: 已簽核歷史查詢", async ({ page }) => {
    const empApi = await createAuthedApi(ACCOUNTS.emp);
    const adminApi = await createAuthedApi(ACCOUNTS.admin);
    const createdItems: ManagedRequest[] = [];

    try {
      const leaveRequest = await createPendingLeaveRequest(empApi, 13);
      const overtimeRequest = await createPendingOvertimeRequest(empApi, 14);
      createdItems.push(leaveRequest, overtimeRequest);

      await adminApi.post(`/api/v1/leave-requests/${leaveRequest.id}/approve`, {
        data: { note: "歷史核准測試" },
      });
      await adminApi.post(
        `/api/v1/overtime-requests/${overtimeRequest.id}/reject`,
        { data: { note: "歷史駁回測試" } },
      );

      await openApprovalCenter(page);
      await switchToHistoryTab(page);

      await expect(
        page
          .locator(".ant-table-tbody .ant-table-row")
          .filter({ hasText: leaveRequest.historySummary })
          .first(),
      ).toBeVisible({ timeout: 8000 });
      await expect(
        page
          .locator(".ant-table-tbody .ant-table-row")
          .filter({ hasText: overtimeRequest.historySummary })
          .first(),
      ).toBeVisible({ timeout: 8000 });
    } finally {
      await cleanupPendingRequests({ emp: empApi, emp2: empApi }, createdItems);
      await empApi.dispose();
      await adminApi.dispose();
    }
  });
});
