import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { sessionRevision, useSessionToken } from "../features/auth/session";
import { LibraryPage } from "../features/library/LibraryPage";
import { buildSocialMeta } from "../lib/site";
import * as m from "../paraglide/messages.js";

export const Route = createFileRoute("/library")({
  validateSearch: (search: Record<string, unknown>) => ({
    read:
      typeof search.read === "string" && search.read.length <= 128
        ? search.read
        : undefined,
  }),
  head: () => ({
    meta: [
      { name: "referrer", content: "no-referrer" },
      ...buildSocialMeta({
        title: m.library_title(),
        description: m.library_description(),
        pathname: "/library",
        noIndex: true,
      }),
    ],
  }),
  component: LibraryRoute,
});

function LibraryRoute() {
  const token = useSessionToken();
  const { read } = Route.useSearch();
  const navigate = useNavigate();
  const onRead = useCallback(
    (id: string | undefined) =>
      void navigate({ to: "/library", search: { read: id } }),
    [navigate],
  );
  return (
    <LibraryPage
      key={sessionRevision()}
      token={token}
      read={read}
      onRead={onRead}
    />
  );
}
