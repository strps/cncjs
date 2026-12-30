/* eslint-env jest */
import config from '../../services/configstore';
import notifier from '../../services/notifier';
import * as api from '../api.notifier';

jest.mock('../../services/notifier', () => ({ __esModule: true, default: { test: jest.fn() } }));
jest.mock('../../services/configstore', () => ({ __esModule: true, default: { get: jest.fn(), set: jest.fn() } }));

const TOKEN = 'top-secret';
let saved;

const call = async (handler, { params = {}, body = {} } = {}) => {
  const res = { statusCode: 200 };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.send = (payload) => {
    res.payload = payload;
  };
  await handler({ params, body }, res);
  return res;
};

const create = (over) => call(api.createChannel, {
  body: { type: 'telegram', name: 'Phone', events: ['alarm', 'bogus'], config: { token: TOKEN, chatId: 42 }, ...over }
});

beforeEach(() => {
  saved = {};
  config.get.mockImplementation((key, defaultValue) => saved[key] ?? defaultValue);
  config.set.mockImplementation((key, value) => {
    saved[key] = value;
  });
});

test('creates a channel and never returns its secret', async () => {
  const { payload: { id } } = await create();
  expect(saved['notifier.channels']).toEqual([
    { id, type: 'telegram', name: 'Phone', enabled: true, events: ['alarm'], config: { token: TOKEN, chatId: '42' } }
  ]);

  const { payload } = await call(api.get);
  expect(payload.enabled).toBe(true);
  expect(payload.types.map(({ type }) => type)).toEqual(['telegram', 'email']);
  expect(payload.channels[0]).toMatchObject({ config: { chatId: '42' }, savedSecrets: ['token'] });
  expect(JSON.stringify(payload)).not.toContain(TOKEN);
});

test('does not return the settings of an unknown channel type', async () => {
  saved['notifier.channels'] = [{ id: '1', type: 'removed', config: { key: TOKEN } }];
  const { payload } = await call(api.get);
  expect(JSON.stringify(payload)).not.toContain(TOKEN);
});

test('rejects an unknown type and a missing required field', async () => {
  expect((await create({ type: 'pigeon' })).statusCode).toBe(400);
  expect((await create({ config: { chatId: 42 } })).statusCode).toBe(400);
  expect(config.set).not.toHaveBeenCalled();
});

test('updates only what is present and keeps the saved secret', async () => {
  const { payload: { id } } = await create();
  await call(api.updateChannel, { params: { id }, body: { enabled: false } });
  await call(api.updateChannel, { params: { id }, body: { config: { token: '', chatId: '43' } } });
  expect(saved['notifier.channels'][0]).toMatchObject({
    name: 'Phone', enabled: false, events: ['alarm'], config: { token: TOKEN, chatId: '43' }
  });
});

test('deletes a channel', async () => {
  const { payload: { id } } = await create();
  await call(api.deleteChannel, { params: { id } });
  expect(saved['notifier.channels']).toEqual([]);
});

test('answers 404 for a channel that does not exist', async () => {
  const results = await Promise.all([api.updateChannel, api.deleteChannel, api.testChannel]
    .map(handler => call(handler, { params: { id: 'x' } })));
  expect(results.map(({ statusCode }) => statusCode)).toEqual([404, 404, 404]);
});

test('reports the result of a test message', async () => {
  const { payload: { id } } = await create();
  notifier.test.mockResolvedValueOnce().mockRejectedValueOnce(new Error('Telegram: Unauthorized'));
  expect((await call(api.testChannel, { params: { id } })).statusCode).toBe(200);
  const res = await call(api.testChannel, { params: { id } });
  expect([res.statusCode, res.payload]).toEqual([500, { msg: 'Telegram: Unauthorized' }]);
});

test('turns the notifier on and off', async () => {
  await call(api.set, { body: { enabled: false } });
  expect(saved['notifier.enabled']).toBe(false);
  expect((await call(api.set, { body: {} })).statusCode).toBe(400);
});
