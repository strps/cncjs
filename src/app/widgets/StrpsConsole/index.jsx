import cx from 'classnames';
import get from 'lodash/get';
import throttle from 'lodash/throttle';
import PropTypes from 'prop-types';
import React, { PureComponent } from 'react';
import Space from 'app/components/Space';
import Widget from 'app/components/Widget';
import controller from 'app/lib/controller';
import i18n from 'app/lib/i18n';
import { GRBL } from '../../constants';
import WidgetConfig from '../WidgetConfig';
import Console from './Console';
import ConsoleLog from './ConsoleLog';
import {
  FILTER_ALL,
  LAYOUT_FEED,
  LAYOUT_FILTERS,
  LAYOUT_TERMINAL
} from './constants';
import styles from './index.styl';

const GRBL_REALTIME_COMMANDS = ['?', '!', '~'];

class StrpsConsoleWidget extends PureComponent {
    static propTypes = {
      widgetId: PropTypes.string.isRequired,
      onFork: PropTypes.func.isRequired,
      onRemove: PropTypes.func.isRequired,
      sortable: PropTypes.object
    };

    // Public methods
    collapse = () => {
      this.setState({ minimized: true });
    };

    expand = () => {
      this.setState({ minimized: false });
    };

    config = new WidgetConfig(this.props.widgetId);

    log = this.createLog();

    state = this.getInitialState();

    actions = {
      toggleFullscreen: () => {
        this.setState(state => ({
          minimized: state.isFullscreen ? state.minimized : false,
          isFullscreen: !state.isFullscreen
        }));
      },
      toggleMinimized: () => {
        this.setState(state => ({ minimized: !state.minimized }));
      },
      selectLayout: (layout) => {
        this.setState({ layout: layout });
      },
      selectFilter: (filter) => {
        this.setState({ filter: filter });
      },
      clearAll: () => {
        this.log.clear();
        this.showEntries();
        this.showEntries.flush();
      },
      // The command shows in the output when the server reports that it is written
      sendCommand: (command) => {
        const isRealtime = controller.type === GRBL && GRBL_REALTIME_COMMANDS.includes(command);
        controller.write(isRealtime ? command : command + '\n');
      },
      sendQuickCommand: (command) => {
        // The server also runs the event triggers of the homing command
        if (command === '$H') {
          controller.command('homing');
        } else if (command === '$X') {
          controller.command('unlock');
        } else {
          this.actions.sendCommand(command);
        }
      }
    };

    // Limits the number of renders when many lines arrive
    showEntries = throttle(() => {
      this.setState({ entries: this.log.entries.slice() });
    }, 100);

    controllerEvents = {
      'disconnect': () => {
        this.log.disconnect();
        this.showEntries();
      },
      'serialport:open': (options) => {
        const { port, baudrate } = options;
        this.log.type = controller.type;
        this.log.settle();
        this.log.addSystemMessage(i18n._('Connected to {{-port}} with a baud rate of {{baudrate}}', { port, baudrate }));
        this.setState({ port: port, type: controller.type });
        this.showEntries();
      },
      'serialport:close': (options) => {
        this.showEntries.cancel();
        this.log = this.createLog();
        this.setState({ ...this.getInitialState() });
      },
      'serialport:write': (data, context) => {
        this.log.write(data, get(context, 'source'));
        this.showEntries();
      },
      'serialport:read': (data) => {
        this.log.read(data);
        this.showEntries();
      },
      'workflow:state': (workflowState) => {
        this.log.setWorkflowState(workflowState, get(controller.state, 'status.activeState'));
        this.setState({ workflowState: workflowState });
        this.showEntries();
      },
      'controller:state': (type, state) => {
        this.log.type = type;
        this.log.setActiveState(get(state, 'status.activeState'));
        this.setState({ type: type });
      }
    };

    componentDidMount() {
      this.addControllerEvents();
    }

    componentWillUnmount() {
      this.removeControllerEvents();
      this.showEntries.cancel();
    }

    componentDidUpdate(prevProps, prevState) {
      const { minimized, layout } = this.state;

      this.config.set('minimized', minimized);
      this.config.set('layout', layout);
    }

    createLog() {
      return new ConsoleLog({
        type: controller.type,
        workflowState: controller.workflow.state
      });
    }

    getInitialState() {
      return {
        minimized: this.config.get('minimized', false),
        isFullscreen: false,
        layout: this.config.get('layout', LAYOUT_FEED),
        filter: FILTER_ALL,
        port: controller.port,
        type: controller.type,
        workflowState: controller.workflow.state,
        entries: []
      };
    }

