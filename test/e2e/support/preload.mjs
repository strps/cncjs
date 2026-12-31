import Module, { createRequire } from 'node:module';
import path from 'node:path';
import { SerialPortMock } from 'serialport/dist/serialport-mock.js';

const require = createRequire(import.meta.url);

const PORT = '/virtual/cncjs-e2e';
SerialPortMock.binding.createPort(PORT, { manufacturer: 'CNCjs E2E' });

// A minimal Grbl device: it answers each line, and reports the Jog state until the jog cancel
let grblPort;
let portSignals = null; // DTR and RTS
let grblState = null;
const written = [];
const position = { X: 0, Y: 0, Z: 0 };
const JOG_CANCEL = '\x85';
const spindle = { mode: 'M5', speed: 0, coolant: ['M9'], override: 100 };
const SPINDLE_OVERRIDES = { '\x99': 0, '\x9a': 10, '\x9b': -10, '\x9c': 1, '\x9d': -1 };

class GrblPortMock extends SerialPortMock {
  constructor(...args) {
    super(...args);
    grblPort = this;
    portSignals = null;
  }

  set(signals, ...args) {
    portSignals = signals;
    return super.set(signals, ...args);
  }

  write(data, ...args) {
    if (grblState) {
      const text = String(data);
      if (text === '?') {
        this.reply(`<${grblState}|MPos:${Object.values(position).map(n => n.toFixed(3)).join(',')}|FS:0,${spindle.mode === 'M5' ? 0 : spindle.speed}|Ov:100,100,${spindle.override}>`);
      } else {
        written.push(text);
        if (text === JOG_CANCEL) {
          grblState = 'Idle';
        } else if (text.startsWith('$J=')) {
          grblState = 'Jog';
          for (const [, axis, distance] of text.matchAll(/([XYZ])(-?[\d.]+)/g)) {
            position[axis] += Number(distance);
          }
          setTimeout(() => this.reply('ok'), 50); // the planner takes a segment
        } else if (text in SPINDLE_OVERRIDES) {
          const change = SPINDLE_OVERRIDES[text];
          spindle.override = change === 0 ? 100 : spindle.override + change;
        } else if (text === '$G\n') {
          const { mode, coolant, speed } = spindle;
          this.reply(`[GC:G0 G54 G17 G21 G90 G94 ${mode} ${coolant.join(' ')} T0 F0 S${speed}]\r\nok`);
        } else if (text === '$$\n') {
          this.reply('$30=18000\r\nok'); // the maximum spindle speed
        } else if (text === 'G1 X500\n') {
          this.reply('error:22'); // no feed rate
        } else if (text === 'G4 P2\n') {
          setTimeout(() => this.reply('ok'), 2000);
        } else if (text.endsWith('\n')) {
          spindle.mode = text.match(/M[345]/)?.[0] ?? spindle.mode;
          spindle.speed = Number(text.match(/S(\d+)/)?.[1] ?? spindle.speed);
          const coolant = text.match(/M[789]/)?.[0];
          if (coolant === 'M9') {
            spindle.coolant = ['M9'];
          } else if (coolant) {
            spindle.coolant = [...new Set([...spindle.coolant, coolant])].filter(code => code !== 'M9').sort();
          }
          this.reply('ok');
        }
      }
    }
    return super.write(data, ...args);
  }

  reply(line) {
    if (this.isOpen) {
      this.port.emitData(`${line}\r\n`);
    }
  }
}

const counts = { open: 0, attach: 0, write: 0 };
let transportBlocked = false;
let primaryTransportBlocked = false;
let attachHeld = false;
let queuedAttaches = [];
let io;
let lastCloseHandler;

function isPrimaryClient(request) {
  return /(?:^|;\s*)cncjs_e2e_client=primary(?:;|$)/.test(request.headers.cookie || '');
}

async function closeTransports(clients) {
  await Promise.all(clients.map(client => new Promise(resolve => {
    if (client.readyState === 'closed') {
      resolve();
      return;
    }
    client.once('close', resolve);
    client.close(true);
  })));
}

