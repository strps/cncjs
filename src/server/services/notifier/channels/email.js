import nodemailer from 'nodemailer';
import ChannelError from '../ChannelError';
import formatBody from '../formatBody';

export default {
  type: 'email',
  fields: [
    { name: 'host', type: 'text', required: true },
    { name: 'port', type: 'number', required: true, defaultValue: 587 },
    { name: 'secure', type: 'boolean' },
    { name: 'username', type: 'text' },
    { name: 'password', type: 'password', secret: true },
    { name: 'from', type: 'text', required: true },
    { name: 'to', type: 'text', required: true },
  ],
  async send(notification, { host, port, secure, username, password, from, to }, { signal }) {
    const transport = nodemailer.createTransport({
      host,
      port,
      secure,
      requireTLS: !secure && !!username, // Never send a password over an unencrypted connection
      auth: username ? { user: username, pass: password } : undefined,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 10000,
    });
    signal.addEventListener('abort', () => transport.close());

    try {
      await transport.sendMail({
        from,
        to,
        subject: `[CNCjs] ${notification.title}`,
        text: formatBody(notification),
      });
    } catch (err) {
      // 5xx replies, rejected logins, and invalid addresses are permanent
      const permanent = err.responseCode >= 500 || ['EAUTH', 'EENVELOPE'].includes(err.code);
      throw new ChannelError(`Email: ${err.message}`, { retryable: !permanent });
    }
  },
};
