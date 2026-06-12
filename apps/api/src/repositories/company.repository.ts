import { prisma } from "../db/prisma.js";

export const companyRepository = {
  findAll() {
    return prisma.company.findMany({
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
};
