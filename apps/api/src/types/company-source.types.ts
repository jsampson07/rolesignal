export type CompanySourceResponse = {
  id: string;
  companyId: string;
  provider: string;
  externalId: string;
  displayName: string | null;
  enabled: boolean;
  lastSuccessfulRunAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};
