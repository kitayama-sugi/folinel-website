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
  const queryClient = useQueryClient();
  const { email } = useNavAccount();

  const memberships = useQuery({
    queryKey: ["account", "memberships", sessionRevision()],
    queryFn: ({ signal }) => getMemberships(signal),
    enabled: Boolean(token),
    retry: false,
    staleTime: 30_000,
  });
  const membership = currentMembership(memberships.data);
  const planIsPaid = membership.label !== "Free";
  const planLabel = memberships.data
    ? planIsPaid
      ? membership.label
      : m.library_plan_free()
    : "—";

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
