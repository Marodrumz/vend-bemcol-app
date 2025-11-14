import { test, expect } from '@playwright/test';

test('home renders', async ({ page }) => {
  await page.goto('http://localhost:5173/');
  await expect(page.getByText('Buy Token')).toBeVisible();
});
