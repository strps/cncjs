/* eslint-env jest */
import GrblSimulator from '../../../../../grbl-simulator/grbl-simulator';
import config from '../../../services/configstore';
import { createController } from '../../__tests__/helpers/createController';
import GrblController from '../GrblController';

const CANCEL = '\x85';
const controllers = [];
const simulators = [];

const setup = (activeState = 'Idle') => {
  jest.spyOn(config, 'get').mockImplementation((key, defaultValue) => defaultValue);
  const { controller, writes } = createController(GrblController);
  clearInterval(controller.queryTimer);
  controllers.push(controller);
  controller.runner.parse(`<${activeState}|MPos:0.000,0.000,0.000|FS:0,0>`);
  writes.length = 0; // the initial `$$` query
  return { controller, written: () => writes.map(({ data }) => data) };
};

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  controllers.splice(0).forEach(controller => controller.destroy());
  // The simulator runs a planner loop that would keep the process alive
  simulators.splice(0).forEach(simulator => simulator.destroy());
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const X = { axes: { X: 1 }, feedrate: 1200 };
const X_LINE = '$J=G91 G21 X1.0000 F1200\n'; // 20 mm/s for 50 ms

test('sends one segment for each response and cancels the jog on stop', () => {
  const { controller, written } = setup();

  controller.command('jog:start', X);
  expect(written()).toEqual([X_LINE]);
  controller.runner.parse('ok');
  expect(written()).toEqual([X_LINE, X_LINE]);

  controller.command('jog:stop');
  expect(written()).toEqual([X_LINE, X_LINE, CANCEL]);

  // The response to the last segment cancels that segment, and sends no more motion
  controller.runner.parse('ok');
  controller.runner.parse('ok');
  expect(written()).toEqual([X_LINE, X_LINE, CANCEL, CANCEL]);
});

test('splits the feed rate between the axes of a diagonal jog', () => {
  const { controller, written } = setup();
  controller.command('jog:start', { axes: { X: -1, Y: 1 }, feedrate: 1200 });
  expect(written()).toEqual(['$J=G91 G21 X-0.7071 Y0.7071 F1200\n']);
});

test('sends longer segments when the acceleration is low', () => {
  const { controller, written } = setup();
  controller.runner.parse('$120=5.000');
  controller.command('jog:start', X);
  expect(written()).toEqual(['$J=G91 G21 X2.8571 F1200\n']);
});

test('stops when the client goes silent, and continues while it does not', () => {
  const { controller, written } = setup();
  controller.command('jog:start', X);
  jest.advanceTimersByTime(400);
  controller.command('jog:keepalive');
  jest.advanceTimersByTime(400);
  expect(written()).not.toContain(CANCEL);
  jest.advanceTimersByTime(100);
  expect(written()).toEqual([X_LINE, CANCEL]);

  // A late keepalive does not start the motion again
  controller.command('jog:keepalive');
  controller.runner.parse('ok');
  controller.runner.parse('ok');
  expect(written()).toEqual([X_LINE, CANCEL, CANCEL]);
});

test.each([
  ['an error', (controller) => controller.runner.parse('error:15')],
  ['an alarm', (controller) => controller.runner.parse('ALARM:1')],
  ['a feed hold', (controller) => controller.command('feedhold')],
  ['a reset', (controller) => controller.command('reset')],
])('sends no more segments after %s', (name, interrupt) => {
  const { controller, written } = setup();
  controller.command('jog:start', X);
  interrupt(controller);
  controller.runner.parse('ok');
  expect(written().filter(data => data === X_LINE)).toHaveLength(1);
});

test('stop still cancels the buffered motion after an error ended the session', () => {
  const { controller, written } = setup();
  controller.command('jog:start', X);
  controller.runner.parse('error:15');
  controller.command('jog:stop');
  expect(written()).toEqual([X_LINE, CANCEL]);
});

test.each(['Run', 'Hold', 'Alarm', 'Home', 'Door', 'Check', 'Sleep'])('does not start in the %s state', (activeState) => {
  const { controller, written } = setup(activeState);
  controller.command('jog:start', X);
  expect(written()).toEqual([]);
});

test('does not start while a program runs or is paused', () => {
  const { controller, written } = setup();
  controller.workflow.start();
  controller.command('jog:start', X);
  controller.workflow.pause();
  controller.command('jog:start', X);
  expect(written()).toEqual([]);
});

test.each([
  [undefined],
  [{ axes: {}, feedrate: 100 }],
  [{ axes: { X: 5 }, feedrate: 100 }],
  [{ axes: { 'X1\n$H': 1 }, feedrate: 100 }],
  [{ axes: { X: 1 }, feedrate: 0 }],
  [{ axes: { X: 1 }, feedrate: '100\n$H' }],
  [{ axes: { X: 1 } }],
])('rejects invalid parameters: %j', (options) => {
  const { controller, written } = setup();
  controller.command('jog:start', options);
  expect(written()).toEqual([]);
});

test('jogs FluidNC, which reports a Grbl startup message', () => {
  const { controller, written } = setup();
  controller.runner.parse('Grbl 3.7 [FluidNC v3.7.17 (wifi) \'$\' for help]');
  controller.command('jog:start', X);
  expect(written()).toEqual([X_LINE]);
});

test('moves the simulator while the button is held and stops it on release', async () => {
  jest.useRealTimers();
  const { controller } = setup();
  const simulator = new GrblSimulator();
  simulators.push(simulator);
  const parse = response => controller.runner && controller.runner.parse(String(response).trim());
  controller.connection.write = (data) => {
    if (data.length === 1) {
      simulator.processRealtimeCommand(data);
    } else {
      simulator.processLineAsync(data.trim(), parse);
    }
  };
  const wait = ms => new Promise(resolve => {
    setTimeout(resolve, ms);
  });

  controller.command('jog:start', X);
  const keepalive = setInterval(() => controller.command('jog:keepalive'), 100);
  await wait(800);
  clearInterval(keepalive);
  controller.command('jog:stop');
  await wait(200);
  const { x } = simulator.machinePosition;
  // 20 mm/s for 800 ms, less the pauses of the simulator between segments
  expect(x).toBeGreaterThan(8);
  expect(x).toBeLessThan(18);
  await wait(300);
  expect(simulator.machinePosition.x).toBe(x);
  expect(simulator.machineState).toBe('Idle');
});
