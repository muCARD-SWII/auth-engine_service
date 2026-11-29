import cors from 'cors';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { swaggerDocument } from './shared/config/swagger.js';
import { requestLogger } from './contexts/identity/infrastructure/http/middlewares/requestLogger.js';
import { errorHandler } from './contexts/identity/infrastructure/http/middlewares/errorHandler.js';
import { authRoutes } from './contexts/identity/infrastructure/http/routes/authRoutes.js';
import { userRoutes } from './contexts/identity/infrastructure/http/routes/userRoutes.js';
import { jwksRoutes } from './contexts/identity/infrastructure/http/routes/jwksRoutes.js';
import { health, readiness } from './shared/observability/health.js';
import { metrics } from './shared/observability/metrics.js';

export function createApp({ authController, userController, jwksController, authMiddleware, database }) {
  const app = express();

  app.use(cors());
  app.use(express.json());
  app.use(requestLogger);

  // Swagger at /api-docs (as per checklist §10)
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

  // Functional routes
  app.use('/auth', authRoutes({ authController, authMiddleware }));
  app.use('/users', userRoutes({ userController, authMiddleware }));
  app.use(jwksRoutes({ jwksController }));

  // Infrastructure routes
  app.get('/health', health);
  app.get('/ready', readiness(database));
  app.get('/metrics', async (_req, res) => {
    res.set('Content-Type', metrics.register.contentType);
    res.send(await metrics.register.metrics());
  });

  app.use(errorHandler);

  return app;
}
