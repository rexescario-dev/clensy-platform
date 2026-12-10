'use client';
import { Button, Modal } from '@clensy/ui';
import { useClensyTranslations } from '@clensy/web';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { validateVoidReason } from '../../lib/invoice-voiding';

export interface InvoiceVoidDialogProps {
  open: boolean;
  onClose: () => void;
  // Receives the trimmed reason; the server trims it again (spec §4.4 A1).
  onSubmit: (reason: string) => unknown;
  submitting: boolean;
  // The server message, shown inline (spec §4.10).
  error: string | null;
  // Set when the invoice no longer qualifies while the dialog is open (a
  // payment landed elsewhere, #222 M7 observation 1): the submit is disabled
  // and this explains why.
  blockedReason?: string | null;
}

// The void confirmation (#222 decision g): a required reason, a live count,
// the permanent-action warning and a destructive submit. Composed from
// `Modal` and `Button` because `FormDialog`'s submit is fixed to the default
// variant and `ConfirmDialog` takes no input. The reason has no `maxLength`:
// that counts UTF-16 units, and the rule counts code points (decision b).
export function InvoiceVoidDialog({
  blockedReason = null,
  error,
  onClose,
  onSubmit,
  open,
  submitting,
}: InvoiceVoidDialogProps) {
  const t = useClensyTranslations('laundry');
  const prefix = useId();
  const [reason, setReason] = useState('');
  const [invalid, setInvalid] = useState<'empty' | 'tooLong' | null>(null);
  const count = [...reason.trim()].length;
  const reasonId = `${prefix}-reason`;
  const countId = `${prefix}-count`;
  const warningId = `${prefix}-warning`;
  const invalidId = `${prefix}-invalid`;
  const blockedId = `${prefix}-blocked`;
  const submitRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const blockedAndIdle = Boolean(blockedReason) && !submitting;
  const blockedBy = blockedReason ? blockedId : undefined;

  // Spec revision 3, §4.10 "Blocked void dialog" point 4: becoming blocked
  // disables the submit, so focus stranded on it (or already fallen to the
  // page body) moves to Cancel, the remaining action. Once, when the dialog
  // becomes blocked with no void in flight: the refetch that reveals the money
  // can land while the flag is still set, and Cancel is disabled until then.
  useEffect(() => {
    if (!blockedAndIdle) return;
    const active = document.activeElement;
    if (active === null || active === document.body || active === submitRef.current) {
      cancelRef.current?.focus();
    }
  }, [blockedAndIdle]);

  // `FormDialog`'s dismissal guard (#180): Escape, the backdrop and Cancel
  // do nothing while the void is in flight.
  function requestClose() {
    if (submitting) return;
    onClose();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || blockedReason) return;
    const problem = validateVoidReason(reason);
    setInvalid(problem);
    if (problem === null) void onSubmit(reason.trim());
  }

  return (
    <Modal open={open} onClose={requestClose} title={t('voiding.title')}>
      <form noValidate onSubmit={handleSubmit}>
        <div className="flex flex-col gap-4">
          <p id={warningId} className="text-sm text-slate-700">
            {t('voiding.permanent')}
          </p>
          <div className="flex flex-col gap-1">
            <label htmlFor={reasonId} className="text-sm font-medium text-slate-700">
              {t('voiding.reason')}
            </label>
            <textarea
              id={reasonId}
              name="void-reason"
              required
              rows={3}
              value={reason}
              aria-invalid={invalid ? true : undefined}
              aria-describedby={invalid ? `${invalidId} ${countId} ${warningId}` : `${countId} ${warningId}`}
              className={[
                'rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400',
                invalid ? 'border-red-500' : 'border-slate-300',
              ].join(' ')}
              onChange={(event) => {
                setReason(event.target.value);
                setInvalid(null);
              }}
            />
            <p id={countId} className="text-right text-xs text-slate-600" aria-live="polite">
              {t('voiding.reasonCount').replace('{count}', String(count))}
            </p>
            {invalid ? (
              <p id={invalidId} className="text-sm text-red-600">
                {t(invalid === 'empty' ? 'voiding.reasonRequired' : 'voiding.reasonTooLong')}
              </p>
            ) : null}
          </div>
          {error ? (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          ) : null}
        </div>
        {/* Spec revision 3, §4.10 points 1–3: always rendered so the hint is
            announced when it appears; outside the gap block and without
            margin while empty, so it changes no layout, and never hidden,
            which would drop it from the accessibility tree. */}
        <p id={blockedId} role="status" className="mt-4 text-sm text-slate-700 empty:mt-0">
          {blockedReason ?? ''}
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <Button
            ref={cancelRef}
            type="button"
            variant="secondary"
            disabled={submitting}
            aria-describedby={blockedBy}
            onClick={requestClose}
          >
            {t('voiding.cancel')}
          </Button>
          <Button
            ref={submitRef}
            type="submit"
            variant="destructive"
            disabled={submitting || Boolean(blockedReason)}
            aria-describedby={blockedBy}
          >
            {t(submitting ? 'voiding.submitting' : 'voiding.submit')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
