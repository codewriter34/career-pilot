import type {
  ApplicationStatus,
  Eligibility,
  MatchBand,
  Recommendation,
  Workplace,
} from "@/lib/types";

export function formatDate(iso: string) {
  const value = iso.includes("T") ? iso : `${iso}T00:00:00`;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function formatWhen(iso: string) {
  const value = iso.includes("T") ? iso : `${iso}T00:00:00`;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

const previewToday = new Date("2026-11-16T00:00:00");

export function dueLabel(iso: string, today = previewToday) {
  const due = new Date(`${iso}T00:00:00`);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const day = 24 * 60 * 60 * 1000;
  const diff = Math.round((due.getTime() - start.getTime()) / day);
  if (diff === 0) return "Due today";
  if (diff === 1) return "Due tomorrow";
  if (diff > 1) return `Due in ${diff} days`;
  if (diff === -1) return "Due yesterday";
  return `${Math.abs(diff)} days overdue`;
}

export function isDue(iso: string) {
  const due = new Date(`${iso}T00:00:00`);
  return due.getTime() <= previewToday.getTime();
}

const workplaceLabels: Record<Workplace, string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  onsite: "On-site",
};

const eligibilityLabels: Record<Eligibility, string> = {
  eligible: "Eligible",
  ineligible: "Ineligible",
  uncertain: "Eligibility uncertain",
};

const bandLabels: Record<MatchBand, string> = {
  strong: "Strong match",
  partial: "Partial match",
  poor: "Poor match",
};

const recommendationLabels: Record<Recommendation, string> = {
  apply: "Recommend applying",
  review: "Review before applying",
  skip: "Recommend skipping",
};

const statusLabels: Record<ApplicationStatus, string> = {
  preparing: "Preparing",
  pending_review: "Pending review",
  approved: "Approved",
  saved: "Saved for later",
  submission_attempted: "Submission attempted",
  submitted: "Submitted",
  interview: "Interview",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

export function labelWorkplace(value: Workplace) {
  return workplaceLabels[value];
}

export function labelEligibility(value: Eligibility) {
  return eligibilityLabels[value];
}

export function labelBand(value: MatchBand) {
  return bandLabels[value];
}

export function labelRecommendation(value: Recommendation) {
  return recommendationLabels[value];
}

export function labelStatus(value: ApplicationStatus) {
  return statusLabels[value];
}
