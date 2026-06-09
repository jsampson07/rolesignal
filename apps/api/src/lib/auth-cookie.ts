import type { Response } from "express";

export const AUTH_COOKIE_NAME = "rolesignal_session";

const COOKIE_PATH = "/";

function readCookieSecure(): boolean {
  return process.env.COOKIE_SECURE === "true";
}

function readMaxAgeMs(): number {
  const expiresIn = process.env.JWT_EXPIRES_IN?.trim();

  if (expiresIn === undefined || expiresIn.length === 0) {
    return 7 * 24 * 60 * 60 * 1000;
  }

  const dayMatch = /^(\d+)d$/.exec(expiresIn);
  if (dayMatch !== null) {
    return Number(dayMatch[1]) * 24 * 60 * 60 * 1000;
  }

  const hourMatch = /^(\d+)h$/.exec(expiresIn);
  if (hourMatch !== null) {
    return Number(hourMatch[1]) * 60 * 60 * 1000;
  }

  return 7 * 24 * 60 * 60 * 1000;
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: readCookieSecure(),
    path: COOKIE_PATH,
    maxAge: readMaxAgeMs(),
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: readCookieSecure(),
    path: COOKIE_PATH,
  });
}
