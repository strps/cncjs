# feat(notifier): send machine alerts by Telegram and email

## Summary

CNCjs controls CNC machines from a browser. This change adds **Settings > Notifier**, which sends you a Telegram message or an email when the machine needs attention or a job ends.

## The problem

A CNC job can run for hours. If the machine stops with an alarm while you are away, a warning on the screen doesn't help. The message has to reach you, even when no browser is open. That is why the server sends it, not the web page.

## How it works

```
Controller  ->  Detector  ->  Notifier  ->  Channel  ->  You
(machine)       (what         (who wants    (Telegram
                happened?)    to know?)     or email)
```

Each part has one job:

1. **The Detector** watches one machine and turns its raw output into six events: alarm, error, pause, finish, stop, and disconnect.
2. **The Notifier** finds the channels that subscribe to an event, and handles waiting and retries.
3. **A channel** knows how to deliver a message to one service, and nothing else.

## Design decisions

### Listen, don't modify
Controllers already send their events to every connected browser. The Detector joins that list as if it were another browser. As a result, one Detector serves four controller types (Grbl, Marlin, Smoothie, and TinyG), and their code did not change.

### One contract for every channel
Every channel has the same shape:

```js
export default {
  type: 'telegram',
  fields: [
    { name: 'token', type: 'password', required: true, secret: true },
    { name: 'chatId', type: 'text', required: true },
  ],
  async send(notification, config, { signal }) { /* one attempt to deliver */ },
};
```

The settings form is built from `fields`. To add a service, you write one module, add it to the list, and add its labels. The same **contract test** runs against every channel, so a new one is checked against the shared rules automatically.

### Retry only what can recover
A network failure may fix itself, so the Notifier makes up to 5 attempts. A wrong password will not, so it stops immediately. Only the channel can tell the difference, so it marks each error as `retryable` or not. Each channel also has its own queue, so a slow mail server cannot delay Telegram.

### Send the important part first
Telegram messages can include a camera photo, a sticker, or a picture. The text goes first and the attachment follows. If the camera is slow or broken, you still get the alarm. A failed attachment is not retried, because a retry would send the text twice.

### Protect secrets
- The API never returns a saved token or password. It only says which ones are set.
- Error messages must not contain secrets, and the contract test checks this.
- Email requires encryption when a username is set.
- **An existing leak is fixed.** When the settings changed, the server sent the whole configuration, including the login `secret`, to every connected browser. The browsers only needed to know that something had changed, so the `config:change` event no longer carries any data. An external program that read that data must now request it from the API.

One trade-off remains: tokens and passwords are saved as plain text in `.cncrc`, so that file must stay private. A password inside a camera URL is also visible in the settings form.

## A bug worth learning from

An early version reported a failed job as "Job finished". When the machine reported an error while the job was waiting for earlier moves to complete, the code read the reason for the wait instead of the error. Testing with a simulated machine exposed this. The Detector now uses the error line that the machine sends.

## Testing

| Method | What it checked |
|---|---|
| Automated tests (952 passed) | Event detection, retries, channels, and the API |
| Lint | 0 errors, 53 warnings |
| Grbl simulator | All six events, without a real machine |
| Real browser | The settings form and every attachment option, including broken cameras |
| Real Telegram | A text test message arrived |

The simulator and browser tests used local stand-ins for Telegram, the mail server, and the camera.

**Not tested:** physical machines, Smoothie alarms, attachments with real Telegram, a real camera, a real mail provider, the production build, and the desktop app. Marlin and TinyG alarms have automated tests only. Listing the gaps shows a reviewer where the risk is.

## Known limitations

- Messages are in English only, and the new settings text is not translated yet.
- The camera needs a URL that returns a single picture. A camera that only the browser can use does not work.

## Where to start reading

All paths are in `src/server/services/notifier/`.

1. `channels/index.js`: the channel contract
2. `channels/email.js`: a short, complete channel
3. `Notifier.js`: queues and retries
4. `Detector.js`: the hardest part, because each machine reports problems differently
5. `__tests__/channels.test.js`: the contract test
