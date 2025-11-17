import { test, expect } from '@playwright/test';

test.describe('Dashboard', () => {
  test('should load dashboard page', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle('SFNS');
    await expect(page.locator('h1')).toContainText('Dashboard');
  });

  test('should display node statistics', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('text=Total Nodes')).toBeVisible();
    await expect(page.locator('text=Active Alerts')).toBeVisible();
    await expect(page.locator('text=Failover Success Rate')).toBeVisible();
  });

  test('should display nodes overview table', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('table')).toBeVisible();
    await expect(page.locator('th')).toContainText('Name');
  });
});

test.describe('Navigation', () => {
  test('should navigate to nodes page', async ({ page }) => {
    await page.goto('/');
    await page.click('text=Nodes');
    await expect(page).toHaveURL('/nodes');
    await expect(page.locator('h1')).toContainText('Node Management');
  });

  test('should navigate to alerts page', async ({ page }) => {
    await page.goto('/');
    await page.click('text=Alerts');
    await expect(page).toHaveURL('/alerts');
    await expect(page.locator('h1')).toContainText('Alerts');
  });

  test('should navigate to failover page', async ({ page }) => {
    await page.goto('/');
    await page.click('text=Failover');
    await expect(page).toHaveURL('/failover');
    await expect(page.locator('h1')).toContainText('Failover Management');
  });
});

test.describe('Responsive Design', () => {
  test('should be responsive on mobile', async ({ page }) => {
    page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('should be responsive on tablet', async ({ page }) => {
    page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
  });

  test('should be responsive on desktop', async ({ page }) => {
    page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
  });
});
