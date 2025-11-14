import React from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';
import Modal from '../components/Modal';

type AdminOrder = {
  id: string;
  status: string;
  total: number;
  createdAt: string;
};

function Spinner() {
  return (
    <svg className="animate-spin h-5 w-5 mr-2 inline-block" viewBox="0 0 24 24" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4z"/>
    </svg>
  );
}

export default function Admin() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['admin-orders'],
    // For now we reuse /orders. Later, if you add a true admin endpoint, just change this path.
    queryFn: async () => (await api.get('/orders')).data as { items: AdminOrder[] },
    staleTime: 10_000,
  });

  const [modalOpen, setModalOpen] = React.useState(false);
  const [modalTitle, setModalTitle] = React.useState('');
  const [modalBody, setModalBody] = React.useState<React.ReactNode>(null);

  const items: AdminOrder[] = Array.isArray(data?.items) ? data!.items : [];

  const resend = async (orderId: string) => {
    try {
      setModalTitle('Resending…');
      setModalBody(<p className="text-sm text-neutral-500 flex items-center"><Spinner/> Sending email with receipt…</p>);
      setModalOpen(true);
      await api.post(`/orders/${orderId}/resend-email`);
      setModalTitle('Email sent');
      setModalBody(<p className="text-sm">The receipt/token email has been re-sent.</p>);
      setTimeout(() => setModalOpen(false), 1500);
    } catch (e: any) {
      const msg = e?.response?.data?.error?.message || e?.message || 'Unable to resend email';
      setModalTitle('Resend failed');
      setModalBody(<p className="text-sm text-red-600">{msg}</p>);
      setTimeout(() => setModalOpen(false), 2000);
    }
  };

  return (
    <>
      <div className="card max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-2xl font-semibold">Admin</h1>
          <button className="btn" onClick={() => refetch()} disabled={isFetching}>
            {isFetching ? <span className="flex items-center"><Spinner/> Refreshing…</span> : 'Refresh'}
          </button>
        </div>

        {isLoading && <p className="text-sm text-neutral-500">Loading orders…</p>}
        {error && <p className="text-sm text-red-600">Could not load orders. Try refresh.</p>}
        {!isLoading && !error && items.length === 0 && (
          <p className="text-sm text-neutral-500">No orders yet.</p>
        )}

        {!isLoading && !error && items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left border-b border-neutral-200 dark:border-neutral-800">
                <tr>
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Total (₦)</th>
                  <th className="py-2 pr-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((o) => (
                  <tr key={o.id} className="border-b border-neutral-100 dark:border-neutral-900">
                    <td className="py-2 pr-4">{new Date(o.createdAt).toLocaleString()}</td>
                    <td className="py-2 pr-4 capitalize">{o.status.replace('_',' ')}</td>
                    <td className="py-2 pr-4">{Number(o.total).toLocaleString()}</td>
                    <td className="py-2 flex gap-2">
                      <a className="btn" href={`/order-details/${o.id}`}>Open</a>
                      <button className="btn" onClick={() => resend(o.id)}>Resend Email</button>
                      <a className="btn" href={`/api/vending/receipt/${o.id}.pdf`} target="_blank" rel="noreferrer">PDF</a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modalOpen} title={modalTitle} onClose={() => setModalOpen(false)}>
        {modalBody}
      </Modal>
    </>
  );
}
