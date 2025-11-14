import { Request, Response, NextFunction } from 'express';
import { verifyToken } from './jwt';

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const hdr = req.headers.authorization || '';
  const [, token] = hdr.split(' ');
  if (!token) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Missing bearer token' } });
  }
  try {
    const payload = verifyToken(token, 'access') as any;
    // Attach minimal user identity from JWT
    (req as any).user = { id: payload.sub };
    return next();
  } catch {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' } });
  }
}
