import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const companies = [
  {
    name: "Lumina Software",
    slug: "lumina-software",
    websiteUrl: "https://lumina-software.example",
  },
  {
    name: "Harbor Analytics",
    slug: "harbor-analytics",
    websiteUrl: "https://harbor-analytics.example",
  },
  {
    name: "Cedar Networks",
    slug: "cedar-networks",
    websiteUrl: "https://cedar-networks.example",
  },
  {
    name: "Prism Health Tech",
    slug: "prism-health-tech",
    websiteUrl: "https://prism-health-tech.example",
  },
] as const;

type CompanySlug = (typeof companies)[number]["slug"];

type SeedJob = {
  companySlug: CompanySlug;
  title: string;
  description: string;
  location: string;
  jobSlug: string;
  roleFamily: string;
  seniority: string;
  employmentType: string;
  status?: string;
};

const seedJobs: SeedJob[] = [
  // Good matches for "entry level software engineer"
  {
    companySlug: "lumina-software",
    title: "New Grad Software Engineer",
    description:
      "Join our platform team as a new graduate. You will ship features with mentorship from senior engineers.",
    location: "San Francisco, CA",
    jobSlug: "new-grad-software-engineer",
    roleFamily: "software_engineering",
    seniority: "entry",
    employmentType: "full_time",
  },
  {
    companySlug: "harbor-analytics",
    title: "Software Engineer I",
    description:
      "Build data pipelines and customer-facing analytics tools on a collaborative engineering team.",
    location: "Remote US",
    jobSlug: "software-engineer-i",
    roleFamily: "software_engineering",
    seniority: "entry",
    employmentType: "full_time",
  },
  {
    companySlug: "cedar-networks",
    title: "University Graduate Software Engineer",
    description:
      "Recent grads work on distributed systems primitives and observability for our network platform.",
    location: "Seattle, WA",
    jobSlug: "university-graduate-software-engineer",
    roleFamily: "software_engineering",
    seniority: "entry",
    employmentType: "full_time",
  },
  {
    companySlug: "prism-health-tech",
    title: "Early Career Software Engineer",
    description:
      "Contribute to HIPAA-aware services that power patient scheduling and care coordination workflows.",
    location: "Boston, MA",
    jobSlug: "early-career-software-engineer",
    roleFamily: "software_engineering",
    seniority: "entry",
    employmentType: "full_time",
  },
  {
    companySlug: "lumina-software",
    title: "Associate Software Engineer",
    description:
      "Pair with product engineers to deliver incremental improvements across billing and subscriptions.",
    location: "Remote US",
    jobSlug: "associate-software-engineer",
    roleFamily: "software_engineering",
    seniority: "entry",
    employmentType: "full_time",
  },
  {
    companySlug: "harbor-analytics",
    title: "Junior Backend Engineer",
    description:
      "Implement APIs and background jobs that move large datasets reliably through our warehouse.",
    location: "New York, NY",
    jobSlug: "junior-backend-engineer",
    roleFamily: "software_engineering",
    seniority: "entry",
    employmentType: "full_time",
  },
  {
    companySlug: "cedar-networks",
    title: "SWE, Campus",
    description:
      "Campus hire role focused on routing control plane features and safe rollout automation.",
    location: "Austin, TX",
    jobSlug: "swe-campus",
    roleFamily: "software_engineering",
    seniority: "entry",
    employmentType: "internship",
  },
  {
    companySlug: "prism-health-tech",
    title: "Software Engineer - New Grad",
    description:
      "New graduates build clinician tooling with strong code review and on-call shadowing support.",
    location: "Remote US",
    jobSlug: "software-engineer-new-grad",
    roleFamily: "software_engineering",
    seniority: "entry",
    employmentType: "full_time",
  },
  // Bad matches for "entry level software engineer"
  {
    companySlug: "lumina-software",
    title: "Senior Software Engineer",
    description:
      "Lead complex initiatives across our core product surface and mentor other engineers.",
    location: "San Francisco, CA",
    jobSlug: "senior-software-engineer",
    roleFamily: "software_engineering",
    seniority: "senior",
    employmentType: "full_time",
  },
  {
    companySlug: "harbor-analytics",
    title: "Staff Engineer",
    description:
      "Set technical direction for analytics infrastructure and partner with directors on roadmap planning.",
    location: "Remote US",
    jobSlug: "staff-engineer",
    roleFamily: "software_engineering",
    seniority: "staff",
    employmentType: "full_time",
  },
  {
    companySlug: "cedar-networks",
    title: "Principal Engineer",
    description:
      "Drive multi-year architecture for our edge network and represent engineering in executive reviews.",
    location: "Seattle, WA",
    jobSlug: "principal-engineer",
    roleFamily: "software_engineering",
    seniority: "principal",
    employmentType: "full_time",
  },
  {
    companySlug: "prism-health-tech",
    title: "Engineering Manager",
    description:
      "Manage a team of eight engineers delivering regulated healthcare platform capabilities.",
    location: "Boston, MA",
    jobSlug: "engineering-manager",
    roleFamily: "engineering_management",
    seniority: "manager",
    employmentType: "full_time",
  },
  {
    companySlug: "lumina-software",
    title: "Sales Engineer",
    description:
      "Partner with account executives on technical discovery, demos, and proof-of-concept builds.",
    location: "Remote US",
    jobSlug: "sales-engineer",
    roleFamily: "sales",
    seniority: "mid",
    employmentType: "full_time",
  },
  {
    companySlug: "harbor-analytics",
    title: "Director of Engineering",
    description:
      "Own engineering execution for three product squads and report to the VP of Engineering.",
    location: "New York, NY",
    jobSlug: "director-of-engineering",
    roleFamily: "engineering_management",
    seniority: "director",
    employmentType: "full_time",
  },
];

function jobUrl(companySlug: string, jobSlug: string): string {
  return `https://${companySlug}.example/careers/${jobSlug}`;
}

async function main(): Promise<void> {
  const now = new Date();

  await prisma.job.deleteMany();
  await prisma.company.deleteMany();

  const companyBySlug = new Map<CompanySlug, string>();

  for (const company of companies) {
    const created = await prisma.company.create({
      data: company,
    });
    companyBySlug.set(company.slug, created.id);
  }

  for (const job of seedJobs) {
    const companyId = companyBySlug.get(job.companySlug);
    if (!companyId) {
      throw new Error(`Missing company for slug: ${job.companySlug}`);
    }

    await prisma.job.create({
      data: {
        companyId,
        title: job.title,
        description: job.description,
        location: job.location,
        jobUrl: jobUrl(job.companySlug, job.jobSlug),
        roleFamily: job.roleFamily,
        seniority: job.seniority,
        employmentType: job.employmentType,
        status: job.status ?? "open",
        firstSeenAt: now,
        lastSeenAt: now,
      },
    });
  }

  console.log(
    `Seeded ${companies.length} companies and ${seedJobs.length} jobs.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
