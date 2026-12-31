import PropTypes from 'prop-types';
import React from 'react';

const ICONS = {
  minus: <path d="M5 12H19" />,
  plus: <path d="M5 12H19M12 5V19" />,
  home: <path d="M3 11.5L12 4L21 11.5M5.5 10V20H18.5V10M10 20V14.5H14V20" />,
  pencil: <path d="M4 20L5 15.5L16 4.5A1.8 1.8 0 0 1 18.5 4.5L19.5 5.5A1.8 1.8 0 0 1 19.5 8L8.5 19ZM14.5 6L18 9.5" />,
  mist: (
    <g>
      <circle cx="4" cy="12" r="1.8" fill="currentColor" />
      <path d="M9 12H21M9 9L20 4M9 15L20 20" strokeDasharray="3 3.2" />
    </g>
  ),
  flood: <path d="M12 3C15 7 18 10.5 18 14.5A6 6 0 0 1 6 14.5C6 10.5 9 7 12 3ZM9 14.5A3 3 0 0 0 11.5 17.5" />,
  cw: <path d="M19.5 14.5A8 8 0 1 1 18 6.8L20 9M20 4V9H15" />,
  ccw: <path d="M4.5 14.5A8 8 0 1 0 6 6.8L4 9M4 4V9H9" />,
  power: <path d="M12 3V11M7 5.8A8 8 0 1 0 17 5.8" />,
  send: <path d="M3 11L21 3L14 21L10.5 13.5ZM10.5 13.5L21 3" />,
  check: <path d="M5 12.5L10 17.5L19 7.5" />,
  cross: <path d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5" />,
  machineZero: (
    <g>
      <path d="M5 5H2V19H5M19 5H22V19H19" />
      <text x="12" y="15.5" textAnchor="middle" fontSize="10" fontWeight="bold" fill="currentColor" stroke="none">M0</text>
    </g>
  ),
  workZero: (
    <g>
      <path d="M13.5 16.8A6.5 6.5 0 1 1 17 11.5M10.5 1.5V7.5M10.5 14.5V20.5M1 11H7M14 11H20" />
      <circle cx="10.5" cy="11" r="1" />
      <text x="19.5" y="22" textAnchor="middle" fontSize="11" fontWeight="bold" fill="currentColor" stroke="none">0</text>
    </g>
  )
};

const Icon = ({ name }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    width="20"
    height="20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {ICONS[name]}
  </svg>
);

Icon.propTypes = {
  name: PropTypes.oneOf(Object.keys(ICONS)).isRequired
};

export default Icon;
