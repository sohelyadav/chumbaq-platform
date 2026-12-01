import { useRef } from 'react';

/** What to focus when a dialog closes: the control that opened it, or the trigger of the menu whose item did. */
function findOrigin(): HTMLElement | null {
  const active = document.activeElement as HTMLElement | null;
  const triggerId = active?.closest('[role="menu"]')?.getAttribute('aria-labelledby');
  return (triggerId && document.getElementById(triggerId)) || active;
}

/** Spread on a Radix dialog's content: remembers the opener when it opens and focuses it again when it closes. */
export function useFocusReturn<E extends Event>(
  onOpenAutoFocus?: (event: E) => void,
  onCloseAutoFocus?: (event: E) => void,
) {
  const origin = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus: (event: E) => {
      origin.current = findOrigin();
      onOpenAutoFocus?.(event);
    },
    onCloseAutoFocus: (event: E) => {
      onCloseAutoFocus?.(event);
      const target = origin.current;
      origin.current = null;
      if (!event.defaultPrevented && target?.isConnected && target !== document.body) {
        event.preventDefault();
        target.focus();
      }
    },
  };
}
