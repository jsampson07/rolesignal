export type LeverPostingCategories = {
  location?: string | null;
  commitment?: string | null;
  team?: string | null;
  department?: string | null;
  allLocations?: string[] | null;
};

export type LeverPostingList = {
  text?: string | null;
  content?: string | null;
};

export type LeverPosting = {
  id: string;
  text: string;
  categories?: LeverPostingCategories | null;
  description?: string | null;
  descriptionPlain?: string | null;
  lists?: LeverPostingList[] | null;
  hostedUrl?: string | null;
  applyUrl?: string | null;
};

export type LeverPostingsListResponse = LeverPosting[];
