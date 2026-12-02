"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/ui-bits";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { CvDocument } from "@/lib/types";

const kindLabel = {
  master: "Master",
  generated: "Generated",
  upload: "Additional file",
};

export function CvLibrary() {
  const [documents, setDocuments] = useState<CvDocument[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [notice, setNotice] = useState("");
  const [ready, setReady] = useState(false);
  const [filling, setFilling] = useState(false);
  const selected = documents.find((item) => item.id === selectedId) ?? documents[0];

  useEffect(() => {
    let cancelled = false;
    api
      .documents()
      .then((loaded) => {
        if (cancelled) return;
        setDocuments(loaded);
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

  async function fillProfile(id: string) {
    setFilling(true);
    setNotice("");
    try {
      const result = await api.importStoredCv(id);
      window.sessionStorage.setItem("careerpilot.profile.revealed", "1");
      setNotice(
        result.readable
          ? "The CV was read into the profile. Open the profile to check and edit the fields."
          : "This file had no text to read.",
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not read the CV.");
    } finally {
      setFilling(false);
    }
  }

  async function upload(file: File) {
    setNotice("");
    try {
      const saved = await api.uploadCv(file);
      setDocuments((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
      setSelectedId(saved.id);
      setNotice(
        saved.kind === "master"
          ? "Master CV stored. This file will not be overwritten."
          : "File stored separately. The master CV was not changed.",
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not store the file.");
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="My CVs"
        title="Master file and versions"
        description="The first upload is the master file. Later uploads are stored as separate files and do not replace it."
      />
      {notice ? (
        <p role="status" className="mb-4 text-sm text-primary">
          {notice}
        </p>
      ) : null}
      {!ready && !notice ? <p className="mb-4 text-base">Loading CVs…</p> : null}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid gap-3">
          {documents.map((document) => (
            <button
              key={document.id}
              type="button"
              onClick={() => setSelectedId(document.id)}
              className={`rounded-xl p-4 text-left border border-border ${
                document.id === selected?.id ? "bg-accent" : "bg-card"
              }`}
            >
              <span className="text-xs font-medium tracking-[0.14em] text-muted-foreground uppercase">
                {kindLabel[document.kind]}
              </span>
              <span className="mt-1 block font-medium">{document.name}</span>
              <span className="mt-1 block text-sm text-muted-foreground">
                {document.format} · {formatDate(document.updatedAt)}
              </span>
            </button>
          ))}
          <label className="cursor-pointer rounded-xl border border-dashed border-border bg-card px-4 py-6 text-sm">
            <span className="font-medium">Upload a PDF or DOCX</span>
            <span className="mt-1 block text-foreground">
              The original file is kept. Fill profile copies its text onto the profile so you can edit it.
            </span>
            <input
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="mt-3 block w-full text-sm"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void upload(file);
              }}
            />
          </label>
        </div>
        {selected ? (
          <Panel>
            <p className="text-xs font-medium tracking-[0.14em] text-muted-foreground uppercase">
              {kindLabel[selected.kind]}
            </p>
            <h2 className="mt-2 text-2xl font-medium">{selected.name}</h2>
            <p className="mt-3 text-sm leading-6">{selected.note}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={filling}
                onClick={() => void fillProfile(selected.id)}
              >
                {filling ? "Reading…" : "Fill profile"}
              </Button>
              <Button
                variant="outline"
                onClick={() => void api.downloadCv(selected.id, selected.name)}
              >
                Download original
              </Button>
            </div>
            <Link href="/profile" className="mt-4 inline-block text-sm font-medium text-primary">
              Open profile
            </Link>
          </Panel>
        ) : ready ? (
          <Panel>
            <h2 className="text-2xl font-medium">No CV stored yet</h2>
            <p className="mt-3 text-sm leading-6">
              The first PDF or DOCX becomes the master file. Nothing is written over it later.
            </p>
          </Panel>
        ) : null}
      </div>
    </>
  );
}
