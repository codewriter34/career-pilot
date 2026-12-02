"use client";

import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SuggestField } from "@/components/suggest-field";
import { Field, Mark } from "@/components/ui-bits";
import { useAuth } from "@/components/auth-gate";
import {
  PLACE_SUGGESTIONS,
  ROLE_SUGGESTIONS,
  SKIP_SUGGESTIONS,
  SKILL_SUGGESTIONS,
} from "@/lib/suggestions";

const fieldClass =
  "h-11 w-full rounded-lg border border-input bg-white px-3 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function LoginForm() {
  const { signIn, signUp } = useAuth();
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState("owner@careerpilot.local");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [titles, setTitles] = useState("");
  const [skills, setSkills] = useState("");
  const [workMode, setWorkMode] = useState<"anywhere" | "authorized">("anywhere");
  const [authorizedWhere, setAuthorizedWhere] = useState("");
  const [excluded, setExcluded] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      if (creating) {
        const anywhere = workMode === "anywhere";
        await signUp({
          email,
          password,
          name,
          location,
          titles,
          skills,
          workplace: anywhere ? "remote" : "",
          locations: anywhere ? "" : authorizedWhere.trim(),
          workAuthorization: anywhere
            ? "Looking for remote work from anywhere."
            : `Authorized to work in ${authorizedWhere.trim()}.`,
          excluded,
        });
      } else {
        await signIn(email, password);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sign-in failed.");
      setPending(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-xl rounded-2xl border border-border bg-card p-6 shadow-[0_8px_30px_-18px_rgba(15,23,42,0.25)]"
      >
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-sidebar p-1">
            <Mark className="size-8" />
          </span>
          <div>
            <p className="font-display text-2xl leading-none text-foreground">CareerPilot</p>
            <p className="mt-1 text-sm text-body">
              {creating ? "Create an account and set your search" : "Sign in to your workspace"}
            </p>
          </div>
        </div>
        <div className="mt-6 grid gap-4">
          {creating ? (
            <Field label="Name" htmlFor="signup-name">
              <Input id="signup-name" value={name} onChange={(event) => setName(event.target.value)} required />
            </Field>
          ) : null}
          <Field label="Email" htmlFor="login-email">
            <Input
              id="login-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </Field>
          <Field label="Password" htmlFor="login-password" hint={creating ? "At least 8 characters." : undefined}>
            <Input
              id="login-password"
              type="password"
              autoComplete={creating ? "new-password" : "current-password"}
              minLength={creating ? 8 : 1}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </Field>
          {creating ? (
            <>
              <SuggestField
                id="signup-location"
                label="Where are you based?"
                value={location}
                onChange={setLocation}
                suggestions={PLACE_SUGGESTIONS}
                placeholder="Start typing a city or country"
                required
              />
              <SuggestField
                id="signup-titles"
                label="Target roles"
                hint="Click a suggestion or type your own. You can add more than one."
                value={titles}
                onChange={setTitles}
                suggestions={ROLE_SUGGESTIONS}
                placeholder="Start typing a role"
                required
              />
              <SuggestField
                id="signup-skills"
                label="Skills to match"
                hint="Only skills you actually have. Click to add. These steer which titles are kept."
                value={skills}
                onChange={setSkills}
                suggestions={SKILL_SUGGESTIONS}
                placeholder="Start typing a skill"
                required
              />
              <Field
                label="Where can you work?"
                htmlFor="signup-work"
                hint="This is only used to filter jobs. It is not printed on your CV."
              >
                <select
                  id="signup-work"
                  className={fieldClass}
                  value={workMode}
                  onChange={(event) => setWorkMode(event.target.value as "anywhere" | "authorized")}
                >
                  <option value="anywhere">Remote from anywhere</option>
                  <option value="authorized">Only where I am authorized to work</option>
                </select>
              </Field>
              {workMode === "authorized" ? (
                <SuggestField
                  id="signup-authorized"
                  label="Where are you authorized to work?"
                  value={authorizedWhere}
                  onChange={setAuthorizedWhere}
                  suggestions={PLACE_SUGGESTIONS.filter((item) => !["Remote", "Worldwide", "Anywhere"].includes(item))}
                  placeholder="Start typing a country or region"
                  required
                />
              ) : null}
              <SuggestField
                id="signup-excluded"
                label="Roles to skip"
                hint="Optional. Words that make a posting ineligible."
                value={excluded}
                onChange={setExcluded}
                suggestions={SKIP_SUGGESTIONS}
                placeholder="Start typing a word to skip"
              />
            </>
          ) : null}
        </div>
        {error ? (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {error}
          </p>
        ) : creating ? (
          <p className="mt-4 text-sm leading-6 text-foreground">
            These answers become your profile and your first search. You can edit both later.
          </p>
        ) : (
          <p className="mt-4 text-sm leading-6 text-foreground">
            Local account: owner@careerpilot.local. The password is the SEED_PASSWORD in apps/api/.env.
          </p>
        )}
        <Button type="submit" className="mt-5 h-11 w-full" disabled={pending}>
          {pending ? "Saving…" : creating ? "Create account" : "Sign in"}
        </Button>
        <button
          type="button"
          className="mt-3 text-sm font-medium text-primary"
          onClick={() => {
            setCreating((current) => !current);
            setError("");
            setEmail(creating ? "owner@careerpilot.local" : "");
          }}
        >
          {creating ? "I already have an account" : "Create an account"}
        </button>
      </form>
    </main>
  );
}
