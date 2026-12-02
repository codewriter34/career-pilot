import { cn } from "@/lib/utils";
import {
  labelBand,
  labelEligibility,
  labelStatus,
} from "@/lib/format";
import type {
  ApplicationStatus,
  Eligibility,
  MatchBand,
} from "@/lib/types";

const eligibilityClass: Record<Eligibility, string> = {
  eligible: "bg-ai text-ai-foreground",
  ineligible: "bg-danger-soft text-destructive",
  uncertain: "bg-warning-soft text-warning-foreground",
};

const bandClass: Record<MatchBand, string> = {
  strong: "bg-pine",
  partial: "bg-gold",
  poor: "bg-brick",
};

const statusClass: Record<ApplicationStatus, string> = {
  preparing: "bg-info-soft text-info-foreground",
  pending_review: "bg-warning-soft text-warning-foreground",
  approved: "bg-ai text-ai-foreground",
  saved: "bg-secondary text-muted-foreground",
  submission_attempted: "bg-warning-soft text-warning-foreground",
  submitted: "bg-success-soft text-success-foreground",
  interview: "bg-info-soft text-info-foreground",
  rejected: "bg-danger-soft text-destructive",
  withdrawn: "bg-secondary text-muted-foreground",
};

export function EligibilityBadge({ value }: { value: Eligibility | null }) {
  if (!value) {
    return (
      <span className="inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
        Not checked
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
        eligibilityClass[value],
      )}
    >
      {labelEligibility(value)}
    </span>
  );
}

export function StatusBadge({ value }: { value: ApplicationStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
        statusClass[value],
      )}
    >
      {labelStatus(value)}
    </span>
  );
}

export function ScoreMeter({
  score,
  band,
}: {
  score: number | null;
  band: MatchBand | null;
}) {
  if (score === null || band === null) {
    return <p className="text-sm font-medium">Not scored</p>;
  }
  return (
    <div className="min-w-16">
      <div className="flex items-baseline gap-1">
        <span className="text-2xl leading-none font-medium tabular-nums">
          {score}
        </span>
        <span className="text-sm font-medium text-foreground">/100</span>
      </div>
      <div className="mt-2 h-1.5 w-full max-w-20 rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full", bandClass[band])}
          style={{ width: `${score}%` }}
        />
      </div>
      <p className="mt-1 text-sm font-medium">{labelBand(band)}</p>
    </div>
  );
}
