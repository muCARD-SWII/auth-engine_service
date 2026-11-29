import { logger } from '../../../../../shared/observability/logger.js';

const SENSITIVE_PATHS = ['/auth/login', '/auth/register'];

export function requestLogger(req, _res, next) {
  const isSensitive = SENSITIVE_PATHS.some(p => req.url.includes(p));
  logger.info(
    {
      method: req.method,
      url: req.url,
      ...(isSensitive ? {} : { body: req.body }),
    },
    'incoming request'
  );
  next();
}
