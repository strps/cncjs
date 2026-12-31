import { test, expect } from '../support/fixture.mjs';

async function openWidget(cnc) {
  const { page } = cnc;
  await page.getByRole('button', { name: /Manage Widgets/ }).last().click();
  await page.locator('.panel').filter({ hasText: 'Strps Console Widget' }).locator('.react-toggle').click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();

  const widget = page.locator('[data-widget-id="strps-console"]');
  await expect(widget.getByText('No serial connection')).toBeVisible();

  const connection = page.getByRole('region', { name: 'Connection widget' });
  const port = connection.locator('.form-group').filter({ hasText: 'Port' }).first();
  await port.locator('.Select-control').click();
  await port.getByRole('option', { name: cnc.port, exact: true }).click();
  await connection.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(connection.getByRole('button', { name: 'Close', exact: true })).toBeEnabled();
  await cnc.startGrbl();

  const output = widget.getByRole('log', { name: 'Console output' });
  await expect(output.getByText("Grbl 1.1h ['$' for help]")).toBeVisible();
  // The server reads the settings after the startup message
  await expect(output.getByText(/^\$30=18000/)).toBeVisible();
  await widget.getByRole('button', { name: 'Clear console' }).click();
  await expect(output).toBeEmpty();
  await cnc.written();

  const input = widget.getByRole('textbox', { name: 'Command' });
  const send = async (command) => {
    await input.fill(command);
    await input.press('Enter');
  };
  return { widget, output, input, send };
}

async function selectLayout(widget, name) {
  await widget.getByRole('button', { name: 'More options' }).click();
  await widget.getByRole('menuitem', { name, exact: true }).click();
}

// Returns the lines since the last call, without the parser state queries of the server
const written = async (cnc) => (await cnc.written()).filter(text => text !== '$G\n');

const screenshot = async (cnc, widget, name) => {
  for (const mode of ['light', 'dark']) {
    await cnc.page.evaluate(value => document.documentElement.setAttribute('data-color-mode', value), mode);
    await widget.screenshot({ path: test.info().outputPath(`${name}-${mode}.png`) });
  }
};

test('the message feed shows the reply of each command', async ({ cnc }) => {
  const { widget, output, input, send } = await openWidget(cnc);
  const row = (text) => output.locator('> div').filter({ hasText: text });

  await input.fill('G21 G90');
  await widget.getByRole('button', { name: 'Send' }).click();
  await expect(input).toHaveValue('');
  await expect(row('G21 G90').getByRole('img', { name: 'OK' })).toBeVisible();
  expect(await written(cnc)).toEqual(['G21 G90\n']);

  await send('G1 X500');
  await expect(row('G1 X500').getByRole('img', { name: 'Error' })).toBeVisible();
  await expect(row('G1 X500')).toContainText('error:22');
  await expect(row('G1 X500')).toContainText('Undefined feed rate');

  await send('G4 P2');
  await expect(row('G4 P2').getByRole('img', { name: 'Pending' })).toBeVisible();
  await send('<b>x</b>');
  await expect(output.getByText('<b>x</b>')).toBeVisible();
  await expect(row('G4 P2').getByRole('img', { name: 'OK' })).toBeVisible();

  // The realtime command goes out without a newline, and has no reply of its own
  await cnc.written();
  await send('?');
  await expect(output.getByText(/^<Idle\|MPos:/)).toBeVisible();
  await expect(row(/^> \?/).getByRole('img', { name: 'Unknown' })).toBeVisible();
  expect(await written(cnc)).toEqual([]);

  // History
  await input.press('ArrowUp');
  await expect(input).toHaveValue('?');
  await widget.getByRole('button', { name: 'Previous command' }).click();
  await widget.getByRole('button', { name: 'Previous command' }).click();
  await expect(input).toHaveValue('G4 P2');
  await input.press('ArrowDown');
  await expect(input).toHaveValue('<b>x</b>');
  await input.press('ArrowDown');
  await widget.getByRole('button', { name: 'Next command' }).click();
  await expect(input).toHaveValue('');

  await widget.getByRole('button', { name: 'Clear console' }).click();
  await expect(output).toBeEmpty();
});

