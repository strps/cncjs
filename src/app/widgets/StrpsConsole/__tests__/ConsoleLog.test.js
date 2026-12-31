/* eslint-env jest */
import ConsoleLog, { countErrors, filterEntries } from '../ConsoleLog';

const statuses = (log) => log.entries.filter(entry => entry.type === 'command').map(entry => entry.status);

const make = (options) => new ConsoleLog({ type: 'Grbl', ...options });

describe('ConsoleLog', () => {
  test('matches the replies to the commands in order', () => {
    const log = make();
    log.write('G21\n', 'client');
    log.write('G1 X500\n', 'feeder');
    log.write('G0 X0\n', 'client');
    expect(statuses(log)).toEqual(['pending', 'pending', 'pending']);

    log.read('ok');
    log.read('[MSG:Pgm End]');
    log.read('error:22 (Feed rate has not yet been set or is undefined.)');
    expect(statuses(log)).toEqual(['ok', 'error', 'pending']);
    expect(log.entries[1].error).toEqual({ code: 'error:22', message: 'Feed rate has not yet been set or is undefined.' });
  });

  test('a realtime command does not wait for a reply', () => {
    const log = make();
    log.write('?', 'client');
    log.write('G0 X1\n', 'client');
    log.write('\x85', 'client');
    log.read('<Idle|MPos:0.000,0.000,0.000>');
    log.read('ok');
    expect(statuses(log)).toEqual(['unknown', 'ok', 'unknown']);
    expect(log.entries[2].text).toBe('0x85');
  });

  test('each line of a write waits for its own reply', () => {
    const log = make();
    log.write('G21\nG90\n', 'client');
    log.read('ok');
    expect(statuses(log)).toEqual(['ok', 'pending']);
  });

  test('a parser state query waits only if the server shows its reply', () => {
    const log = make();
    log.write('$G\n', 'client');
    log.write('$g\n', 'client');
    log.write('$G\n', 'feeder');
    expect(statuses(log)).toEqual(['pending', 'unknown', 'unknown']);
  });

  test.each([
    ['an alarm', (log) => log.read('ALARM:1 (Hard limit)')],
    ['a restart', (log) => log.read('Grbl 1.1h [\'$\' for help]')],
    ['a reset', (log) => log.write('\x18', 'client')],
    ['a disconnection', (log) => log.disconnect()],
    ['the start of a program', (log) => log.setWorkflowState('running', 'Idle')]
  ])('%s ends the wait without a status', (name, event) => {
    const log = make();
    log.write('G0 X1\n', 'client');
    event(log);
    expect(statuses(log)[0]).toBe('unknown');
    expect(log.pending).toEqual([]);
  });

  test('does not match the replies of a program', () => {
    const log = make();
    log.setWorkflowState('running', 'Idle');
    log.write('M8\n', 'client');
    log.setWorkflowState('idle', 'Run');
    log.write('G0 X1\n', 'client');
    log.read('ok');
    expect(statuses(log)).toEqual(['unknown', 'unknown']);
    expect(log.entries[2]).toMatchObject({ type: 'ok', matched: false });

    log.setActiveState('Idle');
    log.write('G0 X2\n', 'client');
    log.read('ok');
    expect(statuses(log)[2]).toBe('ok');
  });

  test('attaches an error to the program line that the server reports', () => {
    const log = make({ workflowState: 'running' });
    log.read('> G1 X500 (ln=12)');
    log.read('error:22 (No feed rate)');
    log.read('error:20 (Unsupported command)');
    expect(log.entries).toMatchObject([
      { type: 'command', text: 'G1 X500 (ln=12)', status: 'error', error: { code: 'error:22' } },
      { type: 'error', command: 'G1 X500 (ln=12)', matched: true },
      { type: 'error', command: undefined, matched: false }
    ]);
  });

  test('does not match the replies of the other controllers', () => {
    const log = make({ type: 'Marlin' });
    log.write('G0 X1\n', 'client');
    log.read('ok');
    expect(statuses(log)).toEqual(['unknown']);
    expect(log.entries[1].matched).toBe(false);
  });

  test('a removed command still consumes its reply', () => {
    const log = make();
    log.write('G0 X1\n', 'client');
    log.write('G0 X2\n', 'client');
    log.clear();
    log.write('G0 X3\n', 'client');
    log.read('ok');
    log.read('error:22 (No feed rate)');
    expect(statuses(log)).toEqual(['pending']);
    expect(log.entries[2]).toMatchObject({ type: 'error', matched: false });
    log.read('ok');
    expect(statuses(log)).toEqual(['ok']);
  });

  test('limits the number of entries', () => {
    const log = make({ maxEntries: 100 });
    for (let i = 0; i < 1000; ++i) {
      log.write(`G0 X${i}\n`, 'feeder');
      log.read('ok');
    }
    expect(log.entries.length).toBeLessThanOrEqual(110);
    expect(statuses(log).every(status => status === 'ok')).toBe(true);
    expect(log.entries.filter(entry => entry.type === 'command').pop().text).toBe('G0 X999');
  });

  test('filters the entries and counts the errors', () => {
    const log = make();
    log.addSystemMessage('Connected');
    log.write('G21\n', 'client');
    log.write('G1 X500\n', 'client');
    log.read('ok');
    log.read('error:22 (No feed rate)');
    log.read('ALARM:1 (Hard limit)');
    const types = (filter) => filterEntries(log.entries, filter).map(({ type }) => type);
    expect(types('all')).toHaveLength(6);
    expect(types('sent')).toEqual(['command', 'command']);
    expect(types('replies')).toEqual(['ok', 'error', 'error']);
    expect(filterEntries(log.entries, 'errors')).toMatchObject([{ command: 'G1 X500' }, { error: { code: 'ALARM:1' } }]);
    expect(countErrors(log.entries)).toBe(2);
  });
});
