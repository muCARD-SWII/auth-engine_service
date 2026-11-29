import { Router } from 'express';

export function jwksRoutes({ jwksController }) {
  const router = Router();
  router.get('/.well-known/jwks.json', jwksController.get.bind(jwksController));
  return router;
}
