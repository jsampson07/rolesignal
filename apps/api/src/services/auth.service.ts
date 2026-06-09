import { Prisma } from "@prisma/client";

import { isAdminEmail } from "../lib/admin.js";
import { isValidEmail, normalizeEmail } from "../lib/email.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { userRepository } from "../repositories/user.repository.js";
import type { LoginInput, RegisterInput } from "../types/auth.types.js";
import type { UserResponse } from "../types/user.types.js";
import { AuthError } from "./auth.errors.js";

const PASSWORD_MIN_LENGTH = 8;

function toUserResponse(user: {
  id: string;
  email: string;
  createdAt: Date;
  updatedAt: Date;
}): UserResponse {
  return {
    id: user.id,
    email: user.email,
    isAdmin: isAdminEmail(user.email),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
  );
}

function validatePassword(password: string): void {
  if (password.length < PASSWORD_MIN_LENGTH) {
    throw new AuthError(
      "INVALID_INPUT",
      `Password must be at least ${PASSWORD_MIN_LENGTH} characters`,
    );
  }
}

function resolveCredentials(input: { email: string; password: string }): {
  email: string;
  password: string;
} {
  const email = normalizeEmail(input.email);

  if (email.length === 0 || !isValidEmail(email)) {
    throw new AuthError("INVALID_INPUT", "A valid email address is required");
  }

  if (typeof input.password !== "string" || input.password.length === 0) {
    throw new AuthError("INVALID_INPUT", "Password is required");
  }

  return { email, password: input.password };
}

export const authService = {
  async register(input: RegisterInput): Promise<UserResponse> {
    const { email, password } = resolveCredentials(input);
    validatePassword(password);

    const existing = await userRepository.findByEmail(email);
    if (existing !== null) {
      throw new AuthError("DUPLICATE_EMAIL", "An account with this email already exists");
    }

    const passwordHash = await hashPassword(password);

    try {
      const created = await userRepository.create({ email, passwordHash });
      return toUserResponse(created);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new AuthError(
          "DUPLICATE_EMAIL",
          "An account with this email already exists",
        );
      }

      throw error;
    }
  },

  async login(input: LoginInput): Promise<UserResponse> {
    const { email, password } = resolveCredentials(input);
    validatePassword(password);

    const user = await userRepository.findByEmail(email);
    if (user === null) {
      throw new AuthError("INVALID_CREDENTIALS", "Invalid email or password");
    }

    const passwordMatches = await verifyPassword(password, user.passwordHash);
    if (!passwordMatches) {
      throw new AuthError("INVALID_CREDENTIALS", "Invalid email or password");
    }

    return toUserResponse(user);
  },

  async getCurrentUser(userId: string): Promise<UserResponse | null> {
    const user = await userRepository.findById(userId);
    if (user === null) {
      return null;
    }

    return toUserResponse(user);
  },
};
