import { test, expect } from '../support/fixture.mjs';

const LONG_PORT = '/dev/serial/by-id/usb-FTDI_FT232R_USB_UART_A50285BI-if00-port0';

test.use({ viewport: { width: 1280, height: 1600 }, controller: '', morePorts: [[{ path: LONG_PORT, manufacturer: 'FTDI' }], {}] });

const originalWidget = ({ page }) => page.getByRole('region', { name: 'Connection widget', exact: true });
const strpsWidget = ({ page }) => page.getByRole('region', { name: 'Strps Connection widget', exact: true });
const button = (widget, name) => widget.getByRole('button', { name, exact: true });
const toggle = (widget, name) => widget.getByRole('switch', { name, exact: true });

async function addWidget(cnc) {
  const { page } = cnc;
  await expect(originalWidget(cnc)).toBeVisible();
  await page.getByRole('button', { name: /Manage Widgets/ }).last().click();
  await page.locator('.panel').filter({ hasText: 'Strps Connection Widget' }).locator('.react-toggle').click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  const widget = strpsWidget(cnc);
  await expect(button(widget, 'Refresh ports')).toBeEnabled();
  return widget;
}

async function selectPort(widget, name) {
  await widget.getByRole('combobox', { name: 'Port' }).click();
  await widget.getByRole('option', { name }).click();
}

async function selectLayout(widget, name) {
  await button(widget, 'More options').click();
  await widget.getByRole('menuitem', { name, exact: true }).click();
}

async function screenshot({ page }, name) {
  for (const mode of ['light', 'dark']) {
    await page.evaluate(value => document.documentElement.setAttribute('data-color-mode', value), mode);
    await page.waitForTimeout(300);
    await strpsWidget({ page }).screenshot({ path: test.info().outputPath(`${name}-${mode}.png`) });
  }
}

test('opens the port with the serial options, and disables the settings while it is open', async ({ cnc }) => {
  const widget = await addWidget(cnc);
  await expect(widget.getByRole('status')).toHaveText('Disconnected');
  await expect(button(widget, 'Open')).toBeDisabled();
  // Refresh does not open the selected port
  await toggle(widget, 'Connect automatically').click();
  await selectPort(widget, new RegExp(LONG_PORT));
  await screenshot(cnc, 'long');
  await widget.getByRole('combobox', { name: 'Port' }).click();
  await screenshot(cnc, 'menu');
  await widget.getByRole('option', { name: new RegExp(cnc.port) }).click();

  await toggle(widget, 'DTR on open').click();
  await widget.getByRole('group', { name: 'DTR' }).getByRole('button', { name: 'CLR' }).click();
  await toggle(widget, 'RTS on open').press('Space');
  await expect(widget.getByRole('group', { name: 'RTS' }).getByRole('button', { name: 'SET' })).toHaveAttribute('aria-pressed', 'true');
  await toggle(widget, 'RTS/CTS flow control').click();
  await button(widget, 'Refresh ports').click();
  await expect(button(widget, 'Refresh ports')).toBeEnabled();
  await screenshot(cnc, 'disconnected');

  await button(widget, 'Open').click();
  await expect(widget.getByRole('status')).toHaveText('Connected');
  await expect(widget.getByText(`${cnc.port} • 115200 baud`)).toBeVisible();
  expect(await cnc.openedPort()).toEqual({
    port: cnc.port,
    baudRate: 115200,
    rtscts: true,
    signals: { dtr: false, rts: true }
  });
  expect((await cnc.stats()).open).toBe(1);

  for (const name of ['Refresh ports', 'Grbl', 'Marlin', 'SET']) {
    await expect(button(widget, name).first()).toBeDisabled();
  }
  for (const name of ['DTR on open', 'RTS on open', 'RTS/CTS flow control']) {
    await expect(toggle(widget, name)).toBeDisabled();
  }
  await toggle(widget, 'Connect automatically').click();
  await expect(toggle(widget, 'Connect automatically')).toBeChecked();
  await screenshot(cnc, 'connected');

  await cnc.drop();
  await expect(widget.getByRole('status')).toHaveText('Reconnecting');
  await expect(button(widget, 'Close')).toBeDisabled();
  await screenshot(cnc, 'reconnecting');
  await cnc.release();
  await expect(widget.getByRole('status')).toHaveText('Connected', { timeout: 15000 });

  await button(widget, 'Close').click();
  await expect(widget.getByRole('status')).toHaveText('Disconnected');
  await expect(button(widget, 'Open')).toBeEnabled();
});

