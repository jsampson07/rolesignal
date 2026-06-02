export type GreenhouseJobLocation = {
  name?: string | null;
};

export type GreenhouseJobMetadata = {
  id: number;
  name: string;
  value: string | null;
  value_type: string;
};

export type GreenhouseJob = {
  id: number;
  title: string;
  updated_at?: string | null;
  absolute_url?: string | null;
  location?: GreenhouseJobLocation | null;
  content?: string | null;
  metadata?: GreenhouseJobMetadata[] | null;
};

export type GreenhouseJobsListResponse = {
  jobs: GreenhouseJob[];
};
