import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type UiRange = '7d' | '30d' | '90d';
export type UiTheme = 'light' | 'dark';

const RANGE_STORAGE_KEY = 'autoclip.ui.range';
const THEME_STORAGE_KEY = 'autoclip.ui.theme';

interface AppShellContextValue {
  range: UiRange;
  setRange: (range: UiRange) => void;
  theme: UiTheme;
  toggleTheme: () => void;
}

const AppShellContext = createContext<AppShellContextValue | undefined>(undefined);

const getInitialRange = (): UiRange => {
  try {
    const raw = localStorage.getItem(RANGE_STORAGE_KEY);
    if (raw === '7d' || raw === '30d' || raw === '90d') return raw;
  } catch {
    // ignore
  }
  return '7d';
};

const getInitialTheme = (): UiTheme => {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark') return raw;
  } catch {
    // ignore
  }

  // Default to system preference.
  try {
    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) return 'dark';
  } catch {
    // ignore
  }
  return 'light';
};

export const AppShellProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [range, setRangeState] = useState<UiRange>(() => getInitialRange());
  const [theme, setTheme] = useState<UiTheme>(() => getInitialTheme());

  const setRange = (next: UiRange) => {
    setRangeState(next);
    try {
      localStorage.setItem(RANGE_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }

    // Tailwind's dark mode uses the `dark` class on <html>.
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const value = useMemo<AppShellContextValue>(() => ({ range, setRange, theme, toggleTheme }), [range, theme]);

  return <AppShellContext.Provider value={value}>{children}</AppShellContext.Provider>;
};

export const useAppShell = () => {
  const ctx = useContext(AppShellContext);
  if (!ctx) throw new Error('useAppShell must be used within an AppShellProvider');
  return ctx;
};

