import React from 'react';
import { useTheme } from '../../context/ThemeContext';

/**
 * Fallback Single Ocean Wave Overlay for browsers without View Transitions API.
 */
const ThemeRainTransition = () => {
  const { waveActive, waveTargetTheme, transitionSeq } = useTheme();

  if (!waveActive) return null;

  const toDark = waveTargetTheme === 'dark';

  return (
    <div
      key={transitionSeq}
      className={`sea-wave-backdrop ${toDark ? 'to-dark' : 'to-light'}`}
      aria-hidden="true"
    >
      <div className="sea-wave-slider">
        <svg
          className="sea-wave-svg sea-wave-svg--front"
          viewBox="0 0 1440 120"
          preserveAspectRatio="none"
        >
          <path
            className="sea-wave-fill-front"
            d="M0,68 C160,18 320,112 520,62 C720,12 900,106 1100,60 C1260,24 1360,86 1440,64 L1440,120 L0,120 Z"
          />
        </svg>

        <div className="sea-wave-body" />
      </div>
    </div>
  );
};

export default ThemeRainTransition;