test('both connection widgets show the same connection and open the port one time', async ({ cnc }) => {
  const { page } = cnc;
  const widget = await addWidget(cnc);
  const original = originalWidget(cnc);

  // The settings of one widget show in the other widget
  await selectPort(widget, new RegExp(cnc.port));
  await expect(original.getByText(cnc.port, { exact: true })).toBeVisible();
  await button(widget, 'Marlin').click();
  await expect(button(original, 'Marlin')).toHaveClass(/btn-select/);
  await button(original, 'Grbl').click();
  await expect(button(widget, 'Grbl')).toHaveAttribute('aria-pressed', 'true');
  const autoConnect = original.getByRole('checkbox', { name: 'Connect automatically' });
  await toggle(widget, 'Connect automatically').click();
  await expect(autoConnect).not.toBeChecked();
  await autoConnect.click();
  await expect(toggle(widget, 'Connect automatically')).toBeChecked();

  // Click both buttons before the server answers
  await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('button')].filter(node => node.textContent.trim() === 'Open');
    buttons.forEach(node => node.click());
  });
  await expect(button(widget, 'Close')).toBeEnabled();
  await expect(button(original, 'Close')).toBeEnabled();
  expect((await cnc.stats()).open).toBe(1);

  await button(original, 'Close').click();
  await expect(button(widget, 'Open')).toBeEnabled();

  // Both widgets are ready to connect automatically after a reload
  await page.waitForTimeout(500);
  await page.reload();
  await expect(button(widget, 'Close')).toBeEnabled({ timeout: 10000 });
  await expect(button(original, 'Close')).toBeEnabled();
  await page.waitForTimeout(500);
  expect((await cnc.stats()).open).toBe(2);
});

test('the compact layout keeps all settings available and persists', async ({ cnc }) => {
  const { page } = cnc;
  const widget = await addWidget(cnc);
  await selectPort(widget, new RegExp(cnc.port));
  await toggle(widget, 'Connect automatically').click();
  await selectLayout(widget, 'Compact');

  const settings = button(widget, 'Connection settings');
  await expect(settings).toHaveAttribute('aria-expanded', 'false');
  await expect(widget.getByRole('switch')).toHaveCount(0);
  await screenshot(cnc, 'compact-disconnected');
  await settings.click();
  await expect(widget.getByRole('switch')).toHaveCount(4);
  await expect(button(widget, 'TinyG')).toBeEnabled();
  await screenshot(cnc, 'compact-settings');
  await settings.click();
  await widget.getByRole('combobox', { name: 'Baud rate' }).click();
  await page.screenshot({ path: test.info().outputPath('compact-menu-dark.png') });
  await widget.getByRole('option', { name: '57600' }).click();
  await button(widget, 'Open').click();
  await expect(widget.getByRole('status')).toHaveText('Connected');
  expect(await cnc.openedPort()).toMatchObject({ baudRate: 57600, rtscts: false });
  await screenshot(cnc, 'compact-connected');
  await button(widget, 'Close').click();
  await expect(button(widget, 'Open')).toBeEnabled();

  await page.waitForTimeout(500);
  await page.reload();
  await expect(settings).toBeVisible();
  await expect(button(widget, 'Open')).toBeEnabled();
  expect((await cnc.stats()).open).toBe(1);
});
