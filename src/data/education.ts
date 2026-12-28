export interface EducationEntry {
  institution: string;
  program: string;
  startDate: string;
  endDate: string;
  location: string;
}

export interface Certificate {
  issuer: string;
  name: string;
  date: string;
  /** Public page that confirms it. */
  url?: string;
}

export const education: EducationEntry[] = [
  {
    institution: "EAN University",
    program: "Systems Engineering",
    startDate: "Jul 2026",
    endDate: "Present",
    location: "Medellín, Colombia",
  },
  {
    institution: "SENA",
    program: "Associate Degree, Software Analysis and Development",
    startDate: "Jan 2024",
    endDate: "May 2026",
    location: "Medellín, Colombia",
  },
];

/** Course certificates and skill badges, newest first. */
export const certificates: Certificate[] = [
  {
    issuer: "Google Cloud",
    name: "Use Agent Skills with Multi-Agent Systems (challenge lab, 100%)",
    date: "Dec 2026",
  },
  {
    issuer: "Anthropic",
    name: "Claude Code in Action",
    date: "Aug 2026",
    url: "https://verify.skilljar.com/c/53irx9skkbrr",
  },
  {
    issuer: "Google Cloud",
    name: "Manage Kubernetes in Google Cloud (intermediate skill badge)",
    date: "Nov 2025",
    url: "https://www.credly.com/badges/c61a9b9a-b1e4-4e98-a5db-61da9f9004c9",
  },
];
