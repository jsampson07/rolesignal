import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../repositories/company.repository.js", () => ({
  companyRepository: {
    findAll: vi.fn(),
    findBySlug: vi.fn(),
    create: vi.fn(),
  },
}));

import { companyRepository } from "../../repositories/company.repository.js";
import { CompanyError } from "../company.errors.js";
import { companyService } from "../company.service.js";

const now = new Date("2026-06-03T12:00:00.000Z");

const createdCompany = {
  id: "company_new",
  name: "Acme Corp",
  slug: "acme-corp",
  websiteUrl: null,
  careersUrl: null,
  createdAt: now,
  updatedAt: now,
};

describe("companyService.createCompany", () => {
  beforeEach(() => {
    vi.mocked(companyRepository.findBySlug).mockReset();
    vi.mocked(companyRepository.create).mockReset();
  });

  it("creates a company with a derived slug when slug is omitted", async () => {
    vi.mocked(companyRepository.findBySlug).mockResolvedValue(null);
    vi.mocked(companyRepository.create).mockResolvedValue(createdCompany);

    const result = await companyService.createCompany({ name: "Acme Corp" });

    expect(companyRepository.findBySlug).toHaveBeenCalledWith("acme-corp");
    expect(companyRepository.create).toHaveBeenCalledWith({
      name: "Acme Corp",
      slug: "acme-corp",
      websiteUrl: null,
      careersUrl: null,
    });
    expect(result).toEqual({
      id: "company_new",
      name: "Acme Corp",
      slug: "acme-corp",
      websiteUrl: null,
      careersUrl: null,
      createdAt: now,
      updatedAt: now,
    });
  });

  it("normalizes an explicit slug", async () => {
    vi.mocked(companyRepository.findBySlug).mockResolvedValue(null);
    vi.mocked(companyRepository.create).mockResolvedValue({
      ...createdCompany,
      slug: "acme-corp",
    });

    await companyService.createCompany({ name: "Acme Corp", slug: "  Acme_Corp  " });

    expect(companyRepository.findBySlug).toHaveBeenCalledWith("acme-corp");
    expect(companyRepository.create).toHaveBeenCalledWith({
      name: "Acme Corp",
      slug: "acme-corp",
      websiteUrl: null,
      careersUrl: null,
    });
  });

  it("stores a trimmed website URL when provided", async () => {
    vi.mocked(companyRepository.findBySlug).mockResolvedValue(null);
    vi.mocked(companyRepository.create).mockResolvedValue({
      ...createdCompany,
      websiteUrl: "https://acme.example",
    });

    await companyService.createCompany({
      name: "Acme Corp",
      websiteUrl: "  https://acme.example  ",
    });

    expect(companyRepository.create).toHaveBeenCalledWith({
      name: "Acme Corp",
      slug: "acme-corp",
      websiteUrl: "https://acme.example",
      careersUrl: null,
    });
  });

  it("stores a trimmed careers URL when provided", async () => {
    vi.mocked(companyRepository.findBySlug).mockResolvedValue(null);
    vi.mocked(companyRepository.create).mockResolvedValue({
      ...createdCompany,
      careersUrl: "https://acme.example/careers",
    });

    await companyService.createCompany({
      name: "Acme Corp",
      careersUrl: "  https://acme.example/careers  ",
    });

    expect(companyRepository.create).toHaveBeenCalledWith({
      name: "Acme Corp",
      slug: "acme-corp",
      websiteUrl: null,
      careersUrl: "https://acme.example/careers",
    });
  });

  it("treats blank careers URL as null", async () => {
    vi.mocked(companyRepository.findBySlug).mockResolvedValue(null);
    vi.mocked(companyRepository.create).mockResolvedValue(createdCompany);

    await companyService.createCompany({
      name: "Acme Corp",
      careersUrl: "   ",
    });

    expect(companyRepository.create).toHaveBeenCalledWith({
      name: "Acme Corp",
      slug: "acme-corp",
      websiteUrl: null,
      careersUrl: null,
    });
  });

  it("rejects invalid careers URLs", async () => {
    await expect(
      companyService.createCompany({
        name: "Acme Corp",
        careersUrl: "not-a-url",
      }),
    ).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });

    expect(companyRepository.create).not.toHaveBeenCalled();
  });

  it("throws when the name is empty", async () => {
    await expect(companyService.createCompany({ name: "   " })).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });

    expect(companyRepository.findBySlug).not.toHaveBeenCalled();
    expect(companyRepository.create).not.toHaveBeenCalled();
  });

  it("throws when the resolved slug is invalid", async () => {
    await expect(companyService.createCompany({ name: "###" })).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });

    expect(companyRepository.create).not.toHaveBeenCalled();
  });

  it("throws when the slug already exists", async () => {
    vi.mocked(companyRepository.findBySlug).mockResolvedValue(createdCompany);

    await expect(companyService.createCompany({ name: "Acme Corp" })).rejects.toSatisfy(
      (error: unknown) =>
        error instanceof CompanyError && error.code === "DUPLICATE_SLUG",
    );

    expect(companyRepository.create).not.toHaveBeenCalled();
  });
});
