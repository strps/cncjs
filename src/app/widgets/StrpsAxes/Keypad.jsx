import cx from 'classnames';
import { ensureArray } from 'ensure-type';
import frac from 'frac';
import _includes from 'lodash/includes';
import _uniqueId from 'lodash/uniqueId';
import PropTypes from 'prop-types';
import React, { PureComponent } from 'react';
import Repeatable from 'react-repeatable';
import { Button } from 'app/components/Buttons';
import Dropdown, { MenuItem } from 'app/components/Dropdown';
import Space from 'app/components/Space';
import controller from 'app/lib/controller';
import i18n from 'app/lib/i18n';
import Fraction from './components/Fraction';
import JogButton from './JogButton';
import JogWheel from './JogWheel';
import { JOG_MODE_CONTINUOUS, JOG_MODE_STEP } from './constants';
import {
  IMPERIAL_UNITS,
  IMPERIAL_STEPS,
  METRIC_UNITS,
  METRIC_STEPS
} from '../../constants';
import styles from './index.styl';

class Keypad extends PureComponent {
    static propTypes = {
      canClick: PropTypes.bool,
      canJog: PropTypes.bool, // Jog commands are also accepted while jogging
      canJogContinuously: PropTypes.bool,
      units: PropTypes.oneOf([IMPERIAL_UNITS, METRIC_UNITS]),
      axes: PropTypes.array,
      jog: PropTypes.object,
      actions: PropTypes.object
    };

    handleSelect = (eventKey) => {
      const commands = ensureArray(eventKey);
      commands.forEach(command => controller.command('gcode', command));
    };

    renderRationalNumberWithBoundedDenominator(value) {
      // https://github.com/SheetJS/frac
      const denominatorDigits = 4;
      const maximumDenominator = 10 ** (Number(denominatorDigits) || 0) - 1; // 10^4 - 1 = 9999
      const [quot, numerator, denominator] = frac(value, maximumDenominator, true);

      if (numerator > 0) {
        return (
          <span>
            {quot > 0 ? quot : ''}
            <Space width="2" />
            <Fraction
              numerator={numerator}
              denominator={denominator}
            />
          </span>
        );
      }

      return (
        <span>{quot > 0 ? quot : ''}</span>
      );
    }

    renderImperialMenuItems() {
      const { jog } = this.props;
      const imperialJogDistances = ensureArray(jog.imperial.distances);
      const imperialJogSteps = [
        ...imperialJogDistances,
        ...IMPERIAL_STEPS
      ];
      const step = jog.imperial.step;

      return imperialJogSteps.map((value, key) => {
        const active = (key === step);

        return (
          <MenuItem
            key={_uniqueId()}
            eventKey={key}
            active={active}
          >
            {value}
            <Space width="4" />
            <sub>{i18n._('in')}</sub>
          </MenuItem>
        );
      });
    }

    renderMetricMenuItems() {
      const { jog } = this.props;
      const metricJogDistances = ensureArray(jog.metric.distances);
      const metricJogSteps = [
        ...metricJogDistances,
        ...METRIC_STEPS
      ];
      const step = jog.metric.step;

      return metricJogSteps.map((value, key) => {
        const active = (key === step);

        return (
          <MenuItem
            key={_uniqueId()}
            eventKey={key}
            active={active}
          >
            {value}
            <Space width="4" />
            <sub>{i18n._('mm')}</sub>
          </MenuItem>
        );
      });
    }

