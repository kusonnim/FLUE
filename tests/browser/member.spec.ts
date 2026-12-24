import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

const mailpit = process.env.FLUE_E2E_MAILPIT ?? 'http://127.0.0.1:54324';
if (!/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(mailpit)) throw new Error('Expected a loopback Mailpit URL.');
const password = 'ExampleLocalTest-71!';
const instant = process.env.FLUE_AUTH_MAIL_MODE === 'instant';

async function openMail(page: Page, request: APIRequestContext, address: string, type: string) {
  let link = '';
  await expect.poll(async () => {
    const mailbox = await request.get(`${mailpit}/api/v1/search`, { params: { query: `to:${address}` } });
    if (!mailbox.ok()) return false;
    const data = await mailbox.json() as { messages?: { ID: string }[] };
    for (const { ID } of data.messages ?? []) {
      const response = await request.get(`${mailpit}/api/v1/message/${ID}`);
      const message = await response.json() as { HTML: string };
      const urls = [...message.HTML.matchAll(/href="([^"]+)"/g)].map((match) => match[1].replaceAll('&amp;', '&'));
      link = urls.find((url) => url.includes(`/auth/v1/verify`) && url.includes(`type=${type}`)) ?? '';
      if (link) return true;
    }
    return false;
  }, { timeout: 20000 }).toBe(true);
  const verificationUrl = new URL(link);
  expect(['127.0.0.1', 'localhost']).toContain(verificationUrl.hostname);
  await page.goto(link);
}

async function register(page: Page, request: APIRequestContext) {
  const address = `flue-e2e-${randomUUID()}@example.com`;
  await page.goto('http://127.0.0.1:3030/signup');
  if (instant) {
    await expect(page.locator('#signup-recovery')).toContainText('비밀번호를 잊으면 계정을 복구할 수 없어요');
    await expect(page.locator('#signup-recovery')).toContainText('가입하면 바로 로그인돼요.');
    await expect(page.getByText(/이메일 인증|운영팀만|운영팀 계정/)).toHaveCount(0);
  }
  await page.getByRole('textbox', { name: '이메일' }).fill(address);
  await page.getByLabel('비밀번호', { exact: true }).fill(password);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: '회원가입', exact: true }).click();
  if (!instant) {
    await expect(page.getByText(/가입을 계속하려면/)).toBeVisible();
    await openMail(page, request, address, 'signup');
  }
  await expect(page.getByRole('heading', { name: '내 계정' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: '로그아웃' })).toBeVisible();
  await expect(page.locator('.shop-price')).toHaveText('30 P');
  return address;
}

async function deleteAccount(page: Page) {
  await page.getByText('계정 삭제 확인', { exact: true }).click();
  await page.getByRole('textbox', { name: /확인란에/ }).fill('계정 삭제');
  await page.getByRole('button', { name: '계정 삭제', exact: true }).click();
  await expect(page.getByRole('link', { name: '로그인', exact: true })).toBeVisible();
}

