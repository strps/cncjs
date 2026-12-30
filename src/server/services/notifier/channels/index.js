import email from './email';
import telegram from './telegram';

// To add a channel, create a module with the same shape and add it to this list.
//
//   type    The unique identifier that is saved in the configuration.
//   fields  The settings of the channel: { name, type, required, secret, defaultValue }.
//           The type is "text", "password", "number", or "boolean".
//           The API never returns the value of a field that has `secret: true`.
//   send    async (notification, config, { signal }) => {}
//           Makes one attempt to deliver the notification, and stops when `signal` aborts.
//           Throws a ChannelError if the delivery fails. The notifier does the retries.
//
// The field labels are in "src/app/containers/Settings/Notifier/labels.js".
const channels = [telegram, email];

export const getChannel = (type) => channels.find(channel => channel.type === type);

export default channels;
