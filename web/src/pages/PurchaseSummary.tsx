// web/src/pages/PurchaseSummary.tsx
import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import api from '../lib/api';
import Modal from '../components/Modal';
import { useAuthStore } from '../state/auth';

type BrandCode = 'STRON' | 'HEXING';
type State = {
  brandCode: BrandCode;
  meterNo: string;
  customer?: { customerName: string; address?: string };
};

function Spinner() {
  return (
    <svg className="animate-spin h-5 w-5 mr-2 inline-block" viewBox="0 0 24 24" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4z"/>
    </svg>
  );
}

const clean = (v?: unknown) => (v ?? '').toString().trim();
const isBlank = (v?: unknown) => {
  const s = clean(v);
  return !s || /^(null|undefined|n\/a|na|-+|nil)$/i.test(s);
};

export default function PurchaseSummary() {
  const location = useLocation();
  const nav = useNavigate();

  const { register, handleSubmit, watch, formState: { isSubmitting } } = useForm<{ amount: number }>({
    defaultValues: { amount: 1000 },
  });

  const userEmail = useAuthStore((s) => s.userEmail) || 'customer@example.com';
  const amount = Number(watch('amount') || 0);
  const fees = Math.round(amount * 0.016);
  const charges = 150;
  const total = amount + fees + charges;

  const [modalOpen, setModalOpen] = React.useState(false);
  const [modalTitle, setModalTitle] = React.useState('');
  const [modalBody, setModalBody] = React.useState<React.ReactNode>(null);

  // Pull from state (preferred), then fall back to URL params (?brand=&meter=&name=)
  const state = (location.state || {}) as Partial<State>;

  const params = new URLSearchParams(location.search);
  const brandFromQ = params.get('brand')?.toUpperCase();
  const meterFromQ = params.get('meter') || '';
  const nameFromQ = decodeURIComponent(params.get('name') || '');

  const brandCode: BrandCode | undefined =
    state.brandCode ?? (brandFromQ === 'HEXING' || brandFromQ === 'STRON' ? (brandFromQ as BrandCode) : undefined);
  const meterNo = state.meterNo ?? meterFromQ;
  const customerName = clean(state.customer?.customerName ?? nameFromQ);
  const address = clean(state.customer?.address);

  // The meter is considered verified only if the "name" is non-empty/valid
  const verifiedOk = !isBlank(customerName);
  const canSubmit = !isSubmitting && amount > 0 && verifiedOk && !!brandCode && !!meterNo;

  if (!brandCode || !meterNo) {
    return <div className="card max-w-xl mx-auto">No meter selected.</div>;
  }

  const onSubmit = async () => {
    if (!verifiedOk) {
      setModalTitle('Meter not verified');
      setModalBody(
        <p className="text-red-600 text-sm flex items-center">
          <Spinner/> Unable to proceed without a verified customer name.
        </p>
      );
      setModalOpen(true);
      setTimeout(() => setModalOpen(false), 2200);
      return;
    }

    try {
      // 1) Create the order
      const create = await api.post('/orders/create', {
        brandCode,
        meterNo,
        amount,
        customer: { customerName, address },
      });
      const orderId = create.data.id;

      // 2) Initialize payment
      const init = await api.post('/orders/initialize-payment', {
        orderId,
        email: userEmail,
        callbackUrl: `${window.location.origin}/payment-return`,
      });

      // 3) Redirect to PSP
      window.location.href = init.data.authorizationUrl;
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || err?.message || 'Unable to initialize payment.';
      setModalTitle('Payment initialization failed');
      setModalBody(
        <p className="text-red-600 text-sm flex items-center">
          <Spinner/> {msg}
        </p>
      );
      setModalOpen(true);
      setTimeout(() => setModalOpen(false), 2000);
    }
  };

  return (
    <>
      <div className="card max-w-2xl mx-auto">
        <h1 className="text-2xl font-semibold mb-3">Purchase summary</h1>

        <div className="grid gap-2 text-sm mb-4">
          <div><b>Brand:</b> {brandCode}</div>
          <div><b>Meter No:</b> {meterNo}</div>
          <div>
            <b>Customer:</b>{' '}
            {verifiedOk ? customerName : <span className="text-red-600">— Unverified —</span>}
          </div>
          <div><b>Address:</b> {verifiedOk ? (address || '-') : '-'}</div>
          <div><b>Account Email:</b> {userEmail}</div>
        </div>

        {!verifiedOk && (
          <div className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
            This meter is not verified (missing customer name). Please go back and verify the meter before proceeding.
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-3">
          <label className="text-sm">Amount (NGN)</label>
          <input className="input" type="number" min={100} step={100} {...register('amount', { valueAsNumber: true })} />

          <div className="rounded-lg bg-neutral-50 dark:bg-neutral-900 p-3 text-sm">
            {/*<div className="flex justify-between"><span>Charges</span><b>₦{charges.toLocaleString()}</b></div>*/}
            {/*<div className="flex justify-between"><span>Fees (1.5%)</span><b>₦{fees.toLocaleString()}</b></div>*/}
            <div className="flex justify-between mt-2 text-lg"><span>Total</span><b>₦{amount.toLocaleString()}</b></div>
          </div>

          <div className="flex gap-2">
            <button type="button" className="btn" onClick={() => nav(-1)}>Back</button>
            <button
              className={`btn ${canSubmit ? 'bg-[rgb(var(--brand-primary))] text-white' : 'bg-gray-300 text-gray-600 cursor-not-allowed'}`}
              disabled={!canSubmit}
            >
              {isSubmitting ? (<span className="flex items-center"><Spinner/> Processing…</span>) : 'Proceed to Pay'}
            </button>
          </div>
        </form>
      </div>

      <Modal open={modalOpen} title={modalTitle} onClose={() => setModalOpen(false)}>
        {modalBody}
      </Modal>
    </>
  );
}
