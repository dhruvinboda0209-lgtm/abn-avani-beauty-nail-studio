export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      ok: false,
      message: 'Authentication required.',
    });
  }

  if (req.user.role !== 'admin' && req.user.role !== 'staff') {
    return res.status(403).json({
      ok: false,
      message: 'Access denied. Administrator permissions required.',
    });
  }

  next();
}
