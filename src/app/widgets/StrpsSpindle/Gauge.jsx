import clamp from 'lodash/clamp';
import PropTypes from 'prop-types';
import React from 'react';
import styles from './index.styl';

const CENTER = 100;
const RADIUS = 80;
const START_ANGLE = 210; // degrees, counterclockwise from the right
const SWEEP = 240;

const getPoint = (ratio, radius) => {
  const angle = (START_ANGLE - SWEEP * ratio) * Math.PI / 180;
  return [CENTER + radius * Math.cos(angle), CENTER - radius * Math.sin(angle)].map(n => n.toFixed(2));
};

const ARC = `M${getPoint(0, RADIUS).join(' ')}A${RADIUS} ${RADIUS} 0 1 1 ${getPoint(1, RADIUS).join(' ')}`;

const formatSpeed = (speed) => (speed >= 1000 ? `${Number((speed / 1000).toFixed(1))}k` : Math.round(speed));

// Shows the speed as an arc, and the set speed as a mark on the arc.
const Gauge = ({ value, target, max, children }) => (
  <div className={styles.gauge}>
    <svg aria-hidden="true" viewBox="0 0 200 150">
      <path className={styles.gaugeTrack} d={ARC} />
      {value > 0 && (
        <path
          className={styles.gaugeValue}
          d={ARC}
          pathLength="100"
          strokeDasharray={`${clamp(value / max, 0, 1) * 100} 200`}
        />
      )}
      <path
        className={styles.gaugeTarget}
        d={`M${getPoint(clamp(target / max, 0, 1), RADIUS - 9).join(' ')}L${getPoint(clamp(target / max, 0, 1), RADIUS + 9).join(' ')}`}
      />
      {[0, 0.25, 0.5, 0.75, 1].map(ratio => {
        const [x, y] = getPoint(ratio, RADIUS - 19);
        return (
          <text key={ratio} x={x} y={y} dy="0.35em" textAnchor="middle">{formatSpeed(max * ratio)}</text>
        );
      })}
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
