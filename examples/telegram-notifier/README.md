# Telegram notifier

This script sends CNCjs alarm and job notifications to a Telegram chat.

> **Warning:** This script is not a safety device. A message can be late or can fail to arrive. Do not use it as a replacement for an emergency stop or for supervision of the machine.

## Notifications

| Notification | Condition |
| --- | --- |
| 🚨 Alarm | The controller sends an alarm or goes into an alarm state. The message includes the reason if the controller sends one. |
| ⚠️ Job paused: error | The controller rejects a line of the job. |
| ⏸ Job paused | The job reaches M0, M1, or M6. |
| ✅ Job finished | The job is complete and the machine is idle. |
| ⏹ Job stopped | The job stops before it is complete, or it ends after an alarm or an error. |
| 🔌 Connection lost | The serial port disconnects unexpectedly. |

The script does not report a manual pause. It does not report that the CNCjs server is down.

Marlin has no alarm state. For Marlin, the script reports `Error:` lines that show that the printer halted or stopped.

## Set up

Run the script on the computer that runs CNCjs. The script reads the `secret` value from the CNCjs configuration file to sign in.

1. In Telegram, open a chat with [@BotFather](https://t.me/BotFather).
2. Send `/newbot` and follow the instructions. Copy the bot token.
3. Open a chat with your new bot and send it a message. A bot cannot start a chat.
4. Open `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser. Copy the number in `message.chat.id`.
5. In this directory, install the dependencies:

   ```
   npm install
   ```

6. Copy `.env.example` to `.env`. Enter the bot token and the chat ID.
7. Start the script:

   ```
   npm start
   ```

The bot sends `CNCjs notifier started`. The script then waits until you open a serial port in CNCjs. It does not open the port, and it does not send commands to the machine.

## Settings

| Variable | Default | Description |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | | The bot token. Required. |
| `TELEGRAM_CHAT_ID` | | The chat that receives the messages. Required. |
| `CNCJS_URL` | `http://localhost:8000` | The address of the CNCjs server. |
| `CNCJS_PORT` | The first open port | The serial port to watch. To watch more than one machine, run one copy of the script for each port. |
| `CNCJS_CONFIG` | `~/.cncrc` | The CNCjs configuration file. |

Keep the bot token private. The messages contain the G-code file name and are sent through the Telegram servers.
