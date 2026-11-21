import { useState } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check, ChevronDown } from 'lucide-react';
import '../styles/select-menu.css';

export interface SelectMenuOption {
  value: string;
  label: string;
}

/**
 * A pill trigger with a styled option menu, matching the composer's other setting
 * pills and popovers (native <select> lists are drawn by the OS and ignore the theme).
 * The trigger exposes its value as `data-value` and names itself with `label`.
 */
export function SelectMenu({
  label,
  value,
  options,
  onChange,
  disabled,
  className,
  heading,
}: {
  label: string;
  value: string;
  options: readonly SelectMenuOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  /** Optional caption shown at the top of the menu. */
  heading?: string;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((option) => option.value === value);
  const dir =
    typeof document !== 'undefined' && document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr';
  return (
    <DropdownMenu.Root open={open} onOpenChange={setOpen} modal={false} dir={dir}>
      <DropdownMenu.Trigger asChild disabled={disabled}>
        <button
          type="button"
          className={`select-menu-trigger${className ? ` ${className}` : ''}`}
          aria-label={label}
          data-value={value}
          title={current ? `${label}：${current.label}` : label}
        >
          <span className="select-menu-value">{current?.label ?? value}</span>
          <ChevronDown className="select-menu-chevron" size={14} aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="select-menu"
          align="start"
          sideOffset={8}
          collisionPadding={12}
          aria-label={label}
        >
          {heading && (
            <DropdownMenu.Label className="select-menu-label">{heading}</DropdownMenu.Label>
          )}
          <DropdownMenu.RadioGroup
            value={value}
            onValueChange={onChange}
            className={options.length > 8 ? 'select-menu-grid' : undefined}
          >
            {options.map((option) => (
              <DropdownMenu.RadioItem
                key={option.value}
                value={option.value}
                className="select-menu-item"
              >
                <span className="select-menu-item-label">{option.label}</span>
                <DropdownMenu.ItemIndicator className="select-menu-item-check">
                  <Check size={14} aria-hidden="true" />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
