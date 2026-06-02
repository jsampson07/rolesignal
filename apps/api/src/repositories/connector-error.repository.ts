import type { Prisma } from "@prisma/client";

import { prisma } from "../db/prisma.js";

export type CreateConnectorErrorInput = {
  ingestionRunId: string;
  code: string;
  message: string;
  retryable: boolean;
  rawContext?: Prisma.InputJsonValue;
};

export const connectorErrorRepository = {
  createConnectorError(input: CreateConnectorErrorInput) {
    return prisma.connectorError.create({
      data: {
        ingestionRunId: input.ingestionRunId,
        code: input.code,
        message: input.message,
        retryable: input.retryable,
        rawContext: input.rawContext,
      },
    });
  },
};
