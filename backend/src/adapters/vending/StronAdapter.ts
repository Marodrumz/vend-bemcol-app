import { VendingAdapter, VerifyResult, VendParams, VendResult, buildClient, groupToken } from './BaseAdapter';

const STRON_BASE_URL = process.env.STRON_BASE_URL || '';
const STRON_API_KEY  = process.env.STRON_API_KEY  || '';

export class StronAdapter implements VendingAdapter {
  readonly brandCode = 'STRON' as const;

  private isConfigured() {
    return STRON_BASE_URL && STRON_API_KEY;
  }

  async verify(meterNo: string): Promise<VerifyResult> {
    if (this.isConfigured()) {
      const client = buildClient(STRON_BASE_URL, { 'X-API-KEY': STRON_API_KEY });
      // Template:
      // const { data } = await client.get(`/meters/verify`, { params: { meterNo } });
      // return { brandCode: 'STRON', meterNo, customerName: data.customerName, address: data.address, raw: data };
    }

    if (!/^\d{6,}$/.test(meterNo)) {
      throw new Error('Meter not found');
    }
    return {
      brandCode: 'STRON',
      meterNo,
      customerName: 'STRON Customer',
      address: '2 Otor-Udu/Egini Rd, Delta',
    };
  }

  async vend(params: VendParams): Promise<VendResult> {
    const amount = Math.max(1, Math.floor(params.amount));
    const tariff = Number(process.env.TARIFF_NGN_PER_KWH || '120');
    const units = Math.round((amount / tariff) * 100) / 100;

    if (this.isConfigured()) {
      const client = buildClient(STRON_BASE_URL, { 'X-API-KEY': STRON_API_KEY });
      // Template:
      // const { data } = await client.post('/vend', { meterNo: params.meterNo, amount, ref: params.reference });
      // const token = String(data.token);
      // return { token, groups: groupToken(token), amount, unitsKwh: data.kwh, reference: params.reference, raw: data };
    }

    const token = ('11111' + params.meterNo.slice(-5) + String(Date.now()).slice(-10)).slice(0,20);
    return {
      token,
      groups: groupToken(token),
      amount,
      unitsKwh: units,
      reference: params.reference,
    };
  }

  async credit({ meterNo, token }: { meterNo: string; token: string }) {
    return { status: 'credited' as const };
  }
}
