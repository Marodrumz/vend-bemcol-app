// backend/src/adapters/vending/hexing.ts
import axios from 'axios';
import crypto from 'crypto';
import { z } from 'zod';
import { groupToken } from '../../utils/token';
import { VendingAdapter, VerifyResult } from '.';

/**
 * Hexing (via TIS&P) adapter
 * Required env:
 *  HEXING_TIS_BASE_URL
 *  HEXING_TIS_PUBLIC_KEY
 *  HEXING_TIS_PRIVATE_KEY
 *  HEXING_TIS_MERCHANT_ID
 */
const BASE_URL   = process.env.HEXING_TIS_BASE_URL   || 'https://vending.tisdynamicssolutions.com';
const PUBLIC_KEY = process.env.HEXING_TIS_PUBLIC_KEY || '';
const PRIVATE_KEY= process.env.HEXING_TIS_PRIVATE_KEY|| '';
const MERCHANT_ID= process.env.HEXING_TIS_MERCHANT_ID|| '';

function mustEnv(name: string, v: string) {
  if (!v) throw new Error(`Missing required env ${name} for Hexing/TIS adapter`);
  return v;
}
function sha512(s: string) {
  return crypto.createHash('sha512').update(s, 'utf8').digest('hex');
}
function macVerify(meterPAN: string) {
  const priv = mustEnv('HEXING_TIS_PRIVATE_KEY', PRIVATE_KEY);
  const pub  = mustEnv('HEXING_TIS_PUBLIC_KEY', PUBLIC_KEY);
  return sha512([priv, pub, meterPAN].join('|'));
}
function macVend(meterPAN: string, transactionId: string) {
  const priv = mustEnv('HEXING_TIS_PRIVATE_KEY', PRIVATE_KEY);
  const pub  = mustEnv('HEXING_TIS_PUBLIC_KEY', PUBLIC_KEY);
  return sha512([priv, pub, meterPAN, transactionId].join('|'));
}
function macStatus(transactionId: string) {
  const priv = mustEnv('HEXING_TIS_PRIVATE_KEY', PRIVATE_KEY);
  const pub  = mustEnv('HEXING_TIS_PUBLIC_KEY', PUBLIC_KEY);
  return sha512([priv, pub, transactionId].join('|'));
}

// ---- Zod response shapes (lenient on statusCode: string or number) ----
const baseOk = z.object({
  statusCode: z.union([z.string(), z.number()]).transform((v) => String(v)),
  status: z.string().optional(),
});

const verifyResp = baseOk.extend({
  meterPAN: z.string().optional(),
  merchant: z.string().optional(),
  merchantId: z.string().optional(),
  customerName: z.string().optional(),
  description: z.string().optional(),
});

const vendData = z.object({
  meterPAN: z.string().optional(),
  tokenDec: z.string().optional(),
  tokenHex: z.string().optional(),
  unitsActual: z.string().optional(),
  vendTime: z.string().optional(),
  statusCode: z.string().optional(),
  status: z.string().optional(),
});

const vendResp = baseOk.extend({
  vendingData: vendData.optional(),
});

const statusResp = baseOk.extend({
  meterPAN: z.string().optional(),
  tokenDec: z.string().optional(),
  tokenHex: z.string().optional(),
  unitsActual: z.string().optional(),
  vendTime: z.string().optional(),
});

// ---- HTTP client ----
const client = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

const TARIFF = Number(process.env.TARIFF_NGN_PER_KWH || '150'); // NGN per kWh

// ---- Class export (constructor-friendly) ----
export class HexingAdapter implements VendingAdapter {
  code = 'HEXING' as const;

  /** Verify a meter (meterPAN). */
  async verify(meterNo: string): Promise<VerifyResult> {
    const body = {
      publicKey:  mustEnv('HEXING_TIS_PUBLIC_KEY', PUBLIC_KEY),
      merchantId: mustEnv('HEXING_TIS_MERCHANT_ID', MERCHANT_ID),
      mac:       macVerify(meterNo),
      meterPAN:  meterNo,
    };

    const { data } = await client.post('/api/verify/meter', body);
    const parsed = verifyResp.safeParse(data);
    if (!parsed.success) {
      return { ok: false, message: 'Invalid response', raw: data };
    }

    const sc = parsed.data.statusCode;
    const ok = sc === '0' || sc === '00';
    if (!ok) {
      return { ok: false, message: parsed.data.status || 'Verification failed', raw: data };
    }

    return {
      ok: true,
      meterNo,
      customer: { customerName: parsed.data.customerName || '' },
      raw: data,
    };
  }

  

  /** Vend a token (amount in NGN). Uses reference as transactionId. */
  async vend(args: { meterNo: string; amount: number; orderId: string; reference: string }) {
    const { meterNo, amount, reference } = args;

    // Convert NGN -> kWh using tariff. Keep up to 3 d.p., strip trailing zeros.
  const unitsKwh = Math.max(0, amount / TARIFF + 100);
  const valueStr = unitsKwh.toFixed(3).replace(/\.?0+$/, '');

    const body = {
      publicKey:  mustEnv('HEXING_TIS_PUBLIC_KEY', PUBLIC_KEY),
      merchantId: mustEnv('HEXING_TIS_MERCHANT_ID', MERCHANT_ID),
      mac:        macVend(meterNo, reference),
      meterPAN:   meterNo,
      transactionId: reference,
      value:      String(valueStr), // NGN
    };

    const { data } = await client.post('/api/vend/credit-token', body);
    const parsed = vendResp.safeParse(data);
    const okVend = parsed.success && parsed.data.vendingData && (parsed.data.statusCode === '0' || parsed.data.statusCode === '00');
    if (!okVend) {
      throw new Error(!parsed.success ? 'HEXING: Invalid vend response' : (parsed.data.status || 'HEXING vend failed'));
    }

    const vd    = parsed.data.vendingData!;
    const token = (vd.tokenDec || '').replace(/\D/g, '');
    const groups = groupToken(token);
    //const units  = vd.unitsActual ? Number(vd.unitsActual) : undefined;

    return {
      token,
      groups,
      unitsKwh,
      raw: data,
    };
  }

  /** Check vend status by reference (transactionId). */
  async checkStatus(reference: string) {
    const body = {
      publicKey:  mustEnv('HEXING_TIS_PUBLIC_KEY', PUBLIC_KEY),
      merchantId: mustEnv('HEXING_TIS_MERCHANT_ID', MERCHANT_ID),
      mac:        macStatus(reference),
      transactionId: reference,
    };

    const { data } = await client.post('/api/verify/status', body);
    const parsed = statusResp.safeParse(data);
    const okStatus = parsed.success && (parsed.data.statusCode === '0' || parsed.data.statusCode === '00');
    if (!okStatus) {
      return { ok: false as const, message: parsed.success ? (parsed.data.status || 'Status failed') : 'Invalid response', raw: data };
    }

    const token = (parsed.data.tokenDec || '').replace(/\D/g, '');
    return {
      ok: true as const,
      token,
      groups: token ? groupToken(token) : undefined,
      unitsKwh: parsed.data.unitsActual ? Number(parsed.data.unitsActual) : undefined,
      raw: data,
    };
  }

  /** Not provided by TIS&P; keep undefined so credit endpoint 501s for HEXING. */
  // @ts-expect-error - intentionally not implemented
  sendToken = undefined;
}

export default HexingAdapter;
