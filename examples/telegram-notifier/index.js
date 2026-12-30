const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const jwt = require('jsonwebtoken');
const io = require('socket.io-client');
const Machine = require('./machine');
const createTelegram = require('./telegram');

const {
  TELEGRAM_BOT_TOKEN,
  TELEGRAM_CHAT_ID,
  CNCJS_URL = 'http://localhost:8000',
  CNCJS_PORT, // Defaults to the first open port
  CNCJS_CONFIG = path.join(os.homedir(), '.cncrc'),
} = process.env;

if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
  console.error('Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID');
  process.exit(1);
}

// CNCjs accepts tokens that are signed with the secret in its configuration file.
// If user accounts exist, the token must also match an enabled account.
const createToken = () => {
  const { secret, users = [] } = JSON.parse(fs.readFileSync(CNCJS_CONFIG, 'utf8'));
  const { id = '', name = '' } = users.find(user => user.enabled !== false) ?? {};
  return jwt.sign({ id, name }, secret, { expiresIn: '1h' });
};

const notify = createTelegram(TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID);
const machine = new Machine(notify);
const socket = io(CNCJS_URL, { query: { token: createToken() } });
let attachedPort = null;

// Attach to an open port. This never opens a port and never sends commands to the machine.
const attach = (port) => {
  if (attachedPort || (CNCJS_PORT && port !== CNCJS_PORT)) {
    return;
  }
  attachedPort = port;
  socket.emit('attach', port, (err) => {
    if (err) {
      attachedPort = null; // Not open yet: wait for "serialport:change"
      return;
    }
    console.log(`Watching ${port}`);
  });
};

socket.once('connect', () => notify('CNCjs notifier started'));

socket.on('connect', () => {
  console.log(`Connected to ${CNCJS_URL}`);
  if (CNCJS_PORT) {
    attach(CNCJS_PORT);
  } else {
    socket.emit('list');
  }
});

socket.on('disconnect', () => {
  console.log('Disconnected from CNCjs');
  attachedPort = null;
});

socket.on('reconnect_attempt', () => {
  socket.io.opts.query = { token: createToken() }; // The previous token can be expired
});

socket.on('connect_error', (err) => console.error(`Cannot connect to ${CNCJS_URL}: ${err.message}`));

// CNCjs rejected the token or the IP address. The client does not reconnect after this error.
socket.on('error', (err) => {
  console.error('CNCjs refused the connection:', err);
  process.exit(1);
});

socket.on('serialport:list', (ports) => ports.filter(({ inuse }) => inuse).forEach(({ port }) => attach(port)));
socket.on('serialport:change', ({ port, inuse }) => inuse && attach(port));
socket.on('serialport:close', ({ lost }) => {
  attachedPort = null;
  machine.onClose(lost);
});

socket.on('serialport:read', (line) => machine.onRead(line));
socket.on('controller:state', (type, state) => machine.onControllerState(type, state));
socket.on('workflow:state', (state) => machine.onWorkflowState(state));
socket.on('sender:status', (status) => machine.onSenderStatus(status));
