'use client';

import { Button, Input, Label } from '@clensy/ui';
import {
  REPORT_PRESETS,
  REPORT_PRESET_LABEL_KEYS,
  reportRangeError,
  useClensyTranslations,
  type ReportDateRange,
  type ReportPreset,
} from '@clensy/web';
import { useId, useRef, useState, type FormEvent } from 'react';

export interface ReportRangeControlsProps {
  // The range the reports on screen cover.
  range: ReportDateRange;
  onPreset: (preset: ReportPreset) => void;
  // Only ever a range the API accepts.
  onRange: (range: ReportDateRange) => void;
}

// Holds the year to four digits while typing; without it browsers take six.
// The range check, not this, decides which dates are accepted.
const LAST_TYPED_DATE = '9999-12-31';

// The presets and the two date fields (#43 spec §4.11). Typed dates are a
// draft until "Apply dates": a date field reports every keystroke, and each
// range asks for eight reports. Applying the dates already shown counts too,
// which a change event alone could not say (owner decision, 2026-12-30).
export function ReportRangeControls({ onPreset, onRange, range }: ReportRangeControlsProps) {
  const t = useClensyTranslations('reports');
  const id = useId();
  const startRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(range);
  // A range that came from elsewhere (a preset, Back, Forward) replaces the
  // draft, in the same render.
  const [followed, setFollowed] = useState(range);
  if (followed.startDate !== range.startDate || followed.endDate !== range.endDate) {
    setFollowed(range);
    setDraft(range);
  }

  const errorKey = reportRangeError(draft.startDate, draft.endDate);
  const errorId = `${id}-error`;

  function handlePreset(preset: ReportPreset) {
    // The preset may give the range already shown, which `followed` cannot see.
    setDraft(range);
    onPreset(preset);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (errorKey === null) onRange(draft);
    else startRef.current?.focus();
  }

  const invalid = errorKey === null ? {} : { 'aria-describedby': errorId, 'aria-invalid': true };

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:gap-6">
      <div role="group" aria-label={t('range.presets')} className="flex flex-wrap items-start gap-2 lg:pt-4.5">
        {REPORT_PRESETS.map((preset) => (
          <Button key={preset} type="button" variant="outline" onClick={() => handlePreset(preset)}>
            {t(REPORT_PRESET_LABEL_KEYS[preset])}
          </Button>
        ))}
      </div>
      <form noValidate onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-2">
        <div className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
          <div className="flex min-w-0 flex-col gap-1 sm:w-40">
            <Label htmlFor={`${id}-start`}>{t('range.start')}</Label>
            <Input
              id={`${id}-start`}
              ref={startRef}
              type="date"
              max={LAST_TYPED_DATE}
              value={draft.startDate}
              onChange={(event) => setDraft({ ...draft, startDate: event.currentTarget.value })}
              {...invalid}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1 sm:w-40">
            <Label htmlFor={`${id}-end`}>{t('range.end')}</Label>
            <Input
              id={`${id}-end`}
              type="date"
              max={LAST_TYPED_DATE}
              value={draft.endDate}
              onChange={(event) => setDraft({ ...draft, endDate: event.currentTarget.value })}
              {...invalid}
            />
          </div>
          <Button type="submit" variant="secondary" className="col-span-2">
            {t('range.apply')}
          </Button>
        </div>
        <div aria-live="polite">
          {errorKey === null ? null : (
            <p id={errorId} className="text-sm text-red-600">
              {t(errorKey)}
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
