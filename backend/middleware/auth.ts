import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../util/jwt.js';

export interface AuthenticatedRequest extends Request {
  user?: {
    userid: string;
    role: string;
    [key: string]: any;
  };
}

export const requireAuth = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  try {
    const auth = req.headers.authorization;
    if (!auth) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const token = auth.split(' ')[1];
    const decoded = verifyToken(token);

    if (!decoded || typeof decoded !== 'object') {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    req.user = decoded as AuthenticatedRequest['user'];
    next();
  } catch {
    res.status(401).json({ error: 'Unauthorized' });
  }
};

export const requireSuperAdmin = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  if (req.user?.role !== 'SuperAdmin') {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  next();
};
