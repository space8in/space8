import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * ScrollToTop Component
 * Ensures that whenever navigating between routes, components, or query params,
 * the viewport and all scrollable containers are immediately and reliably reset
 * to the very top (0, 0), avoiding landing in the middle or bottom of new pages.
 */
const ScrollToTop = () => {
  const { pathname, search, hash } = useLocation();

  useEffect(() => {
    // If a hash anchor is provided (e.g. #faq), scroll to that element smoothly
    if (hash) {
      const element = document.querySelector(hash);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }

    const resetScroll = () => {
      // Force instantaneous jump to top across all browser implementations
      try {
        window.scrollTo({
          top: 0,
          left: 0,
          behavior: 'instant'
        });
      } catch {
        window.scrollTo(0, 0);
      }

      if (document.documentElement) {
        document.documentElement.scrollTop = 0;
      }
      if (document.body) {
        document.body.scrollTop = 0;
      }

      // Reset scroll for nested scroll containers (admin area, root)
      const adminMain = document.querySelector('.admin-main');
      if (adminMain) {
        adminMain.scrollTop = 0;
      }

      const root = document.getElementById('root');
      if (root) {
        root.scrollTop = 0;
      }
    };

    // 1. Reset immediately upon route change
    resetScroll();

    // 2. Reset on next animation frame (after initial DOM mount)
    const rafId = requestAnimationFrame(resetScroll);

    // 3. Reset after brief timeout to catch async data loading / layout expansion
    const timerId = setTimeout(resetScroll, 50);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
    };
  }, [pathname, search, hash]);

  return null;
};

export default ScrollToTop;