function instrumentSocket(socket) {
  const ack = socket.ack;
  socket.ack = function (id) {
    const callback = ack.call(this, id);
    callback.e2eId = id;
    return callback;
  };
  const on = socket.on;
  socket.on = function (event, listener) {
    if (event === 'close') {
      lastCloseHandler = (port, callback) => listener.call(socket, port, callback);
    }
    if (!['open', 'attach', 'write', 'writeln'].includes(event)) {
      return on.call(this, event, listener);
    }
    return on.call(this, event, function (...args) {
      const key = event === 'writeln' ? 'write' : event;
      counts[key] += 1;
      if (event === 'attach' && attachHeld && typeof args[args.length - 1] === 'function') {
        const callback = args[args.length - 1];
        args[args.length - 1] = (...ackArgs) => {
          if (attachHeld) {
            queuedAttaches.push({ socket, callback, id: callback.e2eId, args: ackArgs });
          } else {
            callback(...ackArgs);
          }
        };
      }
      listener.apply(socket, args);
    });
  };
}

function instrumentServer(server) {
  io = server;
  const allowRequest = io.engine.allowRequest;
  io.engine.allowRequest = function (request, callback) {
    if (transportBlocked || (primaryTransportBlocked && isPrimaryClient(request))) {
      callback('E2E transport suspended', false);
      return;
    }
    allowRequest.call(this, request, callback);
  };
  io.on('connection', instrumentSocket);
  return io;
}

const originalLoad = Module._load;
let socketIO;
Module._load = function (request, parent, isMain) {
  if (request === 'serialport') {
    // The real native binding is never loaded or asked to enumerate devices.
    return { SerialPort: GrblPortMock };
  }
  const loaded = originalLoad.call(this, request, parent, isMain);
  if (request === 'socket.io') {
    if (!socketIO) {
      socketIO = new Proxy(loaded, {
        apply(target, thisArg, args) {
          return instrumentServer(Reflect.apply(target, thisArg, args));
        }
      });
    }
    return socketIO;
  }
  return loaded;
};

async function control(command) {
  switch (command) {
    case 'drop': {
      transportBlocked = true;
      await closeTransports(Object.values(io.engine.clients));
      return;
    }
    case 'release':
      transportBlocked = false;
      return;
    case 'dropPrimary': {
      const clients = Object.values(io.engine.clients).filter(client => isPrimaryClient(client.request));
      if (clients.length !== 1) {
        throw new Error(`Expected one primary client, found ${clients.length}`);
      }
      primaryTransportBlocked = true;
      await closeTransports(clients);
      return;
    }
    case 'releasePrimary':
      primaryTransportBlocked = false;
      return;
    case 'closeServerPort':
      if (!lastCloseHandler) {
        throw new Error('No server-side connection has been opened');
      }
      await new Promise((resolve, reject) => {
        lastCloseHandler(PORT, error => error ? reject(error) : resolve());
      });
      return;
    case 'holdAttach':
      attachHeld = true;
      return;
    case 'releaseAttach': {
      attachHeld = false;
      const pending = queuedAttaches;
      queuedAttaches = [];
      pending.forEach(({ socket, callback, args }) => {
        if (socket.connected) {
          callback(...args);
        }
      });
      return;
    }
    case 'sendStaleAttachAck': {
      const stale = queuedAttaches.find(entry => !entry.socket.connected);
      const current = queuedAttaches.find(entry => entry.socket.connected);
      if (!stale || !current || stale.id === undefined || stale.id === current.id) {
        throw new Error('Expected distinct stale and current attach acknowledgements');
      }
      queuedAttaches = queuedAttaches.filter(entry => entry !== stale);
      // Inject the old ACK ID through the active transport to exercise the client guard.
      current.socket.packet({ type: 3, id: stale.id, data: ['Stale attach failed'] });
      return stale.id;
    }
    case 'startGrbl':
      grblState = 'Idle';
      grblPort.reply('Grbl 1.1h [\'$\' for help]');
      return;
    case 'openedPort': {
      const { path: port, baudRate, rtscts } = grblPort.settings;
      return { port, baudRate, rtscts, signals: portSignals };
    }
    case 'written':
      return written.splice(0);
    case 'stats':
      return { ...counts, queuedAttaches: queuedAttaches.length };
    default:
      throw new Error(`Unknown CNCjs fixture command: ${command}`);
  }
}

process.on('message', async message => {
  try {
    const result = await control(message.command);
    process.send({ type: 'response', id: message.id, result });
  } catch (error) {
    process.send({ type: 'response', id: message.id, error: error.message });
  }
});
process.on('disconnect', () => process.exit(0));

const launchServer = require(path.join(process.env.E2E_APP_DIR, 'output/cncjs/server-cli.js'));
launchServer().then(({ port }) => {
  process.send({ type: 'ready', port });
}).catch(error => {
  process.send({ type: 'startup-error', error: error.stack || error.message });
});
