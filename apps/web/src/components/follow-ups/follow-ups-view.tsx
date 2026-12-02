"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { PageHeader, Panel } from "@/components/ui-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { dueLabel } from "@/lib/format";
import type { FollowUp } from "@/lib/types";

export function FollowUpsView() {
  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);
  const [items, setItems] = useState<FollowUp[]>([]);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .followUps()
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

  function updateItem(id: string, patch: Partial<FollowUp>) {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  async function save(item: FollowUp, completed = false) {
    setSaving(item.id);
    setNotice("");
    try {
      await api.saveFollowUp(item.id, {
        note: item.note,
        due: item.due,
        completed,
      });
      if (completed) setItems((current) => current.filter((entry) => entry.id !== item.id));
      setNotice(completed ? "Follow-up marked done." : "Reminder saved.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update the reminder.");
    } finally {
      setSaving("");
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Follow-ups"
        title="What needs a nudge"
        description="A reminder is added only after you confirm a submission. Nothing here is sent for you."
      />
      {notice ? <p className="mb-4 text-sm text-primary">{notice}</p> : null}
      {items.length === 0 ? (
        <Panel>
          <h2 className="text-2xl font-medium">No follow-ups</h2>
          <p className="mt-2 text-base leading-7">
            There are no open reminders. Confirming a submission adds one, due a week later.
          </p>
        </Panel>
      ) : (
        <ul className="grid gap-4">
          {items.map((item) => (
            <li key={item.id}>
              <Panel className="grid gap-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-2xl font-medium">{item.title}</h2>
                  <p className="text-sm font-medium">{dueLabel(item.due, today)}</p>
                </div>
                <p className="text-sm leading-6">
                  {item.role} at {item.company}
                </p>
                <label className="grid gap-1.5 text-sm">
                  <span className="font-medium">Note</span>
                  <Textarea
                    aria-label={`Note for ${item.title}`}
                    className="min-h-24 bg-background"
                    value={item.note}
                    onChange={(event) => updateItem(item.id, { note: event.target.value })}
                  />
                </label>
                <label className="grid gap-1.5 text-sm">
                  <span className="font-medium">Due date</span>
                  <Input
                    type="date"
                    aria-label={`Due date for ${item.title}`}
                    value={item.due}
                    onChange={(event) => updateItem(item.id, { due: event.target.value })}
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button className="h-10" disabled={saving === item.id} onClick={() => void save(item)}>
                    Save reminder
                  </Button>
                  <Button
                    className="h-10"
                    variant="outline"
                    disabled={saving === item.id}
                    onClick={() => void save(item, true)}
                  >
                    Mark done
                  </Button>
                  <Link
                    href={`/applications/${item.applicationId}`}
                    className="inline-flex h-10 items-center text-sm font-medium text-primary"
                  >
                    Open package
                  </Link>
                </div>
              </Panel>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
