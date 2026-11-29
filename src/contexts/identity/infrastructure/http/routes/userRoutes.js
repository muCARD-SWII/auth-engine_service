import { Router } from "express";

export function userRoutes({ userController, authMiddleware }) {
  const router = Router();
  router.get("/me", authMiddleware, userController.getProfile.bind(userController));
  router.patch("/me", authMiddleware, userController.updateNickname.bind(userController));
  return router;
}
