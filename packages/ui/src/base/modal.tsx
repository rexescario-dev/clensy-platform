'use client';
import { useId } from 'react';
import type { ReactNode } from 'react';
import { revealFocusedTextarea } from '../internal/focus-reveal';
import { useDialogBehavior } from '../internal/use-dialog-behavior';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

export function Modal({ open, onClose, title, children }: ModalProps) {
  const titleId = useId();
  const { containerRef, backdropProps } = useDialogBehavior(open, onClose);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      {...backdropProps()}
    >
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col rounded-lg bg-white p-6 shadow-lg focus:outline-none focus:ring-2 focus:ring-slate-400"
      >
        <h2 id={titleId} className="shrink-0 text-lg font-semibold text-slate-900">
          {title}
        </h2>
        {/* #272 spec §6.2: the panel is capped at the viewport (less the
            overlay's p-4) and this area scrolls when the content is taller.
            FormDialog and ConfirmDialog shrink their own children inside it,
            so their action rows stay outside the scroll. p-1 is room for the
            children's focus rings inside this scrollport; -mx-1 -mb-1 mt-3
            keep the children where mt-4 put them. Not focusable:
            useDialogBehavior's focus order is unchanged. scroll-py-1 and
            revealFocusedTextarea keep a focused child and its ring in view
            (#272 O-1, spec §6.3 invariant 2). */}
        <div
          ref={revealFocusedTextarea}
          data-modal-content
          className="-mx-1 -mb-1 mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto scroll-py-1 p-1"
        >
          {children}
        </div>
      </div>
    </div>
  );
}
