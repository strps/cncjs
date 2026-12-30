// TinyG reports its machine state as a number
const TINYG_ALARM_STATES = {
  2: 'Alarm',
  12: 'Shutdown',
  13: 'Panic',
};

// Grbl and Smoothie: "ALARM:1 (Hard limit)"
// Marlin: "Error:Printer halted. kill() called!"
const ALARM_LINE = /^(ALARM:.*|Error:.*(?:halted|stopped|kill).*)$/i;

const PAUSE_REASONS = {
  M0: 'Program pause (M0)',
  M1: 'Program pause (M1)',
  M6: 'Tool change (M6)',
};

// Tracks the state of one machine and calls `notify(text)` when the operator needs to know something.
class Machine {
  constructor(notify) {
    this.notify = notify;
    this.reset();
  }

  reset() {
    this.workflow = 'idle';
    this.sender = {};
    this.alarmed = false;
    this.alarmedDuringJob = false;
    this.pauseNotified = false;
    this.errorLine = null;
    this.pausedByError = false;
  }

  // Event: serialport:read
  onRead(line) {
    const text = String(line).trim();
    this.errorLine = /^error:/i.test(text) ? text : null;
    if (ALARM_LINE.test(text)) {
      this.alarm(text);
    }
  }

  // Event: controller:state
  onControllerState(type, state) {
    const activeState = type === 'TinyG' ? state?.sr?.machineState : state?.status?.activeState;
    if (activeState === undefined || activeState === '') {
      return;
    }

    const alarm = type === 'TinyG' ? TINYG_ALARM_STATES[activeState] : (activeState === 'Alarm' && 'Alarm');
    if (!alarm) {
      this.alarmed = false;
    } else if (!this.alarmed) {
      // The controller did not send an alarm line, e.g. it is locked after power-on
      this.alarm(`Machine state: ${alarm}`);
    }
  }

  alarm(reason) {
    this.alarmed = true;
    const running = this.workflow !== 'idle';
    this.alarmedDuringJob = this.alarmedDuringJob || running;
    this.notify(`🚨 ALARM\n${reason}${running ? `\n${this.job()}` : ''}`);
  }

  // Event: workflow:state
  onWorkflowState(next) {
    const prev = this.workflow;
    this.workflow = next;

    if (prev === 'idle' && next === 'running') {
      this.sender = { ...this.sender, finishTime: 0 }; // Ignore the finish time of the previous run
      this.alarmedDuringJob = false;
    }

    if (next === 'paused' && this.errorLine) {
      // CNCjs pauses immediately after it reports the error line. Do not use the hold reason:
      // if the sender is already on hold for "%wait", CNCjs does not replace the reason.
      this.pausedByError = true;
      this.pauseNotified = true;
      this.notify(`⚠️ Job paused: error\n${this.errorLine}\n${this.job()}`);
    } else if (next === 'paused') {
      this.checkPause();
    } else {
      this.pauseNotified = false;
    }

    if (prev !== 'idle' && next === 'idle') {
      const finished = this.sender.finishTime > 0 && !this.alarmedDuringJob && !this.pausedByError;
      this.notify(finished
        ? `✅ Job finished\n${this.sender.name}\nTime: ${formatDuration(this.sender.finishTime - this.sender.startTime)}`
        : `⏹ Job stopped\n${this.sender.name}`);
    }

    if (next !== 'paused') {
      this.pausedByError = false;
    }
  }

  // Event: sender:status
  onSenderStatus(status) {
    this.sender = status;
    this.errorLine = null;
    this.checkPause();
  }

  // The hold reason arrives in "sender:status", after "workflow:state" changes to "paused".
  // A manual pause has no reason and is not reported.
  checkPause() {
    const { hold, holdReason } = this.sender;
    if (this.workflow !== 'paused' || !hold || !holdReason || this.pauseNotified) {
      return;
    }

    const { err, data, msg } = holdReason;
    if (data === '%wait') {
      return;
    }

    const title = err ? '⚠️ Job paused: error' : `⏸ Job paused: ${PAUSE_REASONS[data] ?? data}`;
    this.pauseNotified = true;
    this.notify([title, msg, this.job()].filter(Boolean).join('\n'));
  }

  // Event: serialport:close
  onClose(lost) {
    if (lost) {
      const running = this.workflow !== 'idle';
      this.notify(`🔌 Serial port connection lost${running ? `\n${this.job()}` : ''}`);
    }
    this.reset();
  }

  job() {
    const { name = '', received = 0, total = 0 } = this.sender;
    return `${name} (line ${received} of ${total})`;
  }
}

const formatDuration = (ms) => {
  const seconds = Math.round(ms / 1000);
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${m}m ${seconds % 60}s`;
};

module.exports = Machine;
