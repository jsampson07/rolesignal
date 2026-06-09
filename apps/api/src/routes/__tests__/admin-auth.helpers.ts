import type { Express } from "express";
import { afterEach, beforeEach, vi } from "vitest";
import request from "supertest";

import { AUTH_COOKIE_NAME } from "../../lib/auth-cookie.js";
import { signAuthToken } from "../../lib/jwt.js";
import { userRepository } from "../../repositories/user.repository.js";

export const adminUserId = "admin_user_1";
export const adminUserEmail = "admin@example.com";
export const nonAdminUserId = "user_1";
export const nonAdminUserEmail = "user@example.com";

const now = new Date("2026-06-09T12:00:00.000Z");

export function authCookie(forUserId: string = adminUserId): string {
  return `${AUTH_COOKIE_NAME}=${signAuthToken(forUserId)}`;
}

export function adminRequest(app: Express) {
  return request.agent(app).set("Cookie", authCookie());
}

function mockUserRecord(id: string, email: string) {
  return {
    id,
    email,
    passwordHash: "hash",
    createdAt: now,
    updatedAt: now,
  };
}

export function mockUserRepositoryForAdminGate(): void {
  const findById = async (id: string) => {
    if (id === adminUserId) {
      return mockUserRecord(adminUserId, adminUserEmail);
    }

    if (id === nonAdminUserId) {
      return mockUserRecord(nonAdminUserId, nonAdminUserEmail);
    }

    return null;
  };

  vi.mocked(userRepository.findById).mockImplementation(
    findById as typeof userRepository.findById,
  );
}

export function useAdminRouteTestEnv(): void {
  beforeEach(() => {
    process.env.JWT_SECRET = "test-jwt-secret";
    process.env.ADMIN_EMAILS = adminUserEmail;
    vi.mocked(userRepository.findById).mockReset();
    mockUserRepositoryForAdminGate();
  });

  afterEach(() => {
    delete process.env.JWT_SECRET;
    delete process.env.ADMIN_EMAILS;
  });
}
