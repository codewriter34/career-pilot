"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Panel } from "@/components/ui-bits";
import { api } from "@/lib/api";
import { formatWhen } from "@/lib/format";
import type { ActivityItem } from "@/lib/types";

export function DashboardView() {
  const [name, setName] = useState("");
  const [jobCount, setJobCount] = useState(0);
  const [applicationCount, setApplicationCount] = useState(0);
  const [followUpCount, setFollowUpCount] = useState(0);
  const [sources, setSources] = useState<Record<string, number>>({});
  const [latest, setLatest] = useState<ActivityItem | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .dashboard()
      .then((loaded) => {
        if (cancelled) return;
        setName(loaded.name);
        setJobCount(loaded.jobCount);
        setApplicationCount(loaded.applicationCount);
        setFollowUpCount(loaded.followUpCount);
        setSources(loaded.sources);
        setLatest(loaded.latest);
      })
      .catch((error: Error) => {
        if (!cancelled) setNotice(error.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const firstName = name.trim().split(/\s+/)[0];
  const sourceLines = Object.entries(sources);

  return (
    <>
      <section className="rounded-2xl bg-sidebar px-6 py-7 text-sidebar-foreground sm:px-8">
        <h1 className="text-4xl leading-tight text-white">
          {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-sidebar-foreground">
          Saved roles come from your search profiles. A match score never
          overrides an eligibility problem.
        </p>
        {notice ? <p className="mt-3 text-base text-white">{notice}</p> : null}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Panel className="p-4 shadow-none">
            <p className="text-base font-semibold">Jobs discovered</p>
            <p className="mt-2 text-4xl leading-none text-primary tabular-nums">{jobCount}</p>
            <p className="mt-2 text-base">Saved from your searches</p>
          </Panel>
          <Panel className="p-4 shadow-none">
            <p className="text-base font-semibold">Sources</p>
            <p className="mt-2 text-4xl leading-none text-primary tabular-nums">
              {sourceLines.length}
            </p>
            <p className="mt-2 text-base">
              {sourceLines.length === 0
                ? "No roles stored yet"
                : sourceLines.map(([source, count]) => `${source} ${count}`).join(" · ")}
            </p>
          </Panel>
          <Panel className="p-4 shadow-none">
            <p className="text-base font-semibold">Applications</p>
            <p className="mt-2 text-4xl leading-none text-primary tabular-nums">{applicationCount}</p>
            <p className="mt-2 text-base">
              {followUpCount === 0
                ? "Prepared from saved profile facts"
                : `${followUpCount} follow-up${followUpCount === 1 ? "" : "s"} still open`}
            </p>
          </Panel>
        </div>
      </section>
      <div className="mt-8">
        <Panel>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-2xl font-medium">Latest discovery</h2>
            <Link href="/discover" className="text-sm font-medium text-primary">
              Open jobs
            </Link>
          </div>
          {latest ? (
            <>
              <h3 className="text-xl font-medium">{latest.title}</h3>
              <p className="mt-2 text-base leading-7">{latest.detail}</p>
              <p className="mt-2 text-sm">{formatWhen(latest.at)}</p>
            </>
          ) : (
            <p className="text-base leading-7">
              No search has run yet. Open Discover and choose Search now.
            </p>
          )}
        </Panel>
      </div>
    </>
  );
}
