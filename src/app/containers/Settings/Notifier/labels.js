import i18n from 'app/lib/i18n';

// The server defines the channel types, their fields, and the events.
// The labels are here because the translations are in the app.

export const getTypeLabel = (type) => ({
  telegram: 'Telegram',
  email: i18n._('Email')
}[type] || type);

export const getEventLabel = (event) => ({
  alarm: i18n._('Alarm'),
  error: i18n._('Job paused by an error'),
  pause: i18n._('Job paused (M0, M1, M6)'),
  finish: i18n._('Job finished'),
  stop: i18n._('Job stopped'),
  disconnect: i18n._('Serial port connection lost')
}[event] || event);

export const getFieldLabel = (type, name) => ({
  'telegram.token': i18n._('Bot token'),
  'telegram.chatId': i18n._('Chat ID'),
  'telegram.attachment': i18n._('Attachment'),
  'telegram.snapshotUrl': i18n._('Camera snapshot URL'),
  'email.host': i18n._('SMTP server'),
  'email.port': i18n._('SMTP port'),
  'email.secure': i18n._('Use TLS from the start (usually port 465)'),
  'email.username': i18n._('Username'),
  'email.password': i18n._('Password'),
  'email.from': i18n._('From'),
  'email.to': i18n._('To')
}[`${type}.${name}`] || name);

export const getOptionLabel = (type, name, option) => ({
  'telegram.attachment.none': i18n._('None'),
  'telegram.attachment.camera': i18n._('Camera photo'),
  'telegram.attachment.sticker': i18n._('Sticker'),
  'telegram.attachment.picture': i18n._('Picture')
}[`${type}.${name}.${option}`] || option);
