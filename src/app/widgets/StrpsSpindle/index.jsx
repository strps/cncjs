import classNames from 'classnames';
import includes from 'lodash/includes';
import clamp from 'lodash/clamp';
import get from 'lodash/get';
import PropTypes from 'prop-types';
import React, { PureComponent } from 'react';
import Space from 'app/components/Space';
import Widget from 'app/components/Widget';
import controller from 'app/lib/controller';
import i18n from 'app/lib/i18n';
import WidgetConfig from '../WidgetConfig';
import Spindle from './Spindle';
import {
  DEFAULT_MAX_SPEED,
  LAYOUT_COMPACT,
  LAYOUT_GAUGE,
  LAYOUT_SLIDER
} from './constants';
import {
  // Grbl
  GRBL,
  GRBL_ACTIVE_STATE_IDLE,
  GRBL_ACTIVE_STATE_HOLD,
  // Marlin
  MARLIN,
  // Smoothie
  SMOOTHIE,
  SMOOTHIE_ACTIVE_STATE_IDLE,
  SMOOTHIE_ACTIVE_STATE_HOLD,
  // TinyG
  TINYG,
  TINYG_MACHINE_STATE_READY,
  TINYG_MACHINE_STATE_STOP,
  TINYG_MACHINE_STATE_END,
  TINYG_MACHINE_STATE_HOLD,
  // Workflow
  WORKFLOW_STATE_RUNNING,
} from '../../constants';
import styles from './index.styl';

class StrpsSpindleWidget extends PureComponent {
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

    state = this.getInitialState();

    actions = {
      toggleFullscreen: () => {
        const { minimized, isFullscreen } = this.state;
        this.setState({
          minimized: isFullscreen ? minimized : false,
          isFullscreen: !isFullscreen
        });
      },
      toggleMinimized: () => {
        const { minimized } = this.state;
        this.setState({ minimized: !minimized });
      },
      changeSpeed: (value) => {
        const speed = Math.round(Number(value)) || 0;
        this.setState({ spindleSpeed: clamp(speed, 0, this.getMaxSpeed()) });
      },
      selectLayout: (layout) => {
        this.setState({ layout: layout });
      }
    };

    controllerEvents = {
      'serialport:open': (options) => {
        const { port } = options;
        this.setState({ port: port });
      },
      'serialport:close': (options) => {
        const initialState = this.getInitialState();
        this.setState({ ...initialState });
      },
      'workflow:state': (workflowState) => {
        this.setState(state => ({
          workflow: {
            state: workflowState
          }
        }));
      },
      'controller:settings': (type, settings) => {
        this.setState({ settings: settings });
      },
      'controller:state': (type, state) => {
        // Grbl
        if (type === GRBL) {
          const { parserstate } = { ...state };
          const { modal = {} } = { ...parserstate };

          this.setState({
            controller: {
              type: type,
              state: state,
              modal: {
                spindle: modal.spindle || '',
                coolant: modal.coolant || ''
              }
            }
          });
        }

        // Marlin
        if (type === MARLIN) {
          const { modal = {} } = { ...state };

          this.setState({
            controller: {
              type: type,
              state: state,
              modal: {
                spindle: modal.spindle || '',
                coolant: modal.coolant || ''
              }
            }
          });
        }

        // Smoothie
        if (type === SMOOTHIE) {
          const { parserstate } = { ...state };
          const { modal = {} } = { ...parserstate };

          this.setState({
            controller: {
              type: type,
              state: state,
              modal: {
                spindle: modal.spindle || '',
                coolant: modal.coolant || ''
              }
            }
          });
        }

        // TinyG
        if (type === TINYG) {
          const { sr } = { ...state };
          const { modal = {} } = { ...sr };

          this.setState({
            controller: {
              type: type,
              state: state,
              modal: {
                spindle: modal.spindle || '',
                coolant: modal.coolant || ''
              }
            }
          });
        }
      }
    };

    componentDidMount() {
      this.addControllerEvents();
    }

    componentWillUnmount() {
      this.removeControllerEvents();
    }

    componentDidUpdate(prevProps, prevState) {
      const {
        minimized,
        layout,
        spindleSpeed
      } = this.state;

      this.config.set('minimized', minimized);
      this.config.set('layout', layout);
      this.config.set('speed', spindleSpeed);
    }

