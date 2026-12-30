import constants from 'namespace-constants';

// Modal
export const {
  MODAL_NONE,
  MODAL_SETTINGS
} = constants('widgets/Axes', [
  'MODAL_NONE',
  'MODAL_SETTINGS'
]);

// Axes
export const DEFAULT_AXES = ['x', 'y', 'z'];

// Jog Mode
export const JOG_MODE_STEP = 'step';
export const JOG_MODE_CONTINUOUS = 'continuous';
export const DEFAULT_JOG_FEEDRATE = 1000; // mm/min
