/** What a dot stands for. The hero uses the same colours. */
export type DiagramKind =
  /** code in the repo that runs all the time */
  | "service"
  /** code in the repo that runs on a schedule */
  | "job"
  /** a database, a bucket, or whoever is calling */
  | "outside";

export interface DiagramNode {
  id: string;
  label: string;
  kind: DiagramKind;
  x: number;
  y: number;
  /** Where the name goes, so that no line runs through it. */
  side?: "below" | "above" | "right";
  /** Moves the name sideways. */
  shift?: number;
}

export interface DiagramLine {
  from: string;
  to: string;
  /** Dashed: only taken when something fails. */
  onFailure?: boolean;
  /** Curves the line, so a way back can run next to the way there. */
  bend?: number;
  label?: { text: string; x: number; y: number; anchor?: "start" | "middle" };
}

export interface Diagram {
  /** Read out instead of the drawing. */
  description: string;
  /** The drawing is 340 wide. */
  height: number;
  nodes: DiagramNode[];
  lines: DiagramLine[];
  /** The hero already shows it, so phones skip it. */
  repeatsHero?: boolean;
}

/** Keyed by the project's id in projects.json. The AI section uses the first. */
export const diagrams: Record<string, Diagram> = {
  // A solid dot is the agent that writes, a hollow one the agent that checks.
  "ai-workflow": {
    description:
      "I write a spec, then come the tests, and then one agent writes the code. A second agent reviews it. The code goes back to the first agent if something is wrong, and gets merged if not.",
    height: 208,
    nodes: [
      {
        id: "spec",
        label: "my spec",
        kind: "outside",
        x: 40,
        y: 44,
        side: "above",
      },
      {
        id: "tests",
        label: "tests",
        kind: "outside",
        x: 132,
        y: 44,
        side: "above",
      },
      {
        id: "writer",
        label: "agent writes",
        kind: "service",
        x: 230,
        y: 44,
        side: "above",
      },
      {
        id: "reviewer",
        label: "second agent reviews",
        kind: "job",
        x: 230,
        y: 164,
      },
      { id: "merge", label: "merge", kind: "outside", x: 40, y: 164 },
    ],
    lines: [
      { from: "spec", to: "tests" },
      { from: "tests", to: "writer" },
      { from: "writer", to: "reviewer" },
      {
        from: "reviewer",
        to: "writer",
        onFailure: true,
        bend: 72,
        label: { text: "sent back", x: 274, y: 108, anchor: "start" },
      },
      { from: "reviewer", to: "merge" },
    ],
  },
  "subscription-orchestrator": {
    description:
      "A client calls three services. Identity keeps its data in MySQL, companies in MongoDB and billing in Postgres. Companies calls billing when a company is created. Two daily jobs, renewals and expirations, work on the billing database.",
    height: 272,
    nodes: [
      {
        id: "client",
        label: "client",
        kind: "outside",
        x: 34,
        y: 108,
        shift: -10,
      },
      {
        id: "identity",
        label: "identity",
        kind: "service",
        x: 142,
        y: 34,
        side: "above",
      },
      {
        id: "companies",
        label: "companies",
        kind: "service",
        x: 142,
        y: 108,
        side: "above",
      },
      { id: "billing", label: "billing", kind: "service", x: 142, y: 182 },
      {
        id: "mysql",
        label: "MySQL",
        kind: "outside",
        x: 256,
        y: 34,
        side: "right",
      },
      {
        id: "mongo",
        label: "MongoDB",
        kind: "outside",
        x: 256,
        y: 108,
        side: "right",
      },
      {
        id: "postgres",
        label: "Postgres",
        kind: "outside",
        x: 256,
        y: 182,
        side: "right",
      },
      { id: "renewals", label: "renewals", kind: "job", x: 208, y: 242 },
      { id: "expirations", label: "expirations", kind: "job", x: 298, y: 242 },
    ],
    lines: [
      { from: "client", to: "identity" },
      { from: "client", to: "companies" },
      { from: "client", to: "billing" },
      { from: "identity", to: "mysql" },
      { from: "companies", to: "mongo" },
      { from: "billing", to: "postgres" },
      {
        from: "companies",
        to: "billing",
        label: { text: "new company", x: 151, y: 148, anchor: "start" },
      },
      { from: "renewals", to: "postgres" },
      { from: "expirations", to: "postgres" },
    ],
  },

  "document-processing": {
    description:
      "The browser sends a file to the API. The API stores it in S3 and leaves a message on SQS. A worker takes the message, reads the file from S3 and saves the rows to Postgres. After three failed tries the message goes to a dead-letter queue.",
    height: 246,
    nodes: [
      { id: "browser", label: "browser", kind: "outside", x: 36, y: 38 },
      {
        id: "api",
        label: "API",
        kind: "service",
        x: 152,
        y: 38,
        side: "above",
      },
      {
        id: "queue",
        label: "SQS",
        kind: "outside",
        x: 152,
        y: 124,
        side: "right",
      },
      { id: "dead", label: "dead letters", kind: "outside", x: 44, y: 124 },
      {
        id: "s3",
        label: "S3",
        kind: "outside",
        x: 276,
        y: 124,
        side: "right",
      },
      { id: "worker", label: "worker", kind: "service", x: 152, y: 210 },
      { id: "postgres", label: "Postgres", kind: "outside", x: 276, y: 210 },
    ],
    lines: [
      { from: "browser", to: "api" },
      { from: "api", to: "queue" },
      {
        from: "api",
        to: "s3",
        label: { text: "file", x: 226, y: 74, anchor: "start" },
      },
      { from: "queue", to: "worker" },
      {
        from: "queue",
        to: "dead",
        onFailure: true,
        label: { text: "3 tries", x: 98, y: 114 },
      },
      { from: "s3", to: "worker" },
      { from: "worker", to: "postgres" },
    ],
  },

  "distributed-microservices-system": {
    description:
      "A client calls the API gateway, which talks over NATS to four services: auth on MongoDB, products on SQLite, orders on Postgres, and payments on Stripe.",
    height: 264,
    repeatsHero: true,
    nodes: [
      { id: "client", label: "client", kind: "outside", x: 24, y: 132 },
      { id: "gateway", label: "gateway", kind: "service", x: 90, y: 132 },
      {
        id: "nats",
        label: "NATS",
        kind: "outside",
        x: 156,
        y: 132,
        shift: -8,
      },
      {
        id: "auth",
        label: "auth",
        kind: "service",
        x: 230,
        y: 34,
        side: "above",
      },
      {
        id: "products",
        label: "products",
        kind: "service",
        x: 230,
        y: 100,
      },
      { id: "orders", label: "orders", kind: "service", x: 230, y: 164 },
      { id: "payments", label: "payments", kind: "service", x: 230, y: 230 },
      {
        id: "MongoDB",
        label: "MongoDB",
        kind: "outside",
        x: 310,
        y: 34,
        side: "above",
      },
      {
        id: "SQLite",
        label: "SQLite",
        kind: "outside",
        x: 310,
        y: 100,
      },
      { id: "Postgres", label: "Postgres", kind: "outside", x: 310, y: 164 },
      { id: "Stripe", label: "Stripe", kind: "outside", x: 310, y: 230 },
    ],
    lines: [
      { from: "client", to: "gateway" },
      { from: "gateway", to: "nats" },
      { from: "nats", to: "auth" },
      { from: "nats", to: "products" },
      { from: "nats", to: "orders" },
      { from: "nats", to: "payments" },
      { from: "auth", to: "MongoDB" },
      { from: "products", to: "SQLite" },
      { from: "orders", to: "Postgres" },
      { from: "payments", to: "Stripe" },
    ],
  },
};
