import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../config/prisma';

export interface AuthRequest extends Request {
  user?: { userId: number; email: string; role: string };
}

export function readToken(token: string): { userId: number; exp: number } {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET missing');
  const claims = jwt.verify(token, secret, { algorithms: ['HS256'] });
  if (typeof claims === 'string' || !Number.isSafeInteger(claims.userId) ||
      claims.userId <= 0 || !Number.isSafeInteger(claims.exp)) {
    throw new Error('Invalid credentials');
  }
  return { userId: claims.userId, exp: claims.exp! };
}

export async function verifyToken(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return res.status(401).json({ message: 'Authentication required.' });
  let id: number;
  try {
    id = readToken(header.slice(7)).userId;
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token.' });
  }
  try {
    const user = await prisma.user.findUnique({
      where: { id }, select: { id: true, email: true, role: true },
    });
    if (!user) return res.status(401).json({ message: 'Authentication required.' });
    req.user = { userId: user.id, email: user.email, role: user.role };
    next();
  } catch {
    return res.status(503).json({ message: 'Authentication temporarily unavailable.' });
  }
}
export function optionalToken(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.headers.authorization) return next();
  return verifyToken(req, res, next);
}
