import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../repositories/company.repository.js", () => ({
  companyRepository: {
    findAll: vi.fn(),
    findSearchable: vi.fn(),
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

describe("companyService.listCompanies", () => {
  beforeEach(() => {
    vi.mocked(companyRepository.findAll).mockReset();
    vi.mocked(companyRepository.findSearchable).mockReset();
  });

  it("returns searchable companies by default", async () => {
    vi.mocked(companyRepository.findSearchable).mockResolvedValue([createdCompany]);

    const result = await companyService.listCompanies();

    expect(companyRepository.findSearchable).toHaveBeenCalled();
    expect(companyRepository.findAll).not.toHaveBeenCalled();
    expect(result).toEqual([
      {
        id: createdCompany.id,
        name: createdCompany.name,
        slug: createdCompany.slug,
        websiteUrl: null,
        careersUrl: null,
        createdAt: now,
        updatedAt: now,
      },
    ]);
  });

  it("returns all companies when scope is all", async () => {
    vi.mocked(companyRepository.findAll).mockResolvedValue([createdCompany]);

    await companyService.listCompanies({ scope: "all" });

    expect(companyRepository.findAll).toHaveBeenCalled();
    expect(companyRepository.findSearchable).not.toHaveBeenCalled();
  });
});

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

describe("companyService.bulkImportCompanies", () => {
  beforeEach(() => {
    vi.mocked(companyRepository.findBySlug).mockReset();
    vi.mocked(companyRepository.create).mockReset();
  });

  it("creates new companies for valid rows", async () => {
    vi.mocked(companyRepository.findBySlug).mockResolvedValue(null);
    vi.mocked(companyRepository.create).mockResolvedValue(createdCompany);

    const result = await companyService.bulkImportCompanies([
      { name: "Acme Corp", websiteUrl: "https://acme.example" },
    ]);

    expect(result.summary).toEqual({ total: 1, created: 1, reused: 0, failed: 0 });
    expect(result.results).toHaveLength(1);
    expect(result.results[0]).toMatchObject({
      rowIndex: 0,
      status: "created",
      company: {
        id: "company_new",
        name: "Acme Corp",
        slug: "acme-corp",
      },
    });
    expect(companyRepository.create).toHaveBeenCalledWith({
      name: "Acme Corp",
      slug: "acme-corp",
      websiteUrl: "https://acme.example",
      careersUrl: null,
    });
  });

  it("reuses existing companies by slug without creating duplicates", async () => {
    vi.mocked(companyRepository.findBySlug).mockResolvedValue(createdCompany);

    const result = await companyService.bulkImportCompanies([{ name: "Acme Corp" }]);

    expect(result.summary).toEqual({ total: 1, created: 0, reused: 1, failed: 0 });
    expect(result.results[0]).toMatchObject({
      rowIndex: 0,
      status: "reused",
      message: 'Company already exists with slug "acme-corp"',
    });
    expect(companyRepository.create).not.toHaveBeenCalled();
  });

  it("continues processing rows after a validation failure", async () => {
    vi.mocked(companyRepository.findBySlug).mockResolvedValue(null);
    vi.mocked(companyRepository.create).mockResolvedValue(createdCompany);

    const result = await companyService.bulkImportCompanies([
      { name: "Bad Co", careersUrl: "not-a-url" },
      { name: "Acme Corp" },
    ]);

    expect(result.summary).toEqual({ total: 2, created: 1, reused: 0, failed: 1 });
    expect(result.results[0]).toMatchObject({
      rowIndex: 0,
      status: "failed",
      error: "Careers URL must be a valid http:// or https:// URL",
      input: { name: "Bad Co", careersUrl: "not-a-url" },
    });
    expect(result.results[1]).toMatchObject({
      rowIndex: 1,
      status: "created",
    });
  });

  it("reuses a company created earlier in the same batch", async () => {
    vi.mocked(companyRepository.findBySlug)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(createdCompany);
    vi.mocked(companyRepository.create).mockResolvedValue(createdCompany);

    const result = await companyService.bulkImportCompanies([
      { name: "Acme Corp" },
      { name: "Acme Corp" },
    ]);

    expect(result.summary).toEqual({ total: 2, created: 1, reused: 1, failed: 0 });
    expect(result.results[0]?.status).toBe("created");
    expect(result.results[1]?.status).toBe("reused");
    expect(companyRepository.create).toHaveBeenCalledTimes(1);
  });

  it("rejects rows with empty names without aborting other rows", async () => {
    vi.mocked(companyRepository.findBySlug).mockResolvedValue(null);
    vi.mocked(companyRepository.create).mockResolvedValue(createdCompany);

    const result = await companyService.bulkImportCompanies([
      { name: "   " },
      { name: "Acme Corp" },
    ]);

    expect(result.summary).toEqual({ total: 2, created: 1, reused: 0, failed: 1 });
    expect(result.results[0]).toMatchObject({
      rowIndex: 0,
      status: "failed",
      error: "Company name is required",
    });
  });
});
