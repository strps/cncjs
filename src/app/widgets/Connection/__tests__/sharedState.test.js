/* eslint-env jest */
const pubsub = require('pubsub-js');

jest.mock('app/lib/controller', () => {
  const EventEmitter = require('events');
  return Object.assign(new EventEmitter(), {
    connected: true,
    connectionStatus: 'disconnected',
    port: '',
    type: '',
    loadedControllers: ['Grbl', 'Marlin'],
    baudrates: [],
    listPorts: jest.fn(),
    openPort: jest.fn(),
    closePort: jest.fn()
  });
});
jest.mock('app/lib/i18n', () => ({ _: text => text }));
jest.mock('app/lib/log', () => ({ debug: jest.fn(), error: jest.fn() }));
jest.mock('app/components/Space', () => 'Space');
jest.mock('app/components/Widget', () => 'Widget');
jest.mock('../Connection', () => 'Connection');
jest.mock('../../StrpsConnection/Connection', () => 'Connection');
jest.mock('../index.styl', () => ({}));
jest.mock('../../StrpsConnection/index.styl', () => ({}));
jest.mock('../../WidgetConfig', () => class WidgetConfig {
  constructor(widgetId) {
    this.widgetId = widgetId;
  }

  get(key, defaultValue) {
    return mockConfig[this.widgetId]?.[key] ?? defaultValue;
  }

  set(key, value) {
    mockConfig[this.widgetId] = { ...mockConfig[this.widgetId], [key]: value };
  }
});

const controller = require('app/lib/controller');
const ConnectionWidget = require('../index').default;
const StrpsConnectionWidget = require('../../StrpsConnection').default;

const port = '/dev/ttyFake';
let mockConfig;
let widgets;

const mount = (Widget, widgetId) => {
  const widget = new Widget({ widgetId });
  widget.setState = update => {
    const previous = widget.state;
    const changes = typeof update === 'function' ? update(previous, widget.props) : update;
    if (Object.keys(changes).every(key => changes[key] === previous[key])) {
      return; // PureComponent
    }
    widget.state = { ...previous, ...changes };
    widget.componentDidUpdate(widget.props, previous);
  };
  widget.componentDidMount();
  widgets.push(widget);
  return widget;
};

const unmount = (widget) => {
  widgets = widgets.filter(o => o !== widget);
  widget.componentWillUnmount();
};

let original;
let strps;

beforeEach(() => {
  jest.useFakeTimers();
  widgets = [];
  mockConfig = {
    connection: { port, baudrate: 115200, autoReconnect: false, 'controller.type': 'Grbl' }
  };
  controller.canAutoOpen = true;
  controller.openPort.mockReset();
  original = mount(ConnectionWidget, 'connection');
  strps = mount(StrpsConnectionWidget, 'strps-connection');
});

afterEach(() => {
  widgets.slice().forEach(unmount);
  controller.removeAllListeners();
  jest.useRealTimers();
});

test('a setting changes in both widgets and is saved one time', () => {
  controller.emit('serialport:list', [{ port }, { port: '/dev/ttyOther' }]);
  strps.actions.onChangePortOption({ value: '/dev/ttyOther' });
  strps.actions.changeController('Marlin');
  original.actions.onChangeBaudrateOption({ value: 57600 });
  original.actions.setDTR();

  // An update of one widget does not restore an old setting
  controller.emit('serialport:change', { port, inuse: true });

  for (const widget of [original, strps]) {
    expect(widget.state).toMatchObject({
      port: '/dev/ttyOther',
      controllerType: 'Marlin',
      baudrate: 57600,
      connection: { serial: { pin: { dtr: true } } }
    });
  }
  expect(mockConfig.connection).toMatchObject({ port: '/dev/ttyOther', baudrate: 57600, 'controller.type': 'Marlin' });
  expect(Object.keys(mockConfig['strps-connection']).sort()).toEqual(['layout', 'minimized']);
});

test('one widget opens the port automatically', () => {
  strps.actions.toggleAutoReconnect({ target: { checked: true } });
  controller.emit('serialport:list', [{ port }]);
  controller.emit('serialport:list', [{ port }]);
  expect(controller.openPort).toHaveBeenCalledTimes(1);
});

test('a widget does not open the port while the other widget opens it', () => {
  strps.openPort(port, { baudrate: 115200 });
  original.openPort(port, { baudrate: 115200 });
  pubsub.publishSync('connection:open', { port });
  expect(controller.openPort).toHaveBeenCalledTimes(1);
  expect(original.state.connecting).toBe(true);

  controller.openPort.mock.calls[0][2](new Error('Failed'));
  expect(original.state).toMatchObject({ connecting: false, alertMessage: strps.state.alertMessage });
  expect(original.state.alertMessage).not.toBe('');
});

test('removing the widget that opens the port releases the other widget', () => {
  strps.openPort(port, { baudrate: 115200 });
  unmount(strps);
  expect(original.state.connecting).toBe(false);
  original.openPort(port, { baudrate: 115200 });
  expect(controller.openPort).toHaveBeenCalledTimes(2);
});

test('removing a widget keeps the request of the other widget', () => {
  original.openPort(port, { baudrate: 115200 });
  unmount(strps);
  original.openPort(port, { baudrate: 115200 });
  expect(controller.openPort).toHaveBeenCalledTimes(1);
});