    getInitialState() {
      return {
        minimized: this.config.get('minimized', false),
        isFullscreen: false,
        canClick: true, // Defaults to true
        port: controller.port,
        settings: controller.settings,
        controller: {
          type: controller.type,
          state: controller.state,
          modal: {
            spindle: '',
            coolant: ''
          }
        },
        workflow: {
          state: controller.workflow.state
        },
        layout: this.config.get('layout', LAYOUT_GAUGE),
        spindleSpeed: this.config.get('speed', 1000)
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

    // Grbl and FluidNC report the maximum spindle speed in the $30 setting
    getMaxSpeed() {
      const maxSpeed = (this.state.controller.type === GRBL) && Number(get(this.state.settings, 'settings.$30'));
      return maxSpeed > 0 ? maxSpeed : DEFAULT_MAX_SPEED;
    }

    // Returns the speed that the controller reports, which is the commanded speed on most machines
    getReportedSpeed() {
      const { spindleSpeed, controller: { type, state, modal } } = this.state;
      if (modal.spindle !== 'M3' && modal.spindle !== 'M4') {
        return 0;
      }
      const speed = {
        [GRBL]: get(state, 'status.spindle', get(state, 'parserstate.spindle')),
        [MARLIN]: get(state, 'spindle'),
        [SMOOTHIE]: get(state, 'parserstate.spindle')
      }[type];
      return Math.round(Number(speed === undefined ? spindleSpeed : speed)) || 0;
    }

    // Returns the spindle override in percent, or 0 if the controller does not report it.
    // The "spindle" override of Marlin (M221) is the flow rate of the extruder, so it is not used.
    getOverride() {
      const { port, settings, controller: { type, state } } = this.state;
      if (!port) {
        return 0;
      }
      return {
        [GRBL]: get(state, 'status.ov[2]'),
        [SMOOTHIE]: get(state, 'status.ovS'),
        [TINYG]: Math.round(get(settings, 'sso') * 100)
      }[type] || 0;
    }

    canClick() {
      const { port, workflow } = this.state;
      const controllerType = this.state.controller.type;
      const controllerState = this.state.controller.state;

      if (!port) {
        return false;
      }
      if (workflow.state === WORKFLOW_STATE_RUNNING) {
        return false;
      }
      if (!includes([GRBL, MARLIN, SMOOTHIE, TINYG], controllerType)) {
        return false;
      }
      if (controllerType === GRBL) {
        const activeState = get(controllerState, 'status.activeState');
        const states = [
          GRBL_ACTIVE_STATE_IDLE,
          GRBL_ACTIVE_STATE_HOLD
        ];
        if (!includes(states, activeState)) {
          return false;
        }
      }
      if (controllerType === MARLIN) {
        // Marlin does not have machine state
      }
      if (controllerType === SMOOTHIE) {
        const activeState = get(controllerState, 'status.activeState');
        const states = [
          SMOOTHIE_ACTIVE_STATE_IDLE,
          SMOOTHIE_ACTIVE_STATE_HOLD
        ];
        if (!includes(states, activeState)) {
          return false;
        }
      }
      if (controllerType === TINYG) {
        const machineState = get(controllerState, 'sr.machineState');
        const states = [
          TINYG_MACHINE_STATE_READY,
          TINYG_MACHINE_STATE_STOP,
          TINYG_MACHINE_STATE_END,
          TINYG_MACHINE_STATE_HOLD
        ];
        if (!includes(states, machineState)) {
          return false;
        }
      }

      return true;
    }

    render() {
      const { widgetId } = this.props;
      const { minimized, isFullscreen } = this.state;
      const isForkedWidget = widgetId.match(/\w+:[\w\-]+/);
      const state = {
        ...this.state,
        canClick: this.canClick(),
        maxSpeed: this.getMaxSpeed(),
        reportedSpeed: this.getReportedSpeed(),
        override: this.getOverride()
      };
      const actions = {
        ...this.actions
      };

      return (
        <Widget aria-label="Strps Spindle widget" fullscreen={isFullscreen}>
          <Widget.Header>
            <Widget.Title>
              <Widget.Sortable className={this.props.sortable.handleClassName}>
                <i aria-hidden="true" className="fa fa-bars" />
                <Space width="8" />
              </Widget.Sortable>
              {isForkedWidget &&
                <i aria-hidden="true" className="fa fa-code-fork" style={{ marginRight: 5 }} />}
              {i18n._('Strps Spindle')}
            </Widget.Title>
            <Widget.Controls className={this.props.sortable.filterClassName}>
              <Widget.Button
                aria-label={minimized ? 'Expand' : 'Collapse'}
                aria-expanded={!minimized}
                disabled={isFullscreen}
                title={minimized ? i18n._('Expand') : i18n._('Collapse')}
                onClick={actions.toggleMinimized}
              >
                <i
                  aria-hidden="true"
                  className={classNames(
                    'fa',
                    { 'fa-chevron-up': !minimized },
                    { 'fa-chevron-down': minimized }
                  )}
                />
              </Widget.Button>
              <Widget.DropdownButton
                aria-label="More options"
                title={i18n._('More')}
                toggle={<i aria-hidden="true" className="fa fa-ellipsis-v" />}
                onSelect={(eventKey) => {
                  if (eventKey === 'fullscreen') {
                    actions.toggleFullscreen();
                  } else if (eventKey === 'fork') {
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
                  { layout: LAYOUT_GAUGE, label: i18n._('Round gauge') },
                  { layout: LAYOUT_SLIDER, label: i18n._('Speed slider') },
                  { layout: LAYOUT_COMPACT, label: i18n._('Compact') }
                ].map(({ layout, label }) => (
                  <Widget.DropdownMenuItem key={layout} eventKey={layout} active={state.layout === layout}>
                    {label}
                  </Widget.DropdownMenuItem>
                ))}
                <Widget.DropdownMenuItem divider />
                <Widget.DropdownMenuItem eventKey="fullscreen">
                  <i
                    aria-hidden="true"
                    className={classNames(
                      'fa',
                      'fa-fw',
                      { 'fa-expand': !isFullscreen },
                      { 'fa-compress': isFullscreen }
                    )}
                  />
                  <Space width="4" />
                  {!isFullscreen ? i18n._('Enter Full Screen') : i18n._('Exit Full Screen')}
                </Widget.DropdownMenuItem>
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
            className={classNames(
              styles['widget-content'],
              { [styles.hidden]: minimized }
            )}
          >
            <Spindle
              state={state}
              actions={actions}
            />
          </Widget.Content>
        </Widget>
      );
    }
}

export default StrpsSpindleWidget;
