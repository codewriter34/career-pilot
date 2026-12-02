"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, PageHeader, Panel } from "@/components/ui-bits";
import { api } from "@/lib/api";
import type { Candidate, Education, Experience, ProfileImport, Project } from "@/lib/types";

const emptyProfile: Candidate = {
  name: "",
  email: "",
  phone: "",
  location: "",
  headline: "",
  summary: "",
  workAuthorization: "",
  locationConstraints: "",
  skills: [],
  experience: [],
  education: [],
  projects: [],
};

const filledLabel: Record<string, string> = {
  name: "name",
  email: "email",
  phone: "phone",
  location: "location",
  headline: "headline",
  summary: "summary",
  skills: "skills",
  experience: "experience",
  education: "education",
  projects: "projects",
};

function blankRole(): Experience {
  return {
    id: `new-${crypto.randomUUID()}`,
    title: "",
    company: "",
    dates: "",
    summary: "",
  };
}

function blankStudy(): Education {
  return { id: `new-${crypto.randomUUID()}`, credential: "", school: "", year: "" };
}

function blankProject(): Project {
  return { id: `new-${crypto.randomUUID()}`, name: "", summary: "" };
}

export function ProfileView() {
  const [profile, setProfile] = useState<Candidate>(emptyProfile);
  const [skillsText, setSkillsText] = useState("");
  const [notice, setNotice] = useState("");
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [showFields, setShowFields] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .profile()
      .then((loaded) => {
        if (cancelled) return;
        setProfile(loaded);
        setSkillsText(loaded.skills.join(", "));
        setShowFields(window.sessionStorage.getItem("careerpilot.profile.revealed") === "1");
        setReady(true);
      })
      .catch((error: Error) => {
        if (!cancelled) setNotice(error.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function update<K extends keyof Candidate>(key: K, value: Candidate[K]) {
    setProfile((current) => ({ ...current, [key]: value }));
    setNotice("");
  }

  async function save() {
    setSaving(true);
    setNotice("");
    try {
      const saved = await api.saveProfile({
        ...profile,
        skills: skillsText
          .split(",")
          .map((skill) => skill.trim())
          .filter(Boolean),
      });
      setProfile(saved);
      setSkillsText(saved.skills.join(", "));
      setNotice("Profile saved.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save the profile.");
    } finally {
      setSaving(false);
    }
  }

  function revealFields() {
    window.sessionStorage.setItem("careerpilot.profile.revealed", "1");
    setShowFields(true);
  }

  function applyImport(result: ProfileImport) {
    setProfile(result.profile);
    setSkillsText(result.profile.skills.join(", "));
    revealFields();
    if (!result.readable) {
      setNotice("This file had no text to read. You can type the fields below.");
      return;
    }
    if (result.filled.length === 0) {
      setNotice("The file was read, but those details were not found under clear headings. Edit the fields below.");
      return;
    }
    const names = result.filled.map((field) => filledLabel[field] ?? field).join(", ");
    setNotice(`Read from your CV: ${names}. Edit anything that needs a change, then save.`);
  }

  async function importFile(file: File) {
    setImporting(true);
    setNotice("");
    try {
      applyImport(await api.importCv(file));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not read the CV.");
    } finally {
      setImporting(false);
    }
  }

  const skills = skillsText
    .split(",")
    .map((skill) => skill.trim())
    .filter(Boolean);

  return (
    <>
      <PageHeader
        eyebrow="Profile"
        title="Candidate facts"
        description="Upload a CV. The details found in the file appear below so you can check and edit them."
        action={
          showFields ? (
            <Button size="lg" className="h-10 px-4" onClick={() => void save()} disabled={!ready || saving}>
              {saving ? "Saving…" : "Save profile"}
            </Button>
          ) : null
        }
      />
      {notice ? (
        <p role="status" className="mb-4 text-sm text-primary">
          {notice}
        </p>
      ) : null}
      <Panel className="mb-6 grid gap-3">
        <h2 className="text-2xl font-medium">Read a CV</h2>
        <p className="text-sm leading-6">
          The first upload is stored as the master file. Text found in the file is copied into the
          fields below, where you can correct it.
        </p>
        <label className="text-sm font-medium">
          PDF or DOCX
          <input
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="mt-2 block w-full text-sm"
            disabled={!ready || importing}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void importFile(file);
            }}
          />
        </label>
        {importing ? <p className="text-sm">Reading the file…</p> : null}
        {!showFields ? (
          <Button variant="outline" disabled={!ready} onClick={revealFields}>
            Edit saved profile
          </Button>
        ) : null}
      </Panel>
      {!ready && !notice ? <p className="mb-4 text-base">Loading profile…</p> : null}
      {showFields ? (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="grid gap-6">
          <Panel className="grid gap-4">
            <h2 className="text-2xl font-medium">Contact</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" htmlFor="name">
                <Input
                  id="name"
                  className="h-10 bg-background"
                  value={profile.name}
                  onChange={(event) => update("name", event.target.value)}
                />
              </Field>
              <Field label="Email" htmlFor="email">
                <Input
                  id="email"
                  type="email"
                  className="h-10 bg-background"
                  value={profile.email}
                  onChange={(event) => update("email", event.target.value)}
                />
              </Field>
              <Field label="Phone" htmlFor="phone">
                <Input
                  id="phone"
                  className="h-10 bg-background"
                  value={profile.phone}
                  onChange={(event) => update("phone", event.target.value)}
                />
              </Field>
              <Field label="Location" htmlFor="location">
                <Input
                  id="location"
                  className="h-10 bg-background"
                  value={profile.location}
                  onChange={(event) => update("location", event.target.value)}
                />
              </Field>
            </div>
            <Field label="Headline" htmlFor="headline">
              <Input
                id="headline"
                className="h-10 bg-background"
                value={profile.headline}
                onChange={(event) => update("headline", event.target.value)}
              />
            </Field>
            <Field label="Professional summary" htmlFor="summary">
              <Textarea
                id="summary"
                className="min-h-28 bg-background"
                value={profile.summary}
                onChange={(event) => update("summary", event.target.value)}
              />
            </Field>
          </Panel>
          <Panel className="grid gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-2xl font-medium">Experience</h2>
              <Button
                variant="outline"
                onClick={() => update("experience", [...profile.experience, blankRole()])}
              >
                Add role
              </Button>
            </div>
            {profile.experience.length === 0 ? (
              <p className="text-base">No roles yet.</p>
            ) : null}
            {profile.experience.map((item, index) => (
              <div key={item.id} className="grid gap-3 rounded-lg bg-muted/50 p-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <Input
                    aria-label="Job title"
                    className="h-10 bg-background"
                    value={item.title}
                    placeholder="Title"
                    onChange={(event) => {
                      const experience = profile.experience.slice();
                      experience[index] = { ...item, title: event.target.value };
                      update("experience", experience);
                    }}
                  />
                  <Input
                    aria-label="Employer"
                    className="h-10 bg-background"
                    value={item.company}
                    placeholder="Employer"
                    onChange={(event) => {
                      const experience = profile.experience.slice();
                      experience[index] = { ...item, company: event.target.value };
                      update("experience", experience);
                    }}
                  />
                  <Input
                    aria-label="Dates"
                    className="h-10 bg-background"
                    value={item.dates}
                    placeholder="Dates"
                    onChange={(event) => {
                      const experience = profile.experience.slice();
                      experience[index] = { ...item, dates: event.target.value };
                      update("experience", experience);
                    }}
                  />
                </div>
                <Textarea
                  aria-label="Role summary"
                  className="min-h-20 bg-background"
                  value={item.summary}
                  onChange={(event) => {
                    const experience = profile.experience.slice();
                    experience[index] = { ...item, summary: event.target.value };
                    update("experience", experience);
                  }}
                />
              </div>
            ))}
          </Panel>
          <Panel className="grid gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-2xl font-medium">Education</h2>
              <Button
                variant="outline"
                onClick={() => update("education", [...profile.education, blankStudy()])}
              >
                Add study
              </Button>
            </div>
            {profile.education.length === 0 ? <p className="text-base">No study recorded.</p> : null}
            {profile.education.map((item, index) => (
              <div key={item.id} className="grid gap-3 sm:grid-cols-3">
                <Input
                  aria-label="Credential"
                  className="h-10 bg-background"
                  value={item.credential}
                  placeholder="Credential"
                  onChange={(event) => {
                    const education = profile.education.slice();
                    education[index] = { ...item, credential: event.target.value };
                    update("education", education);
                  }}
                />
                <Input
                  aria-label="School"
                  className="h-10 bg-background"
                  value={item.school}
                  placeholder="School"
                  onChange={(event) => {
                    const education = profile.education.slice();
                    education[index] = { ...item, school: event.target.value };
                    update("education", education);
                  }}
                />
                <Input
                  aria-label="Year"
                  className="h-10 bg-background"
                  value={item.year}
                  placeholder="Year"
                  onChange={(event) => {
                    const education = profile.education.slice();
                    education[index] = { ...item, year: event.target.value };
                    update("education", education);
                  }}
                />
              </div>
            ))}
          </Panel>
          <Panel className="grid gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-2xl font-medium">Projects</h2>
              <Button
                variant="outline"
                onClick={() => update("projects", [...profile.projects, blankProject()])}
              >
                Add project
              </Button>
            </div>
            {profile.projects.length === 0 ? <p className="text-base">No projects recorded.</p> : null}
            {profile.projects.map((item, index) => (
              <div key={item.id} className="grid gap-3">
                <Input
                  aria-label="Project name"
                  className="h-10 bg-background"
                  value={item.name}
                  placeholder="Project"
                  onChange={(event) => {
                    const projects = profile.projects.slice();
                    projects[index] = { ...item, name: event.target.value };
                    update("projects", projects);
                  }}
                />
                <Textarea
                  aria-label="Project summary"
                  className="min-h-20 bg-background"
                  value={item.summary}
                  onChange={(event) => {
                    const projects = profile.projects.slice();
                    projects[index] = { ...item, summary: event.target.value };
                    update("projects", projects);
                  }}
                />
              </div>
            ))}
          </Panel>
        </div>
        <div className="grid h-fit gap-4">
          <Panel className="grid gap-4">
            <h2 className="text-xl font-medium">Constraints</h2>
            <Field label="Work authorization" htmlFor="auth">
              <Textarea
                id="auth"
                className="min-h-24 bg-background"
                value={profile.workAuthorization}
                onChange={(event) => update("workAuthorization", event.target.value)}
              />
            </Field>
            <Field label="Location constraints" htmlFor="constraints">
              <Textarea
                id="constraints"
                className="min-h-24 bg-background"
                value={profile.locationConstraints}
                onChange={(event) => update("locationConstraints", event.target.value)}
              />
            </Field>
          </Panel>
          <Panel>
            <h2 className="text-xl font-medium">Skills on record</h2>
            <Field label="Skills, separated by commas" htmlFor="skills">
              <Textarea
                id="skills"
                className="mt-3 min-h-24 bg-background"
                value={skillsText}
                onChange={(event) => {
                  setSkillsText(event.target.value);
                  setNotice("");
                }}
              />
            </Field>
            <ul className="mt-3 flex flex-wrap gap-2">
              {skills.map((skill) => (
                <li
                  key={skill}
                  className="rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground"
                >
                  {skill}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm leading-6">
              Later generation can emphasize these. It cannot add a skill that is missing here.
            </p>
          </Panel>
        </div>
      </div>
      ) : null}
    </>
  );
}
