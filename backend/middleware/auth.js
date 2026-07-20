import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'employee-management-super-secret-key-999';

export const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  // Expecting format "Bearer <token>"
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

export const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Insufficient privileges' });
    }
    next();
  };
};

export const isOwner = requireRole(['Owner']);
export const isOwnerOrLead = requireRole(['Owner', 'Team Lead']);
export const isAnyRole = requireRole(['Owner', 'Team Lead', 'Employee']);
