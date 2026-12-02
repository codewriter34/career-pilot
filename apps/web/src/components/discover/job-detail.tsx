"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EligibilityBadge, ScoreMeter } from "@/components/match";
import { PageHeader, Panel } from "@/components/ui-bits";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { formatDate, labelRecommendation, labelWorkplace } from "@/lib/format";
import type { Job } from "@/lib/types";

export function JobDetail({ id }: { id: string }) {
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [missing, setMissing] = useState(false);
  const [notice, setNotice] = useState("");
  const [preparing, setPreparing] = useState(false);

  async function prepare() {
    setPreparing(true);
    setNotice("");
    try {
      const draft = await api.prepareApplication(id);
      router.push(`/applications/${draft.id}`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not prepare the package.");
      setPreparing(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    api
      .job(id)
      .then((loaded) => {
        if (!cancelled) setJob(loaded);
      })
      .catch((error: Error) => {
        if (cancelled) return;
        if (error instanceof Error && /not found/i.test(error.message)) setMissing(true);
        else setNotice(error.message);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (missing) {
    return (
      <PageHeader
        eyebrow="Discover"
        title="Role not found"
        description="This posting is not in your saved search."
      />
    );
  }
  if (!job) {
    return <p className="text-base">{notice || "Loading role…"}</p>;
  }

  return (
    <>
      <PageHeader
        eyebrow={job.company}
        title={job.title}
        description={`${job.location} · ${labelWorkplace(job.workplace)} · ${job.source} · Discovered ${formatDate(job.discoveredAt)}`}
        action={
          <Button onClick={() => void prepare()} disabled={preparing}>
            {preparing ? "Preparing…" : "Prepare application"}
          </Button>
        }
      />
      {notice ? (
        <p role="status" className="mb-4 text-sm text-primary">
          {notice}
        </p>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="grid gap-6">
          <Panel>
            <h2 className="text-2xl font-medium">Status</h2>
            <p className="mt-3 text-base leading-7">{job.summary}</p>
            <p className="mt-4 text-base leading-7">
              {job.recommendation ? (
                <>
                  <span className="font-medium">{labelRecommendation(job.recommendation)}.</span>{" "}
                </>
              ) : null}
              {job.recommendationReason}
            </p>
          </Panel>
          <Panel>
            <h2 className="text-2xl font-medium">Skills compared</h2>
            <p className="mt-3 text-base leading-7">
              Only skills written in the posting are compared with skills saved on your profile.
            </p>
            <SkillList label="On your profile" skills={job.matchedSkills} empty="None of the named skills are on your profile." />
            <SkillList label="Missing from your profile" skills={job.missingSkills} empty="No named skill is missing." />
          </Panel>
          <Panel>
            <h2 className="text-2xl font-medium">Description</h2>
            {job.description.split(/(?<=\.)\s+/).slice(0, 12).map((paragraph) => (
              <p key={paragraph.slice(0, 40)} className="mt-3 text-base leading-7">
                {paragraph}
              </p>
            ))}
          </Panel>
        </div>
        <aside className="grid h-fit gap-4">
          <Panel>
            <ScoreMeter score={job.score} band={job.band} />
            <div className="mt-4">
              <EligibilityBadge value={job.eligibility} />
            </div>
            {job.eligibility === "ineligible" ? (
              <p className="mt-3 text-sm leading-6">
                Ineligible. The score stays visible and does not override that.
              </p>
            ) : null}
            <dl className="mt-4 grid gap-3 text-base">
              <div>
                <dt className="font-medium">Location</dt>
                <dd className="mt-1 leading-6">{job.locationNote}</dd>
              </div>
              <div>
                <dt className="font-medium">Remote work</dt>
                <dd className="mt-1 leading-6">{job.remoteNote}</dd>
              </div>
              <div>
                <dt className="font-medium">Work authorization</dt>
                <dd className="mt-1 leading-6">{job.authorizationNote}</dd>
              </div>
            </dl>
          </Panel>
          <Panel>
            <h2 className="text-xl font-medium">Original posting</h2>
            <a
              href={job.url}
              className="mt-2 block text-base font-medium break-all text-primary"
              target="_blank"
              rel="noreferrer"
            >
              {job.url}
            </a>
          </Panel>
        </aside>
      </div>
    </>
  );
}

function SkillList({ label, skills, empty }: { label: string; skills: string[]; empty: string }) {
  return (
    <div className="mt-4">
      <h3 className="text-base font-medium">{label}</h3>
      {skills.length === 0 ? (
        <p className="mt-1 text-sm leading-6">{empty}</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-2">
          {skills.map((skill) => (
            <li key={skill} className="rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground">
              {skill}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
