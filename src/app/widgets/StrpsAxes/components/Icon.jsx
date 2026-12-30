import PropTypes from 'prop-types';
import React from 'react';

const ICONS = {
  minus: <path d="M5 12H19" />,
  plus: <path d="M5 12H19M12 5V19" />,
  home: <path d="M3 11.5L12 4L21 11.5M5.5 10V20H18.5V10M10 20V14.5H14V20" />,
  pencil: <path d="M4 20L5 15.5L16 4.5A1.8 1.8 0 0 1 18.5 4.5L19.5 5.5A1.8 1.8 0 0 1 19.5 8L8.5 19ZM14.5 6L18 9.5" />,
  mist: <path d="M3 9H8V20H3ZM5.5 9V5H9M13 5H13.01M17 3H17.01M17 7H17.01M21 1.5H21.01M21 5H21.01M21 8.5H21.01" />,
  flood: <path d="M12 3C15 7 18 10.5 18 14.5A6 6 0 0 1 6 14.5C6 10.5 9 7 12 3Z" />,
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
