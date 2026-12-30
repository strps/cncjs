import fs from 'fs';
import path from 'path';
import request from 'superagent';
import ChannelError from '../ChannelError';
import formatBody from '../formatBody';
import takeSnapshot from '../takeSnapshot';

const ASSETS_PATH = path.resolve(__dirname, '../../../assets/notifier');
const UPLOAD_TIMEOUT = 8000;

const ICONS = {
  critical: '🚨',
  warning: '⚠️',
  info: 'ℹ️',
};

// Each returns the API method, the name of its file parameter, the file name, and the content.
const ATTACHMENTS = {
  camera: async (notification, { snapshotUrl }, options) => (
    ['sendPhoto', 'photo', 'camera.jpg', await takeSnapshot(snapshotUrl, options)]
  ),
  sticker: async ({ event }) => (
    ['sendSticker', 'sticker', `${event}.webp`, await fs.promises.readFile(path.join(ASSETS_PATH, `${event}.webp`))]
  ),
  picture: async ({ event }) => (
    ['sendPhoto', 'photo', `${event}.jpg`, await fs.promises.readFile(path.join(ASSETS_PATH, `${event}.jpg`))]
  ),
};

const post = async (token, method, signal, addContent) => {
  const req = addContent(request.post(`https://api.telegram.org/bot${encodeURIComponent(token)}/${method}`));
  signal.addEventListener('abort', () => req.abort());

  try {
    await req;
  } catch (err) {
    if (!err.response) {
      throw new ChannelError(`Cannot connect to Telegram: ${err.code || 'unknown error'}`, { retryable: true });
    }

    const { status, body } = err.response;
    const retryAfter = body?.parameters?.retry_after;
    throw new ChannelError(`Telegram: ${body?.description || `HTTP ${status}`}`, {
      retryable: status === 429 || status >= 500,
      retryAfter: retryAfter && retryAfter * 1000,
    });
  }
};

export default {
  type: 'telegram',
  fields: [
    { name: 'token', type: 'password', required: true, secret: true },
    { name: 'chatId', type: 'text', required: true },
    { name: 'attachment', type: 'select', options: ['none', ...Object.keys(ATTACHMENTS)], defaultValue: 'none' },
    { name: 'snapshotUrl', type: 'text', required: true, when: { name: 'attachment', value: 'camera' } },
  ],
  async send(notification, config, { signal }) {
    const { token, chatId, attachment } = config;
    const text = `${ICONS[notification.level]} ${notification.title}\n${formatBody(notification)}`.trim();
    await post(token, 'sendMessage', signal, req => req.send({ chat_id: chatId, text }));

    const getAttachment = ATTACHMENTS[attachment];
    if (!getAttachment) {
      return;
    }

    // The text goes first, so that an alarm does not wait for the attachment.
    // A retry would send the text again, so a failed attachment is not retryable.
    try {
      const [method, param, filename, content] = await getAttachment(notification, config, { signal });
      await post(token, method, signal, req => req
        .timeout({ deadline: UPLOAD_TIMEOUT })
        .field('chat_id', chatId)
        .field('disable_notification', 'true')
        .attach(param, content, { filename }));
    } catch (err) {
      throw new ChannelError(`The message was sent without its attachment. ${err.message}`);
    }
  },
};
