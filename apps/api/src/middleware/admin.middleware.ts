import type { NextFunction, Request, Response } from "express";

import { isAdminEmail } from "../lib/admin.js";
import { userRepository } from "../repositories/user.repository.js";
import { attachUserFromCookie } from "./auth.middleware.js";

export async function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  attachUserFromCookie(req);

  if (req.userId === undefined) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  const user = await userRepository.findById(req.userId);
  if (user === null) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  if (!isAdminEmail(user.email)) {
    res.status(403).json({ error: "Admin access required" });
    return;
  }

  next();
}
