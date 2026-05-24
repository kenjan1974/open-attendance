import {
  test,
  expect,
  request,
  type APIRequestContext,
} from "@playwright/test";
import dayjs from "dayjs";
import { ACCOUNTS } from "./fixtures/auth";

interface EmployeeItem {
  id: string;
  empNo: string;
  name: string;
  departmentId?: string | null;
  shiftId?: string | null;
  deputyId?: string | null;
  status?: string;
  isTopManager?: boolean;
}

interface LeaveTypeItem {
  id: string;
  name: string;
  code?: string | null;
  isActive: boolean;
}

interface LeaveBalanceItem {
  id: string;
  totalDays: number;
  usedDays: number;
  remainingDays: number;
  leaveType: { id: string; name: string };
}

interface HolidayItem {
  id: string;
  date: string;
  name: string;
  type: "national_holiday" | "company_holiday" | "makeup_workday";
  year: number;
}

interface ApprovalItem {
  id: string;
  employeeName: string;
  summary: string;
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

async function getJsonData<T>(
  response:
    | Awaited<ReturnType<APIRequestContext["get"]>>
    | Awaited<ReturnType<APIRequestContext["post"]>>
    | Awaited<ReturnType<APIRequestContext["put"]>>
    | Awaited<ReturnType<APIRequestContext["patch"]>>,
) {
  const json = await response.json();
  return json.data as T;
}

async function findEmployeeByEmpNo(api: APIRequestContext, empNo: string) {
  const employeeRes = await api.get("/api/v1/employees?limit=100");
  const employeeData = await getJsonData<
    { items?: EmployeeItem[] } | EmployeeItem[]
  >(employeeRes);
  const employees = (
    Array.isArray(employeeData) ? employeeData : (employeeData.items ?? [])
  ) as EmployeeItem[];
  const employee = employees.find((item) => item.empNo === empNo);
  if (!employee) {
    throw new Error(`找不到員工 ${empNo}`);
  }
  return employee;
}

async function findLeaveTypeByName(api: APIRequestContext, name: string) {
  const leaveTypeRes = await api.get("/api/v1/leave-types");
  const leaveTypes = await getJsonData<LeaveTypeItem[]>(leaveTypeRes);
  const leaveType = leaveTypes.find(
    (item) => item.name === name && item.isActive,
  );
  if (!leaveType) {
    throw new Error(`找不到啟用中的假別 ${name}`);
  }
  return leaveType;
}

async function ensureDepartmentManager(
  adminApi: APIRequestContext,
  departmentId: string,
  managerId: string,
) {
  const departmentRes = await adminApi.get(
    `/api/v1/departments/${departmentId}`,
  );
  const department = await getJsonData<{
    id: string;
    managerId?: string | null;
  }>(departmentRes);
  if (department.managerId !== managerId) {
    await adminApi.patch(`/api/v1/departments/${departmentId}`, {
      data: { managerId },
    });
  }
}

async function ensureAnnualLeaveBalance(
  adminApi: APIRequestContext,
  employeeId: string,
  leaveTypeId: string,
  year: number,
) {
  let balanceRes = await adminApi.get(
    `/api/v1/leave-balances?year=${year}&employeeId=${employeeId}`,
  );
  let balances = await getJsonData<LeaveBalanceItem[]>(balanceRes);

  if (!balances.some((item) => item.leaveType.id === leaveTypeId)) {
    const initializeRes = await adminApi.post(
      "/api/v1/leave-balances/initialize",
      {
        data: { year },
      },
    );
    expect(initializeRes.ok()).toBeTruthy();
    balanceRes = await adminApi.get(
      `/api/v1/leave-balances?year=${year}&employeeId=${employeeId}`,
    );
    balances = await getJsonData<LeaveBalanceItem[]>(balanceRes);
  }

  const balance = balances.find((item) => item.leaveType.id === leaveTypeId);
  if (!balance) {
    throw new Error(`找不到 ${year} 年的特休額度資料`);
  }

  return balance;
}

async function upsertHoliday(
  adminApi: APIRequestContext,
  holiday: Omit<HolidayItem, "id">,
) {
  const holidayRes = await adminApi.get(
    `/api/v1/holidays?year=${holiday.year}`,
  );
  const holidays = await getJsonData<HolidayItem[]>(holidayRes);
  const existing = holidays.find(
    (item) => item.date === holiday.date && item.type === holiday.type,
  );

  if (existing) {
    const updateRes = await adminApi.patch(`/api/v1/holidays/${existing.id}`, {
      data: {
        date: holiday.date,
        name: holiday.name,
        type: holiday.type,
      },
    });
    expect(updateRes.ok()).toBeTruthy();
    return existing.id;
  }

  const createRes = await adminApi.post("/api/v1/holidays", {
    data: {
      date: holiday.date,
      name: holiday.name,
      type: holiday.type,
    },
  });
  expect(createRes.ok()).toBeTruthy();
  const created = await getJsonData<HolidayItem>(createRes);
  return created.id;
}

async function ensureShift(adminApi: APIRequestContext, name: string) {
  const shiftsRes = await adminApi.get("/api/v1/shifts");
  const shifts =
    await getJsonData<Array<{ id: string; name: string }>>(shiftsRes);
  const existing = shifts.find((item) => item.name === name);
  if (existing) {
    return existing.id;
  }

  const createRes = await adminApi.post("/api/v1/shifts", {
    data: {
      name,
      shiftType: "fixed",
      startTime: "00:00",
      endTime: "08:00",
      flexMinutes: 0,
      isDefault: false,
    },
  });
  expect(createRes.ok()).toBeTruthy();
  const created = await getJsonData<{ id: string }>(createRes);
  return created.id;
}

test.describe("十四、跨模組整合測試", () => {
  test("TC-A-INT-01: 簽核至假期額度聯動", async () => {
    const adminApi = await createAuthedApi(ACCOUNTS.admin);
    const empApi = await createAuthedApi(ACCOUNTS.emp);

    try {
      const employee = await findEmployeeByEmpNo(adminApi, ACCOUNTS.emp.empNo);
      const annualLeave = await findLeaveTypeByName(empApi, "特休");
      const year = dayjs().year();
      const beforeBalance = await ensureAnnualLeaveBalance(
        adminApi,
        employee.id,
        annualLeave.id,
        year,
      );
      const baselineTotalDays = Number(beforeBalance.usedDays) + 10;

      const updateRes = await adminApi.put(
        `/api/v1/leave-balances/${beforeBalance.id}`,
        {
          data: { totalDays: baselineTotalDays },
        },
      );
      expect(updateRes.ok()).toBeTruthy();

      const startDate = dayjs().add(20, "day").format("YYYY-MM-DD");
      const endDate = dayjs().add(22, "day").format("YYYY-MM-DD");
      const createRes = await empApi.post("/api/v1/leave-requests", {
        data: {
          leaveTypeId: annualLeave.id,
          startDate,
          endDate,
          unit: "day",
          hours: 24,
          reason: `E2E INT-01 annual leave ${startDate}`,
        },
      });
      expect(createRes.ok()).toBeTruthy();

      const created = await getJsonData<{ overallStatus: string }>(createRes);
      expect(created.overallStatus).toBe("approved");

      await expect
        .poll(
          async () => {
            const latestBalance = await ensureAnnualLeaveBalance(
              adminApi,
              employee.id,
              annualLeave.id,
              year,
            );
            return {
              totalDays: Number(latestBalance.totalDays),
              usedDays: Number(latestBalance.usedDays),
              remainingDays: Number(latestBalance.remainingDays),
            };
          },
          { timeout: 10000 },
        )
        .toEqual({
          totalDays: baselineTotalDays,
          usedDays: Number(beforeBalance.usedDays) + 3,
          remainingDays: 7,
        });
    } finally {
      await adminApi.dispose();
      await empApi.dispose();
    }
  });

  test("TC-A-INT-02: 簽核代理人啟用", async () => {
    const adminApi = await createAuthedApi(ACCOUNTS.admin);
    const mgrApi = await createAuthedApi(ACCOUNTS.mgr);
    const empApi = await createAuthedApi(ACCOUNTS.emp);
    const emp2Api = await createAuthedApi(ACCOUNTS.emp2);
    let pendingLeaveId: string | null = null;

    try {
      const manager = await findEmployeeByEmpNo(adminApi, ACCOUNTS.mgr.empNo);
      const deputy = await findEmployeeByEmpNo(adminApi, ACCOUNTS.emp.empNo);
      const applicant = await findEmployeeByEmpNo(
        adminApi,
        ACCOUNTS.emp2.empNo,
      );
      const annualLeave = await findLeaveTypeByName(mgrApi, "特休");
      const personalLeave = await findLeaveTypeByName(emp2Api, "事假");
      const todayData = await getJsonData<{ date: string }>(
        await mgrApi.get("/api/v1/attendance/today"),
      );
      const today = todayData.date;
      const targetDate = dayjs(today).add(5, "day").format("YYYY-MM-DD");

      if (!applicant.departmentId) {
        throw new Error("EMP002 沒有部門，無法建立代理簽核測試前置");
      }

      await ensureDepartmentManager(
        adminApi,
        applicant.departmentId,
        manager.id,
      );

      const deputyRes = await adminApi.put(
        `/api/v1/employees/${manager.id}/deputy`,
        {
          data: { deputyId: deputy.id },
        },
      );
      expect(deputyRes.ok()).toBeTruthy();

      const managerLeaveRes = await mgrApi.post("/api/v1/leave-requests", {
        data: {
          leaveTypeId: annualLeave.id,
          startDate: today,
          endDate: today,
          unit: "day",
          hours: 8,
          reason: `E2E INT-02 manager leave ${today}`,
        },
      });
      expect(managerLeaveRes.ok()).toBeTruthy();
      const managerLeave = await getJsonData<{ overallStatus: string }>(
        managerLeaveRes,
      );
      expect(managerLeave.overallStatus).toBe("approved");

      const requestRes = await emp2Api.post("/api/v1/leave-requests", {
        data: {
          leaveTypeId: personalLeave.id,
          startDate: targetDate,
          endDate: targetDate,
          unit: "day",
          hours: 8,
          reason: `E2E INT-02 deputy approval ${targetDate}`,
        },
      });
      expect(requestRes.ok()).toBeTruthy();
      const createdRequest = await getJsonData<{
        id: string;
        overallStatus: string;
      }>(requestRes);
      pendingLeaveId = createdRequest.id;
      expect(createdRequest.overallStatus).toBe("pending");

      await expect
        .poll(
          async () => {
            const pendingRes = await empApi.get("/api/v1/approvals/pending");
            const pendingItems = await getJsonData<ApprovalItem[]>(pendingRes);
            return pendingItems.some(
              (item) =>
                item.id === pendingLeaveId &&
                item.employeeName === ACCOUNTS.emp2.name,
            );
          },
          { timeout: 10000 },
        )
        .toBeTruthy();
    } finally {
      if (pendingLeaveId) {
        await emp2Api
          .put(`/api/v1/leave-requests/${pendingLeaveId}/cancel`)
          .catch(() => null);
      }
      await adminApi.dispose();
      await mgrApi.dispose();
      await empApi.dispose();
      await emp2Api.dispose();
    }
  });

  test("TC-A-INT-03: 補班日出勤判定", async () => {
    const adminApi = await createAuthedApi(ACCOUNTS.admin);
    let tempApi: APIRequestContext | null = null;
    const createdHolidayIds: string[] = [];

    try {
      const baseEmployee = await findEmployeeByEmpNo(
        adminApi,
        ACCOUNTS.emp.empNo,
      );
      if (!baseEmployee.departmentId) {
        throw new Error("EMP001 沒有部門，無法建立補班日測試員工");
      }

      const shiftId = await ensureShift(adminApi, "INT-03 凌晨班");
      const uniqueSuffix = `${Date.now()}`.slice(-8);
      const empNo = `INT${uniqueSuffix}`;
      const password = "Test@1234";

      const createEmployeeRes = await adminApi.post("/api/v1/employees", {
        data: {
          empNo,
          name: `整合測試${uniqueSuffix}`,
          email: `${empNo.toLowerCase()}@test.local`,
          departmentId: baseEmployee.departmentId,
          position: "整合測試員工",
          hireDate: "2026-01-01",
          shiftId,
          role: 2,
          password,
        },
      });
      expect(createEmployeeRes.ok()).toBeTruthy();

      tempApi = await createAuthedApi({ empNo, password });
      const todayInfo = await getJsonData<{ date: string }>(
        await tempApi.get("/api/v1/attendance/today"),
      );
      const today = todayInfo.date;
      const year = Number(today.slice(0, 4));

      createdHolidayIds.push(
        await upsertHoliday(adminApi, {
          date: today,
          name: `INT-03 公司假日 ${today}`,
          type: "company_holiday",
          year,
        }),
      );
      createdHolidayIds.push(
        await upsertHoliday(adminApi, {
          date: today,
          name: `INT-03 補班日 ${today}`,
          type: "makeup_workday",
          year,
        }),
      );

      const clockInRes = await tempApi.post("/api/v1/attendance/clock-in", {
        data: {
          method: "remote",
          isRemote: true,
        },
      });
      expect(clockInRes.ok()).toBeTruthy();

      const todayAttendance = await getJsonData<{
        clockIn: string | null;
        status: string;
      }>(await tempApi.get("/api/v1/attendance/today"));
      expect(todayAttendance.clockIn).not.toBeNull();
      expect(todayAttendance.status).toBe("late");

      const overtimeRes = await tempApi.get(
        `/api/v1/overtime-requests?startDate=${today}&endDate=${today}&limit=20`,
      );
      const overtimeItems =
        await getJsonData<Array<{ date: string }>>(overtimeRes);
      expect(overtimeItems.some((item) => item.date === today)).toBeFalsy();
    } finally {
      for (const holidayId of createdHolidayIds) {
        await adminApi
          .delete(`/api/v1/holidays/${holidayId}`)
          .catch(() => null);
      }
      await tempApi?.dispose();
      await adminApi.dispose();
    }
  });
});
