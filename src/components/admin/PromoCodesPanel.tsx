import React, { useState } from 'react';
import { Plus, Wand2 } from 'lucide-react';
import type { Booking } from '../../context/AuthContext';
import { localToday } from '../../utils/opsDesk';
import { formatPromoBenefitLabel, generateRandomPromoCode, normalizePromoCode, type PromoDiscountType, type PromoScope } from '../../utils/promoCodes';
import { saveSite, type AdminPromo } from '../../utils/siteData';
import { VOUCHER_CODE } from '../NewsletterSignup';
import { CARD, DeleteButton, Empty, FIELD, FormModal, LABEL, PRIMARY, SECONDARY } from '../ops/OpsUi';

const SCOPE: Record<PromoScope, string> = { all: 'All tours', multi_day: 'Multi-day tours', day_tour: 'Day tours' };

const NEW_PROMO: AdminPromo = {
  code: '',
  description: '',
  discountType: 'percentage',
  discountValue: 10,
  currency: 'USD',
  appliesTo: 'all',
  minOrderCents: 0,
  maxUses: null,
  expiresAt: null,
  active: true,
  stackableWithFullPayDiscount: true,
};

interface PromoCodesPanelProps {
  promos: AdminPromo[];
  bookings: Booking[];
  onChanged: () => Promise<void>;
  onBanner: (message: string) => void;
}

