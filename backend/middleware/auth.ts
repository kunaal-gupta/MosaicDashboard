import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../util/jwt.js';

export const requireAuth = (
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
    const decoded = verifyToken(token);

    if (!decoded || typeof decoded !== 'object') {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // ✅ match existing Express typing
    req.user = {
      id: decoded.userid ?? decoded.id,
      email: decoded.email,
      role: decoded.role
    };

    next();
  } catch {
    return res.status(401).json({ error: 'Unauthorized' });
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
