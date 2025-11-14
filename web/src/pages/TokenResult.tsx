import React from 'react';
import { useMutation } from '@tanstack/react-query';
import { useLocation, useParams } from 'react-router-dom';
import api from '../lib/api';
import Modal from '../components/Modal';

type VendData = {
  ok: boolean;
  orderId: string;
  meterNo: string;
  brandCode: string;
  customer?: { customerName?: string; address?: string };
  amount: number;
  charges: number;
  fees: number;
  total: number;
  token: string | null;
  groups: string | null;
  unitsKwh: number;
  reference: string;
  date: string;
  status: string;
};

export default function TokenResult() {
  const navState = (useLocation() as any).state as VendData | undefined;
  const { orderId } = useParams<{ orderId: string }>();

  const [data, setData] = React.useState<VendData | null>(navState || null);
  const [loading, setLoading] = React.useState(!navState);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [modalTitle, setModalTitle] = React.useState('');
  const [modalBody, setModalBody] = React.useState<React.ReactNode>(null);

  React.useEffect(() => {
    if (data || !orderId) return;
    (async () => {
      try {
        const r = await api.get(`/orders/${orderId}`);
        setData(r.data);
      } catch (e: any) {
        setModalTitle('Could not load token');
        setModalBody(<p className="text-red-600">{e?.response?.data?.error?.message || 'Order not found'}</p>);
        setModalOpen(true);
      } finally {
        setLoading(false);
      }
    })();
  }, [orderId]);

  const credit = async () => {
    try {
      const r = await api.post('/vending/credit', { orderId });
      setModalTitle('Credit meter');
      setModalBody(<p>Status: <b>{r.data.status}</b></p>);
      setModalOpen(true);
      setTimeout(() => setModalOpen(false), 1500);
    } catch {
      setModalTitle('Credit meter failed');
      setModalBody(<p className="text-red-600">Unable to credit meter now.</p>);
      setModalOpen(true);
      setTimeout(() => setModalOpen(false), 1500);
    }
  };

  const downloadPdf = () => {
    // If your backend is proxied under /api, make sure this path matches (adjust if needed)
    window.open(`/api/vending/receipt/${orderId}.pdf`, '_blank');
  };

  if (loading) {
    return (
      <div className="card max-w-2xl mx-auto">
        <h1 className="text-2xl font-semibold mb-3">Token Result</h1>
        <p className="text-sm text-neutral-500">Loading…</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="card max-w-2xl mx-auto">
        <h1 className="text-2xl font-semibold mb-3">Token Result</h1>
        <p className="text-sm text-red-600">No data available.</p>
      </div>
    );
  }

  return (
    <>
      <div className="card max-w-2xl mx-auto">
        <h1 className="text-2xl font-semibold mb-3">Token Result</h1>
        <div className="grid gap-2 text-sm mb-4">
          <div><b>Status:</b> {data.status}</div>
          <div><b>Date:</b> {new Date(data.date).toLocaleString()}</div>
          <div><b>Brand:</b> {data.brandCode}</div>
          <div><b>Meter No:</b> {data.meterNo}</div>
          <div><b>Customer:</b> {data.customer?.customerName || '-'}</div>
          <div><b>Address:</b> {data.customer?.address || '-'}</div>
          <div><b>Amount:</b> ₦{Number(data.amount).toLocaleString()}</div>
          <div><b>Charges:</b> ₦{Number(data.charges).toLocaleString()}</div>
          <div><b>Fees:</b> ₦{Number(data.fees).toLocaleString()}</div>
          <div><b>Units (kWh):</b> {data.unitsKwh}</div>
          <div><b>Token:</b> <span className="font-mono text-lg">{data.groups || '-'}</span></div>
          <div><b>Reference:</b> {data.reference}</div>
        </div>

        <div className="flex gap-2">
          <button className="btn" onClick={credit}>Credit meter</button>
          <button className="btn" onClick={downloadPdf}>PDF receipt</button>
        </div>
      </div>

      <Modal open={modalOpen} title={modalTitle} onClose={() => setModalOpen(false)}>
        {modalBody}
      </Modal>
    </>
  );
}