const PromoForm: React.FC<{ promo: AdminPromo; onClose: () => void; onSaved: (code: string) => Promise<void> }> = ({ promo, onClose, onSaved }) => {
  const isNew = promo.code === '';
  const [p, setP] = useState(promo);
  const [amount, setAmount] = useState(String(promo.discountType === 'fixed' ? promo.discountValue / 100 : promo.discountValue));
  const [minimum, setMinimum] = useState(promo.minOrderCents ? String(promo.minOrderCents / 100) : '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    const value = p.discountType === 'fixed' ? Math.round(Number(amount) * 100) : Math.round(Number(amount));
    if (p.code.length < 3) return setError('The code needs at least 3 letters or numbers.');
    if (!(value >= 1) || (p.discountType === 'percentage' && value > 90)) {
      return setError(p.discountType === 'percentage' ? 'The discount must be from 1 to 90 percent.' : 'Please enter the amount.');
    }
    setSaving(true);
    const result = await saveSite({
      kind: 'promo',
      id: p.code,
      create: isNew,
      data: { ...p, discountValue: value, minOrderCents: Math.max(0, Math.round((Number(minimum) || 0) * 100)) },
    });
    if (result.ok) await onSaved(p.code);
    else setError(result.error || '');
    setSaving(false);
  };

  return (
    <FormModal title={isNew ? 'New promo code' : `Edit ${promo.code}`} error={error} saving={saving} saveLabel="Save code" onClose={onClose} onSubmit={() => void save()} wide>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={LABEL}>
          Code
          <input value={p.code} disabled={!isNew} maxLength={32} onChange={(e) => setP({ ...p, code: normalizePromoCode(e.target.value) })} placeholder="SPRING10" className={`${FIELD} disabled:opacity-60`} />
        </label>
        {isNew ? (
          <div className="flex items-end">
            <button type="button" onClick={() => setP({ ...p, code: generateRandomPromoCode('ATLAS') })} className={SECONDARY}>
              <Wand2 className="size-3.5" /> Make one for me
            </button>
          </div>
        ) : (
          <span />
        )}
        <label className={LABEL}>
          Discount
          <select value={p.discountType} onChange={(e) => setP({ ...p, discountType: e.target.value as PromoDiscountType })} className={FIELD}>
            <option value="percentage">Percent of the price</option>
            <option value="fixed">Fixed amount</option>
          </select>
        </label>
        <div className="flex gap-2">
          <label className={`${LABEL} flex-1`}>
            {p.discountType === 'fixed' ? 'Amount' : 'Percent'}
            <input type="number" min={1} step="any" value={amount} onChange={(e) => setAmount(e.target.value)} className={FIELD} />
          </label>
          {p.discountType === 'fixed' && (
            <label className={LABEL}>
              Currency
              <select value={p.currency} onChange={(e) => setP({ ...p, currency: e.target.value })} className={FIELD}>
                <option>USD</option>
                <option>EUR</option>
              </select>
            </label>
          )}
        </div>
        <label className={`${LABEL} sm:col-span-2`}>
          What the customer reads
          <input value={p.description} maxLength={200} onChange={(e) => setP({ ...p, description: e.target.value })} className={FIELD} />
        </label>
        <label className={LABEL}>
          Works for
          <select value={p.appliesTo} onChange={(e) => setP({ ...p, appliesTo: e.target.value as PromoScope })} className={FIELD}>
            {Object.entries(SCOPE).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          Smallest booking total (in the tour’s currency)
          <input type="number" min={0} value={minimum} onChange={(e) => setMinimum(e.target.value)} placeholder="No minimum" className={FIELD} />
        </label>
        <label className={LABEL}>
          Last day
          <input type="date" value={p.expiresAt || ''} onChange={(e) => setP({ ...p, expiresAt: e.target.value || null })} className={FIELD} />
        </label>
        <label className={LABEL}>
          How many times it can be used
          <input
            type="number"
            min={1}
            value={p.maxUses ?? ''}
            onChange={(e) => setP({ ...p, maxUses: Math.round(Number(e.target.value)) || null })}
            placeholder="No limit"
            className={FIELD}
          />
        </label>
      </div>
      <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
        <input type="checkbox" checked={p.stackableWithFullPayDiscount} onChange={(e) => setP({ ...p, stackableWithFullPayDiscount: e.target.checked })} />
        Can be used together with the 5% discount for paying in full
      </label>
      <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
        <input type="checkbox" checked={p.active} onChange={(e) => setP({ ...p, active: e.target.checked })} />
        Customers can use it now
      </label>
    </FormModal>
  );
};

export const PromoCodesPanel: React.FC<PromoCodesPanelProps> = ({ promos, bookings, onChanged, onBanner }) => {
  const [editing, setEditing] = useState<AdminPromo | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const today = localToday();

  const finish = async (result: { ok: boolean; error?: string }, done: string) => {
    if (result.ok) {
      await onChanged();
      onBanner(done);
    } else setError(result.error || '');
    setBusy(false);
  };
  const start = () => {
    setBusy(true);
    setError('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">A change counts from the next booking. Payments already made stay as they are.</p>
        <button type="button" onClick={() => setEditing(NEW_PROMO)} className={PRIMARY}>
          <Plus className="size-3.5" /> New promo code
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      )}
      {promos.length === 0 && <Empty>No promo codes. Add the first one.</Empty>}
      <ul className="space-y-3">
        {promos.map((p) => {
          const uses = bookings.filter((b) => b.promoCode === p.code && b.status !== 'cancelled').length;
          const expired = Boolean(p.expiresAt && p.expiresAt < today);
          const state = expired ? 'Expired' : p.active ? 'Active' : 'Paused';
          return (
            <li key={p.code} className={`${CARD} space-y-2 p-4 text-xs`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="break-all text-sm font-semibold text-slate-900 dark:text-white">
                  {p.code} <span className="font-medium text-slate-500">· {formatPromoBenefitLabel(p)}</span>
                </p>
                <p className={state === 'Active' ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'font-semibold text-amber-700 dark:text-amber-400'}>{state}</p>
              </div>
              {p.description && <p className="break-words text-slate-700 dark:text-slate-300">{p.description}</p>}
              <p className="text-slate-500">
                {[
                  SCOPE[p.appliesTo],
                  p.minOrderCents > 0 && `from a total of ${(p.minOrderCents / 100).toLocaleString('en-US')}`,
                  p.expiresAt && `until ${p.expiresAt}`,
                  `used in ${uses} ${uses === 1 ? 'booking' : 'bookings'}${p.maxUses ? ` of ${p.maxUses}` : ''}`,
                  !p.stackableWithFullPayDiscount && 'not with the 5% full payment discount',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {p.code === VOUCHER_CODE && (
                <p className="text-amber-700 dark:text-amber-400">The newsletter form on the website promises this code to new subscribers, so keep it active.</p>
              )}
              <div className="flex flex-wrap gap-1.5">
                <button type="button" disabled={busy} onClick={() => setEditing(p)} className={SECONDARY}>
                  Edit
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    start();
                    void saveSite({ kind: 'promo', id: p.code, data: { ...p, active: !p.active } }).then((r) => finish(r, p.active ? `${p.code} is paused.` : `${p.code} is active.`));
                  }}
                  className={SECONDARY}
                >
                  {p.active ? 'Pause' : 'Activate'}
                </button>
                <DeleteButton
                  label="Delete"
                  disabled={busy}
                  onDelete={() => {
                    start();
                    void saveSite({ kind: 'promo', id: p.code, remove: true }).then((r) => finish(r, `${p.code} is deleted.`));
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      {editing && (
        <PromoForm
          promo={editing}
          onClose={() => setEditing(null)}
          onSaved={async (code) => {
            await onChanged();
            onBanner(`${code} is saved.`);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
};
