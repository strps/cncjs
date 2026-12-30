import PropTypes from 'prop-types';
import React from 'react';

const DIGIT_WIDTH = 25;
const DOT_WIDTH = 8;
const HEIGHT = 36;

const horizontal = (y) => `M3 ${y}L5 ${y - 2}H15L17 ${y}L15 ${y + 2}H5Z`;
const vertical = (x, y) => `M${x} ${y}L${x + 2} ${y + 2}V${y + 12}L${x} ${y + 14}L${x - 2} ${y + 12}V${y + 2}Z`;

const SEGMENTS = {
  a: horizontal(2),
  b: vertical(18, 3),
  c: vertical(18, 19),
  d: horizontal(34),
  e: vertical(2, 19),
  f: vertical(2, 3),
  g: horizontal(18)
};

const CHARACTERS = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abged',
  '3': 'abgcd',
  '4': 'fgbc',
  '5': 'afgcd',
  '6': 'afgedc',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
  '-': 'g'
};

const toPath = (character) => (CHARACTERS[character] || '').split('').map(name => SEGMENTS[name]).join('');

// Draws a number with seven-segment digits, in the current text color.
const SegmentDisplay = ({ value, digits = 4, className }) => {
  const [integer, fraction] = String(value).split('.');
  const characters = (integer.padStart(digits) + (fraction === undefined ? '' : `.${fraction}`)).split('');
  let width = 0;
  const glyphs = characters.map((character, index) => {
    const x = width;
    const key = `${index}`;
    if (character === '.') {
      width += DOT_WIDTH;
      return <circle key={key} cx={x} cy={HEIGHT - 2.5} r={2.5} />;
    }
    width += DIGIT_WIDTH;
    return (
      <g key={key} transform={`translate(${x} 0)`}>
        <path d={toPath('8')} opacity={0.13} />
        <path d={toPath(character)} />
      </g>
    );
  });

  return (
    <div className={className}>
      <svg
        role="img"
        aria-label={String(value)}
        viewBox={`0 0 ${width - (DIGIT_WIDTH - 20)} ${HEIGHT}`}
        fill="currentColor"
      >
        {glyphs}
      </svg>
    </div>
  );
};

SegmentDisplay.propTypes = {
  value: PropTypes.oneOfType([
    PropTypes.number,
    PropTypes.string
  ]),
  digits: PropTypes.number, // The minimum number of characters before the decimal point
  className: PropTypes.string
};

export default SegmentDisplay;
