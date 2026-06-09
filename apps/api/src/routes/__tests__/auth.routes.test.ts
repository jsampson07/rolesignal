import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../services/auth.service.js", () => ({
  authService: {
    register: vi.fn(),
    login: vi.fn(),
    getCurrentUser: vi.fn(),
  },
}));

import { createApp } from "../../app.js";
import { AUTH_COOKIE_NAME } from "../../lib/auth-cookie.js";
import { signAuthToken } from "../../lib/jwt.js";
import { AuthError } from "../../services/auth.errors.js";
import { authService } from "../../services/auth.service.js";
import type { UserResponse } from "../../types/user.types.js";

const app = createApp();
const now = new Date("2026-06-09T12:00:00.000Z");

function mockUserResponse(overrides?: Partial<UserResponse>): UserResponse {
  return {
    id: "user_1",
    email: "user@example.com",
    isAdmin: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("POST /auth/register", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = "test-jwt-secret";
    vi.mocked(authService.register).mockReset();
  });

  afterEach(() => {
    delete process.env.JWT_SECRET;
  });

  it("returns 201 with the created user and sets an auth cookie", async () => {
    const user = mockUserResponse();
    vi.mocked(authService.register).mockResolvedValue(user);

    const response = await request(app)
      .post("/auth/register")
      .send({ email: "user@example.com", password: "secret123" });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      user: {
        ...user,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    });
    expect(response.body.user).not.toHaveProperty("passwordHash");
    expect(response.headers["set-cookie"]?.[0]).toContain(`${AUTH_COOKIE_NAME}=`);
    expect(authService.register).toHaveBeenCalledWith({
      email: "user@example.com",
      password: "secret123",
    });
  });

  it("returns 400 when the request body is invalid", async () => {
    const response = await request(app)
      .post("/auth/register")
      .send({ email: "user@example.com" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: 'Request body must include "email" and "password" strings',
    });
    expect(authService.register).not.toHaveBeenCalled();
  });

  it("returns 409 when the email already exists", async () => {
    vi.mocked(authService.register).mockRejectedValue(
      new AuthError("DUPLICATE_EMAIL", "An account with this email already exists"),
    );

    const response = await request(app)
      .post("/auth/register")
      .send({ email: "user@example.com", password: "secret123" });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: "An account with this email already exists",
    });
  });

  it("returns 400 when the service rejects invalid input", async () => {
    vi.mocked(authService.register).mockRejectedValue(
      new AuthError("INVALID_INPUT", "A valid email address is required"),
    );

    const response = await request(app)
      .post("/auth/register")
      .send({ email: "bad", password: "secret123" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "A valid email address is required" });
  });
});

describe("POST /auth/login", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = "test-jwt-secret";
    vi.mocked(authService.login).mockReset();
  });

  afterEach(() => {
    delete process.env.JWT_SECRET;
  });

  it("returns 200 with the user and sets an auth cookie", async () => {
    const user = mockUserResponse();
    vi.mocked(authService.login).mockResolvedValue(user);

    const response = await request(app)
      .post("/auth/login")
      .send({ email: "user@example.com", password: "secret123" });

    expect(response.status).toBe(200);
    expect(response.body.user).not.toHaveProperty("passwordHash");
    expect(response.headers["set-cookie"]?.[0]).toContain(`${AUTH_COOKIE_NAME}=`);
  });

  it("returns 401 for invalid credentials", async () => {
    vi.mocked(authService.login).mockRejectedValue(
      new AuthError("INVALID_CREDENTIALS", "Invalid email or password"),
    );

    const response = await request(app)
      .post("/auth/login")
      .send({ email: "user@example.com", password: "wrong-password" });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Invalid email or password" });
  });
});

describe("POST /auth/logout", () => {
  it("returns 204 and clears the auth cookie", async () => {
    const response = await request(app).post("/auth/logout");

    expect(response.status).toBe(204);
    expect(response.headers["set-cookie"]?.[0]).toContain(`${AUTH_COOKIE_NAME}=`);
    expect(response.headers["set-cookie"]?.[0]).toMatch(/Expires=/i);
  });
});

describe("GET /auth/me", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = "test-jwt-secret";
    vi.mocked(authService.getCurrentUser).mockReset();
  });

  afterEach(() => {
    delete process.env.JWT_SECRET;
  });

  it("returns 200 with the current user when authenticated", async () => {
    const user = mockUserResponse();
    vi.mocked(authService.getCurrentUser).mockResolvedValue(user);
    const token = signAuthToken(user.id);

    const response = await request(app)
      .get("/auth/me")
      .set("Cookie", `${AUTH_COOKIE_NAME}=${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      user: {
        ...user,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    });
    expect(response.body.user).not.toHaveProperty("passwordHash");
    expect(authService.getCurrentUser).toHaveBeenCalledWith("user_1");
  });

  it("returns 200 with a null user when unauthenticated", async () => {
    const response = await request(app).get("/auth/me");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ user: null });
    expect(authService.getCurrentUser).not.toHaveBeenCalled();
  });
});
