import cx from 'classnames';
import PropTypes from 'prop-types';
import React, { PureComponent } from 'react';
import i18n from 'app/lib/i18n';
import { GRBL, WORKFLOW_STATE_IDLE } from '../../constants';
import CommandInput from './CommandInput';
import { countErrors } from './ConsoleLog';
import Output from './Output';
import {
  FILTER_ALL,
  FILTER_ERRORS,
  FILTER_REPLIES,
  FILTER_SENT,
  LAYOUT_FILTERS,
  LAYOUT_TERMINAL
} from './constants';
import styles from './index.styl';

class Console extends PureComponent {
    static propTypes = {
      state: PropTypes.object,
      actions: PropTypes.object
    };

    renderFilters() {
      const { state: { entries, filter }, actions } = this.props;
      const errors = countErrors(entries);

      return (
        <div role="group" aria-label="Console filter" className={styles.filters}>
          {[
            { value: FILTER_ALL, label: i18n._('All') },
            { value: FILTER_SENT, label: i18n._('Sent') },
            { value: FILTER_REPLIES, label: i18n._('Replies') },
            { value: FILTER_ERRORS, label: i18n._('Errors') }
          ].map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={value === filter}
              className={cx({ [styles.active]: value === filter })}
              onClick={() => actions.selectFilter(value)}
            >
              {label}
              {value === FILTER_ERRORS && errors > 0 && <span className={styles.badge}>{errors > 99 ? '99+' : errors}</span>}
            </button>
          ))}
        </div>
      );
    }

    renderQuickCommands() {
      const { state: { workflowState }, actions } = this.props;

      return (
        <div className={styles.card}>
          <div className={styles.heading}>{i18n._('Quick Commands')}</div>
          <div role="group" aria-label="Quick commands" className={styles.quickCommands}>
            {[
              { command: '$$', title: i18n._('Settings ($$)') },
              { command: '$H', title: i18n._('Homing ($H)') },
              { command: '$X', title: i18n._('Kill Alarm Lock ($X)') },
              { command: '$G', title: i18n._('View G-code Parser State ($G)') },
              { command: '$I', title: i18n._('View Build Info ($I)') },
              { command: '?', title: i18n._('Status Report (?)') }
            ].map(({ command, title }) => (
              <button
                key={command}
                type="button"
                title={title}
                disabled={command !== '?' && workflowState !== WORKFLOW_STATE_IDLE}
                onClick={() => actions.sendQuickCommand(command)}
              >
                {command}
              </button>
            ))}
          </div>
        </div>
      );
    }

    render() {
      const { state, actions } = this.props;
      const { port, type, layout, filter, entries, minimized, isFullscreen } = state;

      if (!port) {
        return (
          <div className={styles.noSerialConnection}>
            {i18n._('No serial connection')}
          </div>
        );
      }

      return (
        <div className={styles.console}>
          {layout === LAYOUT_FILTERS && this.renderFilters()}
          <div className={cx(styles.card, styles.outputCard)}>
            {layout !== LAYOUT_TERMINAL && <div className={styles.heading}>{i18n._('Output')}</div>}
            <Output
              entries={entries}
              layout={layout}
              filter={layout === LAYOUT_FILTERS ? filter : FILTER_ALL}
              minimized={minimized}
              isFullscreen={isFullscreen}
            />
          </div>
          {layout === LAYOUT_FILTERS && type === GRBL && this.renderQuickCommands()}
          <div className={styles.card}>
            {layout !== LAYOUT_TERMINAL && <div className={styles.heading}>{i18n._('Command Input')}</div>}
            <CommandInput onSend={actions.sendCommand} />
          </div>
        </div>
      );
    }
}

export default Console;
