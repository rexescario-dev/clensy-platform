'use client';

import {
  useDeactivatePromotionMutation,
  useReactivatePromotionMutation,
  type PromotionRowFragment,
} from '@clensy/client';
import { ConfirmDialog, useToast } from '@clensy/ui';
import { useClensyTranslations } from '@clensy/web';
import { useState } from 'react';
import { promotionFailureKey } from '../../lib/promotion-errors';

export interface PromotionStatusDialogProps {
  onClose: () => void;
  // Reloads the list after the attempt, failed or not, before the dialog
  // closes: a 404 or a concurrent change must not leave the row stale.
  onDone: () => Promise<unknown> | void;
  promotion: PromotionRowFragment;
}

// Deactivate or reactivate, confirmed (#40 spec §4.3, §4.12). The stored
// status decides which. Both are idempotent on the server, so a repeat is
// harmless. A failure closes the dialog and shows a toast, since
// `ConfirmDialog` has no message slot.
export function PromotionStatusDialog({ onClose, onDone, promotion }: PromotionStatusDialogProps) {
  const t = useClensyTranslations('promotions');
  const toast = useToast();
  const [deactivate] = useDeactivatePromotionMutation();
  const [reactivate] = useReactivatePromotionMutation();
  const [confirming, setConfirming] = useState(false);
  const action = promotion.status === 'ACTIVE' ? 'deactivate' : 'reactivate';

  async function confirm() {
    if (confirming) return;
    setConfirming(true);
    try {
      const variables = { id: promotion.id };
      await (action === 'deactivate' ? deactivate({ variables }) : reactivate({ variables }));
      toast.success(t(action === 'deactivate' ? 'success.deactivated' : 'success.reactivated'));
    } catch (error) {
      toast.error(t(promotionFailureKey(error)));
    } finally {
      try {
        await onDone();
      } catch {
        // The list shows its own error state.
      }
      setConfirming(false);
      onClose();
    }
  }

  return (
    <ConfirmDialog
      open
      title={t(`statusDialog.${action}Title`)}
      description={t(`statusDialog.${action}Description`).replace('{name}', () => promotion.name)}
      confirmLabel={confirming ? t('statusDialog.working') : t(`statusDialog.${action}Confirm`)}
      confirming={confirming}
      onClose={onClose}
      onConfirm={confirm}
    />
  );
}
