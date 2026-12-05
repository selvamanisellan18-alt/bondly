import { createContext, useContext, useEffect, useState } from 'react';

export const THEMES = [
  {
    id: 'cream',
    name: 'Warm Light Brown',
    primary: '#9c744c',
    hover: '#85613e',
    btnText: '#ffffff',
    headerBg: '#e5dacb',
    headerText: '#292524',
    topBarBg: '#ede5d9',
    canvasBg: '#f8f7f3',
    softBg: '#f5efe8',
    borderTint: '#d8c5b0',
    accentText: '#7c5836',
    swatch: '#9c744c',
  },
  {
    id: 'cobalt',
    name: 'Cobalt Blue',
    primary: '#2563eb',
    hover: '#1d4ed8',
    btnText: '#ffffff',
    headerBg: '#1e3a8a',
    headerText: '#ffffff',
    topBarBg: '#e8efff',
    canvasBg: '#f4f7ff',
    softBg: '#eff6ff',
    borderTint: '#bfdbfe',
    accentText: '#1d4ed8',
    swatch: '#2563eb',
  },
  {
    id: 'emerald',
    name: 'Emerald Green',
    primary: '#059669',
    hover: '#047857',
    btnText: '#ffffff',
    headerBg: '#064e3b',
    headerText: '#ffffff',
    topBarBg: '#e2f6ed',
    canvasBg: '#f2fbf7',
    softBg: '#ecfdf5',
    borderTint: '#a7f3d0',
    accentText: '#047857',
    swatch: '#059669',
  },
  {
    id: 'maroon',
    name: 'Royal Maroon',
    primary: '#7f1d3a',
    hover: '#6b1d35',
    btnText: '#ffffff',
    headerBg: '#5c162c',
    headerText: '#ffffff',
    topBarBg: '#f9e7ed',
    canvasBg: '#fdf6f8',
    softBg: '#fdf2f5',
    borderTint: '#f3ccd8',
    accentText: '#7f1d3a',
    swatch: '#7f1d3a',
  },
  {
    id: 'indigo',
    name: 'Soft Indigo',
    primary: '#4f46e5',
    hover: '#4338ca',
    btnText: '#ffffff',
    headerBg: '#312e81',
    headerText: '#ffffff',
    topBarBg: '#eaecff',
    canvasBg: '#f5f6ff',
    softBg: '#eef2ff',
    borderTint: '#c7d2fe',
    accentText: '#4338ca',
    swatch: '#4f46e5',
  },
];

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [themeId, setThemeId] = useState(() => {
    return localStorage.getItem('bondly_theme_v4') || 'cream';
  });

  const theme = THEMES.find((t) => t.id === themeId) || THEMES[0];

  useEffect(() => {
    localStorage.setItem('bondly_theme_v4', theme.id);
    const root = document.documentElement;
    root.style.setProperty('--brand-primary', theme.primary);
    root.style.setProperty('--brand-hover', theme.hover);
    root.style.setProperty('--brand-btn-text', theme.btnText);
    document.body.style.backgroundColor = theme.canvasBg;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme.primary);
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, themeId, setThemeId, themes: THEMES }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
