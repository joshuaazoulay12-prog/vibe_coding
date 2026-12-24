// Hand-drawn signs, planets and aspects on a 24 by 24 grid, so they look the same on every device
// (phones otherwise swap some of these characters for coloured emoji).
import { s } from './dom.js';
const c = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
export const PATHS = {
  Aries: 'M12 21.5V10C12 5.6 10.2 3 7.6 3S3.4 4.9 3.4 7.2c0 1.7 1 2.9 2.5 2.9M12 10c0-4.4 1.8-7 4.4-7s4.2 1.9 4.2 4.2c0 1.7-1 2.9-2.5 2.9',
  Taurus: `${c(12, 15.6, 5.6)}M4 2.8c1.2 4.6 4 7.2 8 7.2s6.8-2.6 8-7.2`,
  Gemini: 'M4.5 3.2c4.8 2.3 10.2 2.3 15 0M4.5 20.8c4.8-2.3 10.2-2.3 15 0M9 4.8v14.4M15 4.8v14.4',
  Cancer: `${c(6.6, 9.4, 2.7)}${c(17.4, 14.6, 2.7)}M4.3 8C5.8 5.3 9 4 12.7 4c3.4 0 6.4 1 8.3 2.8M19.7 16c-1.5 2.7-4.7 4-8.4 4-3.4 0-6.4-1-8.3-2.8`,
  Leo: `${c(6.7, 14.4, 2.9)}M8.9 12.5C7.7 10.3 7 8.9 7 7.2 7 4.7 9 2.8 11.6 2.8s4.5 1.9 4.5 4.5c0 3.9-3.3 6.9-3.3 10.3 0 2.2 1.2 3.6 3.1 3.6 1.5 0 2.6-.800 3.1-2.2`,
  Virgo: 'M2.6 5c1.5 0 2.1.900 2.1 2.5v10M4.7 8C5.2 6 6.1 5 7.3 5s2 1 2 2.9v9.6M9.3 8c.500-2 1.4-3 2.6-3s2 1 2 2.9v8.6c0 2.7 1.4 4.5 4 5M13.9 10.3c.700-1.9 1.8-2.9 3.2-2.9 1.7 0 2.8 1.4 2.8 3.5 0 3.7-3.1 7.1-8.2 9.6',
  Libra: 'M3 20.5h18M3 16.3h6.3C7.3 15.1 6.2 13.3 6.2 11.1a5.8 5.8 0 0 1 11.6 0c0 2.2-1.1 4-3.1 5.2H21',
  Scorpio: 'M2.4 5c1.5 0 2.1.900 2.1 2.5v10M4.5 8C5 6 5.9 5 7.1 5s2 1 2 2.9v9.6M9.1 8c.5-2 1.4-3 2.6-3s2 1 2 2.9v9.3c0 2.3 1.1 3.5 3.1 3.5h4M18.3 18l2.7 2.7-2.7 2.6',
  Sagittarius: 'M3.8 20.2L20 4M11.8 4H20v8.2M6.4 10.4l7.2 7.2',
  Capricorn: 'M2.8 4.6c2 0 2.9 1.3 2.9 3.7v7.5M5.7 9c.6-2.8 1.8-4.3 3.5-4.3 1.9 0 2.8 1.5 2.8 4.3v8c0 2.7-1 4.3-3 4.8M12 15.2a3.9 3.9 0 1 1 3.9 3.9c-2 0-3.4-1.5-3.9-3.9',
  Aquarius: 'M2.5 10.4l3.8-3.6 3.8 3.6 3.8-3.6 3.8 3.6 3.8-3.6M2.5 17.6L6.3 14l3.8 3.6 3.8-3.6 3.8 3.6 3.8-3.6',
  Pisces: 'M5.5 2.8c4 5.5 4 12.9 0 18.4M18.5 2.8c-4 5.5-4 12.9 0 18.4M3.8 12h16.4',
  Sun: `${c(12, 12, 8.4)}${c(12, 12, 0.7)}`,
  Moon: 'M8.3 3.3a9 9 0 1 1 0 17.4c4-1.5 6.3-4.8 6.3-8.7s-2.3-7.2-6.3-8.7Z',
  Mercury: `${c(12, 10, 4.3)}M7.3 2.3c.500 2.2 2.2 3.4 4.7 3.4s4.2-1.2 4.7-3.4M12 14.3v7.7M8.4 18.3h7.2`,
  Venus: `${c(12, 8.2, 5.2)}M12 13.4v8.6M7.9 17.9h8.2`,
  Mars: `${c(9.8, 14.2, 6)}M14.1 9.9L20.5 3.5M14.7 3.5h5.8v5.8`,
  Jupiter: 'M4.2 7.2C4.6 4.6 6.3 3 8.5 3c2.5 0 4.1 1.7 4.1 4.3 0 3.9-3 7.3-8.6 9h16.2M16.3 8.8V21',
  Saturn: 'M8.3 2.5v14.3M4.8 6h7.4M8.3 11.6c1.1-1.9 2.6-2.9 4.4-2.9 2.3 0 3.9 1.6 3.9 4 0 3.5-3.2 4.5-3.2 6.9 0 1.4.8 2.2 2.1 2.2.8 0 1.5-.3 2.1-1',
  Uranus: `${c(12, 19.3, 2.2)}M12 3.5v13.6M5.5 3.2c1.8 1.9 1.8 7.7 0 9.6M18.5 3.2c-1.8 1.9-1.8 7.7 0 9.6M6.8 8h10.4`,
  Neptune: 'M12 3v19M8.3 18.2h7.4M4.8 4.5v3.7c0 4 2.9 6.3 7.2 6.3s7.2-2.3 7.2-6.3V4.5M3 6.2l1.8-2 1.8 2M10.2 4.7l1.8-2 1.8 2M17.4 6.2l1.8-2 1.8 2',
  Pluto: 'M7.5 3v18.3h9M7.5 3h5.3a4.9 4.9 0 0 1 0 9.8H7.5',
  NorthNode: `${c(5.8, 18.3, 2.5)}${c(18.2, 18.3, 2.5)}M7.6 16.5C5.6 14.2 4.2 11.9 4.2 9.3a7.8 7.3 0 0 1 15.6 0c0 2.6-1.4 4.9-3.4 7.2`,
  SouthNode: `${c(5.8, 5.7, 2.5)}${c(18.2, 5.7, 2.5)}M7.6 7.5C5.6 9.8 4.2 12.1 4.2 14.7a7.8 7.3 0 0 0 15.6 0c0-2.6-1.4-4.9-3.4-7.2`,
  Fortune: `${c(12, 12, 8.6)}M5.9 5.9l12.2 12.2M18.1 5.9L5.9 18.1`,
  conjunction: `${c(8.8, 15.2, 5)}M12.3 11.7L20 4`, sextile: 'M12 3.5v17M4.6 7.8l14.8 8.4M19.4 7.8L4.6 16.2', square: 'M4.5 4.5h15v15h-15Z', trine: 'M12 4l9 16H3Z', opposition: `${c(6.8, 17.2, 3.8)}${c(17.2, 6.8, 3.8)}M9.5 14.5l5-5`,
  retrograde: 'M6.5 21V4h6.3a4.3 4.3 0 0 1 0 8.7H6.5M11.5 12.7L18.5 21M18.5 12.7L11.5 21', star: 'M12 2.5l2.3 7.2h7.5l-6.1 4.5 2.3 7.3-6-4.5-6 4.5 2.3-7.3-6.1-4.5h7.5Z',
};
const NAMES = { NorthNode: 'North Node', SouthNode: 'South Node', Fortune: 'Part of Fortune' };
export const glyphName = (id) => NAMES[id] ?? id;

/** An inline glyph. With `alone` it carries its own name for screen readers; next to the word it stays silent. */
export function glyph(id, { size = 18, alone = false } = {}) {
  return s('svg', { class: 'glyph', viewBox: '0 0 24 24', width: size, height: size, ...(alone ? { role: 'img', 'aria-label': glyphName(id) } : { 'aria-hidden': 'true' }) }, s('path', { d: PATHS[id] }));
}
/** The same drawing placed inside a larger SVG, centred on x, y. */
export const glyphAt = (id, x, y, size, props) => s('path', { d: PATHS[id], class: 'glyph', transform: `translate(${(x - size / 2).toFixed(2)} ${(y - size / 2).toFixed(2)}) scale(${(size / 24).toFixed(4)})`, ...props });
