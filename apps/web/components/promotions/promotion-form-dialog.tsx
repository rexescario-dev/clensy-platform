'use client';

import {
  useCreatePromotionMutation,
  useUpdatePromotionMutation,
  type PromotionRowFragment,
} from '@clensy/client';
import { FormDialog, FormField, useToast } from '@clensy/ui';
import { useClensyTranslations, type PromotionDiscountType } from '@clensy/web';
import { useState, type ChangeEvent } from 'react';
import {
  changedPromotionFields,
  emptyPromotionForm,
  parsePromotionForm,
  promotionFormFromPromotion,
  type PromotionFormErrors,
  type PromotionFormField,
  type PromotionFormValues,
} from '../../lib/promotion-form';
import { promotionFailureKey } from '../../lib/promotion-errors';

const SELECT_CLASS =
  'rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400 border-slate-300 bg-white';

const DISCOUNT_TYPES: readonly PromotionDiscountType[] = ['PERCENTAGE', 'FIXED_AMOUNT'];

export interface PromotionServiceOption {
  id: string;
  name: string;
}

export interface PromotionFormDialogProps {
  onClose: () => void;
  // Runs after a successful save, before the dialog closes.
  onSaved: () => Promise<unknown> | void;
  // The promotion being edited; `null` creates one.
  promotion: PromotionRowFragment | null;
  services: readonly PromotionServiceOption[];
}

// Create and Edit (#40 spec §4.3, §4.12): one `FormDialog`. Percentages
// are entered as a percent with up to two decimals and sent as basis
// points; dates are entered in Asia/Manila and sent as instants. An edit
// sends only the changed fields. A refusal (a taken code, an unknown
// service) shows its message by reason. Mounted per session by the page,
// so each opening starts from the promotion's stored values.
export function PromotionFormDialog({ onClose, onSaved, promotion, services }: PromotionFormDialogProps) {
  const t = useClensyTranslations('promotions');
  const toast = useToast();
  const [createPromotion] = useCreatePromotionMutation();
  const [updatePromotion] = useUpdatePromotionMutation();
  const [values, setValues] = useState<PromotionFormValues>(() =>
    promotion ? promotionFormFromPromotion(promotion) : emptyPromotionForm(),
  );
  const [errors, setErrors] = useState<PromotionFormErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function change(field: PromotionFormField) {
    return (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const { value } = event.target;
      setValues((current) => ({ ...current, [field]: value }));
    };
  }

  function errorOf(field: PromotionFormField): string | undefined {
    const key = errors[field];
    return key ? t(key) : undefined;
  }

  async function submit() {
    if (submitting) return;
    const parsed = parsePromotionForm(values);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    setFailure(null);
    setSubmitting(true);
    try {
      if (promotion) {
        const before = parsePromotionForm(promotionFormFromPromotion(promotion));
        const input = before.ok ? changedPromotionFields(before.input, parsed.input) : parsed.input;
        await updatePromotion({ variables: { id: promotion.id, input } });
        toast.success(t('success.updated'));
      } else {
        await createPromotion({ variables: { input: parsed.input } });
        toast.success(t('success.created'));
      }
      await onSaved();
      onClose();
    } catch (error) {
      setFailure(t(promotionFailureKey(error)));
    } finally {
      setSubmitting(false);
    }
  }

  const percent = values.discountType === 'PERCENTAGE';
  const knownService = values.serviceId === '' || services.some((service) => service.id === values.serviceId);

  return (
    <FormDialog
      open
      title={t(promotion ? 'form.editTitle' : 'form.createTitle')}
      submitLabel={submitting ? t('form.saving') : t(promotion ? 'form.editSubmit' : 'form.createSubmit')}
      submitting={submitting}
      pinnedMessage={
        failure ? (
          <p role="alert" className="text-sm text-red-600">
            {failure}
          </p>
        ) : undefined
      }
      onClose={onClose}
      onSubmit={submit}
    >
      <FormField
        label={t('form.name')}
        name="promotion-name"
        required
        maxLength={200}
        value={values.name}
        error={errorOf('name')}
        onChange={change('name')}
      />
      <div className="flex flex-col gap-1">
        <FormField
          label={t('form.code')}
          name="promotion-code"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={values.code}
          error={errorOf('code')}
          aria-describedby={errorOf('code') ? 'promotion-code-error' : 'promotion-code-help'}
          onChange={change('code')}
        />
        {errorOf('code') ? null : (
          <p id="promotion-code-help" className="text-xs text-slate-500">
            {t('form.codeHelp')}
          </p>
        )}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="promotion-discount-type" className="text-sm font-medium text-slate-700">
            {t('form.discountType')}
          </label>
          <select
            id="promotion-discount-type"
            name="promotion-discount-type"
            className={SELECT_CLASS}
            value={values.discountType}
            onChange={change('discountType')}
          >
            {DISCOUNT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`discountType.${type}`)}
              </option>
            ))}
          </select>
        </div>
        <FormField
          label={t(percent ? 'form.discountValuePercent' : 'form.discountValueFixed')}
          name="promotion-discount-value"
          required
          inputMode="decimal"
          placeholder={percent ? '10' : '100.00'}
          value={values.discountValue}
          error={errorOf('discountValue')}
          onChange={change('discountValue')}
        />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">{t('form.timeZoneHint')}</legend>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label={t('form.startsAt')}
            name="promotion-starts-at"
            type="datetime-local"
            required
            value={values.startsAt}
            error={errorOf('startsAt')}
            onChange={change('startsAt')}
          />
          <FormField
            label={t('form.endsAt')}
            name="promotion-ends-at"
            type="datetime-local"
            value={values.endsAt}
            error={errorOf('endsAt')}
            onChange={change('endsAt')}
          />
        </div>
        <p className="text-xs text-slate-500">
          {t('form.timeZoneHint')} {t('form.endsAtHelp')}
        </p>
      </fieldset>
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-sm font-semibold text-slate-900">
          {t('form.limitsLegend')} <span className="font-normal text-slate-500">({t('form.optional')})</span>
        </legend>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label={t('form.minOrderAmount')}
            name="promotion-min-order-amount"
            inputMode="decimal"
            value={values.minOrderAmount}
            error={errorOf('minOrderAmount')}
            onChange={change('minOrderAmount')}
          />
          <FormField
            label={t('form.minWeight')}
            name="promotion-min-weight"
            inputMode="decimal"
            value={values.minWeight}
            error={errorOf('minWeight')}
            onChange={change('minWeight')}
          />
          <FormField
            label={t('form.usageLimit')}
            name="promotion-usage-limit"
            inputMode="numeric"
            value={values.usageLimit}
            error={errorOf('usageLimit')}
            onChange={change('usageLimit')}
          />
          <FormField
            label={t('form.perCustomerLimit')}
            name="promotion-per-customer-limit"
            inputMode="numeric"
            value={values.perCustomerLimit}
            error={errorOf('perCustomerLimit')}
            onChange={change('perCustomerLimit')}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="promotion-service" className="text-sm font-medium text-slate-700">
            {t('form.service')}
          </label>
          <select
            id="promotion-service"
            name="promotion-service"
            className={SELECT_CLASS}
            value={values.serviceId}
            onChange={change('serviceId')}
          >
            <option value="">{t('form.serviceAny')}</option>
            {services.map((service) => (
              <option key={service.id} value={service.id}>
                {service.name}
              </option>
            ))}
            {knownService ? null : <option value={values.serviceId}>{values.serviceId}</option>}
          </select>
        </div>
      </fieldset>
    </FormDialog>
  );
}
