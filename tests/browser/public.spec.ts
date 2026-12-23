import { expect, test, type Page } from '@playwright/test';
import { join } from 'node:path';

async function capture(page: Page, name: string, project: string) {
  const directory = process.env.FLUE_SCREENSHOT_DIR;
  if (directory) await page.screenshot({ path: join(directory, `${name}-${project}.png`), fullPage: true });
}

test('catalog discovery, aliases, detail, and guest write redirect', async ({ page }, info) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '질병 검색' })).toBeVisible();
  await capture(page, 'home', info.project.name);
  await page.getByRole('textbox', { name: '질병명, 별칭, 원인 또는 코드' }).fill('독 감');
  await page.getByRole('button', { name: '검색', exact: true }).click();
  await expect(page.getByRole('heading', { name: /검색 결과 1건/ })).toBeVisible();
  await expect(page.locator('.condition-list .unrated')).toHaveText('—평가 없음');
  await expect(page.locator('.condition-list')).not.toContainText('질병평 0개');
  await page.getByRole('link', { name: '인플루엔자', exact: true }).click();
  await expect(page.getByRole('heading', { name: '인플루엔자', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: '질병관리청 국가건강정보포털' })).toHaveAttribute('href', /cntnts_sn=5232/);
  await expect(page.getByRole('heading', { name: /질병평 0개/ })).toBeVisible();
  await expect(page.locator('main a[href$="/review/new"]')).toHaveCount(1);
  await expect(page.locator('#reviews .tools')).toHaveCount(0);
  await expect(page.locator('.confirmation')).toHaveCount(0);
  await expect(page.locator('.chart-grid')).toHaveCount(0);
  await expect(page.getByText('아직 공개된 질병평이 없어요.')).toBeVisible();
  await capture(page, 'detail', info.project.name);
  await page.getByRole('link', { name: '인플루엔자 바이러스', exact: true }).click();
  await expect(page.getByRole('heading', { name: '관련 질병' })).toBeVisible();
  await page.goBack();
  await page.getByRole('link', { name: '질병평 작성' }).click();
  await expect(page).toHaveURL(/\/login\?next=/);
  await expect(page.getByRole('heading', { name: '로그인' })).toBeVisible();
});

test('empty review filters can still be cleared', async ({ page }) => {
  await page.goto('/diseases/influenza?year=2000');
  await expect(page.getByRole('button', { name: /필터/ })).toBeVisible();
  await page.getByRole('link', { name: '필터 초기화' }).click();
  await expect(page).toHaveURL(/\/diseases\/influenza$/);
  await expect(page.locator('#reviews .tools')).toHaveCount(0);
});

test('filtering, pagination and empty search', async ({ page }, info) => {
  await page.goto('/search');
  await expect(page.getByRole('heading', { name: /검색 결과 20건/ })).toBeVisible();
  await page.getByRole('link', { name: '다음' }).click();
  await expect(page.getByRole('navigation', { name: '페이지 이동' })).toContainText('2 / 2');
  const filter = page.getByRole('button', { name: '필터' });
  await expect(page.getByRole('combobox')).toHaveCount(0);
  await filter.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: '필터' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(filter).toBeFocused();
  await filter.click();
  await page.getByRole('combobox', { name: '분류', exact: true }).selectOption('skin');
  await page.getByRole('button', { name: '적용' }).click();
  await expect(page.getByRole('heading', { name: /검색 결과 4건/ })).toBeVisible();
  await page.getByRole('button', { name: '정렬' }).click();
  await page.getByRole('link', { name: '질병평 많은 순' }).click();
  await expect(page).toHaveURL(/sort=count/);
  expect(new URL(page.url()).searchParams.get('category')).toBe('skin');
  await capture(page, 'search', info.project.name);
  await page.getByRole('textbox', { name: '질병명, 별칭, 원인 또는 코드' }).fill('존재하지않는테스트항목');
  await page.getByRole('button', { name: '검색', exact: true }).click();
  await expect(page.getByText('조건에 맞는 질병을 찾지 못했어요.')).toBeVisible();
});

test('public symptom index, store, notices, and viewport width', async ({ page }, info) => {
  await page.goto('/');
  const menu = page.getByRole('navigation', { name: '주 메뉴', exact: true });
  await expect(menu.getByRole('link')).toHaveCount(4);
  await menu.getByRole('link', { name: '증상으로 찾기', exact: true }).click();
  await expect(menu.getByRole('link', { name: '증상으로 찾기' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { name: '응급 상황이라면' })).toBeVisible();
  await expect(page.getByRole('link', { name: '119에 전화하세요' })).toHaveAttribute('href', 'tel:119');
  await expect(page.getByRole('heading', { name: '개발용 규칙 실험실' })).toHaveCount(0);
  const index = page.getByRole('searchbox', { name: '증상 검색' });
  await index.fill('없는증상');
  await expect(page.getByText(/일치하는 증상이 없어요/)).toBeVisible();
  await index.fill('기 침');
  await expect(page.getByRole('button', { name: '기침', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '초기화' }).click();
  await page.getByRole('button', { name: '기침', exact: true }).click();
  await expect(page.getByRole('link', { name: '질병관리청 국가건강정보포털' }).first()).toBeVisible();
  await capture(page, 'symptoms', info.project.name);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.goto('/shop');
  await expect(page.getByRole('heading', { name: '포인트샵', exact: true })).toBeVisible();
  const product = page.getByRole('button', { name: /닉네임 변경권/ });
  await expect(product).toBeVisible();
  await product.focus();
  await page.keyboard.press('Space');
  const dialog = page.getByRole('dialog', { name: '닉네임 변경권' });
  await expect(dialog.getByRole('link', { name: '로그인 후 구매' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(product).toBeFocused();
  await expect(page.getByRole('button', { name: '구매하기' })).toHaveCount(0);
  await page.goto('/support');
  await page.getByRole('link', { name: /질병 정보와 질병평은 누구나 볼 수 있어요/ }).click();
  await expect(page.getByRole('heading', { name: '질병 정보와 질병평은 누구나 볼 수 있어요' })).toBeVisible();
});
