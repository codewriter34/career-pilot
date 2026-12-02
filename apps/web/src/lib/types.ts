export type MatchBand = "strong" | "partial" | "poor";

export type Eligibility = "eligible" | "ineligible" | "uncertain";

export type Recommendation = "apply" | "review" | "skip";

export type Workplace = "remote" | "hybrid" | "onsite";

export type ApplicationStatus =
  | "preparing"
  | "pending_review"
  | "approved"
  | "saved"
  | "submission_attempted"
  | "submitted"
  | "interview"
  | "rejected"
  | "withdrawn";

export type Experience = {
  id: string;
  title: string;
  company: string;
  dates: string;
  summary: string;
};

export type Education = {
  id: string;
  credential: string;
  school: string;
  year: string;
};

export type Project = {
  id: string;
  name: string;
  summary: string;
};

export type ProfileImport = {
  profile: Candidate;
  filled: string[];
  missing: { field: string; prompt: string }[];
  readable: boolean;
  document?: CvDocument;
};

export type Candidate = {
  name: string;
  email: string;
  phone: string;
  location: string;
  headline: string;
  summary: string;
  workAuthorization: string;
  locationConstraints: string;
  skills: string[];
  experience: Experience[];
  education: Education[];
  projects: Project[];
};

export type SearchProfile = {
  id: string;
  name: string;
  titles: string;
  keywords: string;
  locations: string;
  workplace: string;
  employmentType: string;
  seniority: string;
  salary: string;
  sponsorship: string;
  excluded: string;
  enabled: boolean;
};

export type Job = {
  id: string;
  company: string;
  title: string;
  location: string;
  workplace: Workplace;
  source: string;
  discoveredAt: string;
  url: string;
  score: number | null;
  band: MatchBand | null;
  eligibility: Eligibility | null;
  summary: string;
  matchedSkills: string[];
  missingSkills: string[];
  locationNote: string;
  remoteNote: string;
  authorizationNote: string;
  recommendation: Recommendation | null;
  recommendationReason: string;
  description: string;
};

export type ApplicationAnswer = {
  id: string;
  question: string;
  answer: string;
  needsReview?: boolean;
};

export type SubmissionOutcome = "attempted" | "failed" | "confirmed";

export type SubmissionRecord = {
  id: string;
  outcome: SubmissionOutcome;
  note: string;
  evidence: string;
  at: string;
};

export type ApplicationEvent = {
  id: string;
  kind: string;
  detail: string;
  at: string;
};

export type Application = {
  id: string;
  jobId: string;
  status: ApplicationStatus;
  cv: string;
  coverLetter: string;
  answers: ApplicationAnswer[];
  missingInformation: string[];
  history: ApplicationEvent[];
  submissions: SubmissionRecord[];
  followUp?: {
    id: string;
    applicationId: string;
    title: string;
    due: string;
    note: string;
  } | null;
  job?: Job | null;
};

export type ApplicationListItem = {
  id: string;
  jobId: string;
  status: ApplicationStatus;
  company: string;
  title: string;
  updatedAt: string;
};

export type CvDocument = {
  id: string;
  name: string;
  kind: "master" | "generated" | "upload";
  format: string;
  updatedAt: string;
  note: string;
};

export type FollowUp = {
  id: string;
  applicationId: string;
  title: string;
  due: string;
  note: string;
  company: string;
  role: string;
  completedAt?: string | null;
};

export type ActivityItem = {
  id: string;
  at: string;
  title: string;
  detail: string;
  outcome: "completed" | "waiting" | "attention";
};

export type JobSourceSetting = {
  id: string;
  name: string;
  detail: string;
  enabled: boolean;
};
