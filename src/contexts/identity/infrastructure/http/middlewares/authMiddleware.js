export function createAuthMiddleware(tokenService) {
  return async function authMiddleware(req, res, next) {
    try {
      const authHeader = req.headers.authorization || '';
      const [scheme, token] = authHeader.split(' ');
      if (scheme !== 'Bearer' || !token) {
        return res.status(401).json({ error: 'Missing bearer token' });
      }
      const decoded = await tokenService.verify(token);
      req.user = decoded;
      next();
    } catch (_err) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
  };
}
