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

const formatDuration = (ms) => {
  const seconds = Math.round(ms / 1000);
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${m}m ${seconds % 60}s`;
};

// Tracks one controller and calls `onDetect({ event, message, job })` when the operator needs to know something.
// A controller sends its events to `emit`, in the same way as to a client socket.
class Detector {
  id = 'notifier';

  workflow = 'idle';

  sender = {};

  alarmed = null; // null: the machine state is not known yet

  alarmedDuringJob = false;

  pauseNotified = false;

  pausedByError = false;

  errorLine = null;

  handlers = {
    'serialport:read': (line) => this.handleRead(line),
    'serialport:close': ({ lost }) => lost && this.notify('disconnect'),
    'controller:state': (type, state) => this.handleControllerState(type, state),
    'workflow:state': (state) => this.handleWorkflowState(state),
    'sender:status': (status) => {
      this.sender = status;
      this.errorLine = null;
      this.checkPause();
    },
  };

  constructor(onDetect) {
    this.onDetect = onDetect;
  }

  emit(eventName, ...args) {
    this.handlers[eventName]?.(...args);
  }

  notify(event, message = '') {
    const { name = '', received = 0, total = 0 } = this.sender;
    const job = this.workflow === 'idle' ? null : { name, line: received, total };
    this.onDetect({ event, message, job });
  }

  handleRead(line) {
    const text = String(line).trim();
    this.errorLine = /^error:/i.test(text) ? text : null;
    if (ALARM_LINE.test(text)) {
      this.alarm(text);
    }
  }

  handleControllerState(type, state) {
    const isTinyG = type === 'TinyG';
    const activeState = isTinyG ? state?.sr?.machineState : state?.status?.activeState;
    if (activeState === undefined || activeState === '') {
      return;
    }

    const alarm = isTinyG ? TINYG_ALARM_STATES[activeState] : (activeState === 'Alarm' && 'Alarm');
    if (alarm && this.alarmed === false) {
      // The controller did not send an alarm line
      this.alarm(`Machine state: ${alarm}`);
    }
    // Do not report a machine that is already locked when the port opens
    this.alarmed = !!alarm;
  }

  alarm(message) {
    this.alarmed = true;
    this.alarmedDuringJob = this.workflow !== 'idle';
    this.notify('alarm', message);
  }

  handleWorkflowState(next) {
    const prev = this.workflow;

    if (prev !== 'idle' && next === 'idle') {
      const { startTime, finishTime } = this.sender;
      if (finishTime > 0 && !this.alarmedDuringJob && !this.pausedByError) {
        this.notify('finish', `Time: ${formatDuration(finishTime - startTime)}`);
      } else {
        this.notify('stop');
      }
    }

    this.workflow = next;

    if (prev === 'idle' && next === 'running') {
      this.sender = { ...this.sender, finishTime: 0 }; // Ignore the finish time of the previous run
      this.alarmedDuringJob = false;
    }

    if (next !== 'paused') {
      this.pauseNotified = false;
      this.pausedByError = false;
    } else if (this.errorLine) {
      // The controller pauses immediately after it reports the error line. Do not use the hold reason:
      // if the sender is already on hold for "%wait", the reason is not replaced.
      this.pauseNotified = true;
      this.pausedByError = true;
      this.notify('error', this.errorLine);
    } else {
      this.checkPause();
    }
  }

  // The hold reason arrives in "sender:status", after "workflow:state" changes to "paused".
  // A manual pause has no reason and is not reported.
  checkPause() {
    const { hold, holdReason } = this.sender;
    if (this.workflow !== 'paused' || this.pauseNotified || !hold || !holdReason || holdReason.data === '%wait') {
      return;
    }

    const { err, data, msg } = holdReason;
    this.pauseNotified = true;
    this.pausedByError = !!err;
    this.notify(err ? 'error' : 'pause', [!err && (PAUSE_REASONS[data] ?? data), msg].filter(Boolean).join('\n'));
  }
}

export default Detector;