test('signup, review lifecycle, private reports, concurrent purchases, and recovery settings', async ({ browser, page, request }, info) => {
  test.setTimeout(180000);
  const address = await register(page, request);
  const original = `가상 테스트 질병평입니다. 공개 열람을 확인하는 예시 ${address.slice(9,17)}입니다.`;
  const edited = `${original} 수정 결과도 공개 목록에 반영됩니다.`;

  await page.goto('/diseases/influenza/review/new');
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);
  await page.getByRole('button', { name: '질병평 공개' }).click();
  await expect(page.locator('.rating-row .field-error')).toHaveCount(5);
  await expect(page.locator('input[name="overall"]').first()).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('input[name="overall"][value="2"]')).toBeChecked();
  await expect(page.locator('.review-symptoms .field-error')).toBeVisible();
  const symptom = page.locator('input[name="symptoms"][value="fever"]');
  await symptom.focus();
  await page.keyboard.press('Space');
  await expect(symptom).toBeChecked();
  const cough = page.locator('input[name="symptoms"][value="cough"]');
  const feverRating = page.locator('[name="severity:fever"]');
  const coughRating = page.locator('[name="severity:cough"]');
  await cough.check();
  await expect(page.locator('.intensity-row')).toHaveCount(2);
  await expect(page.locator('.intensity :checked')).toHaveCount(0);
  await feverRating.nth(2).focus();
  await page.keyboard.press('ArrowRight');
  await expect(feverRating.nth(3)).toBeChecked();
  if (info.project.name === 'mobile') await coughRating.nth(1).tap();
  else await coughRating.nth(1).check();
  await expect(coughRating.nth(1)).toBeChecked();
  await cough.uncheck();
  await expect(coughRating).toHaveCount(0);
  await cough.check();
  await expect(page.locator('[name="severity:cough"]:checked')).toHaveCount(0);
  await expect(feverRating.nth(3)).toBeChecked();
  await coughRating.nth(1).check();
  await page.locator('input[name="symptoms"][value="headache"]').check();
  await page.locator('[name="severity:headache"][value="3"]').check();
  await page.locator('.optional-info summary').click();
  await page.getByRole('combobox', { name: '확인 방식' }).selectOption('lab');
  await page.locator('.optional-info summary').click();
  await page.locator('input[name="pain"][value="4"]').check();
  await page.locator('input[name="disruption"][value="3"]').check();
  await page.locator('input[name="recovery"][value="na"]').check();
  await page.locator('input[name="repeat"][value="1"]').check();
  await page.getByRole('textbox', { name: '경험 이야기' }).fill(original);
  await page.getByRole('button', { name: '미리보기' }).click();
  await expect(page.getByRole('heading', { name: '공개 미리보기 · 익명' })).toBeVisible();
  await page.locator('.review-preview summary').click();
  await expect(page.locator('.review-preview details')).toContainText('발열 4점');
  await expect(page.locator('.review-preview details')).toContainText('기침 2점');
  await page.getByRole('checkbox', { name: /본인이 겪은 경험/ }).check();
  await page.getByRole('button', { name: '질병평 공개' }).click();
  await page.waitForURL(/\/diseases\/influenza#review-/);
  const review = page.getByRole('article').filter({ hasText: original });
  await expect(review).toBeVisible();
  const experience = review.locator('.experience');
  await expect(experience.getByText(/발열 4점/)).toBeHidden();
  await experience.locator('summary').click();
  await expect(experience).toContainText('발열 4점');
  await expect(experience).toContainText('기침 2점');
  await expect(experience).toContainText('두통 3점');
  await expect(experience).not.toContainText('두통 0점');
  await experience.locator('summary').click();
  await expect(review.getByRole('img', { name: '만족도 5점 만점에 2점' })).toBeVisible();
  const statistics = page.locator('#statistics > summary');
  await expect(page.locator('.chart-grid')).toBeVisible();
  await statistics.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.chart-grid')).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('group', { name: '통증·불편감 점수 분포' })).toBeVisible();
  await expect(page.locator('.chart').first().locator('.bar')).toHaveCount(5);
  await expect(page.locator('.confirmation')).toContainText('검사실 검사');
  const grid = page.locator('.chart-grid');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  const visibleBars = await grid.evaluate((node) => {
    const bounds = node.getBoundingClientRect();
    return Array.from(node.querySelectorAll('.chart')).filter((chart) => chart.getBoundingClientRect().right <= bounds.right + 1).length;
  });
  const mobile = info.project.name === 'mobile';
  expect(visibleBars).toBe(mobile ? 2 : 5);
  const figures = grid.locator('figure');
  await expect(figures).toHaveCount(6);
  const widths = await figures.evaluateAll((charts) => charts.map((chart) => chart.getBoundingClientRect().width));
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(1);
  const bars = grid.locator('.plot').first().getByRole('img');
  await expect(bars).toHaveCount(5);
  await expect(bars.nth(1)).toHaveAccessibleName(/^2점, \d+개 · .*%/);
  await expect(grid.locator('.plot button, .plot [tabindex], .plot [title]')).toHaveCount(0);
  if (mobile) await bars.nth(1).tap();
  else await bars.nth(1).hover();
  await expect(grid.getByRole('tooltip')).toHaveCount(0);
  await expect(bars.nth(1)).not.toBeFocused();
  await expect(bars.nth(1)).toHaveCSS('outline-style', 'none');
  await page.locator('.extra-stats > summary').click();
  await expect(page.locator('.extra-groups section')).toHaveCount(3);
  await expect(page.locator('.intensity-stats li').filter({ hasText: '두통' }).locator('.sr-only')).toHaveText('3.0');
  await expect(page.locator('.intensity-stats li').filter({ hasText: '발열' }).locator('.sr-only')).toHaveText('4.0');
  await page.locator('.extra-stats > summary').click();
  if (mobile) {
    const next = page.getByRole('button', { name: '다음 차트' });
    await next.focus();
    for (let i = 2; i <= 5; i++) {
      await page.keyboard.press('Enter');
      await expect.poll(() => grid.locator('figure').nth(i).evaluate((figure) => {
        const right = figure.parentElement!.getBoundingClientRect().right;
        return Math.abs(figure.getBoundingClientRect().right - right);
      })).toBeLessThan(1);
    }
    await expect(next).toHaveAttribute('aria-disabled', 'true');
  }
  await expect(page.locator('.confirmation')).toBeInViewport({ ratio: 0.95 });

  const guest = await browser.newPage({ viewport: page.viewportSize() ?? undefined });
  try {
    await guest.goto('http://127.0.0.1:3030/diseases/influenza');
    await expect(guest.getByText(original, { exact: true })).toBeVisible();
    await expect(guest.getByText(address, { exact: false })).toHaveCount(0);
    const destination = process.env.FLUE_SCREENSHOT_DIR;
    if (destination) await guest.screenshot({ path: join(destination, `detail-fixture-${info.project.name}.png`), fullPage: true, caret: 'initial', style: 'nextjs-portal { display: none !important; }' });

    const reporter = await register(guest, request);
    await guest.goto('http://127.0.0.1:3030/diseases/influenza');
    const publicReview = guest.getByRole('article').filter({ hasText: original });
    const otherMenu = publicReview.getByRole('button', { name: '질병평 더보기' });
    await otherMenu.click();
    await expect(publicReview.getByRole('link', { name: '수정' })).toHaveCount(0);
    await publicReview.getByRole('button', { name: '신고', exact: true }).click();
    await publicReview.getByRole('combobox', { name: '신고 사유' }).selectOption('other');
    await publicReview.getByRole('textbox', { name: '추가 설명 (선택)' }).fill('가상 신고 기능 확인');
    await publicReview.getByRole('button', { name: '비공개로 신고 제출' }).click();
    await expect(publicReview.getByRole('status')).toContainText('신고가 접수됐어요');
    await guest.goto('http://127.0.0.1:3030/account#reports');
    await expect(guest.locator('#reports')).toContainText('기타 · 접수');

    const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const session = await client.auth.signInWithPassword({ email: reporter, password });
    expect(session.error).toBeNull();
    const results = await Promise.all([0, 1].map(() => client.rpc('buy_item', { p_id: randomUUID(), p_slug: 'nickname-change' })));
    expect(results.filter(({ error }) => !error)).toHaveLength(1);
    expect(results.find(({ error }) => error)?.error?.message).toBe('insufficient_points');
    await deleteAccount(guest);
  } finally { await guest.close(); }

  const myMenu = review.getByRole('button', { name: '질병평 더보기' });
  await myMenu.focus();
  await page.keyboard.press('Enter');
  await expect(review.getByRole('button', { name: '신고' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(myMenu).toBeFocused();
  await expect(myMenu).toHaveAttribute('aria-expanded', 'false');
  await myMenu.click();
  await review.getByRole('link', { name: '수정', exact: true }).click();
  await expect(page.locator('[name="overall"][value="2"]')).toBeChecked();
  await expect(page.locator('.optional-info')).not.toHaveAttribute('open');
  await expect(feverRating.nth(3)).toBeChecked();
  await expect(coughRating.nth(1)).toBeChecked();
  await cough.uncheck();
  await feverRating.nth(4).check();
  await page.getByRole('radio', { name: '4점' }).first().check();
  await page.getByRole('textbox', { name: '경험 이야기' }).fill(edited);
  await page.getByRole('checkbox', { name: /본인이 겪은 경험/ }).check();
  await page.getByRole('button', { name: '수정 저장' }).click();
  await expect(page.getByText(edited, { exact: true })).toBeVisible();
  const result = page.getByRole('article').filter({ hasText: edited });
  await result.locator('.experience summary').click();
  await expect(result.locator('.experience')).toContainText('발열 5점');
  await expect(result.locator('.experience')).not.toContainText('기침 2점');

  await page.goto('/shop');
  await expect(page.getByRole('link', { name: '60 P' })).toBeVisible();
  await page.getByRole('button', { name: /기록 배지/ }).click();
  await expect(page.getByRole('dialog')).toContainText('포인트 부족');
  await page.keyboard.press('Escape');
  const item = page.getByRole('button', { name: /기록하는 사람/ });
  await item.click();
  const product = page.getByRole('dialog', { name: '기록하는 사람' });
  await product.getByRole('button', { name: '구매하기' }).click();
  await expect(product.getByRole('link', { name: '내 계정에서 사용' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(item).toContainText('보유 1개');
  await page.goto('/diseases/influenza');
  const written = page.getByRole('article').filter({ hasText: edited });
  await written.getByRole('button', { name: '질병평 더보기' }).click();
  await written.getByRole('button', { name: '삭제', exact: true }).click();
  await written.getByRole('button', { name: '질병평 삭제' }).click();
  await expect(written.getByRole('alert').first()).toBeVisible();
  await written.getByRole('checkbox').check();
  await written.getByRole('button', { name: '질병평 삭제' }).click();
  await expect(page.locator('.shop-price')).toHaveText('-20 P');
  await page.goto('/diseases/influenza');
  await expect(page.getByText(edited, { exact: true })).toHaveCount(0);

  await page.goto('/account');
  await page.getByRole('button', { name: '로그아웃' }).click();
  await expect(page.getByRole('link', { name: '로그인', exact: true })).toBeVisible();
  await page.goto('/login');
  if (instant) {
    await expect(page.getByRole('link', { name: '비밀번호 재설정' })).toHaveCount(0);
    for (const route of ['/forgot-password', '/reset-password', '/auth/confirm']) {
      await page.goto(route);
      await expect(page).toHaveURL('http://127.0.0.1:3030/login');
    }
  }
  await page.getByLabel('이메일', { exact: true }).fill(address);
  await page.getByLabel('비밀번호', { exact: true }).fill(password);
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(page.getByRole('heading', { name: '내 계정' })).toBeVisible();
  if (instant) {
    await expect(page.locator('.shop-price')).toHaveText('-20 P');
    await deleteAccount(page);
    return;
  }
  await page.getByRole('button', { name: '로그아웃' }).click();
  await expect(page.getByRole('link', { name: '로그인', exact: true })).toBeVisible();
  await page.goto('/forgot-password');
  await page.getByRole('textbox', { name: '이메일' }).fill(address);
  await page.getByRole('button', { name: '재설정 이메일 보내기' }).click();
  await openMail(page, request, address, 'recovery');
  await expect(page.getByRole('heading', { name: '새 비밀번호 설정' })).toBeVisible();
  await page.getByLabel('비밀번호', { exact: true }).fill(`${password}Rotated`);
  await page.getByRole('button', { name: '새 비밀번호 설정' }).click();
  await expect(page.getByRole('heading', { name: '내 계정' })).toBeVisible();
  await deleteAccount(page);
});

test('mandatory symptoms and intensity work without opening optional details on create and edit', async ({ page, request }) => {
  test.setTimeout(120000);
  await register(page, request);
  await page.goto('/diseases/common-cold/review/new');
  const pick = (slug: string) => page.locator(`[name="symptoms"][value="${slug}"]`);
  const rate = (slug: string, score: number) => page.locator(`[name="severity:${slug}"][value="${score}"]`);
  const attest = page.locator('[name=attest]');
  const submit = page.locator('.writer-actions button.primary');
  const optional = page.locator('.optional-info');
  const story = `[테스트] 필수 증상과 강도를 입력하는 질병평입니다. ${randomUUID().slice(0, 8)}`;
  const visibleOrder = async () => {
    await expect(optional).not.toHaveAttribute('open');
    await expect(optional.locator('[name=symptoms], [name^="severity:"], [required]')).toHaveCount(0);
    await expect(page.locator('[name=symptom_answered], .intensity button')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: '겪은 증상 (필수)' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '증상별 강도 (필수)' })).toBeVisible();
    const parts = ['.satisfaction', '.ratings', '.review-symptoms', '.intensity', '.story', '.optional-info', '.display-choice', '[name=attest]', '.writer-actions'];
    const tops = [];
    for (const selector of parts) {
      const item = page.locator(selector);
      await expect(item).toBeVisible();
      tops.push((await item.boundingBox())!.y);
    }
    expect(tops).toEqual([...tops].sort((a,b) => a-b));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  };
  await visibleOrder();
  for (const key of ['overall','pain','disruption','recovery','repeat']) {
    await page.locator(`[name="${key}"][value="3"]`).check();
  }
  await page.locator('[name=body]').fill(story);
  await attest.check();
  await submit.click();
  await expect(page.locator('.review-symptoms .field-error')).toBeVisible();
  await pick('other').check();
  await submit.click();
  await expect(rate('other', 1)).toBeFocused();
  await expect(page.locator('.intensity .field-error')).toHaveCount(1);
  const slugs = ['fever','cough','headache','nausea','other'];
  for (const [i, slug] of slugs.slice(0, 4).entries()) {
    await pick(slug).check();
    await rate(slug, i+1).check();
  }
  await expect(page.locator('.intensity-row')).toHaveCount(5);
  await expect(page.locator('.intensity :checked')).toHaveCount(4);
  await submit.click();
  await expect(page.locator('.field-error')).toHaveCount(1);
  await expect(rate('other', 1)).toBeFocused();
  await rate('other', 5).check();
  await visibleOrder();
  await submit.click();
  await page.waitForURL(/\/diseases\/common-cold#review-/);
  const review = page.getByRole('article').filter({ hasText: story });
  await review.locator('.experience summary').click();
  for (const text of ['발열 1점','기침 2점','두통 3점','메스꺼움 4점','기타 5점']) {
    await expect(review.locator('.experience')).toContainText(text);
  }
  await review.getByRole('button', { name: '질병평 더보기' }).click();
  await review.getByRole('link', { name: '수정', exact: true }).click();
  await visibleOrder();
  for (const [i, slug] of slugs.entries()) await expect(rate(slug, i+1)).toBeChecked();
  await pick('asymptomatic').check();
  await expect(page.locator('[name=symptoms]:checked')).toHaveCount(1);
  await expect(page.locator('.intensity')).toHaveCount(0);
  await pick('fever').check();
  await expect(pick('asymptomatic')).not.toBeChecked();
  await expect(page.locator('.intensity :checked')).toHaveCount(0);
  await attest.check();
  await submit.click();
  await expect(rate('fever', 1)).toBeFocused();
  await pick('asymptomatic').check();
  await expect(page.locator('.writer [role="alert"]')).toHaveCount(0);
  await expect(optional).not.toHaveAttribute('open');
  await submit.click();
  await expect(review).toBeVisible();
  await review.locator('.experience summary').click();
  await expect(review.locator('.experience')).toContainText('겪은 증상 · 무증상');
  await expect(review.locator('.experience')).not.toContainText('무증상 0점');
  await page.locator('.extra-stats > summary').click();
  const row = page.locator('.intensity-stats li').filter({ hasText: '무증상' });
  await expect(row).toContainText('보고');
  await expect(row.locator('[data-average], .intensity-track')).toHaveCount(0);
  await page.goto('/account');
  await deleteAccount(page);
});

test('signup feedback stays inline and restores focus to invalid fields', async ({ page }) => {
  await page.goto('/signup');
  const email = page.locator('input[name=email]');
  await email.fill('invalid');
  await page.locator('input[name=password]').fill('short');
  await page.getByRole('button', { name: '회원가입' }).click();
  await expect(email).toBeFocused();
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  const summary = page.locator('form').getByRole('alert');
  await expect(summary).toContainText('3개');
  await expect(page.locator('.field-error')).toHaveCount(3);
  await email.fill('qa@example.com');
  await expect(email).not.toHaveAttribute('aria-invalid', 'true');
  await expect(summary).toContainText('2개');
  await expect(page.locator('input[name=password]')).toHaveValue('short');
});
