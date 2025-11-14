import axios from 'axios';

const PAYSTACK_BASE = 'https://api.paystack.co';

export async function initializePaymentPaystack(total: number, email: string, callbackUrl: string) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) throw new Error('PAYSTACK_SECRET_KEY missing');

  const res = await axios.post(`${PAYSTACK_BASE}/transaction/initialize`, {
    amount: total * 100,
    email,
    callback_url: callbackUrl,
  }, {
    headers: { Authorization: `Bearer ${secret}` }
  });

  return { reference: res.data.data.reference, authorization_url: res.data.data.authorization_url };
}

export async function verifyPaymentPaystack(reference: string) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) throw new Error('PAYSTACK_SECRET_KEY missing');

  const res = await axios.get(`${PAYSTACK_BASE}/transaction/verify/${reference}`, {
    headers: { Authorization: `Bearer ${secret}` }
  });

  const data = res.data.data;
  return { status: data.status === 'success' ? 'success' : 'failed', reference, amount: data.amount, raw: data };
}
