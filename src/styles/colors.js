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
  bg: '#0C1B26',
  surface: '#183445',
  surfaceAlt: '#1F4054',
  border: '#2C5268',
  text: '#EAF6F4',
  muted: '#9DB9C4',
  primary: '#2DD4BF',
  primarySoft: '#1A4A4D',
  sky: '#60A5FA',
  skySoft: '#1E3A5C',
  pink: '#F472B6',
  pinkSoft: '#4A2640',
  mint: '#34D399',
  mintSoft: '#174A3D',
  amber: '#FBBF24',
  amberSoft: '#4A3B17',
  red: '#F87171',
  redSoft: '#4A2226',
  white: '#FFFFFF',
  grad: {
    primary: ['#2DD4BF', '#0EA5A4'],
    sky: ['#60A5FA', '#3B82F6'],
    pink: ['#F472B6', '#EC4899'],
    mint: ['#34D399', '#10B981'],
    amber: ['#FBBF24', '#F59E0B'],
    hero: ['#2DD4BF', '#1E6F8C'],
    ai: ['#60A5FA', '#2DD4BF'],
  },
};

export const PALETTES = { light, dark };

export default PALETTES;