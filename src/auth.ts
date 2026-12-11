import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from './db.js';
export type Role = 'STUDENT' | 'TEACHER' | 'ADMIN';
export type AuthUser = { id: string; role: Role };
declare global { namespace Express { interface Request { user?: AuthUser } } }
function secret() { const s = process.env.JWT_SECRET; if (!s || s.length < 32) throw new Error('JWT_SECRET must be at least 32 characters'); return s; }
export function setSession(res: Response, u: AuthUser) {
  res.cookie('ffa_session', jwt.sign({ sub: u.id }, secret(), { expiresIn: '8h' }), {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 28_800_000, path: '/'
  });
}
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.ffa_session;
    if (!token) { res.status(401).json({ error: 'Sign in required' }); return; }
    const decoded = jwt.verify(token, secret()) as jwt.JwtPayload;
    const result = await pool.query("SELECT id,role FROM users WHERE id=$1 AND status='ACTIVE'", [String(decoded.sub || '')]);
    if (!result.rowCount) { res.status(401).json({ error: 'Account inactive or session expired' }); return; }
    req.user = { id: result.rows[0].id, role: result.rows[0].role };
    next();
  } catch { res.status(401).json({ error: 'Session expired' }); }
}
export const allow = (...roles: Role[]) => (req: Request, res: Response, next: NextFunction) => {
  if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ error: 'Permission denied' });
  next();
};
