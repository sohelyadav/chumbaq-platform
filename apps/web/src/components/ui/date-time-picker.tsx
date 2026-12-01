import * as React from 'react';
import { CalendarIcon } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { formatDate, formatDateTime } from '@/lib/format';

interface DateTimePickerBase {
  value: Date | undefined;
  onChange: (date: Date | undefined) => void;
  placeholder?: string;
  /** A day without a time of day; the popover then offers Clear instead. */
  dateOnly?: boolean;
  className?: string;
}

// A picker's name is its label followed by the date it shows: a visible label (its id with the picker's), or an
// aria-label where there is no visible one.
type DateTimePickerProps = DateTimePickerBase &
  (
    | { id?: undefined; labelId?: undefined; 'aria-label'?: undefined }
    | { id: string; labelId: string; 'aria-label'?: undefined }
    | { id?: undefined; labelId?: undefined; 'aria-label': string }
  );

export function DateTimePicker({
  value,
  onChange,
  placeholder = 'Pick date & time',
  dateOnly,
  id,
  labelId,
  'aria-label': ariaLabel,
  className,
}: DateTimePickerProps) {
  const [open, setOpen] = React.useState(false);

  const handleDateSelect = (day: Date | undefined) => {
    if (!day) {
      onChange(undefined);
      return;
    }
    const updated = new Date(day);
    if (value) {
      updated.setHours(value.getHours(), value.getMinutes());
    }
    onChange(updated);
    if (dateOnly) setOpen(false);
  };

  const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const [hours, minutes] = e.target.value.split(':').map(Number);
    const updated = value ? new Date(value) : new Date();
    updated.setHours(hours, minutes, 0, 0);
    onChange(updated);
  };

  const timeValue = value
    ? `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`
    : '';

  const shown = value ? (dateOnly ? formatDate(value) : formatDateTime(value)) : placeholder;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          aria-labelledby={id && labelId ? `${labelId} ${id}` : undefined}
          aria-label={ariaLabel ? `${ariaLabel} ${shown}` : undefined}
          type="button"
          variant="outline"
          className={cn(
            'w-full justify-start text-left font-normal',
            !value && 'text-muted-foreground',
            className
          )}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {shown}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={value}
          onSelect={handleDateSelect}
          initialFocus
        />
        {(!dateOnly || value) && (
          <div className="flex items-center gap-2 border-t p-3">
            {!dateOnly && <Input type="time" value={timeValue} onChange={handleTimeChange} />}
            {value && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  onChange(undefined);
                  setOpen(false);
                }}
              >
                Clear
              </Button>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
