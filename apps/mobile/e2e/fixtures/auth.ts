import { expect, type Page } from "@playwright/test";

export const ACCOUNTS = {
  emp: { empNo: "EMP001", password: "Emp@1234", name: "王小明" },
};

async function enableFlutterAccessibility(page: Page) {
  const placeholder = page.locator("flt-semantics-placeholder").first();
  const enableAccessibilityButton = page
    .getByRole("button", { name: /Enable accessibility/i })
    .first();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const buttonVisible = await enableAccessibilityButton
      .isVisible()
      .catch(() => false);
    if (buttonVisible) {
      const viewport = page.viewportSize();
      if (viewport) {
        await page.mouse.click(viewport.width / 2, viewport.height / 2);
      }
      await enableAccessibilityButton
        .click({ force: true, timeout: 5_000 })
        .catch(() => undefined);
      await enableAccessibilityButton
        .waitFor({ state: "hidden", timeout: 5_000 })
        .catch(async () => {
          await enableAccessibilityButton
            .waitFor({ state: "detached", timeout: 1_000 })
            .catch(() => undefined);
        });
      return;
    }

    const hasPlaceholder = await placeholder.count().catch(() => 0);
    if (hasPlaceholder) {
      const viewport = page.viewportSize();

      if (viewport) {
        await page.mouse.click(viewport.width / 2, viewport.height / 2);
      }

      const stillPresent = await placeholder.count().catch(() => 0);
      if (stillPresent) {
        await placeholder
          .click({ force: true, timeout: 2_000 })
          .catch(() => undefined);
      }

      await placeholder
        .waitFor({ state: "detached", timeout: 5_000 })
        .catch(async () => {
          await placeholder
            .waitFor({ state: "hidden", timeout: 1_000 })
            .catch(() => undefined);
        });
      return;
    }

    await page.waitForTimeout(1_000);
  }
}

export async function gotoLogin(page: Page) {
  await page.goto("/");
  await enableFlutterAccessibility(page);

  const empNoInput = page.getByRole("textbox", { name: "員工編號" });
  const homeHeading = page.getByRole("heading", { name: "打卡" });

  if (await empNoInput.count()) {
    await expect(empNoInput).toBeVisible();
    return;
  }

  if (await homeHeading.count()) {
    await expect(homeHeading).toBeVisible();
    return;
  }

  await expect(
    page.getByRole("textbox", { name: "員工編號" }).or(homeHeading),
  ).toBeVisible();
}

export async function loginWithPassword(
  page: Page,
  account: { empNo: string; password: string },
) {
  await gotoLogin(page);

  const isAlreadyLoggedIn = await page
    .getByRole("heading", { name: "打卡" })
    .count();
  if (isAlreadyLoggedIn) {
    await expect(page).toHaveURL(/#\/(home)?$/);
    return;
  }

  const empNoInput = page.getByRole("textbox", { name: "員工編號" });
  await empNoInput.click();
  await empNoInput.fill("");
  await empNoInput.pressSequentially(account.empNo);
  await expect(empNoInput).toHaveValue(account.empNo);

  const passwordInput = page.getByRole("textbox", { name: "密碼" });
  await passwordInput.click();
  await passwordInput.fill("");
  await passwordInput.pressSequentially(account.password);
  await expect(passwordInput).toHaveValue(account.password);

  await page.getByRole("button", { name: "登入", exact: true }).click();
  await expect(page).toHaveURL(/#\/home$/);
  await expect(page.getByRole("heading", { name: "打卡" })).toBeVisible();
}

export async function logout(page: Page) {
  await page.getByRole("button", { name: /個人 Tab 5 of 5/ }).click();
  await expect(
    page.getByRole("group", { name: /員工編號：EMP001/ }),
  ).toBeVisible();
  await page.getByText("登出").click();
  await page.getByRole("button", { name: "登出" }).click();
  await expect(page).toHaveURL(/#\/login$/);
}
