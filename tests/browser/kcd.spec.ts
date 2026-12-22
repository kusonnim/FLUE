import { expect, test } from '@playwright/test';
import { join } from 'node:path';

test('KCD search, breadcrumbs, isolated review units and server pagination', async ({ page }, info) => {
  test.setTimeout(90000);
  async function inspect(name: string) {
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
    const dir = process.env.FLUE_SCREENSHOT_DIR;
    if (dir) await page.screenshot({ path: join(dir, `${name}-${info.project.name}.png`), caret: 'initial', scale: 'css', fullPage: true, style: 'nextjs-portal {display:none!important}' });
  }

  await page.goto('/search?q=e11.9');
  await expect(page.locator('.condition-list .subject').first()).toHaveText('제2형 당뇨병');
  await expect(page.locator('.kcd-entry').first()).toContainText('E11.9');
  await inspect('code');
  await page.locator('.condition-list .subject').first().click();
  await expect(page).toHaveURL(/diseases\/kcd-e11$/);
  await page.locator('.kcd-detail summary').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.kcd-detail h3')).toContainText('2형 당뇨병');
  await expect(page.getByRole('link', { name: '질병평 작성' })).toBeVisible();
  await inspect('unit');
  await page.getByRole('link', { name: /하위 분류 전체 보기/ }).click();
  await expect(page.locator('.kcd-current')).toContainText('E11');
  await expect(page.locator('.kcd-trail a')).toHaveCount(3);
  await inspect('children');
  await page.getByRole('link', { name: '전체 분류', exact: true }).click();
  await expect(page.locator('.kcd-entry')).toHaveCount(22);
  await inspect('chapters');
  await page.locator('.kcd-entry').first().click();
  await expect(page.locator('.kcd-entry').first()).toContainText('A00-A09');
  await page.locator('.kcd-entry').first().click();
  await expect(page.locator('.kcd-entry').first()).toContainText('콜레라');
  await page.goto('/classification?q=급성');
  await expect(page.locator('.kcd-entry')).toHaveCount(25);
  const first = await page.locator('.kcd-code').allTextContents();
  await page.getByRole('link', { name: '다음' }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.locator('.kcd-entry')).toHaveCount(25);
  expect((await page.locator('.kcd-code').allTextContents()).filter(code => first.includes(code))).toEqual([]);
  await page.goto('/search?q=V01.00');
  await page.locator('.kcd-entry').first().click();
  await expect(page.locator('.kcd-current')).toContainText(/V01\.?00/);
  await expect(page.locator('a[href*="/diseases/"]')).toHaveCount(0);
  await inspect('activity');
});

test('expanded diagnoses have independent review pages and excluded codes stay reference-only', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/classification?node=G473');
  await expect(page.locator('.kcd-current .kcd-code')).toHaveText('G47.3');
  await expect(page.locator('.kcd-current a')).toHaveCount(0);
  const first = page.locator('.kcd-unit[href="/diseases/kcd-g4730"]');
  await expect(first).toContainText('폐쇄성 수면무호흡');
  await expect(page.locator('.kcd-unit[href="/diseases/kcd-g4731"]')).toContainText('중추성 수면무호흡');
  await first.click();
  await expect(page.getByRole('link', { name: '질병평 작성' })).toBeVisible();
  await page.goto('/search?q=g4731');
  await page.locator('.condition-list .subject').first().click();
  await expect(page).toHaveURL(/diseases\/kcd-g4731$/);
  for (const key of ['Z00', 'U099', 'B95']) {
    await page.goto('/classification?node=' + key);
    await expect(page.locator('.kcd-current')).toBeVisible();
    await expect(page.locator('a[href*="/diseases/"]')).toHaveCount(0);
  }
});
