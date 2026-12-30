import { test, expect } from '../support/fixture.mjs';

const CANCEL = '\x85';
const SEGMENT = '$J=G91 G21 X0.8333 F1000\n';

// Returns the jog traffic since the last call
const jogTraffic = async (cnc) => (await cnc.written()).filter(text => text.startsWith('$J=') || text === CANCEL);

async function openWidget(cnc) {
  const { page } = cnc;
  await page.getByRole('button', { name: /Manage Widgets/ }).last().click();
  await page.locator('.panel').filter({ hasText: 'Strps Axes Widget' }).locator('.react-toggle').click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();

  const connection = page.getByRole('region', { name: 'Connection widget' });
  const port = connection.locator('.form-group').filter({ hasText: 'Port' }).first();
  await port.locator('.Select-control').click();
  await port.getByRole('option', { name: cnc.port, exact: true }).click();
  await connection.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(connection.getByRole('button', { name: 'Close', exact: true })).toBeEnabled();
  await cnc.startGrbl();

  const strps = page.locator('[data-widget-id="strps-axes"]');
  const jogX = strps.getByRole('button', { name: 'Move X positive', exact: true });
  await expect(jogX).toBeEnabled();
  await jogX.scrollIntoViewIfNeeded();
  return { strps, jogX };
}

const center = async (locator) => {
  const { x, y, width, height } = await locator.boundingBox();
  return { x: x + width / 2, y: y + height / 2 };
};

async function expectJoggedAndStopped(cnc) {
  const traffic = await jogTraffic(cnc);
  expect(traffic.filter(text => text === SEGMENT).length).toBeGreaterThan(3);
  expect(traffic.at(-1)).toBe(CANCEL);
  await cnc.page.waitForTimeout(700);
  expect(await jogTraffic(cnc)).toEqual([]);
}

test('a click sends one jog command in the step mode', async ({ cnc }) => {
  const { jogX } = await openWidget(cnc);
  await jogTraffic(cnc);
  await jogX.click();
  await cnc.page.waitForTimeout(300);
  expect(await jogTraffic(cnc)).toEqual(['$J=G91 G21 X1 F1000\n']);
});

test('the continuous mode jogs only while the button is held', async ({ cnc }) => {
  const { page } = cnc;
  const { strps, jogX } = await openWidget(cnc);
  await strps.getByRole('button', { name: 'Continuous' }).click();
  await jogTraffic(cnc);
  let { x, y } = await center(jogX);

  // The pointer leaves the button before the release
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(900);
  await expect(jogX).toBeEnabled();
  await strps.screenshot({ path: test.info().outputPath('light.png') });
  await page.evaluate(() => document.documentElement.setAttribute('data-color-mode', 'dark'));
  await strps.screenshot({ path: test.info().outputPath('dark.png') });
  await page.mouse.move(x - 300, y);
  await page.mouse.up();
  await page.waitForTimeout(200);
  await expectJoggedAndStopped(cnc);

  // The screenshots can scroll the page
  await jogX.scrollIntoViewIfNeeded();
  ({ x, y } = await center(jogX));

  // Touch, held long enough for a long press
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await page.waitForTimeout(900);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(200);
  await expectJoggedAndStopped(cnc);

  // The browser loses the server while the button is held
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(500);
  await cnc.drop();
  await page.waitForTimeout(800);
  await expectJoggedAndStopped(cnc);
  await cnc.release();
  await page.mouse.up();
});

test('each jog button moves in the direction that it shows', async ({ cnc }) => {
  const { page } = cnc;
  const { strps } = await openWidget(cnc);
  await jogTraffic(cnc);
  const directions = {
    'Move X positive': 'X1',
    'Move X positive Y positive': 'X1 Y1',
    'Move Y positive': 'Y1',
    'Move X negative Y positive': 'X-1 Y1',
    'Move X negative': 'X-1',
    'Move X negative Y negative': 'X-1 Y-1',
    'Move Y negative': 'Y-1',
    'Move X positive Y negative': 'X1 Y-1',
    'Move Z positive': 'Z1',
    'Move Z negative': 'Z-1'
  };
  const wheel = await center(strps.getByRole('button', { name: 'X0Y0' }));
  for (const [name, words] of Object.entries(directions)) {
    const button = strps.getByRole('button', { name, exact: true });
    await button.click();
    await expect.poll(() => jogTraffic(cnc)).toEqual([`$J=G91 G21 ${words} F1000\n`]);

    // The button is on the side of the wheel that it moves to
    if (!words.includes('Z')) {
      const { x, y } = await center(button);
      const side = (offset) => (Math.abs(offset) < 5 ? 0 : Math.sign(offset));
      expect([side(x - wheel.x), side(wheel.y - y)], name).toEqual([
        Number((words.match(/X(-?1)/) || [0, 0])[1]),
        Number((words.match(/Y(-?1)/) || [0, 0])[1])
      ]);
    }
  }

  // The zero button is in the middle of the Z buttons
  const zero = await center(strps.getByRole('button', { name: 'Z0', exact: true }));
  const up = await center(strps.getByRole('button', { name: 'Move Z positive' }));
  expect(Math.abs(zero.x - up.x)).toBeLessThan(1);

  // The line between two segments belongs to no button
  const { x: segmentX } = await center(strps.getByRole('button', { name: 'Move X positive', exact: true }));
  const radius = segmentX - wheel.x;
  const angle = Math.PI / 8;
  await page.mouse.click(wheel.x + radius * Math.cos(angle), wheel.y - radius * Math.sin(angle));
  await page.waitForTimeout(300);
  expect(await jogTraffic(cnc)).toEqual([]);
});
