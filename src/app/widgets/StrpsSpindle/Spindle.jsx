import cx from 'classnames';
import { ensureArray } from 'ensure-type';
import get from 'lodash/get';
import PropTypes from 'prop-types';
import React, { PureComponent } from 'react';
import controller from 'app/lib/controller';
import i18n from 'app/lib/i18n';
import Icon from 'app/widgets/StrpsAxes/components/Icon';
import SegmentDisplay from 'app/widgets/StrpsAxes/components/SegmentDisplay';
import Dial from './Dial';
import Gauge from './Gauge';
import { LAYOUT_COMPACT, LAYOUT_GAUGE, LAYOUT_SLIDER } from './constants';
import styles from './index.styl';

class Spindle extends PureComponent {
    static propTypes = {
      state: PropTypes.object,
      actions: PropTypes.object
    };

    startSpindle = (command) => () => {
      const { spindleSpeed } = this.props.state;
      controller.command('gcode', spindleSpeed > 0 ? `${command} S${spindleSpeed}` : command);
    };

    renderDial(props) {
      return (
        <Dial spindle={get(this.props.state, 'controller.modal.spindle')} {...props} />
      );
    }

    renderSpeedInput() {
      const { state, actions } = this.props;

      return (
        <input
          type="number"
          aria-label="Spindle speed"
          title={i18n._('Spindle Speed')}
          min={0}
          max={state.maxSpeed}
          value={state.spindleSpeed}
          onChange={(event) => actions.changeSpeed(event.target.value)}
        />
      );
    }

    renderDisplayRow({ showInput } = {}) {
      return (
        <div className={styles.row}>
          <div className={styles.display}>
            <SegmentDisplay className={styles.digits} digits={6} value={this.props.state.reportedSpeed} />
            <div className={styles.displayFooter}>
              {showInput && (
                <label>
                  {i18n._('Set')}
                  {this.renderSpeedInput()}
                </label>
              )}
              <span>{i18n._('RPM')}</span>
            </div>
          </div>
          {this.renderDial()}
        </div>
      );
    }

    // The field shows seven-segment digits, and plain text while it has the focus
    renderSpeedRow() {
      const { state: { maxSpeed, spindleSpeed }, actions } = this.props;
      const step = maxSpeed >= 10000 ? 1000 : 100;

      return (
        <div className={styles.row}>
          <button
            type="button"
            className={styles.stepButton}
            aria-label="Decrease spindle speed"
            disabled={spindleSpeed <= 0}
            onClick={() => actions.changeSpeed(spindleSpeed - step)}
          >
            <Icon name="minus" />
          </button>
          <label className={styles.speed}>
            {this.renderSpeedInput()}
            <span aria-hidden="true">
              <SegmentDisplay className={styles.digits} digits={6} value={spindleSpeed} />
            </span>
            {i18n._('RPM')}
          </label>
          <button
            type="button"
            className={styles.stepButton}
            aria-label="Increase spindle speed"
            disabled={spindleSpeed >= maxSpeed}
            onClick={() => actions.changeSpeed(spindleSpeed + step)}
          >
            <Icon name="plus" />
          </button>
        </div>
      );
    }

