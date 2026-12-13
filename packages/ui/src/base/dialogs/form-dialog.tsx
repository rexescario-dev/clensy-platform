'use client';
import type { FormEvent, ReactNode } from 'react';
import { Modal } from '../modal';
import { Button } from '../button';
import { revealFocusedTextarea } from '../../internal/focus-reveal';

export interface FormDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  onSubmit: () => Promise<void> | void;
  submitLabel: string;
  submitting?: boolean;
  // Shown between the scrolling children and the action row, never scrolled away (#272 spec §6.2 item 3).
  pinnedMessage?: ReactNode;
  children: ReactNode;
}

export function FormDialog({
  open,
  onClose,
  title,
  onSubmit,
  submitLabel,
  submitting = false,
  pinnedMessage,
  children,
}: FormDialogProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void onSubmit();
  }

  // The single user-dismissal guard (#180, Dashboard UX Foundation §8.3):
  // Escape and the backdrop (through `Modal`'s `onClose`) and Cancel all
  // come through here, and none of them closes the dialog while a submit is
  // in flight. The request is dropped, not queued. `open` stays caller-owned,
  // so a caller can still close the dialog itself at any time.
  function requestClose() {
    if (submitting) return;
    onClose();
  }

  return (
    <Modal open={open} onClose={requestClose} title={title}>
      {/* #272 spec §6.2 item 3: the form shrinks inside Modal's capped
          content area, the children scroll in one region, and the pinned
          message and the action row stay on screen below it. -m-1 p-1 keeps
          the layout while leaving room for focus rings. scroll-py-1 and
          revealFocusedTextarea keep a focused field and its ring in view
          (#272 O-1, spec §6.3 invariant 2). */}
      <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
        <div
          ref={revealFocusedTextarea}
          data-dialog-scroll
          className="-m-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto scroll-py-1 p-1"
        >
          {children}
        </div>
        {pinnedMessage ? (
          <div data-dialog-message className="mt-4 shrink-0">
            {pinnedMessage}
          </div>
        ) : null}
        <div className="mt-6 flex shrink-0 justify-end gap-3">
          <Button type="button" variant="secondary" onClick={requestClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
