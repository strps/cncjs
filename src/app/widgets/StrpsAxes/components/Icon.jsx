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
  plugOpen: (
    <g transform="rotate(45 12 12)">
      <path d="M8 6.5V5A4 4 0 0 1 16 5V6.5ZM8 17.5V19A4 4 0 0 0 16 19V17.5Z" fill="currentColor" />
      <path d="M12 1V-2M12 23V26M10 17.5V13.5M14 17.5V13.5" />
    </g>
  ),
  plugClosed: (
    <g transform="rotate(45 12 12)">
      <path d="M8 10.5V7.5A4 4 0 0 1 16 7.5V10.5ZM8 13.5V16.5A4 4 0 0 0 16 16.5V13.5Z" fill="currentColor" />
      <path d="M12 3.5V-1M12 20.5V25M10 13.5V10.5M14 13.5V10.5" />
    </g>
  ),
  usb: (
    <g>
      <path d="M12 19V3.5M9.5 6L12 2.5L14.5 6M12 17L6.5 13.5V11M12 14L17.5 11V8.5" />
      <path d="M16 5.5H19V8.5H16Z" fill="currentColor" />
      <circle cx="6.5" cy="9.5" r="1.5" fill="currentColor" />
      <circle cx="12" cy="20" r="2" fill="currentColor" />
    </g>
  ),
  refresh: <path d="M19.5 10A8 8 0 0 0 5.5 7.5L4 9.5M4 4.5V9.5H9M4.5 14A8 8 0 0 0 18.5 16.5L20 14.5M20 19.5V14.5H15" />,
  gear: (
    <g>
      <circle cx="12" cy="12" r="2.8" />
      <circle cx="12" cy="12" r="6.6" />
      <path d="M12 5.4V2.6M12 18.6V21.4M5.4 12H2.6M18.6 12H21.4M7.3 7.3L5.4 5.4M16.7 16.7L18.6 18.6M7.3 16.7L5.4 18.6M16.7 7.3L18.6 5.4" strokeWidth="2.6" />
    </g>
  ),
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
