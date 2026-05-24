import { expect, test } from "@playwright/test";
import { ACCOUNTS, loginWithPassword } from "./fixtures/auth";

function formatDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatCalendarAriaLabel(date: Date) {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

test.describe("APP Web Makeup Request Form", () => {
  test.beforeEach(async ({ page }) => {
    await loginWithPassword(page, ACCOUNTS.emp);
  });

  test("TC-APP-WEB-MK-01: 補卡日期限制與 query params 帶入", async ({
    page,
  }) => {
    const invalidDate = new Date();
    invalidDate.setDate(invalidDate.getDate() - 4);
    const invalidDateText = formatDate(invalidDate);

    await page.goto(
      `/#/requests/makeup/new?date=${invalidDateText}&type=clock_out`,
    );

    await expect(page.getByRole("heading", { name: "補卡申請" })).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: new RegExp(`補卡日期（限 3 天內） ${invalidDateText}`),
      }),
    ).toBeVisible();

    await page.getByRole("button", { name: /補卡時間/ }).click();
    await page
      .getByRole("button", { name: "Switch to text input mode" })
      .click();
    await expect(page.getByRole("radio", { name: "PM" })).toBeChecked();
    await page.getByRole("button", { name: "OK" }).click();

    await expect(
      page.getByRole("button", { name: /補卡時間 18:00/ }),
    ).toBeVisible();

    await page.getByRole("button", { name: "送出申請" }).click();

    await expect(
      page.getByText("補卡日期僅限系統日期起往前 3 天內").first(),
    ).toBeVisible();
    await expect(page).toHaveURL(
      new RegExp(
        `#\\/requests\\/makeup\\/new\\?date=${invalidDateText}&type=clock_out$`,
      ),
    );
  });

  test("TC-APP-WEB-MK-02: 補下班卡送出（有效日期）", async ({ page }) => {
    // 昨日在有效 3 天範圍內
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayText = formatDate(yesterday);

    await page.goto(
      `/#/requests/makeup/new?date=${yesterdayText}&type=clock_out`,
    );
    await expect(page.getByRole("heading", { name: "補卡申請" })).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: new RegExp(`補卡日期（限 3 天內） ${yesterdayText}`),
      }),
    ).toBeVisible();

    await page.getByRole("button", { name: /補卡時間/ }).click();
    await page
      .getByRole("button", { name: "Switch to text input mode" })
      .click();
    const hour = page.getByRole("textbox", { name: "Hour" });
    const minute = page.getByRole("textbox", { name: "Minute" });
    await hour.fill("06");
    await minute.fill("00");
    await page.getByRole("radio", { name: "PM" }).check();
    await page.getByRole("button", { name: "OK" }).click();

    await expect(
      page.getByRole("button", { name: /補卡時間 18:00/ }),
    ).toBeVisible();

    await page.getByRole("button", { name: "送出申請" }).click();

    // 成功 or 已有補卡記錄（資料狀態不固定）
    await expect(
      page
        .getByText(/補卡申請已送出/)
        .or(page.getByText(/已超過|重複|已有/))
        .first(),
    ).toBeVisible({ timeout: 8000 });
  });

  test("TC-APP-WEB-MK-05: 從月曆點日期進入快速補卡", async ({ page }) => {
    await page.getByRole("button", { name: /出勤紀錄 Tab 3 of 5/ }).click();
    await expect(page.getByRole("heading", { name: "出勤紀錄" })).toBeVisible();

    // 點擊今天的日期
    const todayLabel = formatCalendarAriaLabel(new Date());
    await expect(
      page
        .getByText("點擊日期查看詳細資訊")
        .or(page.getByText("本月暫無出勤資料"))
        .first(),
    ).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: todayLabel }).click();

    // 若今日缺卡，應出現「申請補卡」按鈕
    const makeupBtn = page.getByRole("button", { name: "申請補卡" });
    const noRecord = page.getByText("本日無打卡紀錄");
    const clockInText = page.getByText("上班時間");

    if (await makeupBtn.count()) {
      await makeupBtn.click();
      await expect(
        page.getByRole("heading", { name: "補卡申請" }),
      ).toBeVisible();
    } else if (await noRecord.count()) {
      // 無補卡入口（可能日期為週末或假日）
      await expect(noRecord).toBeVisible();
    } else {
      // 已有完整打卡紀錄
      await expect(clockInText).toBeVisible();
    }
  });

  test("TC-APP-WEB-MK-06: 查看補卡詳情", async ({ page }) => {
    await page.goto("/#/requests");
    await expect(page.getByRole("heading", { name: "申請單" })).toBeVisible();
    await page.getByRole("tab", { name: "補卡" }).click();

    const emptyState = page.getByText("目前沒有補卡申請紀錄");
    if (await emptyState.count()) {
      await expect(emptyState).toBeVisible();
    } else {
      const firstItem = page
        .getByRole("button")
        .filter({ hasText: /補卡/ })
        .first();
      await firstItem.click();
      await expect(
        page.getByRole("heading", { name: "補卡申請單" }),
      ).toBeVisible();
      await expect(page.getByText("補卡類型")).toBeVisible();
      await expect(page).toHaveURL(/#\/requests\/makeup\//);
    }
  });
});
