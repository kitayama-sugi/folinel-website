import { useCallback, useState } from "react";
import {
  createFolder,
  createTag,
  deleteFolder,
  deleteTag,
  updateFolder,
  updateTag,
} from "../api";
import { descendantFolderIds, type NormalizedFolder } from "../model";
import { TaxonomyModal, type TaxonomyModalState } from "../TaxonomyModal";
import type { LibraryFilters } from "./useLibraryFilters";

export function useLibraryTaxonomy(
  refresh: () => void,
  closeItemMenu: () => void,
) {
  const [taxonomyModal, setTaxonomyModal] = useState<TaxonomyModalState | null>(
    null,
  );
  const [taxonomyBusy, setTaxonomyBusy] = useState(false);
  const [taxonomyError, setTaxonomyError] = useState<unknown>();

  const openTaxonomyDialog = useCallback(
    (next: TaxonomyModalState) => {
      closeItemMenu();
      setTaxonomyError(undefined);
      setTaxonomyModal(next);
    },
    [closeItemMenu],
  );

  const runTaxonomyAction = useCallback(
    async (action: () => Promise<unknown>, after?: () => void) => {
      if (taxonomyBusy) return;
      setTaxonomyBusy(true);
      setTaxonomyError(undefined);
      try {
        await action();
        after?.();
        setTaxonomyModal(null);
        refresh();
      } catch (failure) {
        setTaxonomyError(failure);
      } finally {
        setTaxonomyBusy(false);
      }
    },
    [refresh, taxonomyBusy],
  );

  function closeTaxonomyDialog() {
    if (!taxonomyBusy) {
      setTaxonomyModal(null);
      setTaxonomyError(undefined);
    }
  }

  return {
    taxonomyModal,
    taxonomyBusy,
    taxonomyError,
    openTaxonomyDialog,
    closeTaxonomyDialog,
    runTaxonomyAction,
  };
}

export function LibraryTaxonomyDialog({
  taxonomy,
  folders,
  filters,
}: {
  taxonomy: ReturnType<typeof useLibraryTaxonomy>;
  folders: NormalizedFolder[];
  filters: Pick<LibraryFilters, "folder" | "setFolder" | "tag" | "setTag">;
}) {
  const {
    taxonomyModal,
    taxonomyBusy,
    taxonomyError,
    closeTaxonomyDialog,
    runTaxonomyAction,
  } = taxonomy;
  const { folder, setFolder, tag, setTag } = filters;
  if (!taxonomyModal) return null;

  const targetId =
    "folder" in taxonomyModal
      ? taxonomyModal.folder.id
      : "tag" in taxonomyModal
        ? taxonomyModal.tag.id
        : taxonomyModal.kind === "folder-create"
          ? (taxonomyModal.parentId ?? "root")
          : "new";

  return (
    <TaxonomyModal
      key={`${taxonomyModal.kind}-${targetId}`}
      modal={taxonomyModal}
      folders={folders}
      busy={taxonomyBusy}
      error={taxonomyError}
      onClose={closeTaxonomyDialog}
      onSubmitFolderCreate={(name, parentId) =>
        void runTaxonomyAction(() => createFolder(name, parentId))
      }
      onSubmitFolderEdit={(id, name, parentId) =>
        void runTaxonomyAction(() => updateFolder(id, name, parentId))
      }
      onSubmitFolderDelete={(id) => {
        const removedIds = descendantFolderIds(folders, id);
        void runTaxonomyAction(
          () => deleteFolder(id),
          () => {
            if (folder && removedIds.has(folder)) {
              setFolder(undefined);
            }
          },
        );
      }}
      onSubmitTagCreate={(name) =>
        void runTaxonomyAction(() => createTag(name))
      }
      onSubmitTagEdit={(id, name) =>
        void runTaxonomyAction(() => updateTag(id, name))
      }
      onSubmitTagDelete={(id) =>
        void runTaxonomyAction(
          () => deleteTag(id),
          () => {
            if (tag === id) setTag(undefined);
          },
        )
      }
    />
  );
}
