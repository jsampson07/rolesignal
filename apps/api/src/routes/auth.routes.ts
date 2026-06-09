import { Router, type Response } from "express";

import { clearAuthCookie, setAuthCookie } from "../lib/auth-cookie.js";
import { signAuthToken } from "../lib/jwt.js";
import { optionalAuth } from "../middleware/auth.middleware.js";
import { AuthError } from "../services/auth.errors.js";
import { authService } from "../services/auth.service.js";
import type { LoginInput, RegisterInput } from "../types/auth.types.js";

const authRouter = Router();

function parseCredentialsBody(body: unknown): RegisterInput | null {
  if (body === null || typeof body !== "object") {
    return null;
  }

  const record = body as { email?: unknown; password?: unknown };

  if (typeof record.email !== "string" || typeof record.password !== "string") {
    return null;
  }

  return {
    email: record.email,
    password: record.password,
  };
}

function respondToAuthError(error: unknown, res: Response, routeLabel: string): void {
  if (error instanceof AuthError) {
    if (error.code === "INVALID_INPUT") {
      res.status(400).json({ error: error.message });
      return;
    }

    if (error.code === "DUPLICATE_EMAIL") {
      res.status(409).json({ error: error.message });
      return;
    }

    if (error.code === "INVALID_CREDENTIALS") {
      res.status(401).json({ error: error.message });
      return;
    }
  }

  console.error(`${routeLabel} failed:`, error);
  res.status(500).json({ error: "Internal server error" });
}

function authenticateResponse(
  res: Response,
  user: Awaited<ReturnType<typeof authService.register>>,
  statusCode: number,
): void {
  const token = signAuthToken(user.id);
  setAuthCookie(res, token);
  res.status(statusCode).json({ user });
}

authRouter.post("/register", async (req, res) => {
  const body = parseCredentialsBody(req.body);

  if (body === null) {
    res.status(400).json({
      error: 'Request body must include "email" and "password" strings',
    });
    return;
  }

  try {
    const user = await authService.register(body);
    authenticateResponse(res, user, 201);
  } catch (error) {
    respondToAuthError(error, res, "POST /auth/register");
  }
});

authRouter.post("/login", async (req, res) => {
  const body = parseCredentialsBody(req.body);

  if (body === null) {
    res.status(400).json({
      error: 'Request body must include "email" and "password" strings',
    });
    return;
  }

  try {
    const user = await authService.login(body as LoginInput);
    authenticateResponse(res, user, 200);
  } catch (error) {
    respondToAuthError(error, res, "POST /auth/login");
  }
});

authRouter.post("/logout", (_req, res) => {
  clearAuthCookie(res);
  res.status(204).send();
});

authRouter.get("/me", optionalAuth, async (req, res) => {
  if (req.userId === undefined) {
    res.status(200).json({ user: null });
    return;
  }

  try {
    const user = await authService.getCurrentUser(req.userId);
    res.status(200).json({ user });
  } catch (error) {
    console.error("GET /auth/me failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export { authRouter };
