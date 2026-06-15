import { prisma } from "../db/prisma.js";
import { JOB_STATUS_OPEN } from "../types/job-status.js";

export const companyRepository = {
  findAll() {
    return prisma.company.findMany({
      orderBy: { name: "asc" },
    });
  },

  findSearchable() {
    return prisma.company.findMany({
      where: {
        jobs: {
          some: {
            status: JOB_STATUS_OPEN,
          },
        },
      },
      orderBy: { name: "asc" },
    });
  },

  findById(id: string) {
    return prisma.company.findUnique({
      where: { id },
    });
  },

  findBySlug(slug: string) {
    return prisma.company.findUnique({
      where: { slug },
    });
  },

  findAllWithCareersUrl() {
    return prisma.company.findMany({
      where: {
        careersUrl: { not: null },
      },
      orderBy: { name: "asc" },
    });
  },

  findByIds(ids: string[]) {
    if (ids.length === 0) {
      return Promise.resolve([]);
    }

    return prisma.company.findMany({
      where: {
        id: { in: ids },
      },
      orderBy: { name: "asc" },
    });
  },

  create(data: {
    name: string;
    slug: string;
    websiteUrl?: string | null;
    careersUrl?: string | null;
  }) {
    return prisma.company.create({
      data: {
        name: data.name,
        slug: data.slug,
        websiteUrl: data.websiteUrl ?? null,
        careersUrl: data.careersUrl ?? null,
      },
    });
  },

  update(
    id: string,
    data: {
      name: string;
      websiteUrl: string | null;
      careersUrl: string | null;
    },
  ) {
    return prisma.company.update({
      where: { id },
      data: {
        name: data.name,
        websiteUrl: data.websiteUrl,
        careersUrl: data.careersUrl,
      },
    });
  },
};
