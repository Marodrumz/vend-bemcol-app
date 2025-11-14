import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useState } from 'react';
import api from '../lib/api';
import { useNavigate } from 'react-router-dom';

const schema = z.object({
  brandCode: z.enum(['HEXING', 'STRON']),
  meterNo: z.string().min(5),
});

type FormValues = z.infer<typeof schema>;

export default function MeterLookup() {
  const navigate = useNavigate();
  const [popup, setPopup] = useState<{ type: 'success'|'error'|null; message: string }>({ type: null, message: '' });
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
  try {
    const { data } = await api.post('/meters/verify', { brandCode: values.brandCode, meterNo: values.meterNo });

    if (!data?.ok) {
      setPopup({ type: 'error', message: 'Meter not found' });
      setTimeout(() => setPopup({ type: null, message: '' }), 2000);
      return;
    }

    const selection = {
      brandCode: values.brandCode as 'HEXING' | 'STRON',
      meterNo: values.meterNo,
      customer: data.customer
        ? {
            customerName: data.customer.customerName ?? data.customer.name ?? '',
            address: data.customer.address ?? '',
          }
        : undefined,
    };

    sessionStorage.setItem('purchase.selection', JSON.stringify(selection));
    navigate(
      `/purchase-summary?brand=${selection.brandCode}&meter=${encodeURIComponent(selection.meterNo)}&name=${encodeURIComponent(selection.customer?.customerName || '')}`,
      { state: selection }
    );
  } catch (err: any) {
    const msg = err?.response?.data?.error?.message || 'Meter not found';
    setPopup({ type: 'error', message: msg });
    setTimeout(() => setPopup({ type: null, message: '' }), 2000);
  }
};

  return (
    <div className="max-w-lg mx-auto space-y-4">
      <h1 className="text-2xl font-semibold">Lookup Meter</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <label className="block">
          <span className="text-sm font-medium">Brand</span>
          <select className="mt-1 w-full rounded border p-2" {...register('brandCode')}>
            <option value="HEXING">Hexing</option>
            <option value="STRON">STRON</option>
          </select>
        </label>

        <label className="block">
          <span className="text-sm font-medium">Meter Number</span>
          <input className="mt-1 w-full rounded border p-2" placeholder="Enter meter number" {...register('meterNo')} />
          {errors.meterNo && <span className="text-red-600 text-sm">{errors.meterNo.message}</span>}
        </label>

        <button type="submit" disabled={isSubmitting} className="btn btn-primary">
          {isSubmitting ? 'Verifying…' : 'Verify'}
        </button>
      </form>

      {popup.type && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50">
          <div className="rounded-lg bg-white p-4 shadow-md">
            <p className={`text-sm ${popup.type === 'success' ? 'text-green-600' : 'text-red-600'}`}>{popup.message}</p>
          </div>
        </div>
      )}
    </div>
  );
}
