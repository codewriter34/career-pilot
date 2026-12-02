"use client";

import { useEffect, useState } from "react";
import { PageHeader, Panel } from "@/components/ui-bits";
import { api } from "@/lib/api";
import { formatWhen } from "@/lib/format";
import type { ActivityItem } from "@/lib/types";

const outcomeLabel = {
  completed: "Completed",
  waiting: "Waiting on you",
  attention: "Needs attention",
};

export function ActivityView() {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .activity()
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

  return (
    <>
      <PageHeader
        eyebrow="Activity"
        title="What the agent did"
        description="Discovery runs and approval decisions are recorded here. A failed handoff stays visible."
      />
      {notice ? <p className="mb-4 text-sm text-primary">{notice}</p> : null}
      {items.length === 0 ? (
        <Panel>
          <h2 className="text-2xl font-medium">No activity yet</h2>
          <p className="mt-2 text-base leading-7">
            A search from Discover will show up here when it finishes.
          </p>
        </Panel>
      ) : (
        <ol className="grid gap-3">
          {items.map((item) => (
            <li key={item.id}>
              <Panel>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-xl font-medium">{item.title}</h2>
                  <p className="text-sm">{formatWhen(item.at)}</p>
                </div>
                <p className="mt-2 text-base leading-7">{item.detail}</p>
                <p className="mt-3 text-sm font-medium tracking-[0.12em] uppercase">
                  {outcomeLabel[item.outcome]}
                </p>
              </Panel>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
