import { test, expect } from '../support/fixture.mjs';

test('the Strps Axes widget is optional and keeps its own settings', async ({ cnc }) => {
  const { page } = cnc;
  const original = page.locator('[data-widget-id="axes"]');
  const strps = page.locator('[data-widget-id="strps-axes"]');

  await expect(original).toBeVisible();
  await expect(strps).toHaveCount(0);

  await page.getByRole('button', { name: /Manage Widgets/ }).last().click();
  await page.locator('.panel').filter({ hasText: 'Strps Axes Widget' }).locator('.react-toggle').click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await expect(strps.getByRole('region', { name: 'Strps Axes widget' })).toBeVisible();

  await strps.getByRole('button', { name: 'Collapse' }).click();
  await expect(strps.getByRole('button', { name: 'Expand' })).toBeVisible();
  await expect(original.getByRole('button', { name: 'Collapse' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const { widgets } = JSON.parse(localStorage.cnc).state;
    return [widgets['strps-axes'].minimized, widgets.axes.minimized];
  })).toEqual([true, false]);

  await page.reload();
  await expect(strps.getByRole('button', { name: 'Expand' })).toBeVisible();
  await strps.getByRole('button', { name: 'Expand' }).click();
  await expect(original.getByRole('button', { name: 'Collapse' })).toBeVisible();

  // The keypad has the jog buttons of these axes
  await expect(strps.getByRole('button', { name: /^Move [XYZ] (backward|forward)$/ })).toHaveCount(0);
  await expect(strps.getByRole('button', { name: /^Zero out [XYZ] work offsets$/ })).toHaveCount(3);

  // The units, step and step buttons share one row, above the jog buttons
  const box = locator => locator.boundingBox();
  const units = await box(strps.getByRole('button', { name: 'G21 (mm)' }));
  const step = await box(strps.getByRole('button', { name: '1 mm', exact: true }));
  const minus = await box(strps.getByRole('button', { name: 'Decrease step size' }));
  const plus = await box(strps.getByRole('button', { name: 'Increase step size' }));
  const jog = await box(strps.getByRole('button', { name: 'Move Y positive' }));
  const middle = ({ y, height }) => y + height / 2;
  for (const control of [step, minus, plus]) {
    expect(Math.abs(middle(control) - middle(units))).toBeLessThan(3);
  }
  expect(jog.y).toBeGreaterThanOrEqual(units.y + units.height);

  await strps.scrollIntoViewIfNeeded();
  await cnc.screenshot('strps-axes');
});
