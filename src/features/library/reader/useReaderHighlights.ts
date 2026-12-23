import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  removeHighlight,
  saveHighlight,
  type Anchor,
  type Mark,
  type MarkColor,
  type MarkStyle,
} from "../api";
import { matchesAnnotation } from "../selection/marks";
import { getSessionToken } from "../../auth/session";
import type { CustomSelectionPayload } from "../useReaderSelection";
import {
  readStoredHighlightColor,
  readStoredHighlightStyle,
  writeStoredHighlightPref,
} from "./highlightPreferences";

export function useReaderHighlights({
  entryId,
  marks,
  selection,
  selectionKey,
  onChanged,
  setWriteError,
  clearSelectionRef,
  mounted,
}: {
  entryId: string;
  marks: Mark[];
  selection: CustomSelectionPayload | undefined;
  selectionKey: string;
  onChanged: () => void;
  setWriteError: (failure: unknown) => void;
  clearSelectionRef: RefObject<() => void>;
  mounted: RefObject<boolean>;
}) {
  const [selectionColor, setSelectionColor] = useState<MarkColor>(() =>
    readStoredHighlightColor(),
  );
  const [selectionStyle, setSelectionStyle] = useState<MarkStyle>(() =>
    readStoredHighlightStyle(),
  );
  const [optimisticHighlight, setOptimisticHighlight] = useState<{
    key: string;
    quote: string;
    anchors: Anchor[];
    hasHighlight: boolean;
    color: MarkColor;
    style: MarkStyle;
  } | null>(null);
  const highlightQueue = useRef<Promise<void>>(Promise.resolve());
  const highlightWriteSeq = useRef(0);
  const highlightPendingCount = useRef(0);

  useEffect(() => {
    if (highlightPendingCount.current > 0) return;
    setOptimisticHighlight((current) => {
      if (!current) return null;
      const matched = marks.find((mark) => matchesAnnotation(mark, current));
      const converged = current.hasHighlight
        ? Boolean(
            matched?.has_highlight &&
            matched.color === current.color &&
            matched.style === current.style,
          )
        : !matched?.has_highlight;
      return converged ? null : current;
    });
  }, [marks]);

  const performHighlightWrite = useCallback(
    (operation: () => Promise<unknown>) => {
      const seq = ++highlightWriteSeq.current;
      const token = getSessionToken();
      highlightPendingCount.current += 1;
      setWriteError(undefined);
      const task = highlightQueue.current.then(async () => {
        try {
          if (!token || token !== getSessionToken()) return false;
          await operation();
          if (!mounted.current) return true;
          onChanged();
          return true;
        } catch (failure) {
          if (mounted.current) setWriteError(failure);
          return false;
        } finally {
          highlightPendingCount.current = Math.max(
            0,
            highlightPendingCount.current - 1,
          );
        }
      });
      highlightQueue.current = task.then(
        () => undefined,
        () => undefined,
      );
      return task.then((ok) => ({
        ok,
        isLatest: seq === highlightWriteSeq.current,
      }));
    },
    [mounted, onChanged, setWriteError],
  );

  const effectiveMarks = useMemo(() => {
    if (!optimisticHighlight) return marks;
    const index = marks.findIndex((mark) =>
      matchesAnnotation(mark, optimisticHighlight),
    );
    if (index >= 0) {
      const existing = marks[index]!;
      const updated: Mark = {
        ...existing,
        has_highlight: optimisticHighlight.hasHighlight,
        color: optimisticHighlight.color,
        style: optimisticHighlight.style,
      };
      const next = [...marks];
      next[index] = updated;
      return next;
    }
    if (!optimisticHighlight.hasHighlight) return marks;
    return [
      ...marks,
      {
        id: `optimistic-${optimisticHighlight.key}`,
        quote: optimisticHighlight.quote,
        color: optimisticHighlight.color,
        style: optimisticHighlight.style,
        has_highlight: true,
        anchors: optimisticHighlight.anchors,
        created_at: Math.floor(Date.now() / 1000),
      },
    ];
  }, [marks, optimisticHighlight]);

  const activeMark = useMemo(() => {
    if (!selection) return undefined;
    return effectiveMarks.find(
      (mark) =>
        (mark.has_highlight || Boolean(mark.note?.trim())) &&
        matchesAnnotation(mark, selection),
    );
  }, [effectiveMarks, selection]);

  const isSelectionHighlighted = Boolean(activeMark?.has_highlight);
  const activeHighlightColor = activeMark?.has_highlight
    ? activeMark.color
    : selectionColor;
  const activeHighlightStyle = activeMark?.has_highlight
    ? activeMark.style
    : selectionStyle;
  const activeThoughtText = activeMark?.note?.trim() ?? "";

  useEffect(() => {
    if (activeMark?.has_highlight) {
      setSelectionColor(activeMark.color);
      setSelectionStyle(activeMark.style);
    }
  }, [activeMark?.color, activeMark?.has_highlight, activeMark?.style]);

  async function toggleHighlightSelection() {
    if (!selection) return;
    const { quote, anchors, source } = selection;
    const key = selectionKey;
    if (isSelectionHighlighted) {
      const nextOptimistic = {
        key,
        quote,
        anchors,
        hasHighlight: false,
        color: activeHighlightColor,
        style: activeHighlightStyle,
      };
      setOptimisticHighlight(nextOptimistic);
      const { ok, isLatest } = await performHighlightWrite(() =>
        removeHighlight(entryId, quote, anchors),
      );
      if (!ok) {
        if (mounted.current && isLatest) setOptimisticHighlight(null);
        return;
      }
      if (isLatest && source === "mark" && !activeThoughtText) {
        clearSelectionRef.current();
      }
      return;
    }

    const color = selectionColor;
    const style = selectionStyle;
    writeStoredHighlightPref(color, style);
    setOptimisticHighlight({
      key,
      quote,
      anchors,
      hasHighlight: true,
      color,
      style,
    });
    const { ok, isLatest } = await performHighlightWrite(() =>
      saveHighlight(entryId, quote, anchors, color, style),
    );
    if (!ok && mounted.current && isLatest) {
      setOptimisticHighlight(null);
    }
  }

  async function updateHighlightAppearance(
    nextColor: MarkColor,
    nextStyle: MarkStyle,
  ) {
    setSelectionColor(nextColor);
    setSelectionStyle(nextStyle);
    writeStoredHighlightPref(nextColor, nextStyle);
    if (!selection) return;
    if (
      isSelectionHighlighted &&
      activeHighlightColor === nextColor &&
      activeHighlightStyle === nextStyle
    ) {
      return;
    }
    const { quote, anchors } = selection;
    setOptimisticHighlight({
      key: selectionKey,
      quote,
      anchors,
      hasHighlight: true,
      color: nextColor,
      style: nextStyle,
    });
    const { ok, isLatest } = await performHighlightWrite(() =>
      saveHighlight(entryId, quote, anchors, nextColor, nextStyle),
    );
    if (!ok && mounted.current && isLatest) {
      setOptimisticHighlight(null);
    }
  }

  const selectHighlightStyle = useCallback((mark: Mark) => {
    if (mark.has_highlight) {
      setSelectionColor(mark.color);
      setSelectionStyle(mark.style);
    }
  }, []);

  function clearOptimisticHighlight() {
    setOptimisticHighlight(null);
  }

  return {
    effectiveMarks,
    activeMark,
    activeThoughtText,
    activeHighlightColor,
    activeHighlightStyle,
    isSelectionHighlighted,
    selectHighlightStyle,
    clearOptimisticHighlight,
    toggleHighlightSelection,
    updateHighlightAppearance,
  };
}