    render() {
      const { canClick, canJog, canJogContinuously, units, axes, jog, actions } = this.props;
      const continuous = canJogContinuously && jog.mode === JOG_MODE_CONTINUOUS;
      const canChangeUnits = canClick;
      const canChangeStep = canJog;
      const imperialJogDistances = ensureArray(jog.imperial.distances);
      const metricJogDistances = ensureArray(jog.metric.distances);
      const imperialJogSteps = [
        ...imperialJogDistances,
        ...IMPERIAL_STEPS
      ];
      const metricJogSteps = [
        ...metricJogDistances,
        ...METRIC_STEPS
      ];
      const canStepForward = canChangeStep && (
        (units === IMPERIAL_UNITS && (jog.imperial.step < imperialJogSteps.length - 1)) ||
            (units === METRIC_UNITS && (jog.metric.step < metricJogSteps.length - 1))
      );
      const canStepBackward = canChangeStep && (
        (units === IMPERIAL_UNITS && (jog.imperial.step > 0)) ||
            (units === METRIC_UNITS && (jog.metric.step > 0))
      );
      const canClickX = canJog && _includes(axes, 'x');
      const canClickY = canJog && _includes(axes, 'y');
      const canClickZ = canJog && _includes(axes, 'z');
      const highlightX = canClickX && (jog.keypad || jog.axis === 'x');
      const highlightY = canClickY && (jog.keypad || jog.axis === 'y');
      const highlightZ = canClickZ && (jog.keypad || jog.axis === 'z');

      return (
        <div className={styles.keypad}>
          <div className={styles.controls}>
            <div className={styles.select}>
              <Dropdown
                style={{
                  width: '100%'
                }}
                disabled={!canChangeUnits}
              >
                <Dropdown.Toggle
                  btnStyle="flat"
                  style={{
                    textAlign: 'right',
                    width: '100%'
                  }}
                >
                  {units === IMPERIAL_UNITS && i18n._('G20 (inch)')}
                  {units === METRIC_UNITS && i18n._('G21 (mm)')}
                </Dropdown.Toggle>
                <Dropdown.Menu>
                  <MenuItem header>
                    {i18n._('Units')}
                  </MenuItem>
                  <MenuItem
                    active={units === IMPERIAL_UNITS}
                    onSelect={() => {
                      controller.command('gcode', 'G20');
                    }}
                  >
                    {i18n._('G20 (inch)')}
                  </MenuItem>
                  <MenuItem
                    active={units === METRIC_UNITS}
                    onSelect={() => {
                      controller.command('gcode', 'G21');
                    }}
                  >
                    {i18n._('G21 (mm)')}
                  </MenuItem>
                </Dropdown.Menu>
              </Dropdown>
            </div>
            <div className={styles.select}>
              {units === IMPERIAL_UNITS && (
                <Dropdown
                  pullRight
                  style={{
                    width: '100%'
                  }}
                  disabled={!canChangeStep}
                  onSelect={(eventKey) => {
                    const step = eventKey;
                    actions.selectStep(step);
                  }}
                >
                  <Dropdown.Toggle
                    btnStyle="flat"
                    style={{
                      textAlign: 'right',
                      width: '100%'
                    }}
                  >
                    {imperialJogSteps[jog.imperial.step]}
                    <Space width="4" />
                    <sub>{i18n._('in')}</sub>
                  </Dropdown.Toggle>
                  <Dropdown.Menu
                    style={{
                      maxHeight: 150,
                      overflowY: 'auto'
                    }}
                  >
                    <MenuItem header>
                      {i18n._('Imperial')}
                    </MenuItem>
                    {this.renderImperialMenuItems()}
                  </Dropdown.Menu>
                </Dropdown>
              )}
              {units === METRIC_UNITS && (
                <Dropdown
                  pullRight
                  style={{
                    width: '100%'
                  }}
                  disabled={!canChangeStep}
                  onSelect={(eventKey) => {
                    const step = eventKey;
                    actions.selectStep(step);
                  }}
                >
                  <Dropdown.Toggle
                    btnStyle="flat"
                    style={{
                      textAlign: 'right',
                      width: '100%'
                    }}
                  >
                    {metricJogSteps[jog.metric.step]}
                    <Space width="4" />
                    <sub>{i18n._('mm')}</sub>
                  </Dropdown.Toggle>
                  <Dropdown.Menu
                    style={{
                      maxHeight: 150,
                      overflowY: 'auto'
                    }}
                  >
                    <MenuItem header>
                      {i18n._('Metric')}
                    </MenuItem>
                    {this.renderMetricMenuItems()}
                  </Dropdown.Menu>
                </Dropdown>
              )}
            </div>
            <Repeatable
              disabled={!canStepBackward}
              className={styles.stepButton}
              repeatDelay={500}
              repeatInterval={Math.floor(1000 / 15)}
              onHold={actions.stepBackward}
              onRelease={actions.stepBackward}
            >
              <Button
                aria-label="Decrease step size"
                disabled={!canStepBackward}
                compact
                btnStyle="flat"
              >
                <i aria-hidden="true" className="fa fa-minus" />
              </Button>
            </Repeatable>
            <Repeatable
              disabled={!canStepForward}
              className={styles.stepButton}
              repeatDelay={500}
              repeatInterval={Math.floor(1000 / 15)}
              onHold={actions.stepForward}
              onRelease={actions.stepForward}
            >
              <Button
                aria-label="Increase step size"
                disabled={!canStepForward}
                compact
                btnStyle="flat"
              >
                <i aria-hidden="true" className="fa fa-plus" />
              </Button>
            </Repeatable>
            <div className={styles.modeSwitch} role="group" aria-label="Jog mode">
              {[
                { mode: JOG_MODE_STEP, label: i18n._('Step') },
                { mode: JOG_MODE_CONTINUOUS, label: i18n._('Continuous') }
              ].map(({ mode, label }) => {
                const active = continuous === (mode === JOG_MODE_CONTINUOUS);

                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    className={cx({ [styles.active]: active })}
                    disabled={!canJogContinuously}
                    onClick={() => actions.selectJogMode(mode)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <label className={styles.feedrate} title={i18n._('Feed Rate')}>
              <input
                type="number"
                aria-label="Jog feed rate"
                min={1}
                value={jog.feedrate}
                onChange={(event) => actions.changeJogFeedrate(event.target.value)}
              />
              {i18n._('mm/min')}
            </label>
          </div>
          <div className={styles.jogArea}>
            <div className={styles.jogWheelPanel}>
              <JogWheel
                canMove={canClick}
                canJogX={canClickX}
                canJogY={canClickY}
                highlightX={highlightX}
                highlightY={highlightY}
                continuous={continuous}
                actions={actions}
              />
            </div>
            <div className={styles.jogZPanel}>
              <div className={styles.jogZ}>
                <JogButton
                  aria-label="Move Z positive"
                  className={cx(styles.jogZButton, styles.up, { [styles.highlight]: highlightZ })}
                  axes={{ Z: 1 }}
                  continuous={continuous}
                  actions={actions}
                  disabled={!canClickZ}
                  title={i18n._('Move Z+')}
                >
                  <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M10 17V3M5 8L10 3L15 8" /></svg>
                  Z+
                </JogButton>
                <button
                  type="button"
                  className={styles.jogZZero}
                  onClick={() => actions.move({ Z: 0 })}
                  disabled={!canClick || !canClickZ}
                  title={i18n._('Move To Z Zero (G0 Z0)')}
                >
                  Z0
                </button>
                <JogButton
                  aria-label="Move Z negative"
                  className={cx(styles.jogZButton, styles.down, { [styles.highlight]: highlightZ })}
                  axes={{ Z: -1 }}
                  continuous={continuous}
                  actions={actions}
                  disabled={!canClickZ}
                  title={i18n._('Move Z-')}
                >
                  Z−
                  <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M10 3V17M5 12L10 17L15 12" /></svg>
                </JogButton>
              </div>
            </div>
          </div>
        </div>
      );
    }
}

export default Keypad;
