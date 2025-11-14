import axios, { AxiosInstance } from 'axios';

export type VerifyResult = {
  brandCode: 'HEXING' | 'STRON';
  meterNo: string;
  customerName: string;
  address?: string;
  raw?: any;
};

export type VendParams = {
  meterNo: string;
  amount: number; // NGN
  orderId: string;
  reference: string; // payment reference
};

export type VendResult = {
  token: string;       // 20-digit STS
  groups: string;      // 5-5-5-5 grouped
  amount: number;      // NGN
  unitsKwh: number;    // computed using tariff
  reference: string;
  raw?: any;
};

export interface VendingAdapter {
  readonly brandCode: 'HEXING' | 'STRON';
  verify(meterNo: string): Promise<VerifyResult>;
  vend(params: VendParams): Promise<VendResult>;
  credit?(args: { meterNo: string; token: string }): Promise<{ status: 'credited' | 'queued' | 'failed'; raw?: any }>;
}

// Common helper
export function buildClient(baseURL?: string, headers?: Record<string, string>): AxiosInstance {
  return axios.create({
    baseURL,
    timeout: 15000,
    headers: { 'Content-Type': 'application/json', ...(headers || {}) },
  });
}

// Utility to format 20-digit token into 5-5-5-5
export function groupToken(token: string): string {
  const s = token.replace(/\D/g, '').padStart(20, '0').slice(-20);
  return `${s.slice(0,4)}-${s.slice(4,8)}-${s.slice(8,12)}-${s.slice(12,16)}-${s.slice(16,20)}`;
}
