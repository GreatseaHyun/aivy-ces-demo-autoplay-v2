import { useEffect, useState } from 'react';

/**
 * TECHNICAL_SPEC §7 — Fullscreen mode.
 * Pressing `F` toggles a CSS-level layout state. Deliberately does NOT call
 * the browser Fullscreen API. Listener registered on window, cleaned up on unmount.
 */
export function useFullscreen(): boolean {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Ignore modified keystrokes (e.g. Ctrl+F browser find)
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'f' || e.key === 'F') {
        setIsFullscreen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return isFullscreen;
}
