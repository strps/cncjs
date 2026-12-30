import request from 'superagent';
import ChannelError from '../ChannelError';
import formatBody from '../formatBody';

const ICONS = {
  critical: '🚨',
  warning: '⚠️',
  info: 'ℹ️',
};

export default {
  type: 'telegram',
  fields: [
    { name: 'token', type: 'password', required: true, secret: true },
    { name: 'chatId', type: 'text', required: true },
  ],
  async send(notification, { token, chatId }, { signal }) {
    const text = `${ICONS[notification.level]} ${notification.title}\n${formatBody(notification)}`.trim();
    const req = request
      .post(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`)
      .send({ chat_id: chatId, text });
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
  },
};
