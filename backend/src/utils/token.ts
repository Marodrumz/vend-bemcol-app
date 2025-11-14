export function groupToken(token: string): string {
  const s = String(token || '').replace(/\D/g, '').padStart(20, '0').slice(-20);
  return `${s.slice(0,4)}-${s.slice(4,8)}-${s.slice(8,12)}-${s.slice(12,16)}-${s.slice(16,20)}`;
}
