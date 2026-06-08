export type AshbySecondaryLocation = {
  location?: string | null;
};

export type AshbyJob = {
  id: string;
  title: string;
  location?: string | null;
  secondaryLocations?: AshbySecondaryLocation[] | null;
  department?: string | null;
  team?: string | null;
  isListed?: boolean | null;
  isRemote?: boolean | null;
  workplaceType?: string | null;
  descriptionHtml?: string | null;
  descriptionPlain?: string | null;
  publishedAt?: string | null;
  employmentType?: string | null;
  jobUrl?: string | null;
  applyUrl?: string | null;
};

export type AshbyJobBoardResponse = {
  apiVersion?: string | null;
  jobs: AshbyJob[];
};
