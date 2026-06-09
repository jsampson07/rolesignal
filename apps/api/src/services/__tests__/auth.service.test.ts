import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../repositories/user.repository.js", () => ({
  userRepository: {
    findByEmail: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
  },
}));

import { hashPassword } from "../../lib/password.js";
import { userRepository } from "../../repositories/user.repository.js";
import { AuthError } from "../auth.errors.js";
import { authService } from "../auth.service.js";

const now = new Date("2026-06-09T12:00:00.000Z");
const originalAdminEmails = process.env.ADMIN_EMAILS;

function restoreAdminEmails(): void {
  if (originalAdminEmails === undefined) {
    delete process.env.ADMIN_EMAILS;
  } else {
    process.env.ADMIN_EMAILS = originalAdminEmails;
  }
}

const storedUser = {
  id: "user_1",
  email: "user@example.com",
  passwordHash: "$2a$10$hashedpasswordvalue",
  createdAt: now,
  updatedAt: now,
};

describe("authService.register", () => {
  beforeEach(() => {
    delete process.env.ADMIN_EMAILS;
    vi.mocked(userRepository.findByEmail).mockReset();
    vi.mocked(userRepository.create).mockReset();
  });

  afterEach(() => {
    restoreAdminEmails();
  });

  it("creates a user with a normalized email and hashed password", async () => {
    vi.mocked(userRepository.findByEmail).mockResolvedValue(null);
    vi.mocked(userRepository.create).mockResolvedValue({
      ...storedUser,
      email: "user@example.com",
      passwordHash: "hashed-value",
    });

    const result = await authService.register({
      email: "  User@Example.COM  ",
      password: "secret123",
    });

    expect(userRepository.findByEmail).toHaveBeenCalledWith("user@example.com");
    expect(userRepository.create).toHaveBeenCalledWith({
      email: "user@example.com",
      passwordHash: expect.not.stringContaining("secret123"),
    });
    expect(result).toEqual({
      id: "user_1",
      email: "user@example.com",
      isAdmin: false,
      createdAt: now,
      updatedAt: now,
    });
    expect(result).not.toHaveProperty("passwordHash");
  });

  it("sets isAdmin when the email is allowlisted", async () => {
    process.env.ADMIN_EMAILS = "user@example.com";
    vi.mocked(userRepository.findByEmail).mockResolvedValue(null);
    vi.mocked(userRepository.create).mockResolvedValue({
      ...storedUser,
      email: "user@example.com",
      passwordHash: "hashed-value",
    });

    const result = await authService.register({
      email: "user@example.com",
      password: "secret123",
    });

    expect(result.isAdmin).toBe(true);
  });

  it("rejects duplicate emails using normalized comparison", async () => {
    vi.mocked(userRepository.findByEmail).mockResolvedValue(storedUser);

    await expect(
      authService.register({
        email: "User@Example.com",
        password: "secret123",
      }),
    ).rejects.toSatisfy(
      (error: unknown) => error instanceof AuthError && error.code === "DUPLICATE_EMAIL",
    );

    expect(userRepository.create).not.toHaveBeenCalled();
  });

  it("rejects invalid email input", async () => {
    await expect(
      authService.register({
        email: "not-an-email",
        password: "secret123",
      }),
    ).rejects.toSatisfy(
      (error: unknown) => error instanceof AuthError && error.code === "INVALID_INPUT",
    );

    expect(userRepository.findByEmail).not.toHaveBeenCalled();
  });

  it("rejects passwords that are too short", async () => {
    await expect(
      authService.register({
        email: "user@example.com",
        password: "short",
      }),
    ).rejects.toSatisfy(
      (error: unknown) => error instanceof AuthError && error.code === "INVALID_INPUT",
    );

    expect(userRepository.findByEmail).not.toHaveBeenCalled();
  });
});

describe("authService.login", () => {
  beforeEach(() => {
    delete process.env.ADMIN_EMAILS;
    vi.mocked(userRepository.findByEmail).mockReset();
  });

  afterEach(() => {
    restoreAdminEmails();
  });

  it("returns the safe user when credentials match", async () => {
    const passwordHash = await hashPassword("secret123");
    vi.mocked(userRepository.findByEmail).mockResolvedValue({
      ...storedUser,
      passwordHash,
    });

    const result = await authService.login({
      email: "User@Example.com",
      password: "secret123",
    });

    expect(userRepository.findByEmail).toHaveBeenCalledWith("user@example.com");
    expect(result).toEqual({
      id: "user_1",
      email: "user@example.com",
      isAdmin: false,
      createdAt: now,
      updatedAt: now,
    });
    expect(result).not.toHaveProperty("passwordHash");
  });

  it("rejects unknown users with a generic invalid credentials error", async () => {
    vi.mocked(userRepository.findByEmail).mockResolvedValue(null);

    await expect(
      authService.login({
        email: "user@example.com",
        password: "secret123",
      }),
    ).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
      message: "Invalid email or password",
    });
  });

  it("rejects wrong passwords with a generic invalid credentials error", async () => {
    const passwordHash = await hashPassword("secret123");
    vi.mocked(userRepository.findByEmail).mockResolvedValue({
      ...storedUser,
      passwordHash,
    });

    await expect(
      authService.login({
        email: "user@example.com",
        password: "wrong-password",
      }),
    ).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
      message: "Invalid email or password",
    });
  });
});

describe("authService.getCurrentUser", () => {
  beforeEach(() => {
    delete process.env.ADMIN_EMAILS;
    vi.mocked(userRepository.findById).mockReset();
  });

  afterEach(() => {
    restoreAdminEmails();
  });

  it("returns the safe user when found", async () => {
    vi.mocked(userRepository.findById).mockResolvedValue(storedUser);

    const result = await authService.getCurrentUser("user_1");

    expect(result).toEqual({
      id: "user_1",
      email: "user@example.com",
      isAdmin: false,
      createdAt: now,
      updatedAt: now,
    });
    expect(result).not.toHaveProperty("passwordHash");
  });

  it("returns isAdmin true when the user email is allowlisted", async () => {
    process.env.ADMIN_EMAILS = "user@example.com";
    vi.mocked(userRepository.findById).mockResolvedValue(storedUser);

    const result = await authService.getCurrentUser("user_1");

    expect(result?.isAdmin).toBe(true);
  });

  it("returns null when the user does not exist", async () => {
    vi.mocked(userRepository.findById).mockResolvedValue(null);

    await expect(authService.getCurrentUser("missing")).resolves.toBeNull();
  });
});
