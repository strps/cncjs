const assert = require('node:assert');
const { beforeEach, test } = require('node:test');
const Machine = require('./machine');

let sent;
let machine;

const grbl = (activeState) => machine.onControllerState('Grbl', { status: { activeState } });
const status = (fields) => machine.onSenderStatus({
  name: 'part.nc', total: 10, received: 4, startTime: 1000, finishTime: 0, hold: false, holdReason: null, ...fields
});
const start = () => {
  machine.onWorkflowState('running');
  status();
};

beforeEach(() => {
  sent = [];
  machine = new Machine(text => sent.push(text));
});

test('reports an alarm once, with its reason and the job position', () => {
  start();
  machine.onRead('ALARM:1 (Hard limit)');
  grbl('Alarm');
  grbl('Alarm');
  assert.deepStrictEqual(sent, ['🚨 ALARM\nALARM:1 (Hard limit)\npart.nc (line 4 of 10)']);
});

test('reports an alarm state without an alarm line, and again after recovery', () => {
  grbl('Alarm');
  grbl('Idle');
  grbl('Alarm');
  assert.strictEqual(sent.length, 2);
});

test('reports TinyG and Marlin alarms', () => {
  machine.onControllerState('TinyG', { sr: { machineState: 1 } });
  machine.onControllerState('TinyG', { sr: { machineState: 2 } });
  machine.onRead('Error:Printer halted. kill() called!');
  machine.onRead('error:20 (Unsupported command)');
  assert.deepStrictEqual(sent, [
    '🚨 ALARM\nMachine state: Alarm',
    '🚨 ALARM\nError:Printer halted. kill() called!',
  ]);
});

test('reports a finished job', () => {
  start();
  status({ received: 10, finishTime: 66000 });
  machine.onWorkflowState('idle');
  assert.deepStrictEqual(sent, ['✅ Job finished\npart.nc\nTime: 0h 1m 5s']);
});

test('reports a stopped job, also when the previous run finished', () => {
  status({ finishTime: 66000 });
  machine.onWorkflowState('running');
  machine.onWorkflowState('idle');
  assert.deepStrictEqual(sent, ['⏹ Job stopped\npart.nc']);
});

test('does not report a job as finished after an alarm', () => {
  start();
  status({ finishTime: 66000 });
  machine.onRead('ALARM:2 (Soft limit)');
  machine.onWorkflowState('idle');
  assert.match(sent[1], /stopped/);
});

test('reports a pause once, and only when it has a reason', () => {
  start();
  machine.onWorkflowState('paused');
  status({ hold: true });
  assert.deepStrictEqual(sent, []);

  machine.onWorkflowState('running');
  status({ hold: true, holdReason: { data: '%wait' } });
  assert.deepStrictEqual(sent, []);

  status();
  machine.onWorkflowState('paused');
  status({ hold: true, holdReason: { data: 'M6', msg: 'T2 M6' } });
  status({ hold: true, holdReason: { data: 'M6', msg: 'T2 M6' } });
  assert.deepStrictEqual(sent, ['⏸ Job paused: Tool change (M6)\nT2 M6\npart.nc (line 4 of 10)']);
});

test('reports a lost port, but not a port that the operator closed', () => {
  machine.onClose(false);
  assert.deepStrictEqual(sent, []);
  machine.onClose(true);
  assert.deepStrictEqual(sent, ['🔌 Serial port connection lost']);
});

test('reports the error when the job is already on hold for %wait', () => {
  start();
  status({ hold: true, holdReason: { data: '%wait', msg: '%wait' } });
  machine.onRead('error:35 (No offsets in plane)');
  machine.onWorkflowState('paused');
  status({ received: 10, finishTime: 66000 });
  machine.onWorkflowState('idle');
  assert.deepStrictEqual(sent, [
    '⚠️ Job paused: error\nerror:35 (No offsets in plane)\npart.nc (line 4 of 10)',
    '⏹ Job stopped\npart.nc',
  ]);
});

test('reports a finished job when the operator resumes after an error', () => {
  start();
  machine.onRead('error:20 (Unsupported command)');
  machine.onWorkflowState('paused');
  machine.onWorkflowState('running');
  status({ received: 10, finishTime: 66000 });
  machine.onWorkflowState('idle');
  assert.match(sent[1], /finished/);
});
