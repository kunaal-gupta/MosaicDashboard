import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../util/jwt.js';
import { pool } from '../db.js';
import jwt from 'jsonwebtoken';

const { JsonWebTokenError, TokenExpiredError } = jwt;
export const requireAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const auth = req.headers.authorization;
    if (!auth) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const token = auth.split(' ')[1];
    const decoded = verifyToken(token) as { userid?: string; id?: string; email?: string; role?: string; sessionId?: string };

    if (!decoded || typeof decoded !== 'object') {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // ✅ match existing Express typing
    const userId = decoded.userid ?? decoded.id;
    if (!userId || !decoded.sessionId) return res.status(401).json({ error: 'Session is no longer valid' });

    const { rows } = await pool.query(
      `UPDATE public.auth_sessions
       SET last_seen_at = now()
       WHERE session_id = $1 AND user_id = $2
         AND logout_at IS NULL AND revoked_at IS NULL AND expires_at > now()
       RETURNING session_id`,
      [decoded.sessionId, userId]
    );
    if (!rows.length) return res.status(401).json({ error: 'Session is no longer valid' });

    await pool.query('UPDATE public.users SET last_active = now() WHERE userid = $1', [userId]);

    req.user = {
      id: userId,
      email: decoded.email,
      role: decoded.role,
      sessionId: decoded.sessionId,
    };

    next();
  } catch (error) {
    if (error instanceof JsonWebTokenError || error instanceof TokenExpiredError) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    console.error('AUTHENTICATION CHECK ERROR', error);
    return res.status(500).json({ error: 'Unable to verify session' });
  }
};

export const requireSuperAdmin = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (req.user?.role !== 'SuperAdmin') {
    return res.status(403).json({ error: 'Forbidden' });
  }
  next();
};
