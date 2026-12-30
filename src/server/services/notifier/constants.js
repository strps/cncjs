export const EVENT_TEST = 'test';

// The events that a channel can subscribe to
export const EVENTS = {
  alarm: { level: 'critical', title: 'Alarm' },
  error: { level: 'warning', title: 'Job paused: error' },
  pause: { level: 'warning', title: 'Job paused' },
  finish: { level: 'info', title: 'Job finished' },
  stop: { level: 'info', title: 'Job stopped' },
  disconnect: { level: 'critical', title: 'Serial port connection lost' },
};