    addControllerEvents() {
      Object.keys(this.controllerEvents).forEach(eventName => {
        const callback = this.controllerEvents[eventName];
        controller.addListener(eventName, callback);
      });
    }

    removeControllerEvents() {
      Object.keys(this.controllerEvents).forEach(eventName => {
        const callback = this.controllerEvents[eventName];
        controller.removeListener(eventName, callback);
      });
    }

    render() {
      const { widgetId } = this.props;
      const { minimized, isFullscreen, layout } = this.state;
      const isForkedWidget = widgetId.match(/\w+:[\w\-]+/);
      const actions = this.actions;

      return (
        <Widget aria-label="Strps Console widget" fullscreen={isFullscreen}>
          <Widget.Header>
            <Widget.Title>
              <Widget.Sortable className={this.props.sortable.handleClassName}>
                <i aria-hidden="true" className="fa fa-bars" />
                <Space width="8" />
              </Widget.Sortable>
              {isForkedWidget &&
                <i aria-hidden="true" className="fa fa-code-fork" style={{ marginRight: 5 }} />}
              {i18n._('Strps Console')}
            </Widget.Title>
            <Widget.Controls className={this.props.sortable.filterClassName}>
              <Widget.Button
                aria-label="Clear console"
                title={i18n._('Clear all')}
                onClick={actions.clearAll}
              >
                <i aria-hidden="true" className="fa fa-trash-o" />
              </Widget.Button>
              <Widget.Button
                aria-label={minimized ? 'Expand' : 'Collapse'}
                aria-expanded={!minimized}
                disabled={isFullscreen}
                title={minimized ? i18n._('Expand') : i18n._('Collapse')}
                onClick={actions.toggleMinimized}
              >
                <i
                  aria-hidden="true"
                  className={cx(
                    'fa',
                    { 'fa-chevron-up': !minimized },
                    { 'fa-chevron-down': minimized }
                  )}
                />
              </Widget.Button>
              <Widget.Button
                aria-label={!isFullscreen ? 'Enter full screen' : 'Exit full screen'}
                title={!isFullscreen ? i18n._('Enter Full Screen') : i18n._('Exit Full Screen')}
                onClick={actions.toggleFullscreen}
              >
                <i
                  aria-hidden="true"
                  className={cx(
                    'fa',
                    { 'fa-expand': !isFullscreen },
                    { 'fa-compress': isFullscreen }
                  )}
                />
              </Widget.Button>
              <Widget.DropdownButton
                aria-label="More options"
                title={i18n._('More')}
                toggle={<i aria-hidden="true" className="fa fa-ellipsis-v" />}
                onSelect={(eventKey) => {
                  if (eventKey === 'fork') {
                    this.props.onFork();
                  } else if (eventKey === 'remove') {
                    this.props.onRemove();
                  } else {
                    actions.selectLayout(eventKey);
                  }
                }}
              >
                <Widget.DropdownMenuItem header>
                  {i18n._('Layout')}
                </Widget.DropdownMenuItem>
                {[
                  { value: LAYOUT_FEED, label: i18n._('Message feed') },
                  { value: LAYOUT_TERMINAL, label: i18n._('Terminal') },
                  { value: LAYOUT_FILTERS, label: i18n._('Filters and quick commands') }
                ].map(({ value, label }) => (
                  <Widget.DropdownMenuItem key={value} eventKey={value} active={layout === value}>
                    {label}
                  </Widget.DropdownMenuItem>
                ))}
                <Widget.DropdownMenuItem divider />
                <Widget.DropdownMenuItem eventKey="fork">
                  <i aria-hidden="true" className="fa fa-fw fa-code-fork" />
                  <Space width="4" />
                  {i18n._('Fork Widget')}
                </Widget.DropdownMenuItem>
                <Widget.DropdownMenuItem eventKey="remove">
                  <i aria-hidden="true" className="fa fa-fw fa-times" />
                  <Space width="4" />
                  {i18n._('Remove Widget')}
                </Widget.DropdownMenuItem>
              </Widget.DropdownButton>
            </Widget.Controls>
          </Widget.Header>
          <Widget.Content
            aria-hidden={minimized}
            className={cx(
              styles.widgetContent,
              { [styles.hidden]: minimized },
              { [styles.fullscreen]: isFullscreen }
            )}
          >
            <Console
              state={this.state}
              actions={actions}
            />
          </Widget.Content>
        </Widget>
      );
    }
}

export default StrpsConsoleWidget;
