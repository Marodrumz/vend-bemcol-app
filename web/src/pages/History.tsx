import React from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../lib/api';

type OrderItem = { id: string; status: string; total: number; createdAt: string };

export default function History() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['orders'],
    queryFn: async () => (await api.get('/orders')).data, // { items: OrderItem[] }
  });

  const items: OrderItem[] = Array.isArray(data?.items) ? data!.items : [];

  if (isLoading) return <div className="card max-w-3xl mx-auto"><h1 className="text-2xl font-semibold mb-3">Transactions</h1><p className="text-sm text-neutral-500">Loading…</p></div>;
  if (error) return <div className="card max-w-3xl mx-auto"><h1 className="text-2xl font-semibold mb-3">Transactions</h1><p className="text-sm text-red-600">Could not load history.</p></div>;
  if (items.length === 0) return <div className="card max-w-3xl mx-auto"><h1 className="text-2xl font-semibold mb-3">Transactions</h1><p className="text-sm text-neutral-500">No transactions yet.</p></div>;

  return (
    <div className="card max-w-4xl mx-auto">
      <h1 className="text-2xl font-semibold mb-4">Transactions</h1>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left border-b border-neutral-200 dark:border-neutral-800">
            <tr>
              <th className="py-2 pr-4">Date</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 pr-4">Total (₦)</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((o) => (
              <tr key={o.id} className="border-b border-neutral-100 dark:border-neutral-900">
                <td className="py-2 pr-4">{new Date(o.createdAt).toLocaleString()}</td>
                <td className="py-2 pr-4 capitalize">{o.status.replace('_', ' ')}</td>
                <td className="py-2 pr-4">{Number(o.total).toLocaleString()}</td>
                <td className="py-2">
                  <a className="link" href={`/order-details/${o.id}`} rel="noreferrer">Receipt</a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
