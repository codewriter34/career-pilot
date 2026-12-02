"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { EligibilityBadge, ScoreMeter } from "@/components/match";
import { PageHeader, Panel } from "@/components/ui-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { formatDate, labelWorkplace } from "@/lib/format";
import type { Eligibility, Job, Workplace } from "@/lib/types";

const selectClass =
  "h-10 rounded-lg border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function DiscoverView() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [notice, setNotice] = useState("");
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [eligibility, setEligibility] = useState<Eligibility | "all">("all");
  const [workplace, setWorkplace] = useState<Workplace | "all">("all");
  const [source, setSource] = useState("all");
  const [minimum, setMinimum] = useState(0);

  const sources = [...new Set(jobs.map((job) => job.source))];

  useEffect(() => {
    let cancelled = false;
    api
      .jobs()
      .then((loaded) => {
        if (!cancelled) setJobs(loaded);
      })
      .catch((error: Error) => {
        if (!cancelled) setNotice(error.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function searchNow() {
    setSearching(true);
    setNotice("");
    try {
      const result = await api.discover();
      setJobs(await api.jobs());
      setNotice(
        result.added > 0
          ? `Added ${result.added} roles. ${result.message}`
          : result.message,
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Discovery failed.");
    } finally {
      setSearching(false);
    }
  }

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return jobs
      .filter((job) => {
        const haystack = `${job.company} ${job.title} ${job.location}`.toLowerCase();
        if (needle && !haystack.includes(needle)) return false;
        if (eligibility !== "all" && job.eligibility !== eligibility) return false;
        if (workplace !== "all" && job.workplace !== workplace) return false;
        if (source !== "all" && job.source !== source) return false;
        if (minimum > 0 && (job.score === null || job.score < minimum)) return false;
        return true;
      })
      .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  }, [eligibility, jobs, minimum, query, source, workplace]);

  return (
    <>
      <PageHeader
        eyebrow="Discover"
        title="Software engineering roles"
        description="Search now runs each enabled search profile against public job boards and company career pages (Greenhouse, Lever, Ashby). Only roles from the last two weeks are shown. A place of Remote keeps roles you can do from anywhere. Google, Indeed, and LinkedIn are not searched."
        action={
          <Button onClick={() => void searchNow()} disabled={searching}>
            {searching ? "Searching…" : "Search now"}
          </Button>
        }
      />
      {notice ? (
        <p role="status" className="mb-4 text-sm text-primary">
          {notice}
        </p>
      ) : null}
      <Panel className="mb-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <label className="grid gap-1.5 text-sm md:col-span-2 xl:col-span-1">
            Search
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Company, title, city"
              className="h-10 bg-card"
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            Eligibility
            <select
              className={selectClass}
              value={eligibility}
              onChange={(event) =>
                setEligibility(event.target.value as Eligibility | "all")
              }
            >
              <option value="all">Any</option>
              <option value="eligible">Eligible</option>
              <option value="uncertain">Uncertain</option>
              <option value="ineligible">Ineligible</option>
            </select>
          </label>
          <label className="grid gap-1.5 text-sm">
            Workplace
            <select
              className={selectClass}
              value={workplace}
              onChange={(event) =>
                setWorkplace(event.target.value as Workplace | "all")
              }
            >
              <option value="all">Any</option>
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
              <option value="onsite">On-site</option>
            </select>
          </label>
          <label className="grid gap-1.5 text-sm">
            Source
            <select
              className={selectClass}
              value={source}
              onChange={(event) => setSource(event.target.value)}
            >
              <option value="all">Any</option>
              {sources.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm">
            Minimum score ({minimum})
            <input
              type="range"
              min={0}
              max={100}
              value={minimum}
              onChange={(event) => setMinimum(Number(event.target.value))}
              className="mt-3 accent-primary"
            />
          </label>
        </div>
      </Panel>

      {visible.length === 0 ? (
        <Panel>
          <h2 className="text-2xl font-medium">No roles in this filter</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {jobs.length === 0
              ? "Search now uses your enabled search profiles. Nothing is stored until that search runs."
              : "Widen the score or eligibility filter."}
          </p>
        </Panel>
      ) : (
        <>
          <ul className="grid gap-3 md:hidden">
            {visible.map((job) => (
              <li key={job.id}>
                <JobCard job={job} />
              </li>
            ))}
          </ul>
          <div className="hidden overflow-hidden rounded-xl bg-card border border-border md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted text-sm font-semibold tracking-wide text-foreground uppercase">
                <tr>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Location</th>
                  <th className="px-4 py-3 font-medium">Source</th>
                  <th className="px-4 py-3 font-medium">Discovered</th>
                  <th className="px-4 py-3 font-medium">Match</th>
                  <th className="px-4 py-3 font-medium">Eligibility</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((job) => (
                  <tr key={job.id} className="border-t border-border">
                    <td className="px-4 py-4">
                      <Link href={`/discover/${job.id}`} className="font-medium hover:text-primary">
                        {job.title}
                      </Link>
                      <p className="text-muted-foreground">{job.company}</p>
                    </td>
                    <td className="px-4 py-4">
                      <p>{job.location}</p>
                      <p className="text-muted-foreground">{labelWorkplace(job.workplace)}</p>
                    </td>
                    <td className="px-4 py-4">{job.source}</td>
                    <td className="px-4 py-4 whitespace-nowrap">{formatDate(job.discoveredAt)}</td>
                    <td className="px-4 py-4">
                      <ScoreMeter score={job.score} band={job.band} />
                    </td>
                    <td className="px-4 py-4">
                      <EligibilityBadge value={job.eligibility} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

function JobCard({ job }: { job: Job }) {
  return (
    <article className="rounded-xl bg-card p-4 border border-border">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link href={`/discover/${job.id}`} className="font-medium hover:text-primary">
            {job.title}
          </Link>
          <p className="text-sm text-muted-foreground">
            {job.company} · {job.location} · {labelWorkplace(job.workplace)}
          </p>
        </div>
        <ScoreMeter score={job.score} band={job.band} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <EligibilityBadge value={job.eligibility} />
        <span>{job.source}</span>
        <span>{formatDate(job.discoveredAt)}</span>
      </div>
    </article>
  );
}
