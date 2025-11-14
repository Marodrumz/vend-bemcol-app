import axios from 'axios';

const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY || '';
// ACCT_... of the DISCO subaccount (created on the dashboard)
const PAYSTACK_SUBACCOUNT = process.env.PAYSTACK_SUBACCOUNT || '';

type InitArgs = {
  amount: number;        // total amount in kobo
  email: string;         // customer email
  callbackUrl?: string;  // full URL
};

export async function initializePaystack({ amount, email, callbackUrl }: InitArgs) {
  if (!PAYSTACK_SECRET_KEY) {
    throw new Error('PAYSTACK_SECRET_KEY not configured');
  }
  if (!PAYSTACK_SUBACCOUNT) {
    throw new Error('PAYSTACK_SUBACCOUNT not configured');
  }

  const payload: Record<string, any> = {
    amount,
    email,
    // classic split: main account + ONE subaccount
    subaccount: PAYSTACK_SUBACCOUNT,
    // flat fee (₦100) that stays with MAIN account
    transaction_charge: 15000,         // 100 NGN = 10000 kobo
    bearer: 'subaccount',              // optional: Disco (subacct) pays Paystack fees
    ...(callbackUrl ? { callback_url: callbackUrl } : {}),
  };

  const { data } = await axios.post(
    'https://api.paystack.co/transaction/initialize',
    payload,
    {
      headers: {
        Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      timeout: 15000,
    }
  );

  if (!data?.status) {
    throw new Error(data?.message || 'Failed to initialize Paystack transaction');
  }
  return {
    authorizationUrl: data.data.authorization_url as string,
    reference: data.data.reference as string,
    raw: data,
  };
}

export async function verifyPaystack(reference: string): Promise<boolean> {
  if (!PAYSTACK_SECRET_KEY) {
    throw new Error('PAYSTACK_SECRET_KEY not configured');
  }
  const { data } = await axios.get(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY}` },
      timeout: 15000,
    }
  );
  return !!data?.status && data?.data?.status === 'success';
}
