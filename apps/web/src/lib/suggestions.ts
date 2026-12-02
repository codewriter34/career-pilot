export const ROLE_SUGGESTIONS = [
  "Backend engineer",
  "Frontend engineer",
  "Full-stack engineer",
  "Software engineer",
  "Software developer",
  "Platform engineer",
  "DevOps engineer",
  "Site reliability engineer",
  "Mobile engineer",
  "iOS engineer",
  "Android engineer",
  "React Native engineer",
  "Data engineer",
  "Machine learning engineer",
  "AI engineer",
  "QA engineer",
  "Security engineer",
  "Cloud engineer",
  "API engineer",
  "NestJS engineer",
  "Node.js engineer",
  "TypeScript engineer",
  "Junior software engineer",
  "Senior software engineer",
  "Staff software engineer",
];

export const SKILL_SUGGESTIONS = [
  "TypeScript",
  "JavaScript",
  "Node.js",
  "NestJS",
  "Express",
  "Next.js",
  "React",
  "React Native",
  "Vue",
  "Angular",
  "PostgreSQL",
  "Prisma",
  "MongoDB",
  "Redis",
  "GraphQL",
  "Docker",
  "Kubernetes",
  "AWS",
  "GCP",
  "Azure",
  "Firebase",
  "Cloudinary",
  "Resend",
  "Git",
  "Linux",
  "Python",
  "Django",
  "FastAPI",
  "Java",
  "Spring",
  "Go",
  "Rust",
  "Swift",
  "Kotlin",
  "Flutter",
  "Tailwind",
  "HTML",
  "CSS",
  "SQL",
  "Kafka",
  "Elasticsearch",
  "Terraform",
  "Jest",
  "Playwright",
  "Cypress",
  "Socket.IO",
  "fintech",
];

export const SKIP_SUGGESTIONS = [
  "intern",
  "internship",
  "unpaid",
  "sales",
  "account manager",
  "recruiter",
  "staffing",
  "clearance",
  "security clearance",
  "citizen only",
  "US only",
  "UK only",
  "EU only",
  "on-site only",
  "onsite only",
  "PHP",
  "WordPress",
  "Shopify",
  "support",
  "customer support",
  "QA only",
  "manual QA",
];

export const PLACE_SUGGESTIONS = [
  "Remote",
  "Worldwide",
  "Anywhere",
  "United States",
  "United Kingdom",
  "Canada",
  "Germany",
  "France",
  "Netherlands",
  "Portugal",
  "Spain",
  "Nigeria",
  "Cameroon",
  "Ghana",
  "Kenya",
  "South Africa",
  "India",
  "European Union",
  "Buea",
  "Douala",
  "Yaounde",
  "Lagos",
  "London",
  "Berlin",
  "Amsterdam",
];

export function splitSuggestions(value: string) {
  return value
    .split(/[,;\n|]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function joinSuggestions(items: string[]) {
  return items.join(", ");
}

export function filterSuggestions(catalog: string[], selected: string[], query: string, limit = 8) {
  const taken = new Set(selected.map((item) => item.toLowerCase()));
  const needle = query.trim().toLowerCase();
  return catalog
    .filter((item) => !taken.has(item.toLowerCase()))
    .filter((item) => (needle ? item.toLowerCase().includes(needle) : true))
    .slice(0, limit);
}
