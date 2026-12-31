import { test, expect } from '../support/fixture.mjs';

async function openWidget(cnc) {
  const { page } = cnc;
  await page.getByRole('button', { name: /Manage Widgets/ }).last().click();
  await page.locator('.panel').filter({ hasText: 'Strps Spindle Widget' }).locator('.react-toggle').click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();

  const connection = page.getByRole('region', { name: 'Connection widget' });
  const port = connection.locator('.form-group').filter({ hasText: 'Port' }).first();
  await port.locator('.Select-control').click();
  await port.getByRole('option', { name: cnc.port, exact: true }).click();
  await connection.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(connection.getByRole('button', { name: 'Close', exact: true })).toBeEnabled();

  const widget = page.locator('[data-widget-id="strps-spindle"]');
  await expect(widget.getByRole('button', { name: /M5/ })).toBeDisabled();
  await cnc.startGrbl();
  await expect(widget.getByRole('button', { name: /M5/ })).toBeEnabled();
  return widget;
}

async function selectLayout(widget, name) {
  await widget.getByRole('button', { name: 'More options' }).click();
  await widget.getByRole('menuitem', { name, exact: true }).click();
}

// Returns the spindle and coolant traffic since the last call
const traffic = async (cnc) => (await cnc.written()).filter(text => /^M\d|^[\x99-\x9d]$/.test(text));

test('the buttons send the commands of the spindle, the coolant and the override', async ({ cnc }) => {
  const widget = await openWidget(cnc);
  const speed = widget.getByRole('spinbutton', { name: 'Spindle speed' });
  await expect(speed).toHaveAttribute('max', '18000'); // $30
  await speed.fill('12000');
  await widget.getByRole('button', { name: 'Increase spindle speed' }).click();
  await expect(speed).toHaveValue('13000');
  await traffic(cnc);

  const press = async (name, expected) => {
    await widget.getByRole('button', { name }).click();
    await expect.poll(() => traffic(cnc)).toEqual([expected]);
  };

  await press(/M3/, 'M3 S13000\n');
  await expect(widget.getByRole('button', { name: /M3/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(widget.getByRole('img', { name: '13000' })).toBeVisible();

  // A new speed is not sent before the next M3 or M4
  await speed.fill('99999');
  await expect(speed).toHaveValue('18000');
  await cnc.page.waitForTimeout(300);
  expect(await traffic(cnc)).toEqual([]);
  await press(/M4/, 'M4 S18000\n');
  await press(/M7/, 'M7\n');
  await press(/M8/, 'M8\n');
  await expect(widget.getByRole('button', { name: /M7/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(widget.getByRole('button', { name: /M8/ })).toHaveAttribute('aria-pressed', 'true');
  await press('Change spindle override by 10%', '\x9a');
  await press('Change spindle override by -1%', '\x9d');
  await expect(widget.getByText('109%', { exact: true })).toBeVisible();
  await press('Reset spindle override', '\x99');
  await press(/M9/, 'M9\n');
  await press(/M5/, 'M5\n');
  await expect(widget.getByRole('img', { name: '0', exact: true })).toBeVisible();
});

test('the menu selects one of three layouts and the selection persists', async ({ cnc }) => {
  const { page } = cnc;
  const widget = await openWidget(cnc);
  const slider = widget.getByRole('slider', { name: 'Spindle speed slider' });

  const screenshot = async (name) => {
    for (const mode of ['light', 'dark']) {
      await page.evaluate(value => document.documentElement.setAttribute('data-color-mode', value), mode);
      await page.mouse.move(0, 0);
      await page.waitForTimeout(300);
      await widget.screenshot({ path: test.info().outputPath(`${name}-${mode}.png`) });
    }
  };

  await widget.getByRole('spinbutton', { name: 'Spindle speed' }).fill('12000');
  await widget.getByRole('button', { name: /M3/ }).click();
  await widget.getByRole('button', { name: /M7/ }).click();
  await expect(widget.getByRole('img', { name: '12000' })).toBeVisible();
  await screenshot('gauge');

  // The digits do not cover the field
  await widget.getByRole('spinbutton', { name: 'Spindle speed' }).click();
  await widget.getByRole('button', { name: /M4/ }).click();
  await widget.getByRole('spinbutton', { name: 'Spindle speed' }).click();
  await screenshot('typing');

  await selectLayout(widget, 'Speed slider');
  await expect(slider).toHaveValue('12000');
  await slider.press('ArrowRight');
  await expect(widget.getByRole('spinbutton', { name: 'Spindle speed' })).toHaveValue('12100');
  await widget.getByRole('button', { name: '9000', exact: true }).click();
  await expect(slider).toHaveValue('9000');
  await screenshot('slider');

  await selectLayout(widget, 'Compact');
  await expect(slider).toHaveCount(0);
  await expect(widget.getByRole('button', { name: 'Reset spindle override' })).toHaveCount(0);
  await expect(widget.getByRole('button', { name: /M5/ })).toBeEnabled();
  await screenshot('compact');

  await page.waitForTimeout(500);
  await page.reload();
  await expect(widget.getByRole('button', { name: /M5/ })).toBeVisible();
  await expect(widget.getByRole('button', { name: 'Reset spindle override' })).toHaveCount(0);
  await expect(widget.getByRole('spinbutton', { name: 'Spindle speed' })).toHaveValue('9000');
});
