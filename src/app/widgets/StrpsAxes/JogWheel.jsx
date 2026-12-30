import cx from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import i18n from 'app/lib/i18n';
import JogButton from './JogButton';
import styles from './index.styl';

// The wheel is drawn in a 200 x 200 box
const CENTER = 100;
const INNER_RADIUS = 42;
const OUTER_RADIUS = 90;
const GAP = 5; // from the edge of a segment to the line between two segments
const CORNER = 3; // the stroke that rounds the corners
const ARC_STEPS = 8;

// Returns the points of a segment of 45 degrees, with parallel gaps between the segments
const getPoints = (angle, grow = 0) => {
  const arc = (radius) => {
    const half = Math.PI / 8 - Math.asin((GAP - grow) / radius);
    return Array.from({ length: ARC_STEPS + 1 }, (_, i) => {
      const a = angle * Math.PI / 180 - half + 2 * half * i / ARC_STEPS;
      return [CENTER + radius * Math.cos(a), CENTER - radius * Math.sin(a)];
    });
  };
  return [...arc(OUTER_RADIUS + grow), ...arc(INNER_RADIUS - grow).reverse()];
};

const getSegment = ({ angle, ...segment }) => {
  const points = getPoints(angle);
  const outline = getPoints(angle, CORNER);
  const xs = outline.map(([x]) => x);
  const ys = outline.map(([, y]) => y);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [width, height] = [Math.max(...xs) - left, Math.max(...ys) - top];
  const percent = (value) => `${value.toFixed(2)}%`;

  return {
    ...segment,
    angle,
    points: points.map(point => point.map(n => n.toFixed(2)).join(',')).join(' '),
    viewBox: [left, top, width, height].map(n => n.toFixed(2)).join(' '),
    style: {
      left: percent(left / 2),
      top: percent(top / 2),
      width: percent(width / 2),
      height: percent(height / 2),
      // The button only responds inside the segment
      clipPath: `polygon(${outline.map(([x, y]) => `${percent((x - left) / width * 100)} ${percent((y - top) / height * 100)}`).join(', ')})`
    }
  };
};

const SEGMENTS = [
  { angle: 0, axes: { X: 1 }, name: 'Move X positive', text: 'X+', textAt: [157, 100], arrowAt: [178, 100] },
  { angle: 45, axes: { X: 1, Y: 1 }, name: 'Move X positive Y positive', arrowAt: [147, 53] },
  { angle: 90, axes: { Y: 1 }, name: 'Move Y positive', text: 'Y+', textAt: [100, 43], arrowAt: [100, 24] },
  { angle: 135, axes: { X: -1, Y: 1 }, name: 'Move X negative Y positive', arrowAt: [53, 53] },
  { angle: 180, axes: { X: -1 }, name: 'Move X negative', text: 'X−', textAt: [43, 100], arrowAt: [22, 100] },
  { angle: 225, axes: { X: -1, Y: -1 }, name: 'Move X negative Y negative', arrowAt: [53, 147] },
  { angle: 270, axes: { Y: -1 }, name: 'Move Y negative', text: 'Y−', textAt: [100, 157], arrowAt: [100, 176] },
  { angle: 315, axes: { X: 1, Y: -1 }, name: 'Move X positive Y negative', arrowAt: [147, 147] }
].map(getSegment);

const getTitle = (axes) => ({
  'X+': i18n._('Move X+'),
  'X-': i18n._('Move X-'),
  'Y+': i18n._('Move Y+'),
  'Y-': i18n._('Move Y-'),
  'X+Y+': i18n._('Move X+ Y+'),
  'X-Y+': i18n._('Move X- Y+'),
  'X-Y-': i18n._('Move X- Y-'),
  'X+Y-': i18n._('Move X+ Y-')
}[Object.keys(axes).map(axis => axis + (axes[axis] > 0 ? '+' : '-')).join('')]);

const JogWheel = ({ canMove, canJogX, canJogY, highlightX, highlightY, continuous, actions }) => (
  <div className={styles.jogWheel}>
    {SEGMENTS.map(({ angle, axes, name, text, textAt, arrowAt, points, viewBox, style }) => {
      const highlight = !!text && ((axes.X && highlightX) || (axes.Y && highlightY));

      return (
        <div key={angle} className={styles.jogGlow}>
          <JogButton
            aria-label={name}
            className={cx(styles.jogSegment, { [styles.highlight]: highlight })}
            style={style}
            axes={axes}
            continuous={continuous}
            actions={actions}
            disabled={(axes.X && !canJogX) || (axes.Y && !canJogY) || false}
            title={getTitle(axes)}
          >
            <svg aria-hidden="true" viewBox={viewBox}>
              <polygon className={styles.segmentBorder} points={points} />
              <polygon className={styles.segmentFace} points={points} />
              {text && (
                <text x={textAt[0]} y={textAt[1]} dy="0.35em" textAnchor="middle">{text}</text>
              )}
              <path
                className={styles.arrow}
                d="M-7 0H7M2 -5L7 0L2 5"
                transform={`translate(${arrowAt.join(' ')}) rotate(${-angle})`}
              />
            </svg>
          </JogButton>
        </div>
      );
    })}
    <button
      type="button"
      className={styles.jogCenter}
      onClick={() => actions.move({ X: 0, Y: 0 })}
      disabled={!canMove || !canJogX || !canJogY}
      title={i18n._('Move To XY Zero (G0 X0 Y0)')}
    >
      X0Y0
    </button>
  </div>
);

JogWheel.propTypes = {
  canMove: PropTypes.bool,
  canJogX: PropTypes.bool,
  canJogY: PropTypes.bool,
  highlightX: PropTypes.bool,
  highlightY: PropTypes.bool,
  continuous: PropTypes.bool,
  actions: PropTypes.object.isRequired
};

export default JogWheel;
