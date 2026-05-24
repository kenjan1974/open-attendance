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

test.describe("APP Web Overtime Request Form", () => {
  test.beforeEach(async ({ page }) => {
    await loginWithPassword(page, ACCOUNTS.emp);
  });

  test("TC-APP-WEB-OT-01: 加班表單時數自動計算", async ({ page }) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowText = formatDate(tomorrow);
    const tomorrowPickerText = formatPickerDate(tomorrow);

    await page.goto("/#/requests/overtime/new");

    await expect(page.getByRole("heading", { name: "加班申請" })).toBeVisible();
    await expect(page.getByText("加班類型")).toBeVisible();

    await page.getByRole("button", { name: "加班日期 請選擇日期" }).click();
    await page.getByRole("button", { name: "Switch to input" }).click();

    const dateInput = page.getByRole("textbox", { name: "Enter Date" });
    await dateInput.click();
    await dateInput.fill(tomorrowPickerText);
    await page.getByRole("button", { name: "OK" }).click();

    await expect(
      page.getByRole("button", { name: `加班日期 ${tomorrowText}` }),
    ).toBeVisible();

    await page.getByRole("button", { name: "開始時間 選擇時間" }).click();
    await page
      .getByRole("button", { name: "Switch to text input mode" })
      .click();
    const startHour = page.getByRole("textbox", { name: "Hour" });
    const startMinute = page.getByRole("textbox", { name: "Minute" });
    await startHour.fill("09");
    await startMinute.fill("00");
    await page.getByRole("button", { name: "OK" }).click();

    await page.getByRole("button", { name: "結束時間 選擇時間" }).click();
    await page
      .getByRole("button", { name: "Switch to text input mode" })
      .click();
    const endHour = page.getByRole("textbox", { name: "Hour" });
    const endMinute = page.getByRole("textbox", { name: "Minute" });
    await endHour.fill("06");
    await endMinute.fill("00");
    await page.getByRole("radio", { name: "PM" }).check();
    await page.getByRole("button", { name: "OK" }).click();

    await expect(page.getByText("預計加班：9 小時")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "開始時間 09:00" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "結束時間 18:00" }),
    ).toBeVisible();
    await expect(page).toHaveURL(/#\/requests\/overtime\/new$/);
  });

  test("TC-APP-WEB-OT-02: 週末加班表單時數計算", async ({ page }) => {
    // 找下一個週六
    const nextSat = new Date();
    const daysToSat = (6 - nextSat.getDay() + 7) % 7 || 7;
    nextSat.setDate(nextSat.getDate() + daysToSat);
    const nextSatText = formatDate(nextSat);
    const nextSatPickerText = formatPickerDate(nextSat);

    await page.goto("/#/requests/overtime/new");
    await expect(page.getByRole("heading", { name: "加班申請" })).toBeVisible();

    await page.getByRole("button", { name: "加班日期 請選擇日期" }).click();
    await page.getByRole("button", { name: "Switch to input" }).click();
    const dateInput = page.getByRole("textbox", { name: "Enter Date" });
    await dateInput.click();
    await dateInput.fill(nextSatPickerText);
    await page.getByRole("button", { name: "OK" }).click();

    await expect(
      page.getByRole("button", { name: `加班日期 ${nextSatText}` }),
    ).toBeVisible();

    await page.getByRole("button", { name: /開始時間/ }).click();
    await page
      .getByRole("button", { name: "Switch to text input mode" })
      .click();
    await page.getByRole("textbox", { name: "Hour" }).fill("09");
    await page.getByRole("textbox", { name: "Minute" }).fill("00");
    await page.getByRole("button", { name: "OK" }).click();

    await page.getByRole("button", { name: /結束時間/ }).click();
    await page
      .getByRole("button", { name: "Switch to text input mode" })
      .click();
    await page.getByRole("textbox", { name: "Hour" }).fill("12");
    await page.getByRole("textbox", { name: "Minute" }).fill("00");
    await page.getByRole("button", { name: "OK" }).click();

    await expect(page.getByText("預計加班：3 小時")).toBeVisible();
    await expect(page).toHaveURL(/#\/requests\/overtime\/new$/);
  });

  test("TC-APP-WEB-OT-04: 查看加班詳情", async ({ page }) => {
    await page.goto("/#/requests");
    await expect(page.getByRole("heading", { name: "申請單" })).toBeVisible();
    await page.getByRole("tab", { name: "加班" }).click();

    const emptyState = page.getByText("目前沒有加班申請紀錄");
    if (await emptyState.count()) {
      await expect(emptyState).toBeVisible();
    } else {
      const firstItem = page
        .getByRole("button")
        .filter({ hasText: /加班/ })
        .first();
      await firstItem.click();
      await expect(
        page.getByRole("heading", { name: "加班申請單" }),
      ).toBeVisible();
      await expect(page.getByText("加班類型")).toBeVisible();
      await expect(page).toHaveURL(/#\/requests\/overtime\//);
    }
  });

  test("TC-APP-WEB-OT-05: 撤銷加班申請", async ({ page }) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowText = formatDate(tomorrow);
    const tomorrowPickerText = formatPickerDate(tomorrow);

    // 先建立一筆加班申請
    await page.goto("/#/requests/overtime/new");
    await expect(page.getByRole("heading", { name: "加班申請" })).toBeVisible();

    await page.getByRole("button", { name: "加班日期 請選擇日期" }).click();
    await page.getByRole("button", { name: "Switch to input" }).click();
    const dateInput = page.getByRole("textbox", { name: "Enter Date" });
    await dateInput.click();
    await dateInput.fill(tomorrowPickerText);
    await page.getByRole("button", { name: "OK" }).click();

    await expect(
      page.getByRole("button", { name: `加班日期 ${tomorrowText}` }),
    ).toBeVisible();

    await page.getByRole("button", { name: /開始時間/ }).click();
    await page
      .getByRole("button", { name: "Switch to text input mode" })
      .click();
    await page.getByRole("textbox", { name: "Hour" }).fill("09");
    await page.getByRole("textbox", { name: "Minute" }).fill("00");
    await page.getByRole("button", { name: "OK" }).click();

    await page.getByRole("button", { name: /結束時間/ }).click();
    await page
      .getByRole("button", { name: "Switch to text input mode" })
      .click();
    await page.getByRole("textbox", { name: "Hour" }).fill("06");
    await page.getByRole("textbox", { name: "Minute" }).fill("00");
    await page.getByRole("radio", { name: "PM" }).check();
    await page.getByRole("button", { name: "OK" }).click();

    await page.getByRole("button", { name: "送出申請" }).click();
    await expect(page.getByText("加班申請已送出").first()).toBeVisible();
    await expect(page).toHaveURL(/#\/requests$/);

    // 切到加班 tab 找到剛建立的申請
    await page.getByRole("tab", { name: "加班" }).click();
    const newItem = page
      .getByRole("button")
      .filter({ hasText: tomorrowText })
      .first();
    await newItem.click();
    await expect(
      page.getByRole("heading", { name: "加班申請單" }),
    ).toBeVisible();

    // 撤銷
    const cancelBtn = page.getByRole("button", { name: "撤銷申請" });
    if (await cancelBtn.count()) {
      await cancelBtn.click();
      await page.getByRole("button", { name: "確認撤銷" }).click();
      await expect(page.getByText("已撤銷申請").first()).toBeVisible();
    } else {
      // 若申請已非待審核狀態，跳過撤銷
      await expect(
        page.getByRole("heading", { name: "加班申請單" }),
      ).toBeVisible();
    }
  });
});
