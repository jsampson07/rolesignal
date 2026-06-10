export type ExtractJobSkillsInput = {
  title: string;
  description: string | null;
};

export type SkillMatchStrategy =
  | {
      kind: "case_insensitive";
      terms: string[];
    }
  | {
      kind: "case_sensitive";
      terms: string[];
    }
  | {
      kind: "regex";
      pattern: RegExp;
    };

export type SkillDefinition = {
  canonical: string;
  strategy: SkillMatchStrategy;
};
