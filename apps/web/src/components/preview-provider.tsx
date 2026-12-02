"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api } from "@/lib/api";
import type { Application, ApplicationStatus } from "@/lib/types";

type PreviewValue = {
  paused: boolean;
  setPaused: (paused: boolean) => void;
  statusFor: (id: string, fallback: ApplicationStatus) => ApplicationStatus;
  setStatus: (id: string, status: ApplicationStatus) => void;
  tracked: Application[];
  track: (application: Application) => void;
};

const PreviewContext = createContext<PreviewValue | null>(null);

export function PreviewProvider({ children }: { children: ReactNode }) {
  const [paused, setPausedState] = useState(false);
  const [statusById, setStatusById] = useState<Record<string, ApplicationStatus>>(
    {},
  );
  const [tracked, setTracked] = useState<Application[]>([]);

  useEffect(() => {
    let cancelled = false;
    api
      .agent()
      .then((setting) => {
        if (!cancelled) setPausedState(setting.paused);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<PreviewValue>(
    () => ({
      paused,
      setPaused: (next) => {
        setPausedState(next);
        void api.saveAgent({ paused: next }).catch(() => setPausedState(!next));
      },
      statusFor: (id, fallback) => statusById[id] ?? fallback,
      setStatus: (id, status) =>
        setStatusById((current) => ({ ...current, [id]: status })),
      tracked,
      track: (application) =>
        setTracked((current) =>
          current.some((item) => item.id === application.id)
            ? current
            : [...current, application],
        ),
    }),
    [paused, statusById, tracked],
  );

  return (
    <PreviewContext.Provider value={value}>{children}</PreviewContext.Provider>
  );
}

export function usePreview() {
  const value = useContext(PreviewContext);
  if (!value) {
    throw new Error("usePreview must be used inside PreviewProvider");
  }
  return value;
}
