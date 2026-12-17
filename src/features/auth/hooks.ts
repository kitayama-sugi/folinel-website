import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ApiError } from "../../lib/api";
import { setSessionToken } from "./session";

export function useAuthCompletion() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async (token: string) => {
    await queryClient.cancelQueries({ queryKey: ["account"] });
    queryClient.removeQueries({ queryKey: ["account"] });
    setSessionToken(token);
    await navigate({ to: "/account", replace: true });
  };
}

export function useResendCountdown() {
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!until) return;
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [until]);
  const remaining = Math.max(0, Math.ceil((until - now) / 1000));
  return {
    remaining,
    start: (seconds: number) => {
      const current = Date.now();
      setNow(current);
      setUntil(current + seconds * 1000);
    },
  };
}

export function retrySeconds(error: unknown) {
  return error instanceof ApiError ? error.retryAfter : 0;
}
