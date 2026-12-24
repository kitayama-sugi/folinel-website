import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { currentMembership, getMemberships } from "../../account/api";
import { signOut } from "../../auth/api";
import { useNavAccount } from "../../auth/hooks";
import {
  getSessionToken,
  sessionRevision,
  setSessionToken,
} from "../../auth/session";
import { ApiError } from "../../../lib/api";
import * as m from "../../../paraglide/messages.js";

export function useLibraryAccount(token: string | null) {
  const localPreview = Boolean(import.meta.env.DEV && !token);
  const queryClient = useQueryClient();
  const { email: navEmail } = useNavAccount();

  const memberships = useQuery({
    queryKey: ["account", "memberships", sessionRevision()],
    queryFn: ({ signal }) => getMemberships(signal),
    enabled: Boolean(token) && !localPreview,
    retry: false,
    staleTime: 30_000,
  });
  const membership = currentMembership(memberships.data);
  const planIsPaid = localPreview || membership.label !== "Free";
  const planLabel = localPreview
    ? "Local"
    : memberships.data
      ? planIsPaid
        ? membership.label
        : m.library_plan_free()
      : "—";
  const email = localPreview ? "local@lateron.dev" : navEmail;

  const logout = useMutation({
    mutationFn: async () => {
      try {
        await signOut();
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 401)) throw error;
      }
      if (token !== getSessionToken()) return;
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["account"] }),
        queryClient.cancelQueries({ queryKey: ["library"] }),
      ]);
      if (token !== getSessionToken()) return;
      queryClient.removeQueries({ queryKey: ["account"] });
      queryClient.removeQueries({ queryKey: ["library"] });
      setSessionToken(null);
    },
  });

  return {
    email,
    planIsPaid,
    planLabel,
    planExpiresAt: membership.expiresAt,
    logout,
  };
}
