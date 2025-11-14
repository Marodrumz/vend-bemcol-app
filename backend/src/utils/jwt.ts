import jwt from 'jsonwebtoken';

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'dev_access_secret_change_me';
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_me';

export function signAccessToken(userId: string): string {
  return jwt.sign({ sub: userId, typ: 'access' }, ACCESS_SECRET, { expiresIn: '15m' });
}

export function signRefreshToken(userId: string): string {
  return jwt.sign({ sub: userId, typ: 'refresh' }, REFRESH_SECRET, { expiresIn: '1h' });
}

export function verifyToken(token: string, kind: 'access' | 'refresh') {
  const secret = kind === 'access' ? ACCESS_SECRET : REFRESH_SECRET;
  return jwt.verify(token, secret);
}
