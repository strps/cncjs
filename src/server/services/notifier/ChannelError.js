class ChannelError extends Error {
  // @param {string} message The reason. It must not contain secrets.
  // @param {object} [options]
  // @param {boolean} [options.retryable] Whether a later attempt can succeed.
  // @param {number} [options.retryAfter] The time to wait before the next attempt, in milliseconds.
  constructor(message, { retryable = false, retryAfter } = {}) {
    super(message);
    this.name = 'ChannelError';
    this.retryable = retryable;
    this.retryAfter = retryAfter;
  }
}

export default ChannelError;
