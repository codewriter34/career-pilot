"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EligibilityBadge, ScoreMeter, StatusBadge } from "@/components/match";
import { usePreview } from "@/components/preview-provider";
import { PageHeader, Panel } from "@/components/ui-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api";
import { formatWhen } from "@/lib/format";
import type { Application, ApplicationStatus } from "@/lib/types";

const editableStatuses: ApplicationStatus[] = [
  "preparing",
  "pending_review",
  "saved",
  "approved",
  "submission_attempted",
];

const outcomeLabel = {
  attempted: "Attempt recorded",
  failed: "Attempt failed",
  confirmed: "Submission confirmed",
};

export function ReviewView({ id }: { id: string }) {
  const { paused } = usePreview();
  const [application, setApplication] = useState<Application | null>(null);
  const [missing, setMissing] = useState(false);
  const [cv, setCv] = useState("");
  const [letter, setLetter] = useState("");
  const [answers, setAnswers] = useState<Application["answers"]>([]);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [acknowledge, setAcknowledge] = useState(false);
  const [note, setNote] = useState("");
  const [evidence, setEvidence] = useState("");

  function applyLoaded(loaded: Application) {
    setApplication(loaded);
    setCv(loaded.cv);
    setLetter(loaded.coverLetter);
    setAnswers(loaded.answers);
  }

  useEffect(() => {
    let cancelled = false;
    api
      .application(id)
      .then((loaded) => {
        if (!cancelled) applyLoaded(loaded);
      })
      .catch((error: Error) => {
        if (cancelled) return;
        if (/not found/i.test(error.message)) setMissing(true);
        else setNotice(error.message);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function run(action: () => Promise<Application>, success: string) {
    setSaving(true);
    setNotice("");
    try {
      applyLoaded(await action());
      setNotice(success);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update the package.");
    } finally {
      setSaving(false);
    }
  }

  if (missing) {
    return (
      <PageHeader
        eyebrow="Applications"
        title="Package not found"
        description="This draft is not saved for your account."
      />
    );
  }
  const job = application?.job;
  if (!application || !job) {
    return <p className="text-base">{notice || "Loading package…"}</p>;
  }

  const editable = editableStatuses.includes(application.status);
  const latest = application.submissions.at(-1);
  const drafting =
    application.status === "preparing" ||
    application.status === "pending_review" ||
    application.status === "saved";
  const handingOff =
    application.status === "approved" || application.status === "submission_attempted";

  return (
    <>
      <PageHeader
        eyebrow={job.company}
        title={job.title}
        description="This prepares the CV and cover letter. You apply on the company site yourself. CareerPilot does not email anyone."
        action={
          <Link href={`/discover/${job.id}`} className="text-sm font-medium text-primary">
            Job details
          </Link>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <StatusBadge value={application.status} />
        <EligibilityBadge value={job.eligibility} />
        <ScoreMeter score={job.score} band={job.band} />
      </div>
      {paused ? (
        <p className="mb-4 rounded-xl bg-secondary px-4 py-3 text-sm leading-6">
          The agent is paused. You can still review this package and record what you did.
        </p>
      ) : null}
      {job.eligibility !== "eligible" ? (
        <p className="mb-4 rounded-xl border border-destructive/20 bg-white px-4 py-3 text-sm leading-6 text-destructive">
          {job.authorizationNote || job.recommendationReason} The score stays visible and does not override this.
        </p>
      ) : null}
      {application.missingInformation.length > 0 ? (
        <Panel className="mb-4">
          <h2 className="text-xl font-medium">Still unresolved</h2>
          <ul className="mt-2 grid gap-1 text-sm leading-6">
            {application.missingInformation.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Panel>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel>
          <Tabs defaultValue="letter">
            <TabsList>
              <TabsTrigger value="letter">Cover letter</TabsTrigger>
              <TabsTrigger value="cv">Tailored CV</TabsTrigger>
              <TabsTrigger value="answers">Answers</TabsTrigger>
            </TabsList>
            <TabsContent value="letter" className="mt-4">
              <Textarea
                aria-label="Cover letter"
                className="min-h-72 bg-background"
                value={letter}
                disabled={!editable}
                onChange={(event) => setLetter(event.target.value)}
              />
            </TabsContent>
            <TabsContent value="cv" className="mt-4">
              <Textarea
                aria-label="Tailored CV"
                className="min-h-72 bg-background font-mono text-xs"
                value={cv}
                disabled={!editable}
                onChange={(event) => setCv(event.target.value)}
              />
            </TabsContent>
            <TabsContent value="answers" className="mt-4 grid gap-4">
              {answers.map((answer, index) => (
                <label key={answer.id} className="grid gap-1.5 text-sm">
                  <span className="font-medium">{answer.question}</span>
                  {answer.needsReview ? (
                    <span className="text-xs font-medium text-warning-foreground">Needs your confirmation</span>
                  ) : null}
                  <Textarea
                    className="min-h-24 bg-background"
                    value={answer.answer}
                    disabled={!editable}
                    onChange={(event) => {
                      const next = answers.slice();
                      next[index] = { ...answer, answer: event.target.value };
                      setAnswers(next);
                    }}
                  />
                </label>
              ))}
            </TabsContent>
          </Tabs>
        </Panel>
        <aside className="grid h-fit gap-4">
          <Panel className="grid gap-3">
            <h2 className="text-xl font-medium">Your decision</h2>
            <p className="text-sm leading-6 text-muted-foreground">
              The CV uses the SEEK layout: your name on a blue bar, skills and education on the left, and summary and career history on the right. Download it, open the posting, and apply there with your own email. Nothing on this page is sent.
            </p>
            <div className="grid gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-10"
                onClick={() => void api.downloadDraft(id, "cv").catch((error: Error) => setNotice(error.message))}
              >
                Download CV
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-10"
                onClick={() =>
                  void api.downloadDraft(id, "letter").catch((error: Error) => setNotice(error.message))
                }
              >
                Download cover letter
              </Button>
              <a
                href={job.url}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-medium text-primary"
              >
                Open the posting
              </a>
            </div>
            {notice ? (
              <p role="status" className="text-sm leading-6 text-primary">
                {notice}
              </p>
            ) : null}
            {editable ? (
              <Button
                className="h-10"
                variant="secondary"
                disabled={saving}
                onClick={() =>
                  void run(
                    () => api.saveApplication(id, { cv, coverLetter: letter, answers }),
                    "Draft saved. Nothing was submitted.",
                  )
                }
              >
                Save draft
              </Button>
            ) : (
              <p className="text-sm leading-6">This text is locked so the record matches what was confirmed.</p>
            )}
            {drafting && job.eligibility === "ineligible" ? (
              <p className="text-sm leading-6 text-destructive">
                This role is ineligible. Approval is blocked.
              </p>
            ) : null}
            {drafting && job.eligibility === "uncertain" ? (
              <label className="flex items-start gap-2 text-sm leading-6">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={acknowledge}
                  onChange={(event) => setAcknowledge(event.target.checked)}
                />
                <span>I have read the eligibility warning and still want to approve this draft.</span>
              </label>
            ) : null}
            {drafting && job.eligibility !== "ineligible" ? (
              <Button
                className="h-10"
                disabled={saving || (job.eligibility === "uncertain" && !acknowledge)}
                onClick={() =>
                  void run(
                    () => api.approveApplication(id, acknowledge),
                    "Approved. Nothing was sent.",
                  )
                }
              >
                Approve
              </Button>
            ) : null}
            {drafting && application.status !== "saved" ? (
              <Button
                className="h-10"
                variant="outline"
                disabled={saving}
                onClick={() =>
                  void run(() => api.saveApplicationForLater(id), "Saved for later. Nothing was sent.")
                }
              >
                Save for later
              </Button>
            ) : null}
            {drafting || application.status === "approved" ? (
              <Button
                className="h-10"
                variant="destructive"
                disabled={saving}
                onClick={() => void run(() => api.rejectApplication(id), "Rejected. Nothing was sent.")}
              >
                Reject
              </Button>
            ) : null}
            {application.status === "saved" || application.status === "rejected" ? (
              <Button
                className="h-10"
                variant="outline"
                disabled={saving}
                onClick={() => void run(() => api.reopenApplication(id), "Draft reopened.")}
              >
                Reopen draft
              </Button>
            ) : null}
            {handingOff ? (
              <>
                <label className="grid gap-1.5 text-sm">
                  <span className="font-medium">What you did</span>
                  <Textarea
                    aria-label="Handoff note"
                    className="min-h-24 bg-background"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                  />
                </label>
                <Button
                  className="h-10"
                  disabled={saving || !note.trim()}
                  onClick={() =>
                    void run(
                      () => api.recordAttempt(id, "attempted", note),
                      "Attempt recorded. It is not marked submitted.",
                    )
                  }
                >
                  Record attempt
                </Button>
                <Button
                  className="h-10"
                  variant="outline"
                  disabled={saving || !note.trim()}
                  onClick={() =>
                    void run(
                      () => api.recordAttempt(id, "failed", note),
                      "Failed attempt recorded. This was not marked submitted.",
                    )
                  }
                >
                  Record a failed attempt
                </Button>
              </>
            ) : null}
            {application.status === "submission_attempted" && latest?.outcome === "attempted" ? (
              <>
                <label className="grid gap-1.5 text-sm">
                  <span className="font-medium">Note after you apply yourself</span>
                  <Input
                    aria-label="Note after you apply yourself"
                    value={evidence}
                    onChange={(event) => setEvidence(event.target.value)}
                    placeholder="Confirmation number, or the email you used on their site"
                  />
                </label>
                <Button
                  className="h-10"
                  disabled={saving || !evidence.trim()}
                  onClick={() =>
                    void run(
                      () => api.confirmSubmission(id, evidence),
                      "Saved in your pipeline. No email was sent.",
                    )
                  }
                >
                  I submitted this myself
                </Button>
              </>
            ) : null}
            {application.status === "submitted" ? (
              <Button
                className="h-10"
                disabled={saving}
                onClick={() => void run(() => api.recordInterview(id), "Interview recorded.")}
              >
                Mark interview
              </Button>
            ) : null}
            {handingOff || application.status === "submitted" || application.status === "interview" ? (
              <Button
                className="h-10"
                variant="outline"
                disabled={saving}
                onClick={() => void run(() => api.withdrawApplication(id), "Withdrawn. The history stays.")}
              >
                Withdraw
              </Button>
            ) : null}
            {application.followUp ? (
              <p className="text-sm leading-6">
                Follow-up due {application.followUp.due}.{" "}
                <Link href="/follow-ups" className="font-medium text-primary">
                  Open reminders
                </Link>
              </p>
            ) : null}
          </Panel>
          <Panel>
            <h2 className="text-xl font-medium">Submission record</h2>
            {application.submissions.length === 0 ? (
              <p className="mt-3 text-sm leading-6 text-muted-foreground">No submission attempt yet.</p>
            ) : (
              <ol className="mt-3 grid gap-3">
                {application.submissions.map((item) => (
                  <li key={item.id} className="text-sm leading-6">
                    <p className="font-medium">{outcomeLabel[item.outcome]}</p>
                    <p>{formatWhen(item.at)}</p>
                    {item.note ? <p>{item.note}</p> : null}
                    {item.evidence ? <p>Evidence: {item.evidence}</p> : null}
                  </li>
                ))}
              </ol>
            )}
          </Panel>
          {application.history.length > 0 ? (
            <Panel>
              <h2 className="text-xl font-medium">History</h2>
              <ol className="mt-3 grid gap-3">
                {application.history.map((item) => (
                  <li key={item.id} className="text-sm leading-6">
                    <p>{formatWhen(item.at)}</p>
                    <p>{item.detail}</p>
                  </li>
                ))}
              </ol>
            </Panel>
          ) : null}
        </aside>
      </div>
    </>
  );
}
