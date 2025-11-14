// backend/src/adapters/vending/stron.ts
import axios from 'axios';
import { z } from 'zod';
import { groupToken } from '../../utils/token';
import { VendingAdapter, VerifyResult } from '.';

const STRON_BASE_URL = process.env.STRON_BASE_URL || 'http://www.server-newa.stronpower.com';
const STRON_COMPANY = process.env.STRON_COMPANY_NAME || '';
const STRON_USER    = process.env.STRON_USERNAME || '';
const STRON_PASS    = process.env.STRON_PASSWORD || '';

function mustEnv(name: string, v: string) {
  if (!v) throw new Error(`Missing required env ${name} for STRON adapter`);
  return v;
}

function parseMaybeJson<T = any>(raw: any): T {
  if (typeof raw === 'string') {
    try { return JSON.parse(raw); } catch { /* fallthrough */ }
  }
  return raw as T;
}

const client = axios.create({
  baseURL: STRON_BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

function reqBodyForMeter(meterId: string) {
  return {
    CompanyName: mustEnv('STRON_COMPANY_NAME', STRON_COMPANY),
    UserName:    mustEnv('STRON_USERNAME', STRON_USER),
    PassWord:    mustEnv('STRON_PASSWORD', STRON_PASS),
    MeterId:     meterId, // exact casing per STRON Swagger
  };
}

/** Zod shapes (only the fields we actually use) */
const CustomerInformationViewModel = z.object({
  Company_name:     z.string().optional(),
  Customer_id:      z.string().optional(),
  Customer_name:    z.string().optional(),
  Customer_address: z.string().optional(),
  Customer_phone:   z.string().optional(),
  Meter_id:         z.string().optional(),
});
const CustomerInformationArray = z.array(CustomerInformationViewModel);

const CreditInformationViewModel = z.object({
  Token:       z.string().optional(),
  Unit:        z.string().optional(),
  Total_unit:  z.string().optional(),
  Price:       z.string().optional(),
  Price_unit:  z.string().optional(),
  Gen_time:    z.string().optional(),
});
const CreditInformationArray = z.array(CreditInformationViewModel);

const TARIFF = Number(process.env.TARIFF_NGN_PER_KWH || '150'); // NGN per kWh

export class StronAdapter implements VendingAdapter {
  /** Verify meter by calling /api/QueryMeterInfo (returns an ARRAY) */
  async verify(input: { meterNo: string }): Promise<VerifyResult> {
    const { data } = await client.post('/api/QueryMeterInfo', reqBodyForMeter(input.meterNo));
    const json = parseMaybeJson(data);

    const parsed = CustomerInformationArray.safeParse(json);
    if (!parsed.success) {
      return { found: false, message: 'Invalid STRON response', raw: data };
    }
    if (parsed.data.length === 0) {
      return { found: false, message: 'Meter not found', raw: data };
    }

    const rec = parsed.data[0];
    return {
      found: true,
      meterNo: rec.Meter_id || input.meterNo,
      customer: {
        customerName: rec.Customer_name || '',
        address: rec.Customer_address || '',
        customerId: rec.Customer_id,
        phone: rec.Customer_phone,
      },
      raw: data,
    };
  }

  
  /** Vend by amount (NGN) using /api/VendingMeter (returns an ARRAY) */
  async vend(input: { meterNo: string; amount: number; orderId: string; reference: string }) {
    // Convert NGN -> kWh using tariff. Keep up to 3 d.p., strip trailing zeros.
  const unitsKwh = Math.max(0, input.amount / TARIFF);
  const valueStr = unitsKwh.toFixed(3).replace(/\.?0+$/, '');

    const payload = {
      CompanyName: mustEnv('STRON_COMPANY_NAME', STRON_COMPANY),
      UserName:    mustEnv('STRON_USERNAME', STRON_USER),
      PassWord:    mustEnv('STRON_PASSWORD', STRON_PASS),
      MeterID:     input.meterNo,   // exact casing per Swagger
      is_vend_by_unit: 'true',         // '0' => vend by amount (per STRON docs)
      Amount:      String(valueStr),
    };

    const { data } = await client.post('/api/VendingMeter', payload);
    const json = parseMaybeJson(data);
    const parsed = CreditInformationArray.safeParse(json);
    if (!parsed.success || parsed.data.length === 0) {
      throw new Error('STRON_VEND_FAILED');
    }

    const row = parsed.data[0];
    const rawToken = (row.Token || '').replace(/\s+/g, '');
    const token = rawToken.replace(/\D/g, '');
    const groups = groupToken(token);         // 4-4-4-4-4
    const unitsRaw = row.Unit || row.Total_unit || '';
    const units = Number(unitsRaw);
    return {
      token,
      groups,
      unitsKwh: Number.isFinite(unitsKwh) ? unitsKwh : undefined,
      raw: data,
    };
  }

  /** Send token directly to meter using /api/VendingMeterSendToken (returns string) */
  async sendToken(input: { meterNo: string; token: string }) {
    const payload = {
      CompanyName: mustEnv('STRON_COMPANY_NAME', STRON_COMPANY),
      UserName:    mustEnv('STRON_USERNAME', STRON_USER),
      PassWord:    mustEnv('STRON_PASSWORD', STRON_PASS),
      MeterID:     input.meterNo,
      Token:       input.token,
    };

    const { data } = await client.post('/api/VendingMeterSendToken', payload);
    const ok = typeof data === 'string' ? data.trim().length > 0 : !!data;
    return { ok };
  }
}
