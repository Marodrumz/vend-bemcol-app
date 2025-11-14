import fs from 'fs';
import path from 'path';

export type Brand = {
  code: string;
  displayName: string;
  primary: string;
  secondary: string;
  accent: string;
  logoLight: string;
  logoDark: string;
  typography: string;
};

const brandsPath = path.join(process.cwd(), '..', 'brands', 'brands.json');
const prefixPath = path.join(process.cwd(), '..', 'brands', 'prefix-map.json');

export const brands: Record<string, Brand> = JSON.parse(fs.readFileSync(brandsPath, 'utf-8'));

export const prefixMap: Record<string, string> = JSON.parse(fs.readFileSync(prefixPath, 'utf-8'));

export function detectBrandByMeter(meterNo: string): string | null {
  const prefixes = Object.keys(prefixMap).sort((a, b) => b.length - a.length);
  for (const p of prefixes) {
    if (meterNo.startsWith(p)) return prefixMap[p];
  }
  return null;
}
