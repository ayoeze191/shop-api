import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { Role } from '@prisma/client';
import config from './config.js';

export type AuthUser = { id: string; role: Role };
// eslint-disable-next-line @typescript-eslint/no-namespace
declare global { namespace Express { interface Request { user?: AuthUser } } }
export const tokenFor = (user: AuthUser) => jwt.sign(user, config.JWT_SECRET, { expiresIn: '7d' });
export function authenticate(req: Request, res: Response, next: NextFunction) {
  const token = req.header('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'authentication required' });
  try { req.user = jwt.verify(token, config.JWT_SECRET) as AuthUser; next(); }
  catch { return res.status(401).json({ error: 'invalid token' }); }
}
export function admin(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== 'ADMIN') return res.status(403).json({ error: 'admin required' });
  next();
}
