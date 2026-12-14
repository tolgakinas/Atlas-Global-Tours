import { useEffect, useState } from 'react';

/**
 * How far from the top of the window the site's own sticky bars reach once
 * they are stuck: the header, plus the "Plan Journey" bar where it is shown.
 * Elements opt in with the `data-sticky-header` attribute. Re-measured when
 * they change size (the Plan Journey bar can be minimized, and it is hidden
 * on small screens) and when the window is resized.
 */
export function useStickyHeaderOffset(fallback = 72): number {
  const [offset, setOffset] = useState(fallback);

  useEffect(() => {
    const elements = () => Array.from(document.querySelectorAll<HTMLElement>('[data-sticky-header]'));
    const measure = () => {
      let bottom = 0;
      for (const el of elements()) {
        if (el.offsetHeight === 0) continue; // hidden (display: none)
        const top = parseFloat(window.getComputedStyle(el).top) || 0;
        bottom = Math.max(bottom, top + el.offsetHeight);
      }
      setOffset(Math.round(bottom));
    };

    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    elements().forEach((el) => observer?.observe(el));
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  return offset;
}