    renderSlider() {
      const { state: { maxSpeed, spindleSpeed }, actions } = this.props;
      const ratio = Math.min(spindleSpeed / maxSpeed, 1);

      return (
        <div>
          <input
            type="range"
            aria-label="Spindle speed slider"
            className={styles.slider}
            // The fill ends at the center of the handle, which is 28px wide
            style={{ backgroundSize: `calc(${ratio * 100}% + ${14 - 28 * ratio}px) 100%` }}
            min={0}
            max={maxSpeed}
            step={maxSpeed >= 10000 ? 100 : 10}
            value={spindleSpeed}
            onChange={(event) => actions.changeSpeed(event.target.value)}
          />
          <div className={styles.row}>
            {[0.25, 0.5, 0.75, 1].map(ratio => {
              const speed = Math.round(maxSpeed * ratio);

              return (
                <button
                  key={ratio}
                  type="button"
                  className={cx({ [styles.selected]: speed === spindleSpeed })}
                  onClick={() => actions.changeSpeed(speed)}
                >
                  {speed}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    renderSpindleButtons() {
      const { state } = this.props;
      const { canClick } = state;
      const spindle = get(state, 'controller.modal.spindle');

      return (
        <div className={styles.row}>
          <button
            type="button"
            className={cx(styles.command, { [styles.active]: spindle === 'M3' })}
            aria-pressed={spindle === 'M3'}
            title={i18n._('Spindle On, CW (M3)', { ns: 'gcode' })}
            disabled={!canClick}
            onClick={this.startSpindle('M3')}
          >
            <Icon name="cw" />
            <strong>M3</strong>
            <small>{i18n._('CW')}</small>
          </button>
          <button
            type="button"
            className={cx(styles.command, { [styles.active]: spindle === 'M4' })}
            aria-pressed={spindle === 'M4'}
            title={i18n._('Spindle On, CCW (M4)', { ns: 'gcode' })}
            disabled={!canClick}
            onClick={this.startSpindle('M4')}
          >
            <Icon name="ccw" />
            <strong>M4</strong>
            <small>{i18n._('CCW')}</small>
          </button>
          <button
            type="button"
            className={cx(styles.command, styles.stop)}
            title={i18n._('Spindle Off (M5)', { ns: 'gcode' })}
            disabled={!canClick}
            onClick={() => controller.command('gcode', 'M5')}
          >
            <Icon name="power" />
            <strong>M5</strong>
            <small>{i18n._('Stop')}</small>
          </button>
        </div>
      );
    }

    renderOverride() {
      const { override } = this.props.state;

      return (
        <div className={styles.card}>
          <div className={styles.label}>
            {i18n._('Override')}
            {' '}
            <strong>{override ? `${override}%` : '–'}</strong>
          </div>
          <div className={styles.row}>
            {[-10, -1, 0, 1, 10].map(value => (
              <button
                key={value}
                type="button"
                aria-label={value === 0 ? 'Reset spindle override' : `Change spindle override by ${value}%`}
                disabled={!override}
                onClick={() => controller.command('spindleOverride', value)}
              >
                {value === 0 ? '100%' : `${value < 0 ? '−' : '+'}${Math.abs(value)}%`}
              </button>
            ))}
          </div>
        </div>
      );
    }

    renderCoolant() {
      const { state } = this.props;
      const { canClick } = state;
      const coolant = ensureArray(get(state, 'controller.modal.coolant'));

      return (
        <div className={cx(styles.card, styles.coolant)}>
          <div className={styles.row}>
            <button
              type="button"
              className={cx(styles.command, { [styles.active]: coolant.includes('M7') })}
              aria-pressed={coolant.includes('M7')}
              title={i18n._('Mist Coolant On (M7)', { ns: 'gcode' })}
              disabled={!canClick}
              onClick={() => controller.command('gcode', 'M7')}
            >
              <Icon name="mist" />
              <strong>M7</strong>
              <small>{i18n._('Mist')}</small>
            </button>
            <button
              type="button"
              className={cx(styles.command, { [styles.active]: coolant.includes('M8') })}
              aria-pressed={coolant.includes('M8')}
              title={i18n._('Flood Coolant On (M8)', { ns: 'gcode' })}
              disabled={!canClick}
              onClick={() => controller.command('gcode', 'M8')}
            >
              <Icon name="flood" />
              <strong>M8</strong>
              <small>{i18n._('Flood')}</small>
            </button>
            <button
              type="button"
              className={styles.command}
              title={i18n._('Coolant Off (M9)', { ns: 'gcode' })}
              disabled={!canClick}
              onClick={() => controller.command('gcode', 'M9')}
            >
              <Icon name="power" />
              <strong>M9</strong>
              <small>{i18n._('Off')}</small>
            </button>
          </div>
        </div>
      );
    }

    render() {
      const { layout, maxSpeed, reportedSpeed, spindleSpeed } = this.props.state;

      if (layout === LAYOUT_COMPACT) {
        return (
          <div className={styles.spindle}>
            <div className={cx(styles.card, styles.speedCard)}>
              {this.renderDisplayRow()}
              {this.renderSpeedRow()}
              {this.renderSpindleButtons()}
            </div>
            {this.renderCoolant()}
          </div>
        );
      }

      return (
        <div className={cx(styles.spindle, { [styles.tall]: layout === LAYOUT_SLIDER })}>
          {layout === LAYOUT_SLIDER && (
            <div className={cx(styles.card, styles.speedCard)}>
              {this.renderDisplayRow({ showInput: true })}
              {this.renderSlider()}
            </div>
          )}
          {layout === LAYOUT_GAUGE && (
            <div className={cx(styles.card, styles.speedCard)}>
              <div className={styles.row}>
                <Gauge value={reportedSpeed} target={spindleSpeed} max={maxSpeed}>
                  <SegmentDisplay className={styles.digits} digits={5} value={reportedSpeed} />
                  {i18n._('RPM')}
                </Gauge>
                {this.renderDial({ showNut: true })}
              </div>
              {this.renderSpeedRow()}
            </div>
          )}
          <div className={styles.card}>
            {this.renderSpindleButtons()}
          </div>
          {this.renderOverride()}
          {this.renderCoolant()}
        </div>
      );
    }
}

export default Spindle;
