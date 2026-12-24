import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createLibraryLoader,
  setEntryFlag,
  watchLibraryEvents,
  type LibrarySnapshot,
} from "../api";
import { sessionRevision } from "../../auth/session";

function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    if (typeof window === "undefined") return;
    setOnline(navigator.onLine !== false);
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);
  return online;
}

export function useLibraryData(token: string | null) {
  const localPreview = Boolean(import.meta.env.DEV && !token);
  const [previewSnapshot, setPreviewSnapshot] = useState<LibrarySnapshot | null>(
    null,
  );
  const previewApplyFlagRef = useRef<
    | ((
        snapshot: LibrarySnapshot,
        entryId: string,
        field: "is_read" | "is_starred" | "is_archived",
        nextValue: boolean,
      ) => LibrarySnapshot)
    | null
  >(null);

  useEffect(() => {
    if (!import.meta.env.DEV || token) return;
    let cancelled = false;
    void import("../localPreview").then((mod) => {
      if (cancelled) return;
      previewApplyFlagRef.current = mod.applyLocalPreviewFlag;
      setPreviewSnapshot((current) => current ?? mod.createLocalPreviewSnapshot());
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const queryClient = useQueryClient();
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const writing = useRef(false);
  const [actionError, setActionError] = useState<unknown>();
  const isOnline = useOnlineStatus();
  const [loadLibrary] = useState(createLibraryLoader);
  const revision = sessionRevision();
  const queryKey = useMemo(() => ["library", revision], [revision]);
  const remoteLibrary = useQuery({
    queryKey,
    queryFn: ({ signal }) => loadLibrary(signal),
    enabled: Boolean(token) && !localPreview,
    refetchInterval: 30_000,
    refetchOnReconnect: "always",
    retry: false,
  });

  const library = localPreview
    ? {
        data: previewSnapshot ?? undefined,
        error: null,
        isPending: previewSnapshot === null,
        isFetching: false,
        isError: false,
        isRefetchError: false,
        dataUpdatedAt: previewSnapshot ? 1 : 0,
        errorUpdatedAt: 0,
      }
    : remoteLibrary;

  const pending = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const refresh = useCallback(() => {
    if (localPreview) {
      setActionError(undefined);
      return;
    }
    if (revision !== sessionRevision()) return;
    pending.current = false;
    window.clearTimeout(timer.current);
    timer.current = undefined;
    void queryClient.invalidateQueries({ queryKey }, { cancelRefetch: false });
  }, [localPreview, queryClient, queryKey, revision]);

  // Coalesce write echoes. If a snapshot is in flight, follow it once so an
  // update arriving after its snapshot was taken is never lost.
  const scheduleRefresh = useCallback(() => {
    if (localPreview) return;
    if (revision !== sessionRevision() || timer.current !== undefined) return;
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      if (queryClient.isFetching({ queryKey })) pending.current = true;
      else refresh();
    }, 60);
  }, [localPreview, queryClient, queryKey, refresh, revision]);

  useEffect(() => {
    if (!localPreview && !library.isFetching && pending.current) refresh();
  }, [
    localPreview,
    library.isFetching,
    library.dataUpdatedAt,
    library.errorUpdatedAt,
    refresh,
  ]);

  useEffect(() => {
    if (!token || localPreview) return;
    const stop = watchLibraryEvents(scheduleRefresh);
    return () => {
      stop();
      window.clearTimeout(timer.current);
      timer.current = undefined;
    };
  }, [localPreview, scheduleRefresh, token]);

  const handleToggleFlag = useCallback(
    async (
      entryId: string,
      field: "is_read" | "is_starred" | "is_archived",
      nextValue: boolean,
    ) => {
      if (localPreview) {
        const applyFlag = previewApplyFlagRef.current;
        if (applyFlag) {
          setPreviewSnapshot((current) =>
            current ? applyFlag(current, entryId, field, nextValue) : current,
          );
        }
        return;
      }
      if (writing.current || revision !== sessionRevision()) return;
      writing.current = true;
      setMutatingId(entryId);
      setActionError(undefined);
      try {
        await setEntryFlag(entryId, field, nextValue);
        scheduleRefresh();
      } catch (failure) {
        setActionError(failure);
      } finally {
        writing.current = false;
        setMutatingId(null);
      }
    },
    [localPreview, revision, scheduleRefresh],
  );

  return {
    library,
    refresh,
    scheduleRefresh,
    isOnline,
    mutatingId,
    actionError,
    setActionError,
    handleToggleFlag,
  };
}
