import { test, expect } from '../support/fixture.mjs';

test('header tabs switch between the workspace and the settings', async ({ cnc }) => {
  const { page } = cnc;
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  const workspace = nav.getByRole('link', { name: 'Workspace' });
  const settings = nav.getByRole('link', { name: 'Settings' });

  await expect(workspace).toHaveAttribute('aria-current', 'page');
  await settings.click();
  await expect(page).toHaveURL(/#\/settings/);
  await expect(settings).toHaveAttribute('aria-current', 'page');
  await expect(workspace).not.toHaveAttribute('aria-current', 'page');
  await cnc.screenshot('settings');
  await workspace.click();
  await expect(page).toHaveURL(/#\/workspace/);

  // The tabs stay in the header row, clear of the toolbar, at each width
  for (const width of [1280, 1024, 1023, 800, 768, 600]) {
    await page.setViewportSize({ width, height: 800 });
    await cnc.screenshot(`workspace-${width}`);
    const tabs = await nav.boundingBox();
    expect(tabs.y + tabs.height).toBeLessThanOrEqual(50);
    expect(tabs.x + tabs.width).toBeLessThanOrEqual(width);
    const header = await page.locator('.navbar-fixed-top').boundingBox();
    expect(header.height, `header height at ${width}px`).toBeLessThanOrEqual(51);
  }
});
