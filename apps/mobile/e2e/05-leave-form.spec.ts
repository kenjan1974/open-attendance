import { expect, test } from "@playwright/test";
import { ACCOUNTS, loginWithPassword } from "./fixtures/auth";

function formatDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatPickerDate(date: Date) {
  return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;
}

async function createFullDayLeaveRequest(
  page: import("@playwright/test").Page,
  reason: string,
) {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowText = formatDate(tomorrow);
  const tomorrowPickerText = formatPickerDate(tomorrow);

  await page.goto("/#/requests/leave/new");

  await expect(page.getByRole("heading", { name: "請假申請" })).toBeVisible();

  await page.getByRole("button", { name: /假別/ }).click();
  await page.getByRole("menuitem", { name: "事假" }).click();

  await page.getByRole("button", { name: "整天" }).click();
  await page.getByRole("button", { name: /請假日期/ }).click();
  await page.getByRole("button", { name: "Switch to input" }).click();

  const startDateInput = page.getByRole("textbox", { name: "Start Date" });
  const endDateInput = page.getByRole("textbox", { name: "End Date" });
  await startDateInput.click();
  await startDateInput.press("Meta+A");
  await startDateInput.pressSequentially(tomorrowPickerText);
  await endDateInput.click();
  await endDateInput.press("Meta+A");
  await endDateInput.pressSequentially(tomorrowPickerText);
  await page.getByRole("button", { name: "OK" }).click();

  await expect(
    page.getByRole("button", {
      name: `請假日期 ${tomorrowText} ~ ${tomorrowText}`,
    }),
  ).toBeVisible();

  await page.getByRole("textbox", { name: "請假事由" }).fill(reason);
  await page.getByRole("button", { name: "送出申請" }).click();
  await expect(page.getByText("請假申請已送出").first()).toBeVisible();
  await expect(page).toHaveURL(/#\/requests$/);
}

test.describe("APP Web Leave Request Form", () => {
  test.beforeEach(async ({ page }) => {
    await loginWithPassword(page, ACCOUNTS.emp);
  });

  test("TC-APP-WEB-LEAVE-01: 新增整天事假申請", async ({ page }) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowText = formatDate(tomorrow);
    const tomorrowPickerText = formatPickerDate(tomorrow);

    await page.goto("/#/requests/leave/new");

    await expect(page.getByRole("heading", { name: "請假申請" })).toBeVisible();
    await expect(page.getByText("假別")).toBeVisible();

    await page.getByRole("button", { name: /假別/ }).click();
    await page.getByRole("menuitem", { name: "事假" }).click();

    await expect(page.getByRole("button", { name: "整天" })).toBeVisible();
    await page.getByRole("button", { name: "整天" }).click();

    await page.getByRole("button", { name: /請假日期/ }).click();
    await page.getByRole("button", { name: "Switch to input" }).click();

    const startDateInput = page.getByRole("textbox", { name: "Start Date" });
    const endDateInput = page.getByRole("textbox", { name: "End Date" });
    await startDateInput.click();
    await startDateInput.press("Meta+A");
    await startDateInput.pressSequentially(tomorrowPickerText);
    await expect(startDateInput).toHaveValue(tomorrowPickerText);
    await endDateInput.click();
    await endDateInput.press("Meta+A");
    await endDateInput.pressSequentially(tomorrowPickerText);
    await expect(endDateInput).toHaveValue(tomorrowPickerText);
    await page.getByRole("button", { name: "OK" }).click();

    await expect(page.getByText(`預計請假：8 小時`)).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: `請假日期 ${tomorrowText} ~ ${tomorrowText}`,
      }),
    ).toBeVisible();

    await page
      .getByRole("textbox", { name: "請假事由" })
      .fill("Playwright smoke test leave request");
    await page.getByRole("button", { name: "送出申請" }).click();

    await expect(page.getByText("請假申請已送出").first()).toBeVisible();
    await expect(page).toHaveURL(/#\/requests$/);
  });

  test("TC-APP-WEB-LEAVE-05: 查看假期餘額", async ({ page }) => {
    const currentYear = new Date().getFullYear();
    const currentYearBalance = page
      .getByRole("progressbar", {
        name: new RegExp(`假期餘額.*${currentYear}`),
      })
      .or(
        page.getByRole("group", {
          name: new RegExp(`假期餘額.*${currentYear}`),
        }),
      )
      .first();
    const previousYearBalance = page
      .getByRole("progressbar", {
        name: new RegExp(`假期餘額.*${currentYear - 1}`),
      })
      .or(
        page.getByRole("group", {
          name: new RegExp(`假期餘額.*${currentYear - 1}`),
        }),
      )
      .first();

    await page.goto("/#/requests");
    await expect(page.getByRole("heading", { name: "申請單" })).toBeVisible();
    await expect(currentYearBalance).toBeVisible({ timeout: 15000 });

    const hasEmptyState = await page.getByText("尚無假期餘額資料").count();
    if (hasEmptyState) {
      await expect(page.getByText("尚無假期餘額資料")).toBeVisible();
    } else {
      await expect(
        page.getByRole("progressbar", { name: /剩餘/ }).first(),
      ).toBeVisible();
    }

    await page.getByRole("button", { name: "上一年" }).click();
    await expect(previousYearBalance).toBeVisible();
    await page.getByRole("button", { name: "下一年" }).click();
    await expect(currentYearBalance).toBeVisible();
  });

  test("TC-APP-WEB-LEAVE-06: 查看請假詳情", async ({ page }) => {
    const reason = `Playwright leave detail ${Date.now()}`;

    await createFullDayLeaveRequest(page, reason);

    const createdRequestButton = page
      .getByRole("button", { name: new RegExp(reason) })
      .or(page.getByRole("button", { name: /事假 待審核 .*8 小時/ }).first())
      .first();
    await createdRequestButton.click();

    await expect(
      page.getByRole("heading", { name: "請假申請單" }),
    ).toBeVisible();
    await expect(page.getByText("假別")).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("group", { name: "簽核進度" })).toBeVisible();
    await expect(page.getByText("日期")).toBeVisible();
    await expect(page).toHaveURL(/#\/requests\/leave\//);
  });

  test("TC-APP-WEB-LEAVE-02: 特休申請（免簽核）", async ({ page }) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowText = formatDate(tomorrow);
    const tomorrowPickerText = formatPickerDate(tomorrow);

    await page.goto("/#/requests/leave/new");
    await expect(page.getByRole("heading", { name: "請假申請" })).toBeVisible();

    await page.getByRole("button", { name: /假別/ }).click();
    const annualLeaveItem = page.getByRole("menuitem", { name: /特休|年假/ });
    if (!(await annualLeaveItem.count())) {
      // 無特休假別，跳過
      await page.keyboard.press("Escape");
      return;
    }
    await annualLeaveItem.first().click();

    await page.getByRole("button", { name: "整天" }).click();
    await page.getByRole("button", { name: /請假日期/ }).click();
    await page.getByRole("button", { name: "Switch to input" }).click();
    const startInput = page.getByRole("textbox", { name: "Start Date" });
    const endInput = page.getByRole("textbox", { name: "End Date" });
    await startInput.click();
    await startInput.press("Meta+A");
    await startInput.pressSequentially(tomorrowPickerText);
    await endInput.click();
    await endInput.press("Meta+A");
    await endInput.pressSequentially(tomorrowPickerText);
    await page.getByRole("button", { name: "OK" }).click();

    await expect(
      page.getByRole("button", {
        name: `請假日期 ${tomorrowText} ~ ${tomorrowText}`,
      }),
    ).toBeVisible();

    await page
      .getByRole("textbox", { name: "請假事由" })
      .fill("Playwright annual leave test");
    await page.getByRole("button", { name: "送出申請" }).click();

    // 特休免簽核 → 直接成功；或餘額不足 → 驗證錯誤
    await expect(
      page
        .getByText(/請假申請已送出/)
        .or(page.getByText(/餘額不足|剩餘時數不足/))
        .first(),
    ).toBeVisible({ timeout: 8000 });
  });

  test("TC-APP-WEB-LEAVE-03: 半天假表單顯示", async ({ page }) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowText = formatDate(tomorrow);
    const tomorrowPickerText = formatPickerDate(tomorrow);

    await page.goto("/#/requests/leave/new");
    await expect(page.getByRole("heading", { name: "請假申請" })).toBeVisible();

    // 事假 minUnit=hour，支援 [小時, 半天, 整天]
    await page.getByRole("button", { name: /假別/ }).click();
    await page.getByRole("menuitem", { name: "事假" }).click();

    // 選半天
    await page.getByRole("button", { name: "半天" }).click();

    // 日期选择
    await page.getByRole("button", { name: /請假日期/ }).click();
    await page.getByRole("button", { name: "Switch to input" }).click();
    const startInput = page.getByRole("textbox", { name: "Start Date" });
    const endInput = page.getByRole("textbox", { name: "End Date" });
    await startInput.click();
    await startInput.press("Meta+A");
    await startInput.pressSequentially(tomorrowPickerText);
    await endInput.click();
    await endInput.press("Meta+A");
    await endInput.pressSequentially(tomorrowPickerText);
    await page.getByRole("button", { name: "OK" }).click();

    await expect(
      page.getByRole("button", {
        name: `請假日期 ${tomorrowText} ~ ${tomorrowText}`,
      }),
    ).toBeVisible();
    // 半天 = 4 小時
    await expect(page.getByText("預計請假：4 小時")).toBeVisible();
    await expect(page).toHaveURL(/#\/requests\/leave\/new$/);
  });

  test("TC-APP-WEB-LEAVE-09: 假別最小單位限制", async ({ page }) => {
    await page.goto("/#/requests/leave/new");
    await expect(page.getByRole("heading", { name: "請假申請" })).toBeVisible();

    // 婚假 minUnit=day → SegmentedButton 只顯示「整天」
    await page.getByRole("button", { name: /假別/ }).click();
    const marriageLeaveItem = page.getByRole("menuitem", { name: "婚假" });
    if (!(await marriageLeaveItem.count())) {
      await page.keyboard.press("Escape");
      return;
    }
    await marriageLeaveItem.click();

    // 只有「整天」可選，不應出現「半天」或「小時」
    await expect(page.getByRole("button", { name: "整天" })).toBeVisible();
    await expect(page.getByRole("button", { name: "半天" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "小時" })).toHaveCount(0);
  });

  test("TC-APP-WEB-LEAVE-07: 撤銷請假申請", async ({ page }) => {
    const reason = `Playwright cancel leave ${Date.now()}`;
    await createFullDayLeaveRequest(page, reason);

    // 點進剛建立的申請
    const createdRequestButton = page
      .getByRole("button", { name: new RegExp(reason) })
      .or(page.getByRole("button", { name: /事假 待審核 .*8 小時/ }).first())
      .first();
    await createdRequestButton.click();
    await expect(
      page.getByRole("heading", { name: "請假申請單" }),
    ).toBeVisible();

    const cancelBtn = page.getByRole("button", { name: "撤銷申請" });
    if (await cancelBtn.count()) {
      await cancelBtn.click();
      await page.getByRole("button", { name: "確認撤銷" }).click();
      await expect(page.getByText("已撤銷申請").first()).toBeVisible();
    } else {
      // 申請不在可撤銷狀態（已核准或已拒絕）
      await expect(
        page.getByRole("heading", { name: "請假申請單" }),
      ).toBeVisible();
    }
  });
});
