import axios from 'axios';

export async function vendTokenMMS(meterNo: string, amount: number) {
  const base = process.env.MMS_BASE_URL;
  const apiKey = process.env.MMS_API_KEY;
  if (!base || !apiKey) throw new Error('MMS_BASE_URL/MMS_API_KEY missing');

  const res = await axios.post(`${base}/vend`, { meterNo, amount }, {
    timeout: 10000,
    headers: { 'x-api-key': apiKey }
  });
  return res.data;
}

export async function creditMeterMMS(meterNo: string, token: string) {
  const base = process.env.MMS_BASE_URL;
  const apiKey = process.env.MMS_API_KEY;
  if (!base || !apiKey) throw new Error('MMS_BASE_URL/MMS_API_KEY missing');

  const res = await axios.post(`${base}/credit`, { meterNo, token }, {
    timeout: 10000,
    headers: { 'x-api-key': apiKey }
  });
  return res.data;
}
