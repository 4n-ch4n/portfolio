export interface Skill {
  name: string;
  /** Simple Icons slug. Omitted where the project has no brand mark. */
  icon?: string;
}

export interface SkillLayer {
  label: string;
  skills: Skill[];
}

/** In the order a request meets them. */
export const skillLayers: SkillLayer[] = [
  {
    label: "Interface",
    skills: [
      { name: "Angular", icon: "angular" },
      { name: "React", icon: "react" },
      { name: "Astro", icon: "astro" },
    ],
  },
  {
    label: "Edge & transport",
    skills: [
      { name: "Hono", icon: "hono" },
      { name: "Express", icon: "express" },
      { name: "NestJS", icon: "nestjs" },
      { name: "NATS", icon: "natsdotio" },
      { name: "BullMQ" },
      { name: "GraphQL", icon: "graphql" },
      { name: "WebSockets" },
    ],
  },
  {
    label: "Services & runtime",
    skills: [
      { name: "TypeScript", icon: "typescript" },
      { name: "Node.js", icon: "nodedotjs" },
      { name: "InversifyJS" },
    ],
  },
  {
    label: "Data",
    skills: [
      { name: "MongoDB", icon: "mongodb" },
      { name: "MySQL", icon: "mysql" },
      { name: "PostgreSQL", icon: "postgresql" },
      { name: "Valkey / Redis", icon: "redis" },
      { name: "SQLite", icon: "sqlite" },
      { name: "Prisma", icon: "prisma" },
    ],
  },
  {
    label: "Delivery",
    skills: [
      { name: "Docker", icon: "docker" },
      { name: "Kubernetes", icon: "kubernetes" },
      { name: "GitHub Actions", icon: "githubactions" },
    ],
  },
];

export const learning: Skill[] = [{ name: "Go", icon: "go" }];

export const languages = [
  { language: "Spanish", level: "native" },
  { language: "English", level: "B2" },
];
