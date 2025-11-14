import { VendingAdapter, VerifyResult, VendParams, VendResult, buildClient, groupToken } from './BaseAdapter';

const HEXING_BASE_URL = process.env.HEXING_BASE_URL || '';
const HEXING_API_KEY  = process.env.HEXING_API_KEY  || '';

export class HexingAdapter implements VendingAdapter {
  readonly brandCode = 'HEXING' as const;

  private isConfigured() {
    return HEXING_BASE_URL && HEXING_API_KEY;
  }

  async verify(meterNo: string): Promise<VerifyResult> {
    // If configured, hit real API (shape shown as template — adjust to provider docs)
    if (this.isConfigured()) {
      const client = buildClient(HEXING_BASE_URL, { Authorization: `Bearer ${HEXING_API_KEY}` });
      // Example template endpoint:
      // const { data } = await client.post('/v1/meters/verify', { meterNo });
      // return { brandCode: 'HEXING', meterNo, customerName: data.name, address: data.address, raw: data };

      // Fallback to mock if you’re testing real creds later:
      // (Remove mock return once you wire the real endpoint)
    }

    // MOCK: simple deterministic fake for demo/dev
    if (!/^\d{6,}$/.test(meterNo)) {
      throw new Error('Meter not found');
    }
    return {
      brandCode: 'HEXING',
      meterNo,
      customerName: 'Hexing Customer',
      address: 'No. 1 Energy Way, Lagos',
    };
  }

  async vend(params: VendParams): Promise<VendResult> {
    const amount = Math.max(1, Math.floor(params.amount));
    const tariff = Number(process.env.TARIFF_NGN_PER_KWH || '120'); // default demo tariff
    const units = Math.round((amount / tariff) * 100) / 100;

    if (this.isConfigured()) {
      const client = buildClient(HEXING_BASE_URL, { Authorization: `Bearer ${HEXING_API_KEY}` });
      // Template:
      // const { data } = await client.post('/v1/vend', { meterNo: params.meterNo, amount, reference: params.reference });
      // const token = String(data.token);
      // return { token, groups: groupToken(token), amount, unitsKwh: data.units, reference: params.reference, raw: data };
    }

    // MOCK vend result
    const token = ('99999' + params.meterNo.slice(-5) + String(Date.now()).slice(-10)).slice(0,20);
    return {
      token,
      groups: groupToken(token),
      amount,
      unitsKwh: units,
      reference: params.reference,
    };
  }

  async credit({ meterNo, token }: { meterNo: string; token: string }) {
    // If vendor provides "apply token" endpoint, call it here.
    return { status: 'credited' as const };
  }
}
