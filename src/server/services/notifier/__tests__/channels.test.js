/* eslint-env jest */
import nodemailer from 'nodemailer';
import request from 'superagent';
import channels, { getChannel } from '../channels';
import resolveConfig from '../resolveConfig';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));
jest.mock('superagent', () => ({ post: jest.fn() }));

const SECRET = 'top-secret';
const notification = {
  event: 'alarm',
  level: 'critical',
  title: 'Alarm',
  message: 'ALARM:1 (Hard limit)',
  port: '/dev/ttyUSB0',
  time: 0,
  job: { name: 'part.nc', line: 4, total: 10 },
};

let close;
let sendMail;
let req;

// Makes both transports settle with the same result
const settle = (result) => {
  sendMail.mockImplementation(result);
  req.then = (...args) => result().then(...args);
};

const sampleConfig = ({ fields }) => fields.reduce((config, { name, type, secret }) => ({
  ...config,
  [name]: secret ? SECRET : { text: 'text', number: 1, boolean: true, password: 'text' }[type]
}), {});

const sendTo = (channel, config = sampleConfig(channel), signal = new AbortController().signal) => (
  channel.send(notification, config, { signal })
);

beforeEach(() => {
  close = jest.fn();
  sendMail = jest.fn();
  nodemailer.createTransport.mockReset().mockReturnValue({ sendMail, close });
  req = { abort: jest.fn() };
  req.send = jest.fn(() => req);
  request.post.mockReset().mockReturnValue(req);
  settle(() => Promise.resolve());
});

test('channel types are unique', () => {
  const types = channels.map(({ type }) => type);
  expect(new Set(types).size).toBe(types.length);
});

// Every channel must obey these rules. Do not add exceptions for one channel.
describe.each(channels.map(channel => [channel.type, channel]))('contract: %s', (type, channel) => {
  test('declares its type and fields', () => {
    expect(getChannel(type)).toBe(channel);
    channel.fields.forEach(field => {
      expect(field.name).toMatch(/^[a-z][a-zA-Z]*$/);
      expect(['text', 'password', 'number', 'boolean']).toContain(field.type);
      // A password must never go back to the browser
      expect(!!field.secret).toBe(field.type === 'password');
    });
  });

  test('resolves when the notification is delivered', async () => {
    await expect(sendTo(channel)).resolves.toBeUndefined();
  });

  test('throws a retryable ChannelError without secrets when the network fails', async () => {
    settle(() => Promise.reject(Object.assign(new Error('connect ETIMEDOUT'), { code: 'ETIMEDOUT' })));
    const err = await sendTo(channel).catch(e => e);
    expect(err).toMatchObject({ name: 'ChannelError', retryable: true });
    expect(err.message).toContain('ETIMEDOUT');
    expect(err.message).not.toContain(SECRET);
  });

  test('stops when the signal aborts', () => {
    const controller = new AbortController();
    settle(() => new Promise(() => {}));
    sendTo(channel, undefined, controller.signal);
    controller.abort();
    expect(close.mock.calls.length + req.abort.mock.calls.length).toBe(1);
  });
});

describe('telegram', () => {
  const telegram = getChannel('telegram');
  const reject = (status, body) => settle(() => Promise.reject(Object.assign(new Error(), { response: { status, body } })));

  test('sends the text to the chat', async () => {
    await sendTo(telegram, { token: '1:a', chatId: '42' });
    expect(request.post).toHaveBeenCalledWith('https://api.telegram.org/bot1%3Aa/sendMessage');
    expect(req.send).toHaveBeenCalledWith({
      chat_id: '42',
      text: '🚨 Alarm\nALARM:1 (Hard limit)\npart.nc (line 4 of 10)\n/dev/ttyUSB0',
    });
  });

  test('does not retry a wrong token', async () => {
    reject(401, { description: 'Unauthorized' });
    await expect(sendTo(telegram)).rejects.toMatchObject({ message: 'Telegram: Unauthorized', retryable: false });
  });

  test('waits for the time that Telegram requests', async () => {
    reject(429, { description: 'Too Many Requests', parameters: { retry_after: 3 } });
    await expect(sendTo(telegram)).rejects.toMatchObject({ retryable: true, retryAfter: 3000 });
  });
});

describe('email', () => {
  const email = getChannel('email');
  const config = { host: 'smtp.test', port: 587, secure: false, from: 'cnc@test', to: 'me@test' };

  test('sends a message', async () => {
    await sendTo(email, config);
    expect(sendMail).toHaveBeenCalledWith({
      from: 'cnc@test',
      to: 'me@test',
      subject: '[CNCjs] Alarm',
      text: 'ALARM:1 (Hard limit)\npart.nc (line 4 of 10)\n/dev/ttyUSB0',
    });
  });

  test('requires encryption when it sends a password', async () => {
    await sendTo(email, { ...config, username: 'me', password: SECRET });
    expect(nodemailer.createTransport).toHaveBeenLastCalledWith(expect.objectContaining({
      requireTLS: true, auth: { user: 'me', pass: SECRET }
    }));
    await sendTo(email, config);
    expect(nodemailer.createTransport).toHaveBeenLastCalledWith(expect.objectContaining({
      requireTLS: false, auth: undefined
    }));
  });

  test.each([{ code: 'EAUTH', responseCode: 535 }, { responseCode: 550 }, { code: 'EENVELOPE' }])('does not retry %j', async (fields) => {
    settle(() => Promise.reject(Object.assign(new Error('rejected'), fields)));
    await expect(sendTo(email, config)).rejects.toMatchObject({ retryable: false });
  });
});

describe('resolveConfig', () => {
  const fields = [
    { name: 'host', type: 'text', required: true },
    { name: 'port', type: 'number' },
    { name: 'secure', type: 'boolean' },
    { name: 'password', type: 'password', secret: true },
  ];

  test('converts the values and drops unknown fields', () => {
    expect(resolveConfig(fields, { host: ' a ', port: '25', secure: true, password: ' p ', other: 1 }))
      .toEqual({ host: 'a', port: 25, secure: true, password: ' p ' });
  });

  test('keeps the saved secret when the new value is empty', () => {
    expect(resolveConfig(fields, { host: 'a', password: '' }, { host: 'b', password: SECRET }))
      .toEqual({ host: 'a', secure: false, password: SECRET });
  });

  test('rejects missing and invalid values', () => {
    expect(() => resolveConfig(fields, { host: ' ' })).toThrow('"host"');
    expect(() => resolveConfig(fields, { host: 'a', port: 'x' })).toThrow('"port"');
  });
});
