import type { Prisma } from "@prisma/client";

import { prisma } from "../db/prisma.js";

export type CreateRawJobPostInput = {
  companySourceId: string;
  ingestionRunId: string;
  externalJobId: string;
  provider: string;
  payload: Prisma.InputJsonValue;
  fetchedAt: Date;
};

export const rawJobPostRepository = {
  createRawJobPosts(posts: CreateRawJobPostInput[]) {
    if (posts.length === 0) {
      return Promise.resolve({ count: 0 });
    }

    return prisma.rawJobPost.createMany({
      data: posts,
    });
  },
};
