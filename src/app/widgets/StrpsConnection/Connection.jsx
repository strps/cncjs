import cx from 'classnames';
import find from 'lodash/find';
import get from 'lodash/get';
import PropTypes from 'prop-types';
import React from 'react';
import Select from 'react-select';
import { ToastNotification } from 'app/components/Notifications';
import controller from 'app/lib/controller';
import i18n from 'app/lib/i18n';
import Icon from 'app/widgets/StrpsAxes/components/Icon';
import {
  CONNECTION_STATUS_CONNECTED,
  CONNECTION_STATUS_RESTORING,
  GRBL,
  MARLIN,
  SMOOTHIE,
  TINYG
} from '../../constants';
import BaseConnection from '../Connection/Connection';
import { LAYOUT_COMPACT } from './constants';
import styles from './index.styl';

const Switch = ({ label, ...props }) => (
  <label className={cx(styles.switch, { [styles.disabled]: props.disabled })}>
    <span>{label}</span>
    <input {...props} type="checkbox" role="switch" />
  </label>
);

Switch.propTypes = {
  label: PropTypes.string,
  disabled: PropTypes.bool
};

const Segments = ({ label, options, value, disabled }) => (
  <div role="group" aria-label={label} className={cx(styles.segments, { [styles.disabled]: disabled })}>
    {options.map(option => (
      <button
        key={option.label}
        type="button"
        aria-pressed={option.value === value}
        className={cx({ [styles.active]: option.value === value })}
        disabled={disabled}
        onClick={option.onClick}
      >
        {option.label}
      </button>
    ))}
  </div>
);

Segments.propTypes = {
  label: PropTypes.string,
  options: PropTypes.array,
  value: PropTypes.any,
  disabled: PropTypes.bool
};

class Connection extends BaseConnection {
    state = {
      showSettings: false // compact layout
    };

    getStatus() {
      const { connecting, connectionStatus } = this.props.state;

      if (connectionStatus === CONNECTION_STATUS_CONNECTED) {
        return { name: 'connected', text: i18n._('Connected') };
      }
      if (connectionStatus === CONNECTION_STATUS_RESTORING) {
        return { name: 'restoring', text: i18n._('Reconnecting'), busy: true };
      }
      if (connecting) {
        return { name: 'connecting', text: i18n._('Connecting'), busy: true };
      }
      return { name: 'disconnected', text: i18n._('Disconnected') };
    }

    renderAlert() {
      const { state: { alertMessage }, actions } = this.props;

      return alertMessage && (
        <ToastNotification
          role="alert"
          aria-live="assertive"
          style={{ margin: '-10px -10px 10px -10px' }}
          type="error"
          onDismiss={actions.clearAlert}
        >
          {alertMessage}
        </ToastNotification>
      );
    }

    renderControllers() {
      const { state, actions } = this.props;
      const controllers = [GRBL, MARLIN, SMOOTHIE, TINYG].filter(type => controller.loadedControllers.includes(type));

      return (
        <Segments
          label={i18n._('Controller')}
          options={controllers.map(type => ({
            label: type,
            value: type,
            onClick: () => actions.changeController(type)
          }))}
          value={state.controllerType}
          disabled={!this.getPermissions().canConfigure}
        />
      );
    }

    renderPort = (option) => {
      const { state: { layout } } = this.props;
      const { label, manufacturer, inuse } = option;

      return (
        <div className={styles.value}>
          <div>
            {inuse && <i aria-hidden="true" className="fa fa-lock" />}
            {label}
          </div>
          {manufacturer && layout !== LAYOUT_COMPACT &&
            <small>{i18n._('Manufacturer: {{manufacturer}}', { manufacturer })}</small>}
        </div>
      );
    };

    renderPortSelect() {
      const { state: { port, ports }, actions } = this.props;

      return (
        <Select
          aria-label={i18n._('Port')}
          backspaceRemoves={false}
          clearable={false}
          disabled={!this.getPermissions().canConfigure}
          noResultsText={i18n._('No ports available')}
          onChange={actions.onChangePortOption}
          optionRenderer={this.renderPortOption}
          options={ports.map(({ port, manufacturer, inuse }) => ({ value: port, label: port, manufacturer, inuse }))}
          placeholder={i18n._('Choose a port')}
          searchable={false}
          value={port}
          valueRenderer={this.renderPort}
        />
      );
    }

    renderBaudrateSelect() {
      const { state: { baudrate, baudrates }, actions } = this.props;

      return (
        <Select
          aria-label={i18n._('Baud rate')}
          backspaceRemoves={false}
          clearable={false}
          disabled={!this.getPermissions().canChangeBaudrate}
          onChange={actions.onChangeBaudrateOption}
          options={baudrates.map(value => ({ value, label: String(value) }))}
          placeholder={i18n._('Choose a baud rate')}
          searchable={false}
          value={baudrate}
          valueRenderer={({ label }) => <div className={styles.value}>{label}</div>}
        />
      );
    }

    renderRefreshButton() {
      const { state: { loading }, actions } = this.props;

      return (
        <button
          type="button"
          aria-label="Refresh ports"
          title={i18n._('Refresh')}
          className={cx(styles.iconButton, { [styles.spinning]: loading })}
          disabled={!this.getPermissions().canConfigure}
          onClick={actions.handleRefreshPorts}
        >
          <Icon name="refresh" />
        </button>
      );
    }

