import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ApiError } from "../../lib/api";
import { getAccountSession } from "./api";
import { authCompletionDestination } from "../extension-login/api";
import {
  getSessionToken,
  sessionRevision,
  setSessionEmail,
  setSessionToken,
  useSessionEmail,
  useSessionToken,
} from "./session";

export function useAuthCompletion(extensionCode?: string, library?: string) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async (token: string, email?: string) => {
    await Promise.all([
      queryClient.cancelQueries({ queryKey: ["account"] }),
      queryClient.cancelQueries({ queryKey: ["library"] }),
    ]);
    queryClient.removeQueries({ queryKey: ["account"] });
    queryClient.removeQueries({ queryKey: ["library"] });
    setSessionToken(token, email);
    if (!extensionCode && library !== undefined) {
      await navigate({
        to: "/library",
        search: { read: library || undefined },
        replace: true,
      });
      return;
    }
    await navigate({
      ...authCompletionDestination(extensionCode),
      replace: true,
    });
  };
}

export function useNavAccount() {
  const token = useSessionToken();
  const cachedEmail = useSessionEmail();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const activeToken = hydrated ? token : null;
  const session = useQuery({
    queryKey: ["account", "session", sessionRevision()],
    queryFn: ({ signal }) => getAccountSession(signal),
    enabled: Boolean(activeToken),
    retry: false,
    staleTime: 30_000,
  });

  useEffect(() => {
    const email = session.data?.user.email;
    if (activeToken && activeToken === getSessionToken() && email) {
      setSessionEmail(email);
    }
  }, [activeToken, session.data?.user.email]);

  const email = activeToken ? (session.data?.user.email ?? cachedEmail) : null;
  return {
    signedIn: Boolean(activeToken),
    email,
  };
}

export function useResendCountdown() {
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!until) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= until) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [until]);
  const remaining = Math.max(0, Math.ceil((until - now) / 1000));
  return {
    remaining,
    start: (seconds: number) => {
      const current = Date.now();
      setNow(current);
      setUntil(seconds > 0 ? current + seconds * 1000 : 0);
    },
  };
}

export function retrySeconds(error: unknown) {
  return error instanceof ApiError ? error.retryAfter : 0;
}
