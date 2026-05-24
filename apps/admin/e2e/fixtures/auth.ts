import { Page } from "@playwright/test";

export const ACCOUNTS = {
  admin: {
    empNo: "ADMIN001",
    password: "Admin@1234",
    name: "系統管理員",
    role: 1,
  },
  boss: { empNo: "BOSS001", password: "Boss@1234", name: "李老闆", role: 99 },
  mgr: { empNo: "MGR001", password: "Mgr@1234", name: "林經理", role: 2 },
  emp: { empNo: "EMP001", password: "Emp@1234", name: "王小明", role: 2 },
  emp2: { empNo: "EMP002", password: "Emp@1234", name: "陳小華", role: 2 },
};

/** 透過 UI 登入 */
export async function login(
  page: Page,
  account: { empNo: string; password: string },
) {
  await page.goto("/login");
  await page.locator('input[placeholder="員工編號"]').fill(account.empNo);
  await page.locator('input[type="password"]').fill(account.password);
  await page.locator('button[type="submit"]').click();
}

/** 清除 localStorage 並返回登入頁 */
export async function logout(page: Page) {
  // Must navigate to the origin page first before accessing localStorage
  await page.goto("/login");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
}

/** 等待並關閉全域 message 提示（若有） */
export async function dismissMessage(page: Page) {
  const msg = page.locator(".ant-message-notice");
  if ((await msg.count()) > 0) {
    await msg
      .first()
      .waitFor({ state: "detached", timeout: 5000 })
      .catch(() => {});
  }
}
