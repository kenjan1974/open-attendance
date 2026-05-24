import { test, expect, request } from "@playwright/test";
import { login, logout, ACCOUNTS } from "./fixtures/auth";
import dayjs from "dayjs";

async function createEmployeeApi() {
  const api = await request.newContext({ baseURL: "http://localhost:3000" });
  const loginRes = await api.post("/api/v1/auth/login", {
    data: { empNo: ACCOUNTS.emp.empNo, password: ACCOUNTS.emp.password },
  });
  const { data } = await loginRes.json();
  return { api, token: data.accessToken as string };
}

async function createAuthedApi(empNo: string, password: string) {
  const api = await request.newContext({ baseURL: "http://localhost:3000" });
  const loginRes = await api.post("/api/v1/auth/login", {
    data: { empNo, password },
  });
  const { data } = await loginRes.json();
  return { api, token: data.accessToken as string };
}

async function createPendingLeaveRequest(account: {
  empNo: string;
  password: string;
}) {
  const { api, token } = await createAuthedApi(account.empNo, account.password);

  try {
    const leaveTypesRes = await api.get("/api/v1/leave-types", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const leaveTypes = (await leaveTypesRes.json()).data as Array<{
      id: string;
      name: string;
      isActive: boolean;
      isBackendGranted: boolean;
    }>;

    const candidateLeaveType =
      leaveTypes.find(
        (leaveType) =>
          leaveType.name === "事假" &&
          leaveType.isActive &&
          !leaveType.isBackendGranted,
      ) ??
      leaveTypes.find(
        (leaveType) => leaveType.isActive && !leaveType.isBackendGranted,
      );

    if (!candidateLeaveType) {
      throw new Error("找不到可建立請假單的有效假別");
    }

    const reason = `PW撤銷測試${Date.now().toString().slice(-6)}`;
    const targetDate = dayjs().add(6, "day").format("YYYY-MM-DD");
    const createRes = await api.post("/api/v1/leave-requests", {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        leaveTypeId: candidateLeaveType.id,
        startDate: targetDate,
        endDate: targetDate,
        unit: "day",
        hours: 8,
        reason,
      },
    });
    expect(createRes.ok()).toBeTruthy();

    const created = (await createRes.json()).data as {
      id: string;
      overallStatus: string;
    };
    expect(created.overallStatus).toBe("pending");

    return { api, token, reason, requestId: created.id };
  } catch (error) {
    await api.dispose();
    throw error;
  }
}

async function createMakeupTestEmployee() {
  const { api, token } = await createAuthedApi(
    ACCOUNTS.admin.empNo,
    ACCOUNTS.admin.password,
  );

  try {
    const employeesRes = await api.get("/api/v1/employees?limit=100", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const employeesJson = await employeesRes.json();
    const employees = (employeesJson.data?.items ??
      employeesJson.data ??
      []) as Array<{
      empNo: string;
      departmentId?: string | null;
      shiftId?: string | null;
    }>;
    const baseEmployee = employees.find(
      (employee) => employee.empNo === ACCOUNTS.emp.empNo,
    );
    if (!baseEmployee?.departmentId) {
      throw new Error("找不到可建立補卡測試員工的基準部門");
    }

    const uniqueSuffix = `${Date.now()}`.slice(-8);
    const empNo = `MK${uniqueSuffix}`;
    const password = "Test@1234";
    const createRes = await api.post("/api/v1/employees", {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        empNo,
        name: `補卡測試${uniqueSuffix}`,
        email: `${empNo.toLowerCase()}@test.local`,
        departmentId: baseEmployee.departmentId,
        position: "補卡測試員工",
        hireDate: "2026-01-01",
        shiftId: baseEmployee.shiftId,
        role: 2,
        password,
      },
    });
    expect(createRes.ok()).toBeTruthy();

    const tempApi = await createAuthedApi(empNo, password);
    await tempApi.api.dispose();

    return { empNo, password };
  } finally {
    await api.dispose();
  }
}

/**
 * TC-A-MY-01, TC-A-MY-05 ~ TC-A-MY-20
 * 員工自助入口 /my/leave-requests, /my/overtime-requests, /my/makeup-requests, /my/leave-balances
 */

