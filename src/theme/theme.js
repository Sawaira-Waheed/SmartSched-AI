import React, { createContext, useContext, useMemo } from 'react';
import { PALETTES } from '../styles/colors';

const makeTheme = (mode) => {
  const isDark = mode === 'dark';
  return {
    mode,
    c: PALETTES[mode] || PALETTES.light,
    radius: { sm: 12, md: 16, lg: 22, xl: 28, pill: 999 },
    shadow: {
      shadowColor: isDark ? '#000000' : '#16324F',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: isDark ? 0.35 : 0.08,
      shadowRadius: 14,
      elevation: 3,
    },
  };
};

const ThemeContext = createContext(makeTheme('light'));

export const ThemeProvider = ({ mode, children }) => {
  const value = useMemo(() => makeTheme(mode), [mode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);