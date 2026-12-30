/* eslint no-await-in-loop: 0 */
const { setTimeout: sleep } = require('node:timers/promises');

const MAX_ATTEMPTS = 5;

const post = async (token, chatId, text) => {
  for (let attempt = 1; ; attempt++) {
    let error;
    let delay = 2000 * attempt;

    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text }),
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        return;
      }

      const body = await res.json().catch(() => ({}));
      error = `HTTP ${res.status} ${body.description ?? ''}`;
      if (res.status === 429) {
        delay = (body.parameters?.retry_after ?? 5) * 1000;
      } else if (res.status < 500) {
        // Wrong token or chat ID: a retry does not help
        throw Object.assign(new Error(error), { fatal: true });
      }
    } catch (err) {
      if (err.fatal) {
        throw err;
      }
      error = err.cause?.code ?? err.message;
    }

    if (attempt >= MAX_ATTEMPTS) {
      throw new Error(error);
    }
    await sleep(delay);
  }
};

// Returns a function that sends messages one at a time, in order.
module.exports = (token, chatId) => {
  let queue = Promise.resolve();

  return (text) => {
    console.log(`[${new Date().toISOString()}] ${text.replaceAll('\n', ' | ')}`);
    queue = queue
      .then(() => post(token, chatId, text))
      .catch(err => console.error(`Cannot send the Telegram message: ${err.message}`));
  };
};
