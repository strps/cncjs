import { ensureArray } from 'ensure-type';
import delay from '../../lib/delay';
import logger from '../../lib/logger';
import config from '../configstore';
import { getChannel } from './channels';
import ChannelError from './ChannelError';
import { EVENT_TEST, EVENTS } from './constants';
import Detector from './Detector';

const log = logger('service:notifier');

const MAX_ATTEMPTS = 5;
const RETRY_DELAY = 2000;
const MAX_RETRY_DELAY = 60000;
const SEND_TIMEOUT = 15000;

// Makes one attempt to deliver a notification.
const send = async (record, notification) => {
  const channel = getChannel(record.type);
  if (!channel) {
    throw new ChannelError(`Unknown channel type: ${record.type}`);
  }

  const controller = new AbortController();
  let timer;
  const timeout = new Promise((resolve, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new ChannelError('The channel did not respond in time', { retryable: true }));
    }, SEND_TIMEOUT);
  });

  try {
    await Promise.race([
      channel.send(notification, { ...record.config }, { signal: controller.signal }),
      timeout,
    ]);
  } finally {
    clearTimeout(timer);
  }
};

const deliver = async (record, notification, attempt = 1) => {
  try {
    await send(record, notification);
  } catch (err) {
    if (!err.retryable || attempt >= MAX_ATTEMPTS) {
      throw err;
    }
    await delay(Math.min(err.retryAfter ?? RETRY_DELAY * attempt, MAX_RETRY_DELAY));
    await deliver(record, notification, attempt + 1);
  }
};

class Notifier {
  // One queue for each channel: messages stay in order, and a slow channel does not delay the others
  queues = new Map();

  // Watches an open controller until it is destroyed.
  watch(port, controller) {
    controller.addConnection(new Detector(({ event, message, job }) => {
      this.dispatch({ event, ...EVENTS[event], message, port, time: Date.now(), job });
    }));
  }

  dispatch(notification) {
    if (config.get('notifier.enabled', true) === false) {
      return;
    }

    ensureArray(config.get('notifier.channels', []))
      .filter(({ enabled, events }) => enabled && ensureArray(events).includes(notification.event))
      .forEach(record => {
        const { id, name } = record;
        const queue = (this.queues.get(id) ?? Promise.resolve())
          .then(() => deliver(record, notification))
          .catch(err => {
            log.error(`Cannot send "${notification.event}" to channel "${name}": ${err.message}`);
          })
          .then(() => {
            if (this.queues.get(id) === queue) {
              this.queues.delete(id);
            }
          });
        this.queues.set(id, queue);
      });
  }

  // Sends a test message immediately and reports the result to the caller.
  test(record) {
    return send(record, {
      event: EVENT_TEST,
      level: 'info',
      title: 'Test message',
      message: 'CNCjs can send notifications to this channel.',
      port: '',
      time: Date.now(),
      job: null,
    });
  }
}

export default Notifier;
