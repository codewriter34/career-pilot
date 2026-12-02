"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SuggestField } from "@/components/suggest-field";
import { Field, PageHeader, Panel } from "@/components/ui-bits";
import { api } from "@/lib/api";
import {
  PLACE_SUGGESTIONS,
  ROLE_SUGGESTIONS,
  SKIP_SUGGESTIONS,
  SKILL_SUGGESTIONS,
} from "@/lib/suggestions";
import type { SearchProfile } from "@/lib/types";

const WORKPLACE_SUGGESTIONS = ["remote", "hybrid", "on-site"];
const EMPLOYMENT_SUGGESTIONS = ["full-time", "contract", "part-time", "internship"];
const SENIORITY_SUGGESTIONS = ["junior", "mid", "senior", "staff", "principal", "lead"];

const suggestFields: {
  key: keyof SearchProfile;
  label: string;
  hint?: string;
  suggestions: string[];
  placeholder: string;
}[] = [
  {
    key: "titles",
    label: "Target titles",
    suggestions: ROLE_SUGGESTIONS,
    placeholder: "Start typing a role",
  },
  {
    key: "keywords",
    label: "Keywords",
    suggestions: SKILL_SUGGESTIONS,
    placeholder: "Start typing a skill or keyword",
  },
  {
    key: "locations",
    label: "Places",
    hint: "Write Remote for roles you can do from anywhere. Add a city or country to also keep roles based there. A remote role limited to another country is left out.",
    suggestions: PLACE_SUGGESTIONS,
    placeholder: "Start typing a place",
  },
  {
    key: "workplace",
    label: "Remote, hybrid, or on-site",
    hint: "Remote, with no city or country above, also means work from anywhere.",
    suggestions: WORKPLACE_SUGGESTIONS,
    placeholder: "Start typing a workplace",
  },
  {
    key: "employmentType",
    label: "Employment type",
    suggestions: EMPLOYMENT_SUGGESTIONS,
    placeholder: "Start typing an employment type",
  },
  {
    key: "seniority",
    label: "Seniority",
    suggestions: SENIORITY_SUGGESTIONS,
    placeholder: "Start typing a seniority",
  },
  {
    key: "excluded",
    label: "Excluded keywords",
    suggestions: SKIP_SUGGESTIONS,
    placeholder: "Start typing a word to skip",
  },
];

export function SearchProfilesView() {
  const [profiles, setProfiles] = useState<SearchProfile[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [notice, setNotice] = useState("");
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const selected = profiles.find((item) => item.id === selectedId);

  useEffect(() => {
    let cancelled = false;
    api
      .searchProfiles()
      .then((loaded) => {
        if (cancelled) return;
        setProfiles(loaded);
        setSelectedId(loaded[0]?.id ?? "");
        setReady(true);
      })
      .catch((error: Error) => {
        if (!cancelled) setNotice(error.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function update(key: keyof SearchProfile, value: string | boolean) {
    if (!selected) return;
    setProfiles((current) =>
      current.map((item) => (item.id === selected.id ? { ...item, [key]: value } : item)),
    );
    setNotice("");
  }

  async function createProfile() {
    setNotice("");
    try {
      const created = await api.createSearchProfile();
      setProfiles((current) => [...current, created]);
      setSelectedId(created.id);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not create a search profile.");
    }
  }

  async function save() {
    if (!selected) return;
    setSaving(true);
    setNotice("");
    try {
      const saved = await api.saveSearchProfile(selected);
      setProfiles((current) => current.map((item) => (item.id === saved.id ? saved : item)));
      setNotice("Search profile saved.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save the search profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Search profiles"
        title="How CareerPilot should look"
        description="Each profile is an independent search. Search now on Discover uses the profiles you leave enabled."
        action={
          <Button variant="outline" onClick={() => void createProfile()} disabled={!ready}>
            New search profile
          </Button>
        }
      />
      {notice && !selected ? (
        <p role="status" className="mb-4 text-sm text-primary">
          {notice}
        </p>
      ) : null}
      {!ready && !notice ? <p className="text-base">Loading search profiles…</p> : null}
      {ready && profiles.length === 0 ? (
        <Panel>
          <h2 className="text-2xl font-medium">No search profiles yet</h2>
          <p className="mt-2 text-base leading-7">
            Create one to record the titles, locations, and constraints for a search.
          </p>
        </Panel>
      ) : null}
      {selected ? (
        <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <div className="grid h-fit gap-2">
            {profiles.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedId(item.id);
                  setNotice("");
                }}
                className={`rounded-xl px-3 py-3 text-left border border-border ${
                  item.id === selected.id ? "bg-accent" : "bg-card"
                }`}
              >
                <span className="block text-sm font-medium">{item.name}</span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {item.enabled ? "Enabled" : "Paused"}
                </span>
              </button>
            ))}
          </div>
          <Panel className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Field label="Profile name" htmlFor="profile-name">
                <Input
                  id="profile-name"
                  className="h-10 bg-background"
                  value={selected.name}
                  onChange={(event) => update("name", event.target.value)}
                />
              </Field>
              <Button
                variant={selected.enabled ? "secondary" : "default"}
                aria-pressed={selected.enabled}
                onClick={() => update("enabled", !selected.enabled)}
              >
                {selected.enabled ? "Enabled" : "Paused"}
              </Button>
            </div>
            {suggestFields.map((field) => (
              <SuggestField
                key={field.key}
                id={field.key}
                label={field.label}
                hint={field.hint}
                value={String(selected[field.key] ?? "")}
                onChange={(value) => update(field.key, value)}
                suggestions={field.suggestions}
                placeholder={field.placeholder}
              />
            ))}
            <Field label="Salary expectation" htmlFor="salary">
              <Input
                id="salary"
                className="h-10 bg-background"
                value={selected.salary}
                onChange={(event) => update("salary", event.target.value)}
              />
            </Field>
            <Field label="Sponsorship" htmlFor="sponsorship">
              <Input
                id="sponsorship"
                className="h-10 bg-background"
                value={selected.sponsorship}
                onChange={(event) => update("sponsorship", event.target.value)}
              />
            </Field>
            <div className="flex items-center gap-3">
              <Button onClick={() => void save()} disabled={saving}>
                {saving ? "Saving…" : "Save profile"}
              </Button>
              {notice ? (
                <p role="status" className="text-sm text-primary">
                  {notice}
                </p>
              ) : null}
            </div>
          </Panel>
        </div>
      ) : null}
    </>
  );
}
