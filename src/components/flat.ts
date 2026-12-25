// Flat Design tokens: bold solid colors, no shadows or gradients, clean lines.
export const BG = '#F3F4F6';
export const SURFACE = '#FFFFFF';
export const BORDER = '#E5E7EB';
export const TEXT = '#1F2937';
export const MUTED = '#4B5563';

// Bright tiles/fills — pair with dark TEXT, never with white text (too low contrast).
export const ACCENT = {
  orange: '#FF5722',
  green: '#4CAF50',
  amber: '#FFC107',
  purple: '#9C27B0',
  cyan: '#00BCD4',
};

// Darker shades — safe as solid surfaces behind white text (buttons, strong badges).
// `primary` is the brand accent (buttons, active states, links) — a burnt orange,
// matching the login screen's theme.
export const ACCENT_DARK = {
  orange: '#BF360C',
  primary: '#AB4A22',
  primaryActive: '#7A3419',
  green: '#2E7D32',
  cyan: '#00838F',
};

export const RADIUS = 8;
export const BUTTON_RADIUS = 6;
export const BORDER_WIDTH = 1;
export const TRANSITION_MS = 150;
