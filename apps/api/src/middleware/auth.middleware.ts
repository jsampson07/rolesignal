import type { NextFunction, Request, Response } from "express";

import { AUTH_COOKIE_NAME } from "../lib/auth-cookie.js";
import { verifyAuthToken } from "../lib/jwt.js";

export function attachUserFromCookie(req: Request): void {
  const token = req.cookies?.[AUTH_COOKIE_NAME];

  if (typeof token === "string" && token.length > 0) {
    try {
      const payload = verifyAuthToken(token);
      if (payload !== null) {
        req.userId = payload.sub;
      }
    } catch {
      // Ignore invalid auth configuration or tokens.
    }
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  attachUserFromCookie(req);
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  attachUserFromCookie(req);

  if (req.userId === undefined) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  next();
}
