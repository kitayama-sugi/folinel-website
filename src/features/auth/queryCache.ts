import type { QueryKey } from "@tanstack/react-query";

type ScopedQuery = { queryKey: QueryKey };

export function isPrivateQuery({ queryKey }: ScopedQuery): boolean {
  return (
    queryKey[0] === "account" ||
    queryKey[0] === "library" ||
    queryKey[0] === "library-body"
  );
}

export function isRetiredPrivateQuery(
  query: ScopedQuery,
  revision: number,
): boolean {
  const { queryKey } = query;
  // Account keys include a resource; library/body keys put the revision second.
  const queryRevision = queryKey[queryKey[0] === "account" ? 2 : 1];
  return isPrivateQuery(query) && queryRevision !== revision;
}
