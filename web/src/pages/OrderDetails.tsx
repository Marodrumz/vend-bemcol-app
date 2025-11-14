import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

type OrderDetail = {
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
  status: string;
  date: string;
};

function ngn(n: number) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(n);
}

export default function OrderDetails() {
  const { orderId } = useParams<{ orderId: string }>();
  const { data, isLoading, error } = useQuery<OrderDetail>({
    queryKey: ['order', orderId],
    queryFn: async () => {
      const res = await api.get(`/orders/${orderId}`);
      return res.data as OrderDetail;
    },
  });

  if (isLoading) return <div className="card"><p>Loading…</p></div>;
  if (error || !data) return <div className="card"><p className="text-red-600">Unable to load order.</p></div>;

  const info = data.customer || {};
  const customerName = info.customerName || info.customerName || '—';
  const address = info.address || info.address || '—';

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-4">
        <Link to="javascript:window.history.back()" className="link">← Back</Link>
      </div>

      <div className="card space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Transaction Details</h1>
          <span className="px-2 py-1 text-xs rounded bg-neutral-200 dark:bg-neutral-800 uppercase">{data.status}</span>
        </div>

        <section>
          <h2 className="text-lg font-medium mb-2">Customer Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div><span className="text-neutral-500">Meter No:</span> <b>{data.meterNo}</b></div>
            <div><span className="text-neutral-500">Brand:</span> <b>{data.brandCode}</b></div>
            <div><span className="text-neutral-500">Name:</span> <b>{customerName}</b></div>
            <div className="md:col-span-2"><span className="text-neutral-500">Address:</span> <b>{address}</b></div>
            {/* Render any other meter customer details if present */}
            {Object.keys(info).filter(k => !['name','customerName','address','address','brandCode'].includes(k)).map((k) => (
              <div key={k} className="md:col-span-2">
                <span className="text-neutral-500">{k}:</span> <b>{String(info[k])}</b>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-lg font-medium mb-2">Purchase</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div><span className="text-neutral-500">kWh bought:</span> <b>{data.unitsKwh ?? 0} kWh</b></div>
            <div><span className="text-neutral-500">Amount:</span> <b>{ngn(data.amount)}</b></div>
            <div><span className="text-neutral-500">Fees:</span> <b>{ngn(data.fees)}</b></div>
            <div><span className="text-neutral-500">Total paid:</span> <b>{ngn(data.total)}</b></div>
            <div className="md:col-span-2"><span className="text-neutral-500">Date:</span> <b>{new Date(data.date).toLocaleString()}</b></div>
          </div>
        </section>

        <section>
          <h2 className="text-lg font-medium mb-2">Token</h2>
          {data.token ? (
            <div className="flex items-center gap-3">
              <code className="px-2 py-1 rounded bg-neutral-200 dark:bg-neutral-800 text-lg font-mono">
                {data.groups ?? data.token}
              </code>
              <button
                className="btn"
                onClick={() => navigator.clipboard.writeText(data.token!)}
              >
                Copy
              </button>
            </div>
          ) : (
            <p className="text-sm text-neutral-500">No token available yet.</p>
          )}
          {data.reference && (
            <p className="text-xs text-neutral-500 mt-2">Payment reference: {data.reference}</p>
          )}
        </section>
      </div>
    </div>
  );
}
