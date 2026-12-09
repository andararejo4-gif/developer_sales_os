import React from 'react';
import { formatIdr, parseIdr } from '../../lib/spkb/spkb-types';

interface IdrInputProps {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  id?: string;
}

/** Input nominal dengan pemisah ribuan Indonesia; nilai tetap numerik. */
export const IdrInput: React.FC<IdrInputProps> = ({
  value,
  onChange,
  disabled,
  className,
  placeholder = '0',
  id,
}) => {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-warmmuted">
        Rp
      </span>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        disabled={disabled}
        value={formatIdr(value)}
        placeholder={placeholder}
        onChange={(event) => onChange(parseIdr(event.target.value))}
        className={
          className ||
          'w-full h-9 pl-9 pr-3 rounded-xl border border-warmborder bg-white text-xs font-semibold tabular-nums disabled:bg-sandstone/60 disabled:text-warmmuted'
        }
      />
    </div>
  );
};
