/* eslint-env jest */
import Detector from '../Detector';

let sent;
let detector;

const job = { name: 'part.nc', line: 4, total: 10 };
const grbl = (activeState) => detector.emit('controller:state', 'Grbl', { status: { activeState } });
const tinyg = (machineState) => detector.emit('controller:state', 'TinyG', { sr: { machineState } });
const read = (line) => detector.emit('serialport:read', line);
const workflow = (state) => detector.emit('workflow:state', state);
const status = (fields) => detector.emit('sender:status', {
  name: 'part.nc', total: 10, received: 4, startTime: 1000, finishTime: 0, hold: false, holdReason: null, ...fields
});
const start = () => {
  grbl('Idle');
  workflow('running');
  status();
};

beforeEach(() => {
  sent = [];
  detector = new Detector(detected => sent.push(detected));
});

describe('alarms', () => {
  test('reports an alarm once, with its reason and the job position', () => {
    start();
    read('ALARM:1 (Hard limit)');
    grbl('Alarm');
    grbl('Alarm');
    expect(sent).toEqual([{ event: 'alarm', message: 'ALARM:1 (Hard limit)', job }]);
  });

  test('reports an alarm state without an alarm line, and again after recovery', () => {
    ['Idle', 'Alarm', 'Idle', 'Alarm'].forEach(grbl);
    expect(sent).toEqual([
      { event: 'alarm', message: 'Machine state: Alarm', job: null },
      { event: 'alarm', message: 'Machine state: Alarm', job: null },
    ]);
  });

  test('does not report a machine that is locked when the port opens', () => {
    ['', 'Alarm', 'Alarm'].forEach(grbl);
    expect(sent).toEqual([]);
    read('ALARM:9 (Homing fail)');
    expect(sent).toHaveLength(1);
  });

  test('reports TinyG and Marlin alarms, but not normal errors', () => {
    [1, 2].forEach(tinyg);
    read('Error:Printer halted. kill() called!');
    read('error:20 (Unsupported command)');
    expect(sent.map(({ message }) => message)).toEqual([
      'Machine state: Alarm',
      'Error:Printer halted. kill() called!',
    ]);
  });
});

describe('jobs', () => {
  test('reports a finished job', () => {
    start();
    status({ received: 10, finishTime: 66000 });
    workflow('idle');
    expect(sent).toEqual([{ event: 'finish', message: 'Time: 0h 1m 5s', job: { ...job, line: 10 } }]);
  });

  test('reports a stopped job, also when the previous run finished', () => {
    status({ finishTime: 66000 });
    workflow('running');
    workflow('idle');
    expect(sent.map(({ event }) => event)).toEqual(['stop']);
  });

  test('does not report a job as finished after an alarm', () => {
    start();
    status({ finishTime: 66000 });
    read('ALARM:2 (Soft limit)');
    workflow('idle');
    expect(sent.map(({ event }) => event)).toEqual(['alarm', 'stop']);
  });

  test('reports a pause once, and only when it has a reason', () => {
    start();
    workflow('paused');
    status({ hold: true });
    workflow('running');
    status({ hold: true, holdReason: { data: '%wait' } });
    expect(sent).toEqual([]);

    status();
    workflow('paused');
    status({ hold: true, holdReason: { data: 'M6', msg: 'T2 M6' } });
    status({ hold: true, holdReason: { data: 'M6', msg: 'T2 M6' } });
    expect(sent).toEqual([{ event: 'pause', message: 'Tool change (M6)\nT2 M6', job }]);
  });

  test('reports the error when the job is already on hold for %wait', () => {
    start();
    status({ hold: true, holdReason: { data: '%wait', msg: '%wait' } });
    read('error:35 (Invalid gcode ID:35)');
    workflow('paused');
    status({ received: 10, finishTime: 66000 });
    workflow('idle');
    expect(sent.map(({ event, message }) => [event, message])).toEqual([
      ['error', 'error:35 (Invalid gcode ID:35)'],
      ['stop', ''],
    ]);
  });

  test('reports a finished job when the operator resumes after an error', () => {
    start();
    read('error:20 (Unsupported command)');
    workflow('paused');
    workflow('running');
    status({ received: 10, finishTime: 66000 });
    workflow('idle');
    expect(sent.map(({ event }) => event)).toEqual(['error', 'finish']);
  });
});

test('reports a lost port, but not a port that the operator closed', () => {
  detector.emit('serialport:close', { lost: false });
  expect(sent).toEqual([]);
  detector.emit('serialport:close', { lost: true });
  expect(sent).toEqual([{ event: 'disconnect', message: '', job: null }]);
});
