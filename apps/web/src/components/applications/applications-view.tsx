"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { StatusBadge } from "@/components/match";
import { PageHeader, Panel } from "@/components/ui-bits";
import { api } from "@/lib/api";
import { labelStatus } from "@/lib/format";
import type { ApplicationListItem, ApplicationStatus } from "@/lib/types";

const filters: Array<ApplicationStatus | "all"> = [
  "all",
  "preparing",
  "pending_review",
  "approved",
  "submission_attempted",
  "submitted",
  "interview",
  "saved",
  "rejected",
  "withdrawn",
];

export function ApplicationsView() {
  const [items, setItems] = useState<ApplicationListItem[]>([]);
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState<ApplicationStatus | "all">("all");

  useEffect(() => {
    let cancelled = false;
    api
      .applications()
      .then((loaded) => {
        if (!cancelled) setItems(loaded);
      })
      .catch((error: Error) => {
        if (!cancelled) setNotice(error.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const visible = useMemo(
    () => items.filter((item) => filter === "all" || item.status === filter),
    [filter, items],
  );

  return (
    <>
      <PageHeader
        eyebrow="Applications"
        title="Pipeline"
        description="Approve a draft before you record a handoff. A failed attempt never shows up as submitted."
      />
      {notice ? <p className="mb-4 text-sm text-primary">{notice}</p> : null}
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {filters.map((item) => {
          const count =
            item === "all" ? items.length : items.filter((application) => application.status === item).length;
          return (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${
                filter === item ? "bg-primary text-primary-foreground" : "bg-card border border-border"
              }`}
            >
              {item === "all" ? "All" : labelStatus(item)} · {count}
            </button>
          );
        })}
      </div>
      {visible.length === 0 ? (
        <Panel>
          <h2 className="text-2xl font-medium">Nothing in this state</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Open a role in Discover and choose Prepare application.
          </p>
        </Panel>
      ) : (
        <ul className="grid gap-3">
          {visible.map((item) => (
            <li key={item.id}>
              <Link
                href={`/applications/${item.id}`}
                className="grid gap-3 rounded-xl bg-card p-4 border border-border sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
              >
                <span>
                  <span className="block font-medium">{item.title}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{item.company}</span>
                  <span className="mt-2 flex flex-wrap gap-2">
                    <StatusBadge value={item.status} />
                  </span>
                </span>
                <span className="text-sm text-primary">Open package</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
