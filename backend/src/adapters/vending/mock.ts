import { randomBytes } from 'crypto';

function generate20Digits(): string {
  // 20 digits random
  let s = '';
  while (s.length < 20) s += (Math.floor(Math.random() * 10)).toString();
  return s.slice(0, 20);
}

export async function vendTokenMock(meterNo: string, amount: number) {
  const token = generate20Digits();
  const groups = `${token.slice(0,5)}-${token.slice(5,10)}-${token.slice(10,15)}-${token.slice(15,20)}`;
  return { token, groups, provider: 'mock' };
}

export async function creditMeterMock(meterNo: string, token: string) {
  // Pretend to credit instantly
  return { status: 'credited', meterNo, token };
}
