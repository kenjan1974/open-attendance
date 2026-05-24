import { test, expect, request, type Page } from "@playwright/test";
import dayjs from "dayjs";

import { ACCOUNTS, login, logout } from "./fixtures/auth";

type Account = {
  empNo: string;
  password: string;
};

async function getAttendanceContext(account: Account) {
  const api = await request.newContext({ baseURL: "http://localhost:3000" });

  try {
    const loginRes = await api.post("/api/v1/auth/login", {
      data: { empNo: account.empNo, password: account.password },
    });
    expect(loginRes.ok()).toBeTruthy();

    const loginJson = await loginRes.json();
    const token = loginJson.data?.accessToken as string;
    const headers = { Authorization: `Bearer ${token}` };

    const todayRes = await api.get("/api/v1/attendance/today", { headers });
    expect(todayRes.ok()).toBeTruthy();

    const todayJson = await todayRes.json();
    const serverToday = dayjs(todayJson.data?.date);
    const year = serverToday.year();
    const month = serverToday.month() + 1;

    const monthlyRes = await api.get(
      `/api/v1/attendance/monthly?year=${year}&month=${month}`,
      { headers },
    );
    expect(monthlyRes.ok()).toBeTruthy();

    const monthlyJson = await monthlyRes.json();
    const records = (monthlyJson.data?.records ?? []) as Array<{
      date: string;
      clockIn?: string | null;
      clockOut?: string | null;
      status?: string | null;
      isFieldWork?: boolean;
      leaveInfo?: unknown;
      overtimeInfo?: unknown;
      makeupInfo?: unknown;
    }>;

    const targetRecord =
      records.find(
        (record) =>
          Boolean(record.clockIn) ||
          Boolean(record.clockOut) ||
          Boolean(record.isFieldWork) ||
          Boolean(record.leaveInfo) ||
          Boolean(record.overtimeInfo) ||
          Boolean(record.makeupInfo) ||
          (record.status != null && record.status !== "absent"),
      ) ?? records[0];

    return {
      year,
      month,
      recordDate: targetRecord?.date ?? serverToday.format("YYYY-MM-DD"),
    };
  } finally {
    await api.dispose();
  }
}

function getCalendarDateCell(page: Page, date: string) {
  const dayOfMonth = String(dayjs(date).date());
  return page
    .locator(
      `td.ant-picker-cell-in-view:has(.ant-picker-calendar-date-value:text-is("${dayOfMonth}"))`,
    )
    .first();
}

test.describe("十五-6、我的出勤", () => {
  test.beforeEach(async ({ page }) => {
    await logout(page);
    await login(page, ACCOUNTS.emp);
    await expect(page).toHaveURL(/\/my\/leave-requests/, { timeout: 10000 });
  });

  test("TC-A-MY-20: 自助選單可進入我的出勤並切換單日明細", async ({ page }) => {
    const context = await getAttendanceContext(ACCOUNTS.emp);

    await page.getByRole("menuitem", { name: "我的出勤" }).click();
    await expect(page).toHaveURL(/\/my\/attendance/, { timeout: 10000 });
    await expect(page.getByRole("heading", { name: "我的出勤" })).toBeVisible({
      timeout: 8000,
    });

    const targetCell = getCalendarDateCell(page, context.recordDate);
    await expect(targetCell).toBeVisible({ timeout: 8000 });
    await targetCell.click();

    await expect
      .poll(() => new URL(page.url()).searchParams.get("date"))
      .toBe(context.recordDate);
    await expect(page.getByText(context.recordDate).first()).toBeVisible();
    await expect(page.getByText("單日出勤與申請明細")).toBeVisible();
  });

  test("TC-A-MY-21: 出勤頁可切換到月報表", async ({ page }) => {
    const context = await getAttendanceContext(ACCOUNTS.emp);

    await page.goto(
      `/my/attendance?year=${context.year}&month=${context.month}`,
    );
    await expect(page.getByRole("heading", { name: "我的出勤" })).toBeVisible({
      timeout: 8000,
    });

    await page.getByRole("button", { name: "查看月報表" }).click();
    await expect(page).toHaveURL(
      new RegExp(
        `/my/attendance/report\\?year=${context.year}&month=${context.month}`,
      ),
      { timeout: 10000 },
    );
    await expect(page.getByRole("heading", { name: "月出勤報表" })).toBeVisible(
      { timeout: 8000 },
    );
  });

  test("TC-A-MY-22: 個人設定快捷功能可開啟月報表", async ({ page }) => {
    await page.goto("/profile");
    await expect(page.getByRole("heading", { name: "個人設定" })).toBeVisible({
      timeout: 8000,
    });

    await page.getByRole("button", { name: "月出勤報表" }).click();
    await expect(page).toHaveURL(/\/my\/attendance\/report/, {
      timeout: 10000,
    });
    await expect(page.getByRole("heading", { name: "月出勤報表" })).toBeVisible(
      { timeout: 8000 },
    );
  });
});

test.describe("十五-7、免打卡出勤檢視", () => {
  test("TC-A-MY-23: 免打卡身分不顯示月出勤統計", async ({ page }) => {
    await page.route("**/api/v1/auth/me", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            id: "mock-boss",
            empNo: "BOSS001",
            name: "李老闆",
            email: null,
            phone: null,
            role: 99,
            status: "active",
            departmentId: null,
            departmentName: null,
            shiftId: null,
            shiftName: null,
            lineUserId: null,
            lineDisplayName: null,
            hireDate: "2024-01-01",
            noClockRequired: true,
          },
        }),
      });
    });

    await page.route("**/api/v1/attendance/today", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            date: "2026-04-30",
            clockIn: null,
            clockOut: null,
            clockInMethod: null,
            clockOutMethod: null,
            isRemote: false,
            photoUrl: null,
            clockOutPhotoUrl: null,
            status: "not_clocked",
          },
        }),
      });
    });

    await page.route("**/api/v1/attendance/monthly?**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            year: 2026,
            month: 4,
            records: [],
            allLeaves: [],
            allOvertimes: [],
            allMakeups: [],
            summary: {
              attendanceDays: 0,
              lateTimes: 0,
              earlyLeaveTimes: 0,
              leaveHours: 0,
              overtimeHours: 0,
            },
          },
        }),
      });
    });

    await page.goto("/login");
    await page.evaluate(() => {
      localStorage.setItem("access_token", "mock-access-token");
      localStorage.setItem("refresh_token", "mock-refresh-token");
    });

    await page.goto("/my/attendance/report");
    await expect(page.getByRole("heading", { name: "月出勤報表" })).toBeVisible(
      { timeout: 8000 },
    );
    await expect(page.getByText("免打卡身分")).toBeVisible();
    await expect(page.getByText("您目前不納入差勤統計")).toBeVisible();
    await expect(page.getByText("出勤天數")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "我的請假" })).toBeVisible();
  });
});
