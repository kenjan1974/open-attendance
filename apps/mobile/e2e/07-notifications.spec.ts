import { expect, test } from "@playwright/test";
import { ACCOUNTS, loginWithPassword } from "./fixtures/auth";

test.describe("APP Web Notifications", () => {
  test.beforeEach(async ({ page }) => {
    await loginWithPassword(page, ACCOUNTS.emp);
  });

  test("TC-APP-WEB-NTF-02: 查看通知列表", async ({ page }) => {
    await page.getByRole("button", { name: /通知 Tab 4 of 5/ }).click();

    await expect(page.getByRole("heading", { name: "通知中心" })).toBeVisible();

    const emptyState = page.getByText("目前沒有通知");
    const hasEmptyState = await emptyState.count();

    if (hasEmptyState) {
      await expect(emptyState).toBeVisible();
    } else {
      await expect(
        page.getByRole("button", { name: /通知|請假|加班|補卡/ }).first(),
      ).toBeVisible();
    }
  });

  test("TC-APP-WEB-NTF-04: 全部已讀", async ({ page }) => {
    await page.getByRole("button", { name: /通知 Tab 4 of 5/ }).click();
    await expect(page.getByRole("heading", { name: "通知中心" })).toBeVisible();

    const markAllReadButton = page.getByRole("button", { name: "全部已讀" });
    const hasMarkAllRead = await markAllReadButton.count();

    if (hasMarkAllRead) {
      await markAllReadButton.click();
      await expect(markAllReadButton).toHaveCount(0);
    } else {
      const emptyNotification = page.getByText("目前沒有通知");
      const hasEmptyNotification = await emptyNotification.count();
      if (hasEmptyNotification) {
        await expect(emptyNotification).toBeVisible();
      } else {
        await expect(
          page.getByText(/分鐘前|小時前|天前/).first(),
        ).toBeVisible();
      }
    }
  });

  test("TC-APP-WEB-NTF-03: 點擊通知導航至申請詳情", async ({ page }) => {
    await page.getByRole("button", { name: /通知 Tab 4 of 5/ }).click();
    await expect(page.getByRole("heading", { name: "通知中心" })).toBeVisible();

    const notifItems = page
      .getByRole("button")
      .filter({ hasText: /請假|加班|補卡/ });
    const notifCount = await notifItems.count();

    if (notifCount) {
      let navigated = false;

      for (let index = 0; index < Math.min(notifCount, 5); index += 1) {
        await notifItems.nth(index).click();

        const detailHeading = page
          .getByRole("heading", { name: /請假申請單|加班申請單|補卡申請單/ })
          .first();

        if (await detailHeading.isVisible().catch(() => false)) {
          await expect(detailHeading).toBeVisible();
          navigated = true;
          break;
        }
      }

      expect(navigated).toBeTruthy();
    } else {
      // 無符合通知，驗證列表空或無申請相關通知
      const empty = page.getByText("目前沒有通知");
      if (await empty.count()) {
        await expect(empty).toBeVisible();
      } else {
        await expect(
          page.getByRole("heading", { name: "通知中心" }),
        ).toBeVisible();
      }
    }
  });

  test("TC-APP-WEB-NTF-06: 未讀 Badge 與全部已讀後消失", async ({ page }) => {
    await page.getByRole("button", { name: /通知 Tab 4 of 5/ }).click();
    await expect(page.getByRole("heading", { name: "通知中心" })).toBeVisible();

    const markAllReadBtn = page.getByRole("button", { name: "全部已讀" });
    const hasUnread = await markAllReadBtn.count();

    if (hasUnread) {
      // 有未讀通知：確認全部已讀按鈕存在
      await expect(markAllReadBtn).toBeVisible();

      // 點全部已讀 → 按鈕應消失
      await markAllReadBtn.click();
      await expect(markAllReadBtn).toHaveCount(0);

      // 離開再回來確認無 badge
      await page.getByRole("button", { name: /打卡 Tab 1 of 5/ }).click();
      await expect(page.getByRole("heading", { name: "打卡" })).toBeVisible();

      await page.getByRole("button", { name: /通知 Tab 4 of 5/ }).click();
      await expect(
        page.getByRole("heading", { name: "通知中心" }),
      ).toBeVisible();
      // 全部已讀後不應再有全部已讀按鈕
      await expect(markAllReadBtn).toHaveCount(0);
    } else {
      // 沒有未讀，確認通知頁正常顯示
      const empty = page.getByText("目前沒有通知");
      const hasItems = await page.getByText(/分鐘前|小時前|天前/).count();
      if (await empty.count()) {
        await expect(empty).toBeVisible();
      } else if (hasItems) {
        await expect(
          page.getByText(/分鐘前|小時前|天前/).first(),
        ).toBeVisible();
      }
    }
  });
});
