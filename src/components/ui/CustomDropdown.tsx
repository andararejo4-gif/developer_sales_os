import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, X } from 'lucide-react';

export interface CustomDropdownOption {
  value: string;
  label: string;
  sublabel?: string;
  disabled?: boolean;
}

interface CustomDropdownProps {
  value: string;
  options: CustomDropdownOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  icon?: React.ReactNode;
  variant?: 'default' | 'compact' | 'pill';
  emptyText?: string;
}

export const CustomDropdown: React.FC<CustomDropdownProps> = ({
  value,
  options,
  onChange,
  placeholder = 'Pilih opsi...',
  label,
  ariaLabel,
  disabled = false,
  className = '',
  triggerClassName = '',
  icon,
  variant = 'default',
  emptyText = 'Belum ada pilihan',
}) => {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listId = useId();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  useEffect(() => {
    if (!open) return;
    const selectedIdx = options.findIndex((o) => o.value === value && !o.disabled);
    setActiveIndex(selectedIdx >= 0 ? selectedIdx : options.findIndex((o) => !o.disabled));

    const onPointerDown = (e: MouseEvent) => {
      if (isMobile) return;
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => {
          if (options.length === 0) return -1;
          let next = prev + 1;
          while (next < options.length && options[next]?.disabled) next += 1;
          return next < options.length ? next : prev;
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => {
          if (options.length === 0) return -1;
          let next = prev - 1;
          while (next >= 0 && options[next]?.disabled) next -= 1;
          return next >= 0 ? next : prev;
        });
      } else if (e.key === 'Enter' && activeIndex >= 0 && options[activeIndex] && !options[activeIndex].disabled) {
        e.preventDefault();
        onChange(options[activeIndex].value);
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, isMobile, options, value, activeIndex, onChange]);

  const variantClass =
    variant === 'pill'
      ? 'min-h-[40px] px-3.5 rounded-full'
      : variant === 'compact'
      ? 'min-h-[38px] px-3 rounded-xl'
      : 'min-h-[44px] px-3.5 rounded-xl';

  const handleSelect = (opt: CustomDropdownOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const renderOptionsList = (mobileSheet: boolean) => (
    <ul
      id={listId}
      role="listbox"
      aria-label={ariaLabel || label || placeholder}
      className={mobileSheet ? 'space-y-1.5 overflow-y-auto max-h-[55dvh] pb-1' : 'space-y-0.5 overflow-y-auto max-h-60'}
    >
      {options.length === 0 ? (
        <li className="px-3 py-4 text-center text-xs text-warmmuted">{emptyText}</li>
      ) : (
        options.map((opt, idx) => {
          const selected = opt.value === value;
          const highlighted = idx === activeIndex && !mobileSheet;
          return (
            <li key={`${opt.value}-${idx}`}>
              <button
                type="button"
                role="option"
                aria-selected={selected}
                disabled={opt.disabled}
                onClick={() => handleSelect(opt)}
                className={`w-full flex items-center justify-between gap-2.5 text-left transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  mobileSheet
                    ? 'min-h-[48px] px-3.5 py-2.5 rounded-2xl border'
                    : 'min-h-[40px] px-3 py-2 rounded-xl'
                } ${
                  selected
                    ? mobileSheet
                      ? 'bg-[#ECFDF3] border-[#16A34A]/45 text-[#0E291A]'
                      : 'bg-[#ECFDF3] text-[#0E291A]'
                    : highlighted
                    ? 'bg-[#F5FAF6] text-[#0E291A]'
                    : mobileSheet
                    ? 'bg-white border-[#143321]/10 text-[#0E291A] active:bg-[#F5FAF6]'
                    : 'text-[#2D4F3B] hover:bg-[#F5FAF6] hover:text-[#0E291A]'
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-xs ${selected ? 'font-extrabold' : 'font-semibold'}`}>
                    {opt.label}
                  </span>
                  {opt.sublabel ? (
                    <span className="block truncate text-[11px] text-warmmuted mt-0.5">
                      {opt.sublabel}
                    </span>
                  ) : null}
                </span>
                {selected ? (
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#16A34A] text-white">
                    <Check className="size-3.5 stroke-[2.6]" aria-hidden="true" />
                  </span>
                ) : null}
              </button>
            </li>
          );
        })
      )}
    </ul>
  );

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel || label || placeholder}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 border border-[#143321]/14 bg-white text-left text-xs font-bold text-[#0E291A] shadow-[0_2px_8px_rgba(14,41,26,0.04)] transition hover:border-[#15803D]/55 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer ${
          open ? 'border-[#15803D] ring-2 ring-[#15803D]/20' : ''
        } ${variantClass} ${triggerClassName}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {icon ? <span className="shrink-0 text-[#15803D]">{icon}</span> : null}
          <span className={`truncate ${selectedOption ? 'text-[#0E291A]' : 'text-[#4F6B59] font-semibold'}`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`size-4 shrink-0 text-[#3B5E49] transition-transform duration-200 ${
            open ? 'rotate-180 text-[#15803D]' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {/* Desktop / Tablet Popover */}
      {open && !isMobile ? (
        <div
          className="absolute left-0 right-0 min-w-[210px] z-[70] mt-1.5 overflow-hidden rounded-2xl border border-[#143321]/12 bg-white p-1.5 shadow-[0_18px_42px_rgba(14,41,26,0.18)]"
        >
          {renderOptionsList(false)}
        </div>
      ) : null}

      {/* Mobile Bottom Sheet */}
      {open && isMobile && typeof document !== 'undefined'
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={ariaLabel || label || placeholder}
              className="fixed inset-0 z-[95] flex items-end bg-[#0E291A]/48"
              onClick={() => setOpen(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full rounded-t-[28px] bg-[#F5FAF6] px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-[0_-18px_44px_rgba(14,41,26,0.25)] border-t border-[#143321]/10"
              >
                <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-[#143321]/20" aria-hidden="true" />
                <div className="mb-3 flex items-center justify-between gap-2 px-1">
                  <p className="text-sm font-extrabold text-[#0E291A] truncate">
                    {label || ariaLabel || placeholder}
                  </p>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Tutup pilihan"
                    className="size-9 rounded-full bg-white border border-[#143321]/10 text-[#143321] grid place-items-center shrink-0 cursor-pointer"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
                {renderOptionsList(true)}
              </div>
            </div>,
            document.body
          )
        : null}
    </div>
  );
};
