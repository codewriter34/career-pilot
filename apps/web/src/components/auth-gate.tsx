"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { api } from "@/lib/api";

type Status = "loading" | "in" | "out";

type AuthContextValue = {
  email?: string;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: Parameters<typeof api.register>[0]) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("Sign-in is not ready.");
  return value;
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [status, setStatus] = useState<Status>("loading");
  const [email, setEmail] = useState<string>();

  useEffect(() => {
    let cancelled = false;
    api
      .me()
      .then((user) => {
        if (cancelled) return;
        setEmail(user?.email);
        setStatus(user ? "in" : "out");
      })
      .catch(() => {
        if (!cancelled) setStatus("out");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (status === "out" && pathname !== "/login") router.replace("/login");
    if (status === "in" && pathname === "/login") router.replace("/");
  }, [pathname, router, status]);

  async function signIn(nextEmail: string, password: string) {
    const user = await api.login(nextEmail, password);
    setEmail(user.email);
    setStatus("in");
  }

  async function signUp(input: Parameters<typeof api.register>[0]) {
    const user = await api.register(input);
    setEmail(user.email);
    setStatus("in");
  }

  async function signOut() {
    await api.logout();
    setEmail(undefined);
    setStatus("out");
    router.replace("/login");
  }

  const waiting =
    status === "loading" ||
    (status === "out" && pathname !== "/login") ||
    (status === "in" && pathname === "/login");

  return (
    <AuthContext.Provider value={{ email, signIn, signUp, signOut }}>
      {pathname === "/login" ? (
        <div className="min-h-screen bg-background">{children}</div>
      ) : (
        <AppShell>{children}</AppShell>
      )}
      {waiting ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background px-6 text-base text-foreground">
          Checking sign-in…
        </div>
      ) : null}
    </AuthContext.Provider>
  );
}
