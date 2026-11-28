import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function ScrollManager() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const prevPathRef = useRef<string>(location.pathname);

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  useEffect(() => {
    const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';

    // Same-page or cross-page hash navigation (#leadership, #resources, #about)
    if (location.hash) {
      const targetId = location.hash.slice(1);
      // Wait a frame so newly mounted route sections exist in the DOM
      const raf = requestAnimationFrame(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior, block: 'start' });
        }
      });
      prevPathRef.current = location.pathname;
      return () => cancelAnimationFrame(raf);
    }

    // Route change or explicit navigation without hash -> always start at top
    const pathChanged = prevPathRef.current !== location.pathname;
    prevPathRef.current = location.pathname;

    if (pathChanged || navigationType === 'PUSH' || navigationType === 'REPLACE' || navigationType === 'POP') {
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: pathChanged ? 'auto' : behavior,
      });
    }
  }, [location.pathname, location.hash, location.key, navigationType]);

  return null;
}
