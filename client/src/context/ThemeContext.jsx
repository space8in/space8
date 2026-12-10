import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';

const ThemeContext = createContext(null);

export const WAVE_DURATION_MS = 2100;

export const ThemeProvider = ({ children }) => {
  const [theme, setThemeState] = useState(() => {
    try {
      const saved = localStorage.getItem('space8_theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [waveState, setWaveState] = useState({ seq: 0, active: false, targetTheme: 'light' });
  const animatingRef = useRef(false);
  const cleanupTimerRef = useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('space8_theme', theme);
    } catch {}
  }, [theme]);

  useEffect(() => {
    return () => {
      if (cleanupTimerRef.current) clearTimeout(cleanupTimerRef.current);
    };
  }, []);

  const applyThemeWithWave = (nextTheme) => {
    if (nextTheme === theme || animatingRef.current) return;

    const applyDomState = () => {
      document.documentElement.setAttribute('data-theme', nextTheme);
      setThemeState(nextTheme);
    };

    const finishWave = () => {
      document.documentElement.classList.remove('theme-wave-active');
      animatingRef.current = false;
      setWaveState((prev) => (prev.active ? { ...prev, active: false } : prev));
      if (cleanupTimerRef.current) {
        clearTimeout(cleanupTimerRef.current);
        cleanupTimerRef.current = null;
      }
    };

    if (typeof document.startViewTransition === 'function') {
      animatingRef.current = true;
      document.documentElement.classList.add('theme-wave-active');
      cleanupTimerRef.current = setTimeout(finishWave, WAVE_DURATION_MS + 350);

      const vt = document.startViewTransition(() => {
        flushSync(() => {
          applyDomState();
        });
      });

      vt.finished.catch(() => {}).finally(finishWave);
    } else {
      animatingRef.current = true;
      document.documentElement.classList.add('theme-wave-active');
      setWaveState((prev) => ({
        seq: prev.seq + 1,
        active: true,
        targetTheme: nextTheme
      }));
      applyDomState();
      cleanupTimerRef.current = setTimeout(finishWave, WAVE_DURATION_MS);
    }
  };

  const setTheme = (nextTheme) => {
    applyThemeWithWave(nextTheme);
  };

  const toggleTheme = () => {
    applyThemeWithWave(theme === 'dark' ? 'light' : 'dark');
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        transitionSeq: waveState.seq,
        waveActive: waveState.active,
        waveTargetTheme: waveState.targetTheme,
        setTheme,
        toggleTheme
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