    renderPin({ name, value, label, title, onToggle, onSet, onClear }) {
      const disabled = !this.getPermissions().isConnectionDisconnected;
      const enabled = typeof value === 'boolean';

      return (
        <div className={styles.option} title={title}>
          <Switch label={label} checked={enabled} disabled={disabled} onChange={onToggle} />
          {enabled && (
            <Segments
              label={name}
              options={[
                { label: i18n._('SET'), value: true, onClick: onSet },
                { label: i18n._('CLR'), value: false, onClick: onClear }
              ]}
              value={value}
              disabled={disabled}
            />
          )}
        </div>
      );
    }

    renderOptions() {
      const { state: { autoReconnect, connection }, actions } = this.props;
      const serial = get(connection, 'serial', {});

      return (
        <div>
          {this.renderPin({
            name: 'DTR',
            value: get(serial, 'pin.dtr'),
            label: i18n._('DTR on open'),
            title: i18n._('Set DTR line status upon opening'),
            onToggle: actions.toggleDTRPin,
            onSet: actions.setDTR,
            onClear: actions.clearDTR
          })}
          {this.renderPin({
            name: 'RTS',
            value: get(serial, 'pin.rts'),
            label: i18n._('RTS on open'),
            title: i18n._('Set RTS line status upon opening'),
            onToggle: actions.toggleRTSPin,
            onSet: actions.setRTS,
            onClear: actions.clearRTS
          })}
          <div className={styles.option} title={i18n._('Use RTS/CTS flow control')}>
            <Switch
              label={i18n._('RTS/CTS flow control')}
              checked={!!serial.rtscts}
              disabled={!this.getPermissions().isConnectionDisconnected}
              onChange={actions.toggleRTSCTSFlowControl}
            />
          </div>
          <div className={styles.option}>
            <Switch
              label={i18n._('Connect automatically')}
              checked={!!autoReconnect}
              onChange={actions.toggleAutoReconnect}
            />
          </div>
        </div>
      );
    }

    renderMainButton() {
      const { actions } = this.props;
      const { isConnectionDisconnected, canOpenConnection, canCloseConnection } = this.getPermissions();

      return isConnectionDisconnected ? (
        <button
          type="button"
          className={cx(styles.mainButton, styles.open)}
          disabled={!canOpenConnection}
          onClick={actions.handleOpenPort}
        >
          <Icon name="plugClosed" />
          {i18n._('Open')}
        </button>
      ) : (
        <button
          type="button"
          className={cx(styles.mainButton, styles.close)}
          disabled={!canCloseConnection}
          onClick={actions.handleClosePort}
        >
          <Icon name="plugOpen" />
          {i18n._('Close')}
        </button>
      );
    }

    renderCompact() {
      const { port } = this.props.state;
      const { showSettings } = this.state;
      const status = this.getStatus();

      return (
        <div className={styles.connection}>
          {this.renderAlert()}
          <div className={cx(styles.card, styles.statusCard, styles[status.name])}>
            <div className={styles.row}>
              <span className={cx(styles.light, { [styles.busy]: status.busy })} />
              <strong role="status" className={styles.statusText}>{status.text}</strong>
              {this.renderRefreshButton()}
              <button
                type="button"
                aria-label="Connection settings"
                aria-expanded={showSettings}
                title={i18n._('Settings')}
                className={cx(styles.iconButton, { [styles.active]: showSettings })}
                onClick={() => this.setState({ showSettings: !showSettings })}
              >
                <Icon name="gear" />
              </button>
            </div>
            <div className={styles.row}>
              <div className={styles.field} title={port}>{this.renderPortSelect()}</div>
              <div className={cx(styles.field, styles.baudrate)}>{this.renderBaudrateSelect()}</div>
            </div>
            {showSettings && (
              <div className={styles.settings}>
                {controller.loadedControllers.length > 1 && this.renderControllers()}
                {this.renderOptions()}
              </div>
            )}
            {this.renderMainButton()}
          </div>
        </div>
      );
    }

    render() {
      const { layout, port, ports, baudrate } = this.props.state;

      if (layout === LAYOUT_COMPACT) {
        return this.renderCompact();
      }

      const status = this.getStatus();
      const hasManufacturer = !!get(find(ports, { port }), 'manufacturer');

      return (
        <div className={styles.connection}>
          {this.renderAlert()}
          <div className={cx(styles.card, styles.statusCard, styles[status.name])}>
            <div className={styles.row}>
              <div className={cx(styles.indicator, { [styles.busy]: status.busy })}>
                <Icon name={status.name === 'connected' ? 'plugClosed' : 'plugOpen'} />
              </div>
              <div className={styles.details}>
                <strong role="status" className={styles.statusText}>{status.text}</strong>
                {port && <small>{`${port} • ${baudrate} ${i18n._('baud')}`}</small>}
              </div>
            </div>
          </div>
          <div className={styles.card}>
            {controller.loadedControllers.length > 1 && (
              <div>
                <div className={styles.label}>{i18n._('Controller')}</div>
                {this.renderControllers()}
              </div>
            )}
            <div className={styles.label}>{i18n._('Port')}</div>
            <div className={cx(styles.field, styles.port, { [styles.tall]: hasManufacturer })} title={port}>
              <Icon name="usb" />
              {this.renderPortSelect()}
              {this.renderRefreshButton()}
            </div>
            <div className={styles.label}>{i18n._('Baud rate')}</div>
            <div className={styles.field}>{this.renderBaudrateSelect()}</div>
          </div>
          <div className={styles.card}>
            <div className={styles.heading}>{i18n._('Serial Options')}</div>
            {this.renderOptions()}
          </div>
          {this.renderMainButton()}
        </div>
      );
    }
}

export default Connection;
