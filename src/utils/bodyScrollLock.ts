let activeLocks = 0;
let previousOverflow = '';

/**
 * Reference-counted body scroll lock so stacked modals/drawers never unlock
 * background scrolling prematurely when only the top layer closes.
 */
export function lockBodyScroll(): () => void {
  if (typeof document === 'undefined') return () => {};
  if (activeLocks === 0) {
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  activeLocks += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeLocks = Math.max(0, activeLocks - 1);
    if (activeLocks === 0) {
      document.body.style.overflow = previousOverflow;
    }
  };
}
