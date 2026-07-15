import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("../../services/applied-jobs.service.js", () => ({
  appliedJobsService: {
    markJobApplied: vi.fn(),
    listAppliedJobIds: vi.fn(),
  },
}));

import { createApp } from "../../app.js";
import { AUTH_COOKIE_NAME } from "../../lib/auth-cookie.js";
import { signAuthToken } from "../../lib/jwt.js";
import { AppliedJobsError } from "../../services/applied-jobs.errors.js";
import { appliedJobsService } from "../../services/applied-jobs.service.js";

const app = createApp();
const userId = "user_1";
const now = new Date("2026-07-15T12:00:00.000Z");

function authCookie(forUserId: string = userId): string {
  return `${AUTH_COOKIE_NAME}=${signAuthToken(forUserId)}`;
}

describe("POST /applied-jobs", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = "test-jwt-secret";
    vi.mocked(appliedJobsService.markJobApplied).mockReset();
  });

  afterEach(() => {
    delete process.env.JWT_SECRET;
  });

  it("returns 401 without an auth cookie", async () => {
    const response = await request(app).post("/applied-jobs").send({ jobId: "job_1" });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Authentication required" });
    expect(appliedJobsService.markJobApplied).not.toHaveBeenCalled();
  });

  it("returns 400 when the request body is invalid", async () => {
    const response = await request(app)
      .post("/applied-jobs")
      .set("Cookie", authCookie())
      .send({ jobId: 42 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: 'Request body must include a "jobId" string',
    });
    expect(appliedJobsService.markJobApplied).not.toHaveBeenCalled();
  });

  it("returns 201 when the job is marked as applied", async () => {
    vi.mocked(appliedJobsService.markJobApplied).mockResolvedValue({
      jobId: "job_1",
      appliedAt: now,
    });

    const response = await request(app)
      .post("/applied-jobs")
      .set("Cookie", authCookie())
      .send({ jobId: "job_1" });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      jobId: "job_1",
      appliedAt: now.toISOString(),
    });
    expect(appliedJobsService.markJobApplied).toHaveBeenCalledWith(userId, "job_1");
  });

  it("returns 404 when the job does not exist", async () => {
    vi.mocked(appliedJobsService.markJobApplied).mockRejectedValue(
      new AppliedJobsError("JOB_NOT_FOUND", 'Job "missing" was not found'),
    );

    const response = await request(app)
      .post("/applied-jobs")
      .set("Cookie", authCookie())
      .send({ jobId: "missing" });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Job "missing" was not found' });
  });
});
