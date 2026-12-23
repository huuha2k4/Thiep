import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright-core';

const base = process.env.TEST_APP_URL || 'http://localhost:4173';
const email = 'browser-' + randomUUID() + '@example.com';
const password = 'Thiep phase one demo password';
const browser = await chromium.launch({
  executablePath: process.env.TEST_BROWSER_PATH,
  headless: true,
  args: ['--disable-gpu', '--no-first-run', '--disable-features=msEdgeSidebarV2'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(base);
  await page.getByRole('heading', { name: /Thiệp cho những điều/ }).waitFor();
  if (process.env.TEST_SCREENSHOTS) await page.screenshot({ path: process.env.TEST_SCREENSHOTS + '/home-desktop.png' });
  await page.goto(base + '/dashboard?from=browser');
  await page.waitForURL('**/login?**');
  assert.equal(new URL(page.url()).searchParams.get('redirect'), '/dashboard?from=browser');

  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.getByText('Vui lòng nhập email.').waitFor();
  await page.getByText('Vui lòng nhập mật khẩu.').waitFor();
  await page.getByRole('link', { name: 'Đăng ký', exact: true }).last().click();
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await page.getByText('Họ và tên cần từ 2 đến 100 ký tự.').waitFor();
  await page.getByText('Vui lòng xác nhận mật khẩu.').waitFor();
  await page.getByLabel('Họ và tên').fill('Nguyễn Minh Anh');
  await page.getByLabel('Email').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('#confirmation').fill('mismatch');
  await page.getByText('Mật khẩu xác nhận chưa khớp.').waitFor();
  await page.locator('#confirmation').fill(password);
  await page.getByRole('button', { name: 'Hiện mật khẩu', exact: true }).click();
  assert.equal(await page.locator('#password').getAttribute('type'), 'text');
  await page.getByRole('button', { name: 'Ẩn mật khẩu', exact: true }).click();
  const registration = page.waitForResponse((response) => response.url().endsWith('/auth/register'));
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  const registrationResponse = await registration;
  assert.equal(registrationResponse.status(), 201, await registrationResponse.text());
  await page.getByText('Đăng ký thành công. Bạn có thể đăng nhập ngay.').waitFor();

  await page.goto(base + '/dashboard?from=browser');
  await page.waitForURL('**/login?**');
  await page.getByLabel('Email').fill(email);
  await page.locator('#password').fill('incorrect password');
  await page.route('**/api/v1/auth/login', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  const loading = page.getByRole('button', { name: 'Đang đăng nhập…' });
  await loading.waitFor();
  assert.ok(await loading.isDisabled());
  await page.getByText('Email hoặc mật khẩu không đúng.').waitFor();
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL('**/dashboard?from=browser');
  await page.getByRole('heading', { name: 'Chào Nguyễn Minh Anh!' }).waitFor();
  for (const width of [768, 375]) {
    await page.setViewportSize({ width, height: 812 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  const cookie = (await page.context().cookies()).find((value) => value.name === 'thiep_refresh');
  assert.equal(cookie?.httpOnly, true);
  assert.equal(cookie?.sameSite, 'Lax');
  assert.equal(cookie?.path, '/api/v1/auth');
  assert.equal(await page.evaluate(() => localStorage.length), 0);

  const restore = page.waitForResponse((response) => response.url().endsWith('/auth/refresh') && response.ok());
  await page.reload();
  await restore;
  await page.getByRole('heading', { name: 'Chào Nguyễn Minh Anh!' }).waitFor();
  await page.getByRole('link', { name: /Thiep · Trang chủ/ }).click();
  await new Promise((resolve) => setTimeout(resolve, 4200));
  const expired = page.waitForResponse((response) => response.url().endsWith('/users/me') && response.status() === 401);
  const autoRefresh = page.waitForResponse((response) => response.url().endsWith('/auth/refresh') && response.ok());
  const retried = page.waitForResponse((response) => response.url().endsWith('/users/me') && response.ok());
  await page.getByRole('link', { name: 'Tài khoản', exact: true }).click();
  await Promise.all([expired, autoRefresh, retried]);
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await page.waitForURL('**/login');
  assert.equal((await page.context().cookies()).find((value) => value.name === 'thiep_refresh'), undefined);

  await page.goto(base + '/khong-co-trang-nay');
  await page.getByRole('heading', { name: 'Không tìm thấy trang.' }).waitFor();
  const mobile = await browser.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, deviceScaleFactor: 1, hasTouch: true });
  for (const route of ['/', '/login', '/register']) {
    await mobile.goto(base + route);
    await mobile.locator('h1').waitFor();
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  }
  if (process.env.TEST_SCREENSHOTS) { 
    await mobile.screenshot({ path: process.env.TEST_SCREENSHOTS + '/register-mobile.png', fullPage: true });
  }
  console.log('Browser passed: registration, validation, loading, API errors, navigation guard, return URL, reload, automatic refresh, logout, cookie, SPA 404 and responsive layout.');
} finally {
  await browser.close();
}
