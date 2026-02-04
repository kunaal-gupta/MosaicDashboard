import { verifyToken } from '../util/jwt.js';

export const requireAuth = (req, res, next) => {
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
    req.user = decoded;
    return next();
  } catch {
    return res.status(401).json({ error: 'Unauthorized' });
  }
};

export const requireSuperAdmin = (req, res, next) => {
  if (req.user?.role !== 'SuperAdmin') {
    return res.status(403).json({ error: 'Forbidden' });
  }
  next();
};
