import { useEffect } from 'react';

// Keeps the page behind an open modal from scrolling. Restores the previous
// value, not "", so a lock taken by another open modal stays in place.
export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [locked]);
}
