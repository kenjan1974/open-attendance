import { expect, test } from "@playwright/test";
import { ACCOUNTS, loginWithPassword } from "./fixtures/auth";

function formatCalendarAriaLabel(date: Date) {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

test.describe("APP Web Attendance & Report", () => {
  test.beforeEach(async ({ page }) => {
    await loginWithPassword(page, ACCOUNTS.emp);
  });

  test("TC-APP-WEB-CAL-01: 查看當月月曆", async ({ page }) => {
    const now = new Date();
    const summaryTitle = `${now.getFullYear()} 年 ${now.getMonth() + 1} 月出勤統計`;

    await page.getByRole("button", { name: /出勤紀錄 Tab 3 of 5/ }).click();

    await expect(page.getByRole("heading", { name: "出勤紀錄" })).toBeVisible();

    const hasNoData = await page.getByText("本月暫無出勤資料").count();
    if (hasNoData) {
      await expect(page.getByText("本月暫無出勤資料")).toBeVisible();
    } else {
      await expect(page.getByText(summaryTitle)).toBeVisible();
      await expect(page.getByText("點擊日期查看詳細資訊")).toBeVisible();
    }
  });

  test("TC-APP-WEB-CAL-02: 點選日期查看詳情", async ({ page }) => {
    const todayLabel = formatCalendarAriaLabel(new Date());

    await page.getByRole("button", { name: /出勤紀錄 Tab 3 of 5/ }).click();
    await expect(page.getByRole("heading", { name: "出勤紀錄" })).toBeVisible();
    await expect(
      page
        .getByText("點擊日期查看詳細資訊")
        .or(page.getByText("本月暫無出勤資料"))
        .first(),
    ).toBeVisible({ timeout: 15000 });

    await page.getByRole("button", { name: todayLabel }).click();

    const hasNoRecord = await page.getByText("本日無打卡紀錄").count();
    if (hasNoRecord) {
      await expect(page.getByText("本日無打卡紀錄")).toBeVisible();
    } else {
      await expect(page.getByText("上班時間")).toBeVisible();
      await expect(page.getByText("下班時間")).toBeVisible();
    }
  });

  test("TC-APP-WEB-RPT-01: 查看月報表", async ({ page }) => {
    await page.getByRole("button", { name: /個人 Tab 5 of 5/ }).click();
    await expect(
      page.getByRole("group", { name: /員工編號：EMP001/ }),
    ).toBeVisible();

    await page.getByText("月出勤報表").click();

    await expect(
      page.getByRole("heading", { name: "月出勤報表" }),
    ).toBeVisible();

    const hasNoData = await page.getByText("本月暫無出勤資料").count();
    if (hasNoData) {
      await expect(page.getByText("本月暫無出勤資料")).toBeVisible();
    } else {
      await expect(page.getByText("出勤概覽")).toBeVisible();
      await expect(page.getByText("每日出勤明細")).toBeVisible();
    }
  });

  test("TC-APP-WEB-CAL-03: 翻月瀏覽", async ({ page }) => {
    await page.getByRole("button", { name: /出勤紀錄 Tab 3 of 5/ }).click();
    await expect(page.getByRole("heading", { name: "出勤紀錄" })).toBeVisible();

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    // 切到上個月
    await page.getByRole("button", { name: "上個月" }).click();

    const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
    const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear;
    await expect(
      page.getByText(`${prevYear} 年 ${prevMonth} 月`, { exact: true }),
    ).toBeVisible();

    // 切回本月
    await page.getByRole("button", { name: "下個月" }).click();
    await expect(
      page.getByText(`${currentYear} 年 ${currentMonth} 月`, { exact: true }),
    ).toBeVisible();
  });

  test("TC-APP-WEB-RPT-02: 月報表切換月份", async ({ page }) => {
    await page.getByRole("button", { name: /個人 Tab 5 of 5/ }).click();
    await page.getByText("月出勤報表").click();
    await expect(
      page.getByRole("heading", { name: "月出勤報表" }),
    ).toBeVisible();

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    await expect(
      page.getByText(`${currentYear} 年 ${currentMonth} 月`),
    ).toBeVisible();

    // 切到上個月
    await page.getByRole("button", { name: "上個月" }).click();

    const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
    const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear;
    await expect(
      page.getByText(`${prevYear} 年 ${prevMonth} 月`),
    ).toBeVisible();

    // 切回本月（下個月按鈕，因為我們在上個月）
    await page.getByRole("button", { name: "下個月" }).click();
    await expect(
      page.getByText(`${currentYear} 年 ${currentMonth} 月`),
    ).toBeVisible();
    // 本月時，下個月按鈕應禁用
    await expect(page.getByRole("button", { name: "下個月" })).toBeDisabled();
  });
});
