import { Router } from "express";
import { rateLimiter } from "../middlewares/rateLimiter.js";

export function authRoutes({ authController, authMiddleware }) {
  const router = Router();
  router.post("/register", rateLimiter, authController.register.bind(authController));
  router.post("/login", rateLimiter, authController.login.bind(authController));
  router.post("/google", authController.google.bind(authController));
  router.post("/set-password", authMiddleware, authController.setPassword.bind(authController));
  router.post("/recover", rateLimiter, authController.recover.bind(authController));
  router.post("/logout", authMiddleware, authController.logout.bind(authController));
  return router;
}
