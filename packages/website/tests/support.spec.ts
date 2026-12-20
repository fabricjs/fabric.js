import { expect, test } from '@playwright/test';

test('the support message stays separate from a blocked placement', async ({
  page,
}) => {
  // Serve the production build without contacting the provider.
  await page.route('**/*', (route) => {
    const { origin, pathname } = new URL(route.request().url());
    if (origin === 'https://fabric.test') {
      const file = pathname === '/' ? '/index.html' : pathname;
      return route.fulfill({ path: `packages/website/dist${file}` });
    }
    return route.abort();
  });
  await page.goto('https://fabric.test/');
  await page.addStyleTag({
    content:
      '.ads-placeholder, #sponsor-placement { display: none !important }',
  });

  const slot = page.locator('.header-slot');
  const height = () => slot.evaluate((el) => el.getBoundingClientRect().height);
  const reserved = await height();
  const reminder = page.locator('#support-fabricjs #gentle-reminder');
  await expect(reminder).toBeVisible();
  await expect(reminder).toContainText('Do you like fabricJS?');
  await expect(reminder).toContainText('❤️ Thank You!');
  await expect(reminder.locator('br')).toHaveCount(3);
  await expect(reminder).toHaveClass('reminder show');
  expect(await height()).toBe(reserved);
});
