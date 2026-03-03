import { useState, useRef, useEffect, useCallback } from 'react';

/** Dropdown that opens on hover (desktop) and tap-to-toggle (touch). */
export function useDropdown() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  // Track whether the device is touch-primary so we can skip mouseEnter on tap
  const touchedRef = useRef(false);

  const onMouseEnter = useCallback(() => {
    if (!touchedRef.current) setOpen(true);
  }, []);

  const onMouseLeave = useCallback(() => {
    if (!touchedRef.current) setOpen(false);
  }, []);

  const onTouchStart = useCallback(() => {
    touchedRef.current = true;
  }, []);

  const onLabelClick = useCallback(() => {
    // Only toggle on touch devices; desktop uses hover
    if (touchedRef.current) setOpen((v) => !v);
  }, []);

  // Close when tapping outside the dropdown (touch devices)
  useEffect(() => {
    if (!open) return;

    function handleDown(e: PointerEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener('pointerdown', handleDown);
    return () => document.removeEventListener('pointerdown', handleDown);
  }, [open]);

  const containerProps = {
    ref,
    onMouseEnter,
    onMouseLeave,
    onTouchStart,
  };

  return { open, setOpen, containerProps, onLabelClick } as const;
}
