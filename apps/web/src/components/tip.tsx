import { useRef, useState, type ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

/**
 * Names an icon-only control on hover and focus; the control still carries the same words as its aria-label.
 * Once the control is pressed the tooltip closes and stays closed until the pointer leaves or focus moves on,
 * so it never sits beside the menu or dialog the press opened and takes the first Escape.
 */
export function Tip({ label, children }: { label: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pressed = useRef(false);
  const press = () => {
    pressed.current = true;
    setOpen(false);
  };
  const release = () => {
    pressed.current = false;
  };
  return (
    <Tooltip open={open} onOpenChange={(next) => (next && pressed.current ? undefined : setOpen(next))}>
      <TooltipTrigger
        asChild
        onPointerDown={press}
        onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && press()}
        onPointerLeave={release}
        onBlur={release}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
