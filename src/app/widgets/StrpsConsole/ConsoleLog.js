import {
  GRBL,
  GRBL_ACTIVE_STATE_IDLE,
  WORKFLOW_STATE_IDLE
} from '../../constants';
import {
  ENTRY_COMMAND,
  ENTRY_ERROR,
  ENTRY_INFO,
  ENTRY_OK,
  FILTER_ERRORS,
  FILTER_REPLIES,
  FILTER_SENT,
  ENTRY_SYSTEM,
  STATUS_ERROR,
  STATUS_OK,
  STATUS_PENDING,
  STATUS_UNKNOWN
} from './constants';

const RESET = '\x18';

// `error:22 (Feed rate has not yet been set or is undefined.)`
const splitError = (text) => {
  const [, code = text, message = ''] = text.match(/^(\w+:\d+) \((.*)\)$/) || [];
  return { code, message };
};

// Shows the realtime commands that are not printable, such as 0x18 (reset) or 0x85 (jog cancel)
const toPrintable = (text) => text.replace(/[\x00-\x1f\x7f-\x9f]/g, c => `0x${c.charCodeAt(0).toString(16).padStart(2, '0')}`); // eslint-disable-line no-control-regex

// Keeps the console entries, and matches the replies of Grbl to the commands.
//
// Grbl answers each line with `ok` or `error`, in the order of the lines. The server reports the lines that it writes
// and the replies in that same order, except for:
// * the G-code program: it does not report the lines, and also hides each `ok` while the program is running or paused
// * its own parser state query ($G): it hides both the line and the `ok`
// The replies are matched only when the order is certain. If not, the status of the command is unknown.
class ConsoleLog {
  entries = [];

  // The ids of the commands that wait for a reply
  pending = [];

  // The id of the last reported program line, until its error arrives
  programLine = null;

  nextId = 1;

  constructor({ type, workflowState = WORKFLOW_STATE_IDLE, maxEntries = 1000 } = {}) {
    this.type = type;
    this.workflowState = workflowState;
    this.maxEntries = maxEntries;
    this.inSync = workflowState === WORKFLOW_STATE_IDLE;
  }

  add(entry) {
    const id = this.nextId++;
    this.entries.push({ id, time: new Date(), ...entry });
    // Remove many entries at a time
    if (this.entries.length > this.maxEntries * 1.1) {
      this.entries = this.entries.slice(-this.maxEntries);
    }
    return id;
  }

  // The ids of the entries are consecutive
  find(id) {
    return this.entries.length > 0 ? this.entries[id - this.entries[0].id] : undefined;
  }

  // Replaces the entry, so that its row renders again. Returns false if the entry was removed.
  update(id, changes) {
    const entry = this.find(id);
    if (!entry) {
      return false;
    }
    this.entries[id - this.entries[0].id] = { ...entry, ...changes };
    return true;
  }

  // Removes the entries. The commands that wait still consume their replies.
  clear() {
    this.entries = [];
  }

  addSystemMessage(text) {
    this.add({ type: ENTRY_SYSTEM, text });
  }

  // The replies of the waiting commands are lost
  settle() {
    this.pending.forEach(id => this.update(id, { status: STATUS_UNKNOWN }));
    this.pending = [];
  }

  disconnect() {
    this.settle();
    this.inSync = false;
  }

  setWorkflowState(workflowState, activeState) {
    if (workflowState !== this.workflowState) {
      this.workflowState = workflowState;
      this.settle();
      this.inSync = false;
    }
    this.setActiveState(activeState);
  }

  // Grbl has answered all lines of a stopped program when it is idle
  setActiveState(activeState) {
    if (activeState === GRBL_ACTIVE_STATE_IDLE && this.workflowState === WORKFLOW_STATE_IDLE) {
      this.inSync = true;
    }
  }

  canMatch(line, data, source) {
    if (this.type !== GRBL || !this.inSync) {
      return false;
    }
    if (line.replace(/\s/g, '').toUpperCase() === '$G') {
      // The server hides the reply of the other forms, see `write` in GrblController.js
      return source === 'client' && data.trim() === '$G';
    }
    return true;
  }

  write(data, source) {
    data = String(data);

    if (data.includes(RESET)) {
      this.settle();
    }

    const lines = data.replace(/\r/g, '').split('\n');
    // A realtime command does not end with a newline, and does not get a reply
    const realtime = lines.pop();
    lines.forEach(line => {
      const waits = !line.includes(RESET) && this.canMatch(line, data, source);
      const id = this.add({
        type: ENTRY_COMMAND,
        text: toPrintable(line),
        source,
        status: waits ? STATUS_PENDING : STATUS_UNKNOWN
      });
      if (waits) {
        this.pending.push(id);
      }
    });
    if (realtime) {
      this.add({ type: ENTRY_COMMAND, text: toPrintable(realtime), source, status: STATUS_UNKNOWN });
    }
  }

  read(data) {
    const text = String(data).trim();
    const programLine = this.programLine;
    this.programLine = null;

    if (!text) {
      return;
    }

    if (/^ok$/i.test(text)) {
      const id = this.pending.shift();
      if (id) {
        this.update(id, { status: STATUS_OK });
      }
      this.add({ type: ENTRY_OK, text, matched: !!id });
      return;
    }

    if (/^error:/i.test(text)) {
      const error = splitError(text);
      const id = programLine || this.pending.shift();
      const command = id && this.find(id)?.text;
      const matched = !!id && this.update(id, { status: STATUS_ERROR, error });
      this.add({ type: ENTRY_ERROR, error, command, matched });
      return;
    }

    if (/^ALARM:/i.test(text)) {
      this.settle();
      this.add({ type: ENTRY_ERROR, error: splitError(text), matched: false });
      return;
    }

    // The server reports the program line before its error
    const [, line] = text.match(/^> (.+ \(ln=\d+\))$/) || [];
    if (line) {
      this.programLine = this.add({ type: ENTRY_COMMAND, text: line, status: STATUS_UNKNOWN });
      return;
    }

    // Grbl 1.1h ['$' for help]
    if (this.type === GRBL && /^Grbl \d/i.test(text)) {
      this.settle();
      this.inSync = this.workflowState === WORKFLOW_STATE_IDLE;
    }

    this.add({ type: ENTRY_INFO, text });
  }
}

export const countErrors = (entries) => entries.filter(({ type }) => type === ENTRY_ERROR).length;

export const filterEntries = (entries, filter) => {
  if (filter === FILTER_SENT) {
    return entries.filter(({ type }) => type === ENTRY_COMMAND);
  }
  if (filter === FILTER_REPLIES) {
    return entries.filter(({ type }) => type !== ENTRY_COMMAND && type !== ENTRY_SYSTEM);
  }
  if (filter === FILTER_ERRORS) {
    return entries.filter(({ type }) => type === ENTRY_ERROR);
  }
  return entries;
};

export default ConsoleLog;
