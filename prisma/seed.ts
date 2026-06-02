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
  {
    name: "Atlas Cloud",
    slug: "atlas-cloud",
    websiteUrl: "https://atlas-cloud.example",
  },
  {
    name: "Meridian Fintech",
    slug: "meridian-fintech",
    websiteUrl: "https://meridian-fintech.example",
  },
  {
    name: "Vertex Security",
    slug: "vertex-security",
    websiteUrl: "https://vertex-security.example",
  },
  {
    name: "Northwind Robotics",
    slug: "northwind-robotics",
    websiteUrl: "https://northwind-robotics.example",
  },
] as const;

/** Real company for manual Greenhouse ingestion testing; no pre-seeded jobs. */
const ingestionDemoCompany = {
  name: "Stripe",
  slug: "stripe",
  websiteUrl: "https://stripe.com",
} as const;

const greenhouseDemoSource = {
  provider: "greenhouse" as const,
  externalId: "stripe",
  displayName: "Stripe Greenhouse board",
  enabled: true,
};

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
  // Additional entry-level and related software engineering roles
  {
    companySlug: "lumina-software",
    title: "Backend Engineer I",
    description:
      "Build reliable APIs and service boundaries for our subscription and billing platform.",
    location: "San Francisco, CA",
    jobSlug: "backend-engineer-i",
    roleFamily: "software_engineering",
    seniority: "entry",
    employmentType: "full_time",
  },
  {
    companySlug: "cedar-networks",
    title: "Platform Engineer I",
    description:
      "Operate internal developer platforms that help teams deploy safely across our edge network.",
    location: "Seattle, WA",
    jobSlug: "platform-engineer-i",
    roleFamily: "software_engineering",
    seniority: "entry",
    employmentType: "full_time",
  },
  {
    companySlug: "cedar-networks",
    title: "Infrastructure Engineer I",
    description:
      "Improve provisioning automation, capacity planning, and observability for core network services.",
    location: "Austin, TX",
    jobSlug: "infrastructure-engineer-i",
    roleFamily: "software_engineering",
    seniority: "entry",
    employmentType: "full_time",
  },
  {
    companySlug: "atlas-cloud",
    title: "Software Engineering Rotational Program",
    description:
      "Rotate across platform, product, and infrastructure teams during your first year as a new graduate hire.",
    location: "Remote US",
    jobSlug: "software-engineering-rotational-program",
    roleFamily: "software_engineering",
    seniority: "entry",
    employmentType: "full_time",
  },
  {
    companySlug: "harbor-analytics",
    title: "Data Engineer I",
    description:
      "Build ingestion pipelines and warehouse models that power customer-facing analytics products.",
    location: "Remote US",
    jobSlug: "data-engineer-i",
    roleFamily: "software_engineering",
    seniority: "entry",
    employmentType: "full_time",
  },
  {
    companySlug: "vertex-security",
    title: "Site Reliability Engineer I",
    description:
      "Improve uptime for detection pipelines, on-call tooling, and incident response automation.",
    location: "Denver, CO",
    jobSlug: "site-reliability-engineer-i",
    roleFamily: "software_engineering",
    seniority: "entry",
    employmentType: "full_time",
  },
  {
    companySlug: "northwind-robotics",
    title: "Full-Stack Software Engineer",
    description:
      "Ship operator dashboards and control software for autonomous warehouse robotics systems.",
    location: "Chicago, IL",
    jobSlug: "full-stack-software-engineer",
    roleFamily: "software_engineering",
    seniority: "mid",
    employmentType: "full_time",
  },
  {
    companySlug: "meridian-fintech",
    title: "Backend Software Engineer",
    description:
      "Design payment ledger services, reconciliation jobs, and low-latency transaction APIs.",
    location: "New York, NY",
    jobSlug: "backend-software-engineer",
    roleFamily: "software_engineering",
    seniority: "mid",
    employmentType: "full_time",
  },
  {
    companySlug: "atlas-cloud",
    title: "Frontend Software Engineer",
    description:
      "Build accessible admin and customer-facing UI for cloud resource management workflows.",
    location: "Portland, OR",
    jobSlug: "frontend-software-engineer",
    roleFamily: "software_engineering",
    seniority: "mid",
    employmentType: "full_time",
  },
  // Senior and senior-plus software engineering roles
  {
    companySlug: "cedar-networks",
    title: "Senior Backend Engineer",
    description:
      "Own critical routing services, mentor junior engineers, and drive reliability improvements.",
    location: "Seattle, WA",
    jobSlug: "senior-backend-engineer",
    roleFamily: "software_engineering",
    seniority: "senior",
    employmentType: "full_time",
  },
  {
    companySlug: "atlas-cloud",
    title: "Staff Software Engineer",
    description:
      "Set direction for multi-tenant control plane architecture and cross-team platform standards.",
    location: "Remote US",
    jobSlug: "staff-software-engineer",
    roleFamily: "software_engineering",
    seniority: "staff",
    employmentType: "full_time",
  },
  {
    companySlug: "vertex-security",
    title: "Principal Software Engineer",
    description:
      "Lead long-horizon architecture for threat detection systems and represent engineering in roadmap reviews.",
    location: "Denver, CO",
    jobSlug: "principal-software-engineer",
    roleFamily: "software_engineering",
    seniority: "principal",
    employmentType: "full_time",
  },
  {
    companySlug: "vertex-security",
    title: "Lead Platform Engineer",
    description:
      "Guide platform roadmap decisions, lead design reviews, and partner with senior ICs on execution.",
    location: "Remote US",
    jobSlug: "lead-platform-engineer",
    roleFamily: "software_engineering",
    seniority: "senior",
    employmentType: "full_time",
  },
  // Near-miss non-software-engineering roles
  {
    companySlug: "prism-health-tech",
    title: "Product Manager",
    description:
      "Define roadmap priorities for clinician workflow tools and partner with design and engineering.",
    location: "Boston, MA",
    jobSlug: "product-manager",
    roleFamily: "product",
    seniority: "mid",
    employmentType: "full_time",
  },
  {
    companySlug: "harbor-analytics",
    title: "Data Analyst",
    description:
      "Analyze customer usage trends, build dashboards, and support go-to-market reporting requests.",
    location: "New York, NY",
    jobSlug: "data-analyst",
    roleFamily: "data",
    seniority: "mid",
    employmentType: "full_time",
  },
  {
    companySlug: "meridian-fintech",
    title: "Business Analyst",
    description:
      "Translate regulatory and operations requirements into reporting specs for finance stakeholders.",
    location: "Remote US",
    jobSlug: "business-analyst",
    roleFamily: "data",
    seniority: "mid",
    employmentType: "full_time",
  },
  {
    companySlug: "northwind-robotics",
    title: "Customer Success Manager",
    description:
      "Own post-sale onboarding, adoption metrics, and renewal planning for enterprise robotics customers.",
    location: "Chicago, IL",
    jobSlug: "customer-success-manager",
    roleFamily: "product",
    seniority: "mid",
    employmentType: "full_time",
  },
  // Sales and solutions engineering roles
  {
    companySlug: "prism-health-tech",
    title: "Associate Sales Engineer",
    description:
      "Support technical evaluations for hospital systems evaluating our care coordination platform.",
    location: "Remote US",
    jobSlug: "associate-sales-engineer",
    roleFamily: "sales",
    seniority: "entry",
    employmentType: "full_time",
  },
  {
    companySlug: "meridian-fintech",
    title: "Solutions Engineer",
    description:
      "Guide prospects through integration design, sandbox deployments, and security review workshops.",
    location: "New York, NY",
    jobSlug: "solutions-engineer",
    roleFamily: "sales",
    seniority: "mid",
    employmentType: "full_time",
  },
  {
    companySlug: "northwind-robotics",
    title: "Technical Solutions Engineer",
    description:
      "Design proof-of-concept deployments and integration plans for warehouse automation customers.",
    location: "Remote US",
    jobSlug: "technical-solutions-engineer",
    roleFamily: "sales",
    seniority: "mid",
    employmentType: "full_time",
  },
  {
    companySlug: "vertex-security",
    title: "Customer Engineer",
    description:
      "Partner with security teams during evaluations, pilots, and production rollout planning.",
    location: "Denver, CO",
    jobSlug: "customer-engineer",
    roleFamily: "sales",
    seniority: "mid",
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

  const stripeCompany = await prisma.company.create({
    data: ingestionDemoCompany,
  });

  const stripeSource = await prisma.companySource.create({
    data: {
      companyId: stripeCompany.id,
      provider: greenhouseDemoSource.provider,
      externalId: greenhouseDemoSource.externalId,
      displayName: greenhouseDemoSource.displayName,
      enabled: greenhouseDemoSource.enabled,
    },
  });

  console.log(
    `Seeded ${companies.length} fictional companies and ${seedJobs.length} hand-authored jobs.`,
  );
  console.log(
    `Greenhouse demo source ready: slug=${ingestionDemoCompany.slug} companySourceId=${stripeSource.id}`,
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
