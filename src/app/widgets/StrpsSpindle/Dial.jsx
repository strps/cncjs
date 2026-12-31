import cx from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import styles from './index.styl';

// Shows the direction of the spindle with an arrow that turns while the spindle is on.
const Dial = ({ spindle, showNut }) => (
  <svg
    aria-hidden="true"
    className={cx(styles.dial, { [styles.on]: spindle === 'M3' || spindle === 'M4' })}
    viewBox="0 0 100 100"
  >
    <circle className={styles.dialDisk} cx="50" cy="50" r="46" />
    <g transform={spindle === 'M4' ? 'translate(100 0) scale(-1 1)' : undefined}>
      <g className={styles.dialArrow}>
        <path d="M50 79A29 29 0 1 1 78 42.5" />
        <path d="M70.5 41.5L85 38.5L80.5 52Z" fill="currentColor" strokeWidth="1" />
      </g>
    </g>
    {showNut ? (
      <path
        className={styles.dialNut}
        fillRule="evenodd"
        d="M46 30H54V35.6A15 15 0 0 1 54 64.4V70H46V64.4A15 15 0 0 1 46 35.6ZM50 42.5A7.5 7.5 0 1 0 50 57.5A7.5 7.5 0 1 0 50 42.5Z"
      />
    ) : (
      <circle className={styles.dialRing} cx="50" cy="50" r="9" />
    )}
  </svg>
);

Dial.propTypes = {
  spindle: PropTypes.string,
  showNut: PropTypes.bool
};

export default Dial;
