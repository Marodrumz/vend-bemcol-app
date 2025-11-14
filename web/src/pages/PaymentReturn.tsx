import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../lib/api';
import Modal from '../components/Modal';

function Spinner() {
  return (
    <svg className="animate-spin h-5 w-5 mr-2 inline-block" viewBox="0 0 24 24" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4z"/>
    </svg>
  );
}

export default function PaymentReturn() {
  const [sp] = useSearchParams();
  const reference = sp.get('reference') || '';
  const nav = useNavigate();

  const [modalOpen, setModalOpen] = React.useState(true);
  const [modalTitle, setModalTitle] = React.useState('Processing payment…');
  const [modalBody, setModalBody] = React.useState<React.ReactNode>(
    <p className="text-sm text-neutral-500 flex items-center"><Spinner/> Verifying and vending…</p>
  );

  // 👇 StrictMode-safe: prevent double run
  const didRun = React.useRef(false);

  React.useEffect(() => {
    if (didRun.current) return;
    didRun.current = true;

    (async () => {
      try {
        if (!reference) throw new Error('Missing payment reference');
        const p = await api.post('/orders/purchase-by-reference', { reference });
        setModalTitle('Vend successful');
        setModalBody(<p>Redirecting to token…</p>);
        setTimeout(() => {
          setModalOpen(false);
          nav(`/token-result/${p.data.orderId}`, { state: p.data, replace: true });
        }, 800);
      } catch (e: any) {
        setModalTitle('Payment/Vend failed');
        setModalBody(<p className="text-red-600">{e?.response?.data?.error?.message || e?.message || 'Unable to vend token'}</p>);
        setTimeout(() => {
          setModalOpen(false);
          nav('/history', { replace: true });
        }, 1200);
      }
    })();
  }, [reference, nav]);

  return (
    <Modal open={modalOpen} title={modalTitle} onClose={() => {}}>
      {modalBody}
    </Modal>
  );
}