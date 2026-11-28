// SINGLE SOURCE OF COLORS FOR THE WHOLE APP.
// To change how the app looks, edit only this file.

const light = {
  bg: '#F3F8FB',
  surface: '#FFFFFF',
  surfaceAlt: '#EAF3F8',
  border: '#D9E6EE',
  text: '#16324F',
  muted: '#6B8097',
  white: '#FFFFFF',
  overlay: 'rgba(16,40,64,0.35)',

  // Main brand color: teal
  primary: '#1AA59A',
  primarySoft: '#DDF5F2',

  // Accents
  sky: '#3B8FF0',
  skySoft: '#E3EFFD',
  pink: '#FF6F91',
  pinkSoft: '#FFE6EE',
  mint: '#22B07D',
  mintSoft: '#DFF6EC',
  amber: '#F5A524',
  amberSoft: '#FDF1DC',

  // Status
  red: '#E5484D',
  redSoft: '#FDE7E8',

  // Gradients used by charts, cards and icons
  grad: {
    primary: ['#1AA59A', '#5ED3C6'],
    sky: ['#3B8FF0', '#8CC4FF'],
    pink: ['#FF6F91', '#FFB3C6'],
    mint: ['#22B07D', '#86E5BA'],
    amber: ['#F5A524', '#FFD685'],
    hero: ['#D8F3EF', '#FFFFFF'],
    ai: ['#16A39A', '#0E7C86'],
  },
};

const dark = {
  bg: '#0B1A24',
  surface: '#132A37',
  surfaceAlt: '#1B3A4A',
  border: '#244756',
  text: '#E6F4F1',
  muted: '#8FB0BF',
  white: '#FFFFFF',
  overlay: 'rgba(0,0,0,0.6)',

  primary: '#2DD4BF',
  primarySoft: '#15363A',

  sky: '#60A5FA',
  skySoft: '#172B45',
  pink: '#FF8FAB',
  pinkSoft: '#3A2129',
  mint: '#4ADE9F',
  mintSoft: '#15352B',
  amber: '#FBBF4A',
  amberSoft: '#3A2E17',

  red: '#FF7A7F',
  redSoft: '#3D1F25',

  grad: {
    primary: ['#14B8A6', '#2DD4BF'],
    sky: ['#3B82F6', '#7DB7FF'],
    pink: ['#F472B6', '#FBB6D4'],
    mint: ['#22C55E', '#86EFAC'],
    amber: ['#F59E0B', '#FCD34D'],
    hero: ['#12333A', '#132A37'],
    ai: ['#0F766E', '#115E59'],
  },
};

export const PALETTES = { light, dark };

export default PALETTES;