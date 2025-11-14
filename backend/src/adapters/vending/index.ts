// backend/src/adapters/vending/index.ts
import { StronAdapter } from './stron';
import { HexingAdapter } from './hexing';

export type BrandCode = 'STRON' | 'HEXING';

export interface VerifyResult {
  ok: boolean;
  meterNo?: string;
  customer?: { customerName: string; address?: string };
  message?: string;
  raw?: any;
}
export interface VendingAdapter {
  verify(meterNo: string): Promise<VerifyResult>;
  vend(args: { meterNo: string; amount: number; orderId: string; reference: string }): Promise<{ token: string; groups: string; unitsKwh?: number; raw?: any }>;
  checkStatus?(reference: string): Promise<any>;
  sendToken?(args: { meterNo: string; token: string }): Promise<{ ok: boolean }>;
}

export function getAdapter(brand: BrandCode): VendingAdapter {
  switch (brand) {
    case 'STRON':  return new StronAdapter();
    case 'HEXING': return new HexingAdapter();
  }
}
