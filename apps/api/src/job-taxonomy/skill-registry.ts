import type { SkillDefinition } from "./skill.types.js";

function ci(...terms: string[]) {
  return { kind: "case_insensitive" as const, terms };
}

function cs(...terms: string[]) {
  return { kind: "case_sensitive" as const, terms };
}

function rx(pattern: RegExp) {
  return { kind: "regex" as const, pattern };
}

/** Curated high-signal SWE skills. Prefer precision over recall. */
export const SKILL_DEFINITIONS: SkillDefinition[] = [
  // Languages — longer / more specific patterns first via sort at extraction time
  { canonical: "JavaScript", strategy: ci("javascript") },
  { canonical: "TypeScript", strategy: ci("typescript") },
  {
    canonical: "Java",
    strategy: rx(/\bJava\b(?!Script)/i),
  },
  { canonical: "Python", strategy: ci("python") },
  { canonical: "Go", strategy: cs("Go") },
  { canonical: "Golang", strategy: ci("golang", "go lang") },
  { canonical: "Rust", strategy: ci("rust") },
  { canonical: "Ruby", strategy: ci("ruby") },
  { canonical: "PHP", strategy: ci("php") },
  { canonical: "Swift", strategy: ci("swift") },
  { canonical: "Kotlin", strategy: ci("kotlin") },
  { canonical: "Scala", strategy: ci("scala") },
  { canonical: "C++", strategy: rx(/(?<![A-Za-z0-9])C\+\+/i) },
  {
    canonical: "C",
    strategy: rx(
      /(?<![A-Za-z0-9])C\s*\/\s*(?=C\+\+)|(?<=[/])\s*C\b(?![+#])|(?<!,\s*[A-D]\s*,\s*)\bC\b(?![+#])/i,
    ),
  },
  { canonical: "C#", strategy: rx(/(?<![A-Za-z0-9])C#(?![A-Za-z0-9#])|(?<![A-Za-z0-9])C\s*sharp\b/i) },
  { canonical: "SQL", strategy: ci("sql") },
  {
    canonical: "R",
    strategy: rx(
      /\bR\s+programming\b|\bRStudio\b|\b(?:Python|SQL|Scala),?\s+R\b|\bR,?\s+(?:Python|SQL|Scala)\b|\b(?:experience|proficiency|knowledge)\s+(?:in|with)\s+R\b/i,
    ),
  },

  // Frameworks & libraries
  { canonical: "React", strategy: ci("react.js", "reactjs", "react") },
  { canonical: "Angular", strategy: ci("angular") },
  { canonical: "Vue.js", strategy: ci("vue.js", "vuejs", "vue") },
  { canonical: "Node.js", strategy: ci("node.js", "nodejs") },
  { canonical: "Express", strategy: ci("express.js") },
  { canonical: "Next.js", strategy: ci("next.js", "nextjs") },
  { canonical: "Django", strategy: ci("django") },
  { canonical: "Flask", strategy: ci("flask") },
  { canonical: "Spring Boot", strategy: ci("spring boot", "spring framework") },
  { canonical: ".NET", strategy: ci(".net", "dotnet", "dot net") },
  { canonical: "GraphQL", strategy: ci("graphql") },
  { canonical: "FastAPI", strategy: ci("fastapi", "fast api") },

  // Databases & data stores
  { canonical: "PostgreSQL", strategy: ci("postgresql", "postgres") },
  { canonical: "MySQL", strategy: ci("mysql") },
  { canonical: "MongoDB", strategy: ci("mongodb") },
  { canonical: "Redis", strategy: ci("redis") },
  { canonical: "Elasticsearch", strategy: ci("elasticsearch", "elastic search") },
  { canonical: "DynamoDB", strategy: ci("dynamodb", "dynamo db") },
  { canonical: "SQLite", strategy: ci("sqlite") },
  { canonical: "Snowflake", strategy: ci("snowflake") },
  { canonical: "BigQuery", strategy: ci("bigquery", "big query") },

  // Cloud & infrastructure
  { canonical: "AWS", strategy: ci("aws", "amazon web services") },
  { canonical: "GCP", strategy: ci("gcp", "google cloud platform", "google cloud") },
  { canonical: "Azure", strategy: ci("azure", "microsoft azure") },
  { canonical: "Docker", strategy: ci("docker") },
  { canonical: "Kubernetes", strategy: ci("kubernetes", "k8s") },
  { canonical: "Terraform", strategy: ci("terraform") },
  { canonical: "Linux", strategy: ci("linux") },
  { canonical: "Kafka", strategy: ci("kafka", "apache kafka") },
  { canonical: "RabbitMQ", strategy: ci("rabbitmq", "rabbit mq") },
  { canonical: "Apache Spark", strategy: ci("apache spark", "pyspark") },
  { canonical: "Airflow", strategy: ci("airflow", "apache airflow") },

  // Tools & protocols
  { canonical: "Git", strategy: ci("git") },
  { canonical: "GitHub", strategy: ci("github") },
  { canonical: "GitLab", strategy: ci("gitlab") },
  { canonical: "REST", strategy: ci("rest api", "restful api", "restful") },
  { canonical: "gRPC", strategy: ci("grpc", "g rpc") },
  { canonical: "CI/CD", strategy: ci("ci/cd", "ci cd", "continuous integration", "continuous delivery") },
  { canonical: "Datadog", strategy: ci("datadog") },
  { canonical: "Jenkins", strategy: ci("jenkins") },
  { canonical: "Prometheus", strategy: ci("prometheus") },
  { canonical: "Grafana", strategy: ci("grafana") },
];