test('the output follows the new lines only at the bottom', async ({ cnc }) => {
  const { output, send } = await openWidget(cnc);
  const distance = () => output.evaluate(node => node.scrollHeight - node.scrollTop - node.clientHeight);
  for (let i = 0; i < 12; ++i) {
    await send(`G0 X${i}`);
  }
  await expect(output.getByText('> G0 X11', { exact: true })).toBeInViewport();
  expect(await distance()).toBeLessThan(2);

  await output.evaluate(node => {
    node.scrollTop = 0;
  });
  await send('G0 X99');
  await expect(output.getByText('> G0 X99', { exact: true })).toHaveCount(1);
  expect(await output.evaluate(node => node.scrollTop)).toBe(0);
});

test('the three layouts share the output, and the selected layout persists', async ({ cnc }) => {
  const { page } = cnc;
  const { widget, output, input, send } = await openWidget(cnc);
  const errors = widget.getByRole('button', { name: /^Errors/ });
  const quick = widget.getByRole('group', { name: 'Quick commands' });

  await send('G21 G90');
  await send('G0 X10 Y25');
  await send('$I');
  await send('G1 X500');
  await expect(output.getByText('error:22')).toBeVisible();
  await send('G4 P2');
  await input.fill('G0 Z5');
  await expect(output.getByRole('img', { name: 'Pending' })).toBeVisible();
  await screenshot(cnc, widget, 'feed');
  await expect(output.getByRole('img', { name: 'Pending' })).toHaveCount(0);

  await selectLayout(widget, 'Terminal');
  await expect(output.getByText('ok', { exact: true })).toHaveCount(4);
  await expect(output.getByText('error:22')).toBeVisible();
  await expect(quick).toHaveCount(0);
  await screenshot(cnc, widget, 'terminal');

  await selectLayout(widget, 'Filters and quick commands');
  await expect(errors).toHaveText('Errors1');
  await expect(output.getByText('ok', { exact: true })).toHaveCount(4);
  await screenshot(cnc, widget, 'filters');

  // The output fills the full screen, and the other parts stay visible
  await widget.getByRole('button', { name: 'Enter full screen' }).click();
  await expect.poll(async () => (await output.boundingBox()).height).toBeGreaterThan(330);
  await expect(input).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: test.info().outputPath('fullscreen.png') });
  await widget.getByRole('button', { name: 'Exit full screen' }).click();

  await widget.getByRole('button', { name: 'Sent', exact: true }).click();
  await expect(output.getByText('G0 X10 Y25')).toBeVisible();
  await expect(output.getByText('ok', { exact: true })).toHaveCount(0);
  await widget.getByRole('button', { name: 'Replies', exact: true }).click();
  await expect(output.getByText('G0 X10 Y25')).toHaveCount(0);
  await expect(output.getByText('ok', { exact: true })).toHaveCount(4);
  await errors.click();
  await expect(output.getByText('ok', { exact: true })).toHaveCount(0);
  await expect(output.getByText('G1 X500')).toBeVisible();
  await expect(output.getByText('error:22')).toBeVisible();
  await screenshot(cnc, widget, 'errors');

  await widget.getByRole('button', { name: 'Clear console' }).click();
  await expect(errors).toHaveText('Errors');
  await widget.getByRole('button', { name: 'All', exact: true }).click();
  await expect(quick.getByRole('button', { name: '$H', exact: true })).toHaveAttribute('title', 'Homing ($H)');
  await cnc.written();
  for (const command of ['$$', '$H', '$X', '$I']) {
    await quick.getByRole('button', { name: command, exact: true }).click();
    await expect.poll(() => written(cnc)).toEqual([`${command}\n`]);
  }
  await quick.getByRole('button', { name: '$G', exact: true }).click();
  await expect(output.getByText(/^\[GC:G0/)).toBeVisible();
  await quick.getByRole('button', { name: '?', exact: true }).click();
  await expect(output.getByText(/^<Idle\|MPos:/)).toBeVisible();

  await page.waitForTimeout(500);
  await page.reload();
  await expect(widget.getByRole('group', { name: 'Console filter' })).toBeVisible();
});
