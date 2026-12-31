import clamp from 'lodash/clamp';
import PropTypes from 'prop-types';
import React from 'react';
import styles from './index.styl';

const CENTER_X = 100;
const CENTER_Y = 84;
const RADIUS = 74;
const START_ANGLE = 225; // degrees, counterclockwise from the right
const SWEEP = 270;
const TICKS = 18;
const MAJOR_TICKS = [0, 3, 9, 15, 18];

const getPoint = (ratio, radius) => {
  const angle = (START_ANGLE - SWEEP * ratio) * Math.PI / 180;
  return [
    (CENTER_X + radius * Math.cos(angle)).toFixed(2),
    (CENTER_Y - radius * Math.sin(angle)).toFixed(2)
  ].join(' ');
};

const getLine = (ratio, from, to) => `M${getPoint(ratio, from)}L${getPoint(ratio, to)}`;

const ARC = `M${getPoint(0, RADIUS)}A${RADIUS} ${RADIUS} 0 1 1 ${getPoint(1, RADIUS)}`;

// Shows the speed as an arc. A mark on the arc shows the set speed when it is different.
const Gauge = ({ value, target, max, children }) => (
  <div className={styles.gauge}>
    <svg aria-hidden="true" viewBox="10 2 180 156">
      <path className={styles.gaugeTrack} d={ARC} />
      {value > 0 && (
        <path
          className={styles.gaugeValue}
          d={ARC}
          pathLength="100"
          strokeDasharray={`${clamp(value / max, 0, 1) * 100} 200`}
        />
      )}
      {target !== value && (
        <path className={styles.gaugeTarget} d={getLine(clamp(target / max, 0, 1), RADIUS - 7, RADIUS + 7)} />
      )}
      {Array.from({ length: TICKS + 1 }, (_, index) => {
        const major = MAJOR_TICKS.includes(index);
        return (
          <path
            key={index}
            className={major ? styles.gaugeMajorTick : styles.gaugeTick}
            d={getLine(index / TICKS, RADIUS - (major ? 18 : 15), RADIUS - 10)}
          />
        );
      })}
      <text x="100" y="43" textAnchor="middle">{Math.round(max / 2)}</text>
      <text x="40" y="154" textAnchor="middle">0</text>
      <text x="160" y="154" textAnchor="middle">{max}</text>
    </svg>
    <div className={styles.gaugeCenter}>
      {children}
    </div>
  </div>
);

Gauge.propTypes = {
  value: PropTypes.number,
  target: PropTypes.number,
  max: PropTypes.number,
  children: PropTypes.node
};

export default Gauge;
