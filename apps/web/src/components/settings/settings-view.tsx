"use client";

import { useEffect, useState } from "react";
import { usePreview } from "@/components/preview-provider";
import { Field, PageHeader, Panel } from "@/components/ui-bits";
import { api } from "@/lib/api";
import type { JobSourceSetting } from "@/lib/types";

export function SettingsView() {
  const { paused, setPaused } = usePreview();
  const [sources, setSources] = useState<JobSourceSetting[]>([]);
  const [schedule, setSchedule] = useState("six-hours");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.sources(), api.agent()])
      .then(([loadedSources, agent]) => {
        if (cancelled) return;
        setSources(loadedSources);
        setSchedule(agent.schedule);
        setPaused(agent.paused);
      })
      .catch((error: Error) => {
        if (!cancelled) setNotice(error.message);
      });
    return () => {
      cancelled = true;
    };
  }, [setPaused]);

  async function toggleSource(source: JobSourceSetting) {
    const next = !source.enabled;
    setSources((current) =>
      current.map((item) => (item.id === source.id ? { ...item, enabled: next } : item)),
    );
    try {
      setSources(await api.setSource(source.id, next));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update the source.");
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Automation"
        description="Pause stops scheduled discovery. It does not submit applications."
      />
      {notice ? <p className="mb-4 text-sm text-primary">{notice}</p> : null}
      <div className="grid gap-6">
        <Panel className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-medium">{paused ? "Agent paused" : "Agent running"}</h2>
            <p className="mt-2 max-w-xl text-base leading-7">
              A paused agent skips the scheduled search. You can still run Search now after you resume.
            </p>
          </div>
          <button
            type="button"
            aria-pressed={paused}
            onClick={() => setPaused(!paused)}
            className="h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            {paused ? "Resume" : "Pause agent"}
          </button>
        </Panel>
        <Panel>
          <h2 className="text-2xl font-medium">Sources</h2>
          <ul className="mt-4 divide-y divide-border">
            {sources.map((source) => (
              <li key={source.id} className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
                <div>
                  <p className="font-medium">{source.name}</p>
                  <p className="mt-1 text-base leading-7">{source.detail}</p>
                </div>
                <button
                  type="button"
                  aria-pressed={source.enabled}
                  onClick={() => void toggleSource(source)}
                  className={`shrink-0 rounded-full px-3 py-1 text-sm font-medium ${
                    source.enabled
                      ? "bg-accent text-accent-foreground"
                      : "bg-secondary text-secondary-foreground"
                  }`}
                >
                  {source.enabled ? "On" : "Off"}
                </button>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel>
          <Field label="Discovery schedule" htmlFor="schedule">
            <select
              id="schedule"
              value={schedule}
              onChange={(event) => {
                const next = event.target.value;
                setSchedule(next);
                void api.saveAgent({ schedule: next }).catch((error: Error) => {
                  setNotice(error.message);
                });
              }}
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="six-hours">Every six hours</option>
              <option value="weekday-morning">Weekday mornings</option>
              <option value="manual">Manual only</option>
            </select>
          </Field>
          <p className="mt-3 text-base leading-7">
            The worker uses this schedule. Search now on Discover always runs immediately.
          </p>
        </Panel>
      </div>
    </>
  );
}
