import type {
  ActivityItem,
  Application,
  ApplicationListItem,
  FollowUp,
  Candidate,
  CvDocument,
  Job,
  JobSourceSetting,
  ProfileImport,
  SearchProfile,
} from "@/lib/types";

const base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3010";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      ...init,
      headers,
      credentials: "include",
    });
  } catch {
    throw new ApiError(0, "The API is not reachable. Start it on port 3010.");
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string | string[] } | null;
    const message = Array.isArray(body?.message)
      ? body.message.join(" ")
      : body?.message;
    throw new ApiError(response.status, message || `Request failed (${response.status}).`);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  me: async () => {
    try {
      return await request<{ id: string; email: string }>("/auth/me");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },
  login: (email: string, password: string) =>
    request<{ id: string; email: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  register: (input: {
    email: string;
    password: string;
    name: string;
    location: string;
    titles: string;
    skills: string;
    workplace: string;
    workAuthorization: string;
    locations?: string;
    excluded?: string;
  }) =>
    request<{ id: string; email: string }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  logout: () => request<{ ok: boolean }>("/auth/logout", { method: "POST" }),
  profile: () => request<Candidate>("/profile"),
  saveProfile: (profile: Candidate) =>
    request<Candidate>("/profile", {
      method: "PUT",
      body: JSON.stringify(profile),
    }),
  importCv: (file: File) => {
    const body = new FormData();
    body.set("file", file);
    return request<ProfileImport>("/profile/import", { method: "POST", body });
  },
  importStoredCv: (id: string) =>
    request<ProfileImport>(`/profile/import/${id}`, { method: "POST" }),
  searchProfiles: () => request<SearchProfile[]>("/search-profiles"),
  createSearchProfile: () =>
    request<SearchProfile>("/search-profiles", {
      method: "POST",
      body: JSON.stringify({}),
    }),
  saveSearchProfile: (profile: SearchProfile) =>
    request<SearchProfile>(`/search-profiles/${profile.id}`, {
      method: "PUT",
      body: JSON.stringify(profile),
    }),
  documents: () => request<CvDocument[]>("/documents"),
  uploadCv: (file: File) => {
    const body = new FormData();
    body.set("file", file);
    return request<CvDocument>("/documents", { method: "POST", body });
  },
  downloadCv: async (id: string, name: string) => {
    const response = await fetch(`${base}/documents/${id}/file`, {
      credentials: "include",
    });
    if (!response.ok) throw new ApiError(response.status, "Could not download the original file.");
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  },
  jobs: () => request<Job[]>("/jobs"),
  job: (id: string) => request<Job>(`/jobs/${id}`),
  discover: () =>
    request<{ added: number; found: number; message: string }>("/discovery/run", {
      method: "POST",
    }),
  sources: () => request<JobSourceSetting[]>("/sources"),
  setSource: (key: string, enabled: boolean) =>
    request<JobSourceSetting[]>(`/sources/${key}`, {
      method: "PUT",
      body: JSON.stringify({ enabled }),
    }),
  activity: () => request<ActivityItem[]>("/activity"),
  dashboard: () =>
    request<{
      name: string;
      jobCount: number;
      sources: Record<string, number>;
      applicationCount: number;
      followUpCount: number;
      latest: ActivityItem | null;
    }>("/dashboard"),
  applications: () => request<ApplicationListItem[]>("/applications"),
  application: (id: string) => request<Application>(`/applications/${id}`),
  prepareApplication: (jobId: string) =>
    request<Application>(`/jobs/${jobId}/application`, { method: "POST" }),
  saveApplication: (
    id: string,
    draft: Pick<Application, "cv" | "coverLetter" | "answers">,
  ) =>
    request<Application>(`/applications/${id}`, {
      method: "PUT",
      body: JSON.stringify(draft),
    }),
  approveApplication: (id: string, acknowledgeUncertain = false) =>
    request<Application>(`/applications/${id}/approve`, {
      method: "POST",
      body: JSON.stringify({ acknowledgeUncertain }),
    }),
  rejectApplication: (id: string) =>
    request<Application>(`/applications/${id}/reject`, { method: "POST" }),
  saveApplicationForLater: (id: string) =>
    request<Application>(`/applications/${id}/save`, { method: "POST" }),
  reopenApplication: (id: string) =>
    request<Application>(`/applications/${id}/reopen`, { method: "POST" }),
  recordAttempt: (id: string, result: "attempted" | "failed", note: string) =>
    request<Application>(`/applications/${id}/attempts`, {
      method: "POST",
      body: JSON.stringify({ result, note }),
    }),
  confirmSubmission: (id: string, evidence: string) =>
    request<Application>(`/applications/${id}/confirm`, {
      method: "POST",
      body: JSON.stringify({ evidence }),
    }),
  recordInterview: (id: string) =>
    request<Application>(`/applications/${id}/interview`, { method: "POST" }),
  withdrawApplication: (id: string) =>
    request<Application>(`/applications/${id}/withdraw`, { method: "POST" }),
  downloadDraft: async (id: string, kind: "cv" | "letter") => {
    const path = kind === "cv" ? "cv.pdf" : "letter.pdf";
    const name = kind === "cv" ? "tailored-cv.pdf" : "cover-letter.pdf";
    const response = await fetch(`${base}/applications/${id}/${path}`, {
      credentials: "include",
    });
    if (!response.ok) throw new ApiError(response.status, "Could not download the document.");
    const header = response.headers.get("Content-Disposition") ?? "";
    const named = header.match(/filename="([^"]+)"/)?.[1];
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = named || name;
    link.click();
    URL.revokeObjectURL(url);
  },
  followUps: () => request<FollowUp[]>("/follow-ups"),
  saveFollowUp: (id: string, input: { note?: string; due?: string; completed?: boolean }) =>
    request<FollowUp>(`/follow-ups/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    }),
  agent: () => request<{ paused: boolean; schedule: string }>("/agent"),
  saveAgent: (input: { paused?: boolean; schedule?: string }) =>
    request<{ paused: boolean; schedule: string }>("/agent", {
      method: "PUT",
      body: JSON.stringify(input),
    }),
};
