import { AppError } from '../../../../../shared/errors/AppError.js';
import { logger } from '../../../../../shared/observability/logger.js';

export function errorHandler(error, _req, res, _next) {
  if (error instanceof AppError || error.statusCode) {
    const statusCode = error.statusCode || 500;
    const code = error.code || 'ERROR';
    return res.status(statusCode).json({ code, message: error.message });
  }
  logger.error({ err: error }, 'Unhandled error');
  return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
}