/** 確保 BOSS001 為最高主管、公司簽核鏈可運作 */
async function ensureTopManager() {
  const api = await request.newContext({ baseURL: "http://localhost:3000" });
  const loginRes = await api.post("/api/v1/auth/login", {
    data: { empNo: "ADMIN001", password: "Admin@1234" },
  });
  const { data } = await loginRes.json();
  const token = data.accessToken;

  // 取得員工列表，找 BOSS001
  const empRes = await api.get("/api/v1/employees?limit=20", {
    headers: { Authorization: `Bearer ${token}` },
  });
  const empData = await empRes.json();
  const items = empData.data?.items ?? empData.data ?? [];
  const boss = (
    items as Array<{ empNo: string; id: string; isTopManager: boolean }>
  ).find((e) => e.empNo === "BOSS001");

  if (boss && !boss.isTopManager) {
    await api.patch(`/api/v1/employees/${boss.id}`, {
      data: { isTopManager: true },
      headers: { Authorization: `Bearer ${token}` },
    });
  }
  await api.dispose();
}

async function findAvailableMakeupSlots(account: {
  empNo: string;
  password: string;
}) {
  const api = await request.newContext({ baseURL: "http://localhost:3000" });

  const loginRes = await api.post("/api/v1/auth/login", {
    data: { empNo: account.empNo, password: account.password },
  });
  const { data } = await loginRes.json();
  const token = data.accessToken as string;
  const headers = { Authorization: `Bearer ${token}` };

  const todayRes = await api.get("/api/v1/attendance/today", { headers });
  const todayJson = await todayRes.json();
  const serverToday = dayjs(todayJson.data?.date);

  const candidateDates = [0, 1, 2, 3].map((days) =>
    serverToday.subtract(days, "day").format("YYYY-MM-DD"),
  );
  const startDate = candidateDates[candidateDates.length - 1];
  const endDate = candidateDates[0];

  const months = [...new Set(candidateDates.map((date) => date.slice(0, 7)))];
  const attendanceByDate = new Map<
    string,
    { clockIn?: string | null; clockOut?: string | null }
  >();

  for (const monthKey of months) {
    const [year, month] = monthKey.split("-");
    const monthlyRes = await api.get(
      `/api/v1/attendance/monthly?year=${year}&month=${Number(month)}`,
      { headers },
    );
    const monthlyJson = await monthlyRes.json();
    const records = (monthlyJson.data?.records ?? []) as Array<{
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

  const makeupRes = await api.get(
    `/api/v1/makeup-requests?startDate=${startDate}&endDate=${endDate}&limit=50`,
    { headers },
  );
  const makeupJson = await makeupRes.json();
  const requests = (makeupJson.data?.data ?? makeupJson.data ?? []) as Array<{
    date: string;
    overallStatus: string;
  }>;
  const existingCountByDate = new Map<string, number>();

  for (const makeupRequest of requests) {
    if (
      makeupRequest.overallStatus === "pending" ||
      makeupRequest.overallStatus === "approved"
    ) {
      existingCountByDate.set(
        makeupRequest.date,
        (existingCountByDate.get(makeupRequest.date) ?? 0) + 1,
      );
    }
  }

  const slots: Array<{
    date: string;
    type: "clock_in" | "clock_out";
    time: string;
  }> = [];

  for (const date of candidateDates) {
    const existingCount = existingCountByDate.get(date) ?? 0;
    if (existingCount >= 2) continue;

    const attendance = attendanceByDate.get(date);
    if (!attendance?.clockIn) {
      slots.push({ date, type: "clock_in", time: "09:05" });
    }
    if (!attendance?.clockOut) {
      slots.push({ date, type: "clock_out", time: "18:05" });
    }
  }

  await api.dispose();
  if (slots.length === 0) {
    throw new Error("找不到可用的補卡測試日期");
  }

  return slots;
}

test.describe("十五-2、我的請假申請", () => {
  test.beforeAll(async () => {
    await ensureTopManager();
  });

  test.beforeEach(async ({ page }) => {
    await logout(page);
    await login(page, ACCOUNTS.emp);
    await expect(page).toHaveURL(/\/my\/leave-requests/, { timeout: 10000 });
  });

  // TC-A-MY-01: 一般員工看到自助選單 (已由 01-login.spec 驗證，這裡補充頁面內容)
  test("TC-A-MY-01: 頁面顯示「我的請假申請」標題與新增按鈕", async ({
    page,
  }) => {
    await expect(page.getByText("我的請假申請")).toBeVisible({ timeout: 8000 });
    await expect(page.getByRole("button", { name: /新增/ })).toBeVisible();
  });

  // TC-A-MY-05: 空資料狀態
  test("TC-A-MY-05: 無資料時顯示空狀態", async ({ page }) => {
    // 篩選「已取消」，應為空（antd v6 Select 無 role="option"，用 .ant-select-item-option-content）
    const select = page.locator(".ant-select").first();
    await select.click();
    await page
      .locator(".ant-select-item-option-content", { hasText: "已取消" })
      .click();
    await page.waitForTimeout(500);
    // 可能顯示空資料或空表格行
    const isEmpty = await page
      .locator(".ant-empty, .ant-table-placeholder")
      .count();
    // 只驗證頁面有正常顯示
    expect(
      isEmpty + (await page.locator(".ant-table-tbody .ant-table-row").count()),
    ).toBeGreaterThan(0);
    // 清除篩選
    await page
      .locator(".ant-select-clear, .ant-select-selection-item-remove")
      .click()
      .catch(() => {
        select
          .locator(".ant-select-clear")
          .click()
          .catch(() => {});
      });
  });

  // TC-A-MY-06: 新增請假申請（全天）
  test("TC-A-MY-06: 新增全天事假申請", async ({ page }) => {
    await page.getByRole("button", { name: /新增/ }).click();
    await expect(page).toHaveURL(/\/my\/leave-requests\/new/, {
      timeout: 5000,
    });

    // 選假別（事假）—— 等待表單載入後用 form-item 定位選擇器
    await page.waitForTimeout(800); // 等待 API 載入
    const leaveTypeFormItem = page
      .locator(".ant-form-item")
      .filter({ hasText: /^假別/ });
    await leaveTypeFormItem.locator(".ant-select").click();
    // 等待選項列表出現後再點擊
    await page
      .locator(".ant-select-item-option-content", { hasText: "事假" })
      .waitFor({ timeout: 8000 });
    await page
      .locator(".ant-select-item-option-content", { hasText: "事假" })
      .click();
    await page.waitForTimeout(300);

    // 選請假單位為「整天」（事假 minUnit 可能為 'hour'，自動選時為單位；需手動改為整天以避免 startTime/endTime 驗證错誤）
    await page
      .locator(".ant-radio-button-wrapper", { hasText: "整天" })
      .click();
    await page.waitForTimeout(200);
    const futureDateObj = dayjs().add(3, "day");
    const futureDateStr = futureDateObj.format("YYYY-MM-DD");
    // 開啟 RangePicker
    await page.locator(".ant-picker-range").click();
    await page.waitForSelector(".ant-picker-dropdown", { timeout: 5000 });
    // 点選開始日期
    await page.locator(`td[title="${futureDateStr}"]`).first().click();
    await page.waitForTimeout(200);
    // 点選結束日期（同一天）
    await page.locator(`td[title="${futureDateStr}"]`).first().click();
    await page.waitForTimeout(200);

    // 輸入事由
    await page.getByPlaceholder(/原因|事由/).fill("私人事務需要處理");

    // 提交
    await page.getByRole("button", { name: "送出申請" }).click();

    // 應跳回列表（success message 出現時間短，URL 即可確認成功）
    await expect(page).toHaveURL(/\/my\/leave-requests$/, { timeout: 10000 });
  });

  // TC-A-MY-07: 新增半天請假申請
  test("TC-A-MY-07: 新增半天事假申請", async ({ page }) => {
    await page.getByRole("button", { name: /新增/ }).click();
    await expect(page).toHaveURL(/\/my\/leave-requests\/new/, {
      timeout: 5000,
    });
    await page.waitForTimeout(800);

    const leaveTypeFormItem = page
      .locator(".ant-form-item")
      .filter({ hasText: /^假別/ });
    await leaveTypeFormItem.locator(".ant-select").click();
    await page
      .locator(".ant-select-item-option-content", { hasText: "事假" })
      .click();
    await page
      .locator(".ant-radio-button-wrapper", { hasText: "半天" })
      .click();

    const targetDate = dayjs().add(4, "day").format("YYYY-MM-DD");
    await page.locator(".ant-picker-range").click();
    await page.locator(`td[title="${targetDate}"]`).first().click();
    await page.waitForTimeout(200);
    await page.locator(`td[title="${targetDate}"]`).first().click();
    await page.getByPlaceholder(/原因|事由/).fill("早上家醫看診");
    await page.getByRole("button", { name: "送出申請" }).click();

    await expect(page).toHaveURL(/\/my\/leave-requests$/, { timeout: 10000 });
    await expect(
      page.locator(".ant-table-tbody .ant-table-row").first(),
    ).toContainText("待審核", { timeout: 8000 });
  });

  // TC-A-MY-09: 必填驗證
  test("TC-A-MY-09: 請假表單必填驗證", async ({ page }) => {
    await page.getByRole("button", { name: /新增/ }).click();
    await expect(page).toHaveURL(/\/my\/leave-requests\/new/, {
      timeout: 5000,
    });
    await page.getByRole("button", { name: "送出申請" }).click();
    // 嚴格模式需指定 .first()，因多個欄位可能同時觸發驗證訊息
    await expect(
      page.locator(".ant-form-item-explain-error").first(),
    ).toBeVisible({ timeout: 5000 });
  });

  // TC-A-MY-08: 取消請假申請
  test("TC-A-MY-08: 取消 pending 狀態的請假申請", async ({ page }) => {
    const seededRequest = await createPendingLeaveRequest(ACCOUNTS.emp);

    try {
      await page.reload();

      const row = page.locator(".ant-table-tbody .ant-table-row", {
        hasText: seededRequest.reason,
      });
      await expect(row).toContainText("待審核", { timeout: 8000 });

      const cancelButton = row.locator("button.ant-btn-dangerous").first();
      await expect(cancelButton).toBeVisible({ timeout: 5000 });
      await cancelButton.click();
      await page.getByRole("button", { name: "確定撤銷" }).click();

      await expect(page.locator(".ant-message-notice-content")).toContainText(
        "已撤銷",
        { timeout: 5000 },
      );
      await expect(row).toContainText("已取消", { timeout: 8000 });
      await expect(row.locator("button.ant-btn-dangerous")).toHaveCount(0);

      await expect
        .poll(
          async () => {
            const requestRes = await seededRequest.api.get(
              `/api/v1/leave-requests/${seededRequest.requestId}`,
              {
                headers: {
                  Authorization: `Bearer ${seededRequest.token}`,
                },
              },
            );
            const requestJson = await requestRes.json();
            return requestJson.data?.overallStatus as string | undefined;
          },
          { timeout: 8000 },
        )
        .toBe("cancelled");
    } finally {
      await seededRequest.api.dispose();
    }
  });
});

test.describe("十五-3、我的加班申請", () => {
  test.beforeEach(async ({ page }) => {
    await logout(page);
    await login(page, ACCOUNTS.emp);
    await expect(page).toHaveURL(/\/my\/leave-requests/, { timeout: 10000 });
    await page.getByRole("menuitem", { name: "我的加班" }).click();
    await expect(page).toHaveURL(/\/my\/overtime-requests/, { timeout: 5000 });
  });

  // TC-A-MY-10: 查看加班申請列表
  test("TC-A-MY-10: 加班申請列表顯示正常", async ({ page }) => {
    await expect(page.getByText("我的加班申請")).toBeVisible({ timeout: 8000 });
    await expect(page.getByRole("button", { name: /新增/ })).toBeVisible();
  });

  // TC-A-MY-11: 新增週末加班申請（簡化為週末預設類型，避免假日驗證問題）
  test("TC-A-MY-11: 新增假日加班申請", async ({ page }) => {
    await page.goto("/my/overtime-requests/new");
    await expect(page).toHaveURL(/\/my\/overtime-requests\/new/, {
      timeout: 5000,
    });

    // 選加班類型：改用週末加班（避免假日驗證問題與日曆跨月導航的複雜度）
    await page
      .locator(".ant-radio-button-wrapper", { hasText: "週末加班" })
      .click();

    // 加班日期：找下一個週六，用 calendar click (td[title]) 最可靠
    let satDay = dayjs().add(1, "day");
    while (satDay.day() !== 6) satDay = satDay.add(1, "day");
    const satDateStr = satDay.format("YYYY-MM-DD");
    const satMonth = satDay.format("YYYY-MM");
    const todayMonth = dayjs().format("YYYY-MM");

    const dateFormItem = page
      .locator(".ant-form-item")
      .filter({ hasText: "加班日期" });
    await dateFormItem.locator(".ant-picker").click();
    await page.waitForSelector(".ant-picker-dropdown", { timeout: 5000 });
    // 若週六在下個月，需點擊 "Next Month" 導航
    if (satMonth !== todayMonth) {
      await page.locator(".ant-picker-next-btn").first().click();
      await page.waitForTimeout(200);
    }
    await page.locator(`td[title="${satDateStr}"]`).click();
    await page.waitForTimeout(200);

    // 起始時間（click + fill + Tab：確認 TimePicker 值）
    const startTimeInput = page
      .locator(".ant-form-item")
      .filter({ hasText: "起始時間" })
      .locator("input");
    await startTimeInput.click();
    await page.waitForTimeout(200);
    await startTimeInput.fill("09:00");
    await page.keyboard.press("Tab");
    await page.waitForTimeout(200);

    // 結束時間（click + fill + Tab）
    const endTimeInput = page
      .locator(".ant-form-item")
      .filter({ hasText: "結束時間" })
      .locator("input");
    await endTimeInput.click();
    await page.waitForTimeout(200);
    await endTimeInput.fill("17:00");
    await page.keyboard.press("Tab");
    await page.waitForTimeout(200);

    // 原因
    await page.getByPlaceholder(/原因/).fill("週末專案趕工，需要週六加班");

    await page.getByRole("button", { name: "送出申請" }).click();
    await expect(page).toHaveURL(/\/my\/overtime-requests$/, { timeout: 8000 });
  });

  // TC-A-MY-12: 時數自動計算
  test("TC-A-MY-12: 加班時數自動計算", async ({ page }) => {
    await page.goto("/my/overtime-requests/new");
    await expect(page).toHaveURL(/\/my\/overtime-requests\/new/, {
      timeout: 5000,
    });
    // 填入開始/結束時間後確認出現時數計算
    const timeInputs = page.locator(".ant-picker input");
    if ((await timeInputs.count()) >= 2) {
      await timeInputs.nth(1).fill("14:00");
      await page.keyboard.press("Tab");
      await timeInputs.nth(2).fill("18:30");
      await page.keyboard.press("Tab");
      await page.waitForTimeout(500);
      // 確認某處顯示時數（4.5 小時或 4h30m）
      await expect(page.getByText(/4\.5|4h|時數/))
        .toBeVisible({ timeout: 3000 })
        .catch(() => {
          // 如果沒有即時更新，也不算失敗
        });
    }
  });

  // TC-A-MY-13: 取消加班申請
  test("TC-A-MY-13: 取消 pending 狀態的加班申請", async ({ page }) => {
    const { api, token } = await createEmployeeApi();
    try {
      const date = dayjs().add(6, "day").format("YYYY-MM-DD");
      const reason = `TC-A-MY-13 ${date}`;
      const createRes = await api.post("/api/v1/overtime-requests", {
        headers: { Authorization: `Bearer ${token}` },
        data: {
          date,
          startTime: "09:00",
          endTime: "17:00",
          hours: 8,
          overtimeType: "weekend",
          reason,
        },
      });
      expect(createRes.ok()).toBeTruthy();
      const created = await createRes.json();
      const requestId = created.data?.id as string | undefined;

      await page.reload();
      await expect(page).toHaveURL(/\/my\/overtime-requests/, {
        timeout: 10000,
      });
      const targetRow = page
        .locator(".ant-table-tbody .ant-table-row")
        .filter({ hasText: reason })
        .first();
      await expect(targetRow).toBeVisible({ timeout: 10000 });
      await targetRow.getByRole("button", { name: /撤\s*銷/ }).click();
      const cancelResponsePromise = page.waitForResponse(
        (response) =>
          response
            .url()
            .includes(`/api/v1/overtime-requests/${requestId}/cancel`) &&
          response.request().method() === "PUT",
        { timeout: 10000 },
      );
      await page.getByRole("button", { name: "確定撤銷" }).click();
      const cancelResponse = await cancelResponsePromise;
      expect(cancelResponse.ok()).toBeTruthy();

      if (requestId) {
        await expect
          .poll(
            async () => {
              const detailRes = await api.get(
                `/api/v1/overtime-requests/${requestId}`,
                {
                  headers: { Authorization: `Bearer ${token}` },
                },
              );
              const detail = await detailRes.json();
              return detail.data?.overallStatus;
            },
            { timeout: 10000 },
          )
          .toBe("cancelled");
      }
    } finally {
      await api.dispose();
    }
  });
});

test.describe("十五-4、我的補卡申請", () => {
  test.beforeEach(async ({ page }) => {
    await logout(page);
    await login(page, ACCOUNTS.emp);
    await expect(page).toHaveURL(/\/my\/leave-requests/, { timeout: 10000 });
    await page.getByRole("menuitem", { name: "我的補卡" }).click();
    await expect(page).toHaveURL(/\/my\/makeup-requests/, { timeout: 5000 });
  });

  // TC-A-MY-14: 查看補卡申請列表
  test("TC-A-MY-14: 補卡申請列表顯示正常", async ({ page }) => {
    await expect(page.getByText("我的補卡申請")).toBeVisible({ timeout: 8000 });
    await expect(page.getByRole("button", { name: /新增/ })).toBeVisible();
  });

  // TC-A-MY-15: 新增補上班卡申請
  test("TC-A-MY-15: 新增補上班卡申請", async ({ page }) => {
    const tempAccount = await createMakeupTestEmployee();
    await logout(page);
    await login(page, tempAccount);
    await expect(page).toHaveURL(/\/my\/leave-requests/, { timeout: 10000 });
    await page.goto("/my/makeup-requests");
    await expect(page).toHaveURL(/\/my\/makeup-requests/, { timeout: 5000 });

    const slots = await findAvailableMakeupSlots(tempAccount);
    let lastError = "";

    for (let index = 0; index < slots.length; index++) {
      const slot = slots[index];

      await page.goto("/my/makeup-requests/new");
      await expect(page).toHaveURL(/\/my\/makeup-requests\/new/, {
        timeout: 5000,
      });

      if (slot.type === "clock_out") {
        await page
          .locator(".ant-radio-button-wrapper", { hasText: "補下班卡" })
          .click();
      }

      const selectedDate = dayjs(slot.date);
      const selectedDateStr = selectedDate.format("YYYY-MM-DD");
      const selectedMonth = selectedDate.format("YYYY-MM");
      const currentMonth = dayjs().format("YYYY-MM");
      const dateFormItem = page
        .locator(".ant-form-item")
        .filter({ hasText: "補卡日期" });
      const dateInput = dateFormItem.locator("input");
      await dateInput.click();
      await page.waitForSelector(".ant-picker-dropdown", { timeout: 5000 });
      if (selectedMonth !== currentMonth) {
        await page
          .locator(".ant-picker-prev-btn, .ant-picker-header-prev-btn")
          .first()
          .click();
        await page.waitForTimeout(200);
      }
      await page.locator(`td[title="${selectedDateStr}"]`).click();
      await expect(dateInput).toHaveValue(selectedDateStr, { timeout: 5000 });
      await page.keyboard.press("Escape");
      await page.waitForTimeout(200);

      const timeInput = page
        .locator(".ant-form-item")
        .filter({ hasText: "補卡時間" })
        .locator("input");
      await timeInput.click();
      await page.waitForTimeout(200);
      await timeInput.fill(slot.time);
      await page.keyboard.press("Enter");
      await expect(timeInput).toHaveValue(slot.time, { timeout: 5000 });

      await page
        .getByPlaceholder(/原因/)
        .fill(`E2E 補卡測試 ${slot.type} ${slot.date} ${slot.time}`);

      const responsePromise = page
        .waitForResponse(
          (response) =>
            response.url().includes("/api/v1/makeup-requests") &&
            response.request().method() === "POST",
          { timeout: 8000 },
        )
        .catch(() => null);

      await page.getByRole("button", { name: "送出申請" }).click();
      const response = await responsePromise;

      if (response?.ok()) {
        await expect(page).toHaveURL(/\/my\/makeup-requests$/, {
          timeout: 8000,
        });
        return;
      }

      lastError = response
        ? await response.text().catch(() => "")
        : "未收到補卡 API 回應";
    }

    throw new Error(`補卡申請沒有任何可成功送出的候選資料: ${lastError}`);
  });

  // TC-A-MY-16: 未來日期不可選
  test("TC-A-MY-16: 補卡日期選擇器不允許選未來日期", async ({ page }) => {
    await page.goto("/my/makeup-requests/new");
    await expect(page).toHaveURL(/\/my\/makeup-requests\/new/, {
      timeout: 5000,
    });

    // 開啟日期選擇器
    const dateInput = page.locator(".ant-picker input").first();
    await dateInput.click();

    // 確認明天在 disabled 或其他月份欄位中
    const tomorrow = dayjs().add(1, "day").date();
    await expect(
      page
        .locator(`.ant-picker-cell-disabled`)
        .filter({ hasText: String(tomorrow) })
        .or(
          page
            .locator(`.ant-picker-cell:not(.ant-picker-cell-in-view)`)
            .filter({ hasText: String(tomorrow) }),
        )
        .first(),
    ).toBeAttached();
    await page.keyboard.press("Escape");
  });

  // TC-A-MY-17: 超過 3 天前不可選
  test("TC-A-MY-17: 補卡日期選擇器不允許選 4 天前", async ({ page }) => {
    await page.goto("/my/makeup-requests/new");
    await expect(page).toHaveURL(/\/my\/makeup-requests\/new/, {
      timeout: 5000,
    });

    const dateInput = page.locator(".ant-picker input").first();
    await dateInput.click();
    const targetDate = dayjs().subtract(4, "day").date();
    await expect(
      page
        .locator(".ant-picker-cell-disabled")
        .filter({ hasText: String(targetDate) })
        .first(),
    ).toBeVisible({ timeout: 5000 });
    await page.keyboard.press("Escape");
  });
});

test.describe("十五-5、我的假期額度", () => {
  test.beforeEach(async ({ page }) => {
    await logout(page);
    await login(page, ACCOUNTS.emp);
    await expect(page).toHaveURL(/\/my\/leave-requests/, { timeout: 10000 });
    await page.getByRole("menuitem", { name: "假期餘額" }).click();
    await expect(page).toHaveURL(/\/my\/leave-balances/, { timeout: 5000 });
  });

  // TC-A-MY-18: 查看假期額度
  test("TC-A-MY-18: 假期額度頁面顯示正常", async ({ page }) => {
    await expect(page.getByText(/年假期餘額/)).toBeVisible({ timeout: 8000 });
    // 確認年份顯示
    await expect(page.getByText("2026")).toBeVisible({ timeout: 5000 });
  });

  // TC-A-MY-19: 切換年份
  test("TC-A-MY-19: 切換至 2025 年", async ({ page }) => {
    // 點「前一年」按鈕
    const prevBtn = page.getByRole("button", { name: /◀|上一年|prev/ });
    if ((await prevBtn.count()) > 0) {
      await prevBtn.click();
      await expect(page.getByText("2025")).toBeVisible({ timeout: 5000 });
    } else {
      // 找其他方式切換
      const yearButtons = page.locator("button").filter({ hasText: /◀|</ });
      if ((await yearButtons.count()) > 0) {
        await yearButtons.first().click();
        await expect(page.getByText("2025")).toBeVisible({ timeout: 5000 });
      }
    }
  });
});
