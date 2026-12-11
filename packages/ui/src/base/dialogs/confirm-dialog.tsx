'use client';
import { Modal } from '../modal';
import { Button } from '../button';

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  title: string;
  description: string;
  confirmLabel: string;
  confirming?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  confirming = false,
}: ConfirmDialogProps) {
  // Deliberately not `onClick={() => void onConfirm()}` — `void` discards
  // the promise entirely, so a rejected `onConfirm()` becomes an unhandled
  // promise rejection for every `ConfirmDialog` consumer, not just ones that
  // happen to await it themselves. Awaiting inside a try/catch here consumes
  // the rejection instead. `ConfirmDialog` has no error-display slot in its
  // contract, so there is nothing further to do on catch — displaying the
  // failure is the caller's responsibility via whatever it passed as
  // `onConfirm` (e.g. it can set its own local error state before rejecting/
  // after catching internally).
  async function handleConfirmClick() {
    try {
      await onConfirm();
    } catch {
      // Intentionally swallowed — see comment above.
    }
  }

  // The single user-dismissal guard (#194, Dashboard UX Foundation §9.3):
  // Escape and the backdrop (through `Modal`'s `onClose`) and Cancel all
  // come through here, and none of them closes the dialog while confirming.
  // The request is dropped, not queued. It reads only the caller-owned
  // `confirming`, never `onConfirm`'s promise, so it lifts as soon as the
  // caller clears it. `open` stays caller-owned, so a caller can still close
  // the dialog itself at any time.
  function requestClose() {
    if (confirming) return;
    onClose();
  }

  return (
    <Modal open={open} onClose={requestClose} title={title}>
      {/* #272 spec §6.2 item 4: a long description scrolls; the action row
          stays on screen. Not focusable: the browser's default scrolling. */}
      <div data-dialog-scroll className="min-h-0 flex-1 overflow-y-auto">
        <p className="text-sm text-slate-600">{description}</p>
      </div>
      <div className="mt-6 flex shrink-0 justify-end gap-3">
        <Button type="button" variant="secondary" onClick={requestClose} disabled={confirming}>
          Cancel
        </Button>
        <Button
          type="button"
          variant="destructive"
          onClick={() => void handleConfirmClick()}
          disabled={confirming}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
