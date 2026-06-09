import type { NextFunction, Request, Response } from "express";

import { AUTH_COOKIE_NAME } from "../lib/auth-cookie.js";
import { verifyAuthToken } from "../lib/jwt.js";

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = req.cookies?.[AUTH_COOKIE_NAME];

  if (typeof token === "string" && token.length > 0) {
    try {
      const payload = verifyAuthToken(token);
      if (payload !== null) {
        req.userId = payload.sub;
      }
    } catch {
      // Ignore invalid auth configuration or tokens for optional auth.
    }
  }

  next();
}
