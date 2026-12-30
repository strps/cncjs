/* eslint-env jest */
import config from '../../configstore';
import { getChannel } from '../channels';
import ChannelError from '../ChannelError';
import Notifier from '../Notifier';

jest.mock('../../../lib/logger', () => () => ({ error: jest.fn() }));
jest.mock('../../../lib/delay', () => jest.fn(() => Promise.resolve()));
jest.mock('../../configstore', () => ({ __esModule: true, default: { get: jest.fn() } }));
jest.mock('../channels', () => ({ __esModule: true, getChannel: jest.fn() }));

const delay = jest.requireMock('../../../lib/delay');

let sends;
let notifier;
let settings;

const record = (fields) => ({ id: '1', type: 'a', name: 'A', enabled: true, events: ['alarm'], config: {}, ...fields });
const flush = () => Promise.all([...notifier.queues.values()]);

beforeEach(() => {
  delay.mockClear();
  sends = { a: jest.fn(() => Promise.resolve()), b: jest.fn(() => Promise.resolve()) };
  getChannel.mockImplementation(type => sends[type] && { send: sends[type] });
  settings = { 'notifier.channels': [record()] };
  config.get.mockImplementation((key, defaultValue) => settings[key] ?? defaultValue);
  notifier = new Notifier();
});

test('sends what a watched controller reports, with the port and level', async () => {
  let detector;
  notifier.watch('/dev/ttyUSB0', { addConnection: connection => {
    detector = connection;
  } });
  detector.emit('serialport:read', 'ALARM:1 (Hard limit)');
  await flush();
  expect(sends.a).toHaveBeenCalledWith(
    expect.objectContaining({ event: 'alarm', level: 'critical', title: 'Alarm', message: 'ALARM:1 (Hard limit)', port: '/dev/ttyUSB0', job: null }),
    {},
    { signal: expect.any(AbortSignal) }
  );
});

test('sends only to enabled channels that subscribe to the event', async () => {
  settings['notifier.channels'] = [
    record(),
    record({ id: '2', type: 'b', events: ['finish'] }),
    record({ id: '3', type: 'b', enabled: false }),
  ];
  notifier.dispatch({ event: 'alarm' });
  await flush();
  expect(sends.a).toHaveBeenCalledTimes(1);
  expect(sends.b).not.toHaveBeenCalled();
});

test('sends nothing when the notifier is disabled', () => {
  settings['notifier.enabled'] = false;
  notifier.dispatch({ event: 'alarm' });
  expect(notifier.queues.size).toBe(0);
});

test('retries a temporary failure and uses the requested delay', async () => {
  sends.a
    .mockRejectedValueOnce(new ChannelError('busy', { retryable: true, retryAfter: 3000 }))
    .mockRejectedValueOnce(new ChannelError('busy', { retryable: true, retryAfter: 3600000 }));
  notifier.dispatch({ event: 'alarm' });
  await flush();
  expect(sends.a).toHaveBeenCalledTimes(3);
  expect(delay.mock.calls).toEqual([[3000], [60000]]);
});

test('stops after five attempts, and does not retry a permanent failure', async () => {
  sends.a.mockRejectedValue(new ChannelError('busy', { retryable: true }));
  notifier.dispatch({ event: 'alarm' });
  await flush();
  expect(sends.a).toHaveBeenCalledTimes(5);

  sends.a.mockClear().mockRejectedValue(new ChannelError('wrong token'));
  notifier.dispatch({ event: 'alarm' });
  await flush();
  expect(sends.a).toHaveBeenCalledTimes(1);
});

test('keeps the order in a channel, and a slow channel does not delay the others', async () => {
  settings['notifier.channels'] = [record(), record({ id: '2', type: 'b' })];
  let release;
  sends.a.mockReturnValueOnce(new Promise(resolve => {
    release = resolve;
  }));
  notifier.dispatch({ event: 'alarm', message: 'first' });
  notifier.dispatch({ event: 'alarm', message: 'second' });
  await notifier.queues.get('2');
  expect(sends.b).toHaveBeenCalledTimes(2);
  expect(sends.a).toHaveBeenCalledTimes(1);

  release();
  await flush();
  expect(sends.a.mock.calls.map(([{ message }]) => message)).toEqual(['first', 'second']);
  expect(notifier.queues.size).toBe(0);
});

test('gives up on a channel that does not respond', async () => {
  jest.useFakeTimers();
  let signal;
  sends.a.mockImplementation((notification, channelConfig, options) => {
    signal = options.signal;
    return new Promise(() => {});
  });
  const result = expect(notifier.test(record())).rejects.toMatchObject({ retryable: true });
  jest.advanceTimersByTime(15000);
  await result;
  expect(signal.aborted).toBe(true);
  jest.useRealTimers();
});

test('reports a failed test message without a retry', async () => {
  sends.a.mockRejectedValue(new ChannelError('busy', { retryable: true }));
  await expect(notifier.test(record())).rejects.toThrow('busy');
  await expect(notifier.test(record({ type: 'x' }))).rejects.toThrow('Unknown channel type');
  expect(sends.a).toHaveBeenCalledTimes(1);
});
