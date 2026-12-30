'use client';

import { Label } from '@clensy/ui';
import { useId } from 'react';

export interface ReportSelectProps<V extends string> {
  label: string;
  onChange: (value: V) => void;
  options: readonly { label: string; value: V }[];
  value: V;
}

// A section's one setting, styled as the lists' filters are.
export function ReportSelect<V extends string>({ label, onChange, options, value }: ReportSelectProps<V>) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value as V)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
