import { ensureArray, ensureString } from 'ensure-type';
import find from 'lodash/find';
import uuid from 'uuid';
import settings from '../config/settings';
import config from '../services/configstore';
import notifier from '../services/notifier';
import channels, { getChannel } from '../services/notifier/channels';
import { EVENTS } from '../services/notifier/constants';
import resolveConfig from '../services/notifier/resolveConfig';
import {
  ERR_BAD_REQUEST,
  ERR_NOT_FOUND,
  ERR_INTERNAL_SERVER_ERROR
} from '../constants';

const CONFIG_KEY = 'notifier.channels';

const getRecords = () => ensureArray(config.get(CONFIG_KEY, []));

const filterEvents = (events) => Object.keys(EVENTS).filter(event => ensureArray(events).includes(event));

// Replaces the values of secret fields with a list of the secrets that are set
const toResponse = ({ id, type, name, enabled, events, config: saved }) => {
  const secretNames = ensureArray(getChannel(type)?.fields)
    .filter(field => field.secret)
    .map(field => field.name);
  const visible = { ...saved };
  secretNames.forEach(secretName => delete visible[secretName]);

  return {
    id,
    type,
    name,
    enabled,
    events,
    config: getChannel(type) ? visible : {},
    savedSecrets: secretNames.filter(secretName => !!saved?.[secretName])
  };
};

const save = (res, key, value, body) => {
  try {
    config.set(key, value);
    res.send(body);
  } catch (err) {
    res.status(ERR_INTERNAL_SERVER_ERROR).send({
      msg: 'Failed to save ' + JSON.stringify(settings.rcfile)
    });
  }
};

export const get = (req, res) => {
  res.send({
    enabled: config.get('notifier.enabled', true),
    events: Object.keys(EVENTS),
    types: channels.map(({ type, fields }) => ({ type, fields })),
    channels: getRecords().map(toResponse)
  });
};

export const set = (req, res) => {
  const { enabled } = { ...req.body };

  if (typeof enabled !== 'boolean') {
    res.status(ERR_BAD_REQUEST).send({
      msg: 'The "enabled" parameter must be a boolean'
    });
    return;
  }

  save(res, 'notifier.enabled', enabled, { enabled });
};

export const createChannel = (req, res) => {
  const { type, name, enabled = true, events, config: input } = { ...req.body };
  const channel = getChannel(type);

  if (!channel) {
    res.status(ERR_BAD_REQUEST).send({
      msg: 'The "type" parameter is not a known channel type'
    });
    return;
  }

  let record;
  try {
    record = {
      id: uuid.v4(),
      type,
      name: ensureString(name).trim() || type,
      enabled: !!enabled,
      events: filterEvents(events),
      config: resolveConfig(channel.fields, input)
    };
  } catch (err) {
    res.status(ERR_BAD_REQUEST).send({ msg: err.message });
    return;
  }

  save(res, CONFIG_KEY, [...getRecords(), record], { id: record.id });
};

// Changes only the parameters that are present. The type cannot be changed.
export const updateChannel = (req, res) => {
  const records = getRecords();
  const record = find(records, { id: req.params.id });
  const channel = getChannel(record?.type);

  if (!channel) {
    res.status(ERR_NOT_FOUND).send({
      msg: 'Not found'
    });
    return;
  }

  const { name, enabled, events, config: input } = { ...req.body };
  const nextRecord = { ...record };
  try {
    if (name !== undefined) {
      nextRecord.name = ensureString(name).trim() || record.type;
    }
    if (enabled !== undefined) {
      nextRecord.enabled = !!enabled;
    }
    if (events !== undefined) {
      nextRecord.events = filterEvents(events);
    }
    if (input !== undefined) {
      nextRecord.config = resolveConfig(channel.fields, input, record.config);
    }
  } catch (err) {
    res.status(ERR_BAD_REQUEST).send({ msg: err.message });
    return;
  }

  save(res, CONFIG_KEY, records.map(item => (item === record ? nextRecord : item)), { id: record.id });
};

export const deleteChannel = (req, res) => {
  const records = getRecords();
  const { id } = req.params;

  if (!find(records, { id })) {
    res.status(ERR_NOT_FOUND).send({
      msg: 'Not found'
    });
    return;
  }

  save(res, CONFIG_KEY, records.filter(record => record.id !== id), { id });
};

export const testChannel = async (req, res) => {
  const record = find(getRecords(), { id: req.params.id });

  if (!record) {
    res.status(ERR_NOT_FOUND).send({
      msg: 'Not found'
    });
    return;
  }

  try {
    await notifier.test(record);
    res.send({ id: record.id });
  } catch (err) {
    res.status(ERR_INTERNAL_SERVER_ERROR).send({ msg: err.message });
  }
};
