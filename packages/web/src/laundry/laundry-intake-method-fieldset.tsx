'use client';

import type { Ref } from 'react';
import { useClensyTranslations } from '../i18n/use-clensy-translations';
import type { LaundryIntakeMethod } from './laundry-order-status';

export interface LaundryIntakeMethodFieldsetProps {
  name: string;
  error?: string;
  inputRef?: Ref<HTMLInputElement>;
  onChange: (value: LaundryIntakeMethod) => void;
  value: LaundryIntakeMethod;
}

// Drop-off first: it is the default (spec §4.9, `intakeMethod` defaults to DROP_OFF).
const OPTIONS: readonly LaundryIntakeMethod[] = ['DROP_OFF', 'COLLECTION'];

// How the laundry reaches the shop, chosen once at intake (#42 spec §4.13:
// "like fulfillment, the form says it is fixed after creation"). The same
// accessible shape as `LaundryFulfillmentFieldset` (#181): two native radios
// in a fieldset, each named by its title and described by its description;
// the fieldset keeps only the helper; a field error marks and describes
// both radios; `inputRef` goes on the checked radio so the form can focus it.
export function LaundryIntakeMethodFieldset({ name, error, inputRef, onChange, value }: LaundryIntakeMethodFieldsetProps) {
  const t = useClensyTranslations('laundry');
  const helperId = `${name}-fixed`;
  const errorId = `${name}-error`;

  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={helperId}>
      <legend className="text-sm font-medium text-slate-700">{t('create.intake.legend')}</legend>
      <p id={helperId} className="text-sm text-slate-500">
        {t('create.intake.fixed')}
      </p>
      <div className="flex flex-col gap-2 sm:grid sm:grid-cols-2 sm:gap-3">
        {OPTIONS.map((option) => {
          const inputId = `${name}-${option}`;
          const titleId = `${inputId}-title`;
          const descriptionId = `${inputId}-description`;
          const checked = value === option;
          return (
            <label
              key={option}
              htmlFor={inputId}
              className={`flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2 ${checked ? 'border-slate-900' : 'border-slate-300'}`}
            >
              <input
                ref={checked ? inputRef : undefined}
                id={inputId}
                type="radio"
                name={name}
                value={option}
                checked={checked}
                required
                aria-labelledby={titleId}
                aria-describedby={error ? `${descriptionId} ${errorId}` : descriptionId}
                aria-invalid={error ? true : undefined}
                onChange={() => onChange(option)}
                className="mt-0.5 focus:outline-none focus:ring-2 focus:ring-slate-400"
              />
              <span className="flex flex-col">
                <span id={titleId} className="text-sm font-medium text-slate-900">
                  {t(`create.intake.option.${option}`)}
                </span>
                <span id={descriptionId} className="text-sm text-slate-500">
                  {t(`create.intake.description.${option}`)}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      {error ? (
        <p id={errorId} className="text-sm text-red-600">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
