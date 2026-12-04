import { useRef, useState, type ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

/**
 * Names an icon-only control for the pointer; the control still carries the same words as its aria-label.
 * It opens only while the pointer is over the control and not after a press: a tooltip opened by focus
 * (a dialog's first control, focus returning from a menu) sits on top of the dialog or menu and takes its Escape.
 */
export function Tip({ label, children }: { label: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const over = useRef(false);
  const pressed = useRef(false);
  const press = () => {
    pressed.current = true;
    setOpen(false);
  };
  return (
    <Tooltip open={open} onOpenChange={(next) => setOpen(next && over.current && !pressed.current)}>
      <TooltipTrigger
        asChild
        onPointerEnter={() => {
          over.current = true;
        }}
        onPointerLeave={() => {
          over.current = false;
          pressed.current = false;
        }}
        onPointerDown={press}
        onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && press()}
        onBlur={() => {
          pressed.current = false;
        }}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
