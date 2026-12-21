import { X } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { errorMessage } from "../../lib/api";
import {
  descendantFolderIds,
  type NormalizedFolder,
  type NormalizedTag,
} from "./model";
import * as m from "../../paraglide/messages.js";

export type TaxonomyModalState =
  | { kind: "folder-create"; parentId?: string | null }
  | { kind: "folder-edit"; folder: NormalizedFolder }
  | { kind: "folder-delete"; folder: NormalizedFolder }
  | { kind: "tag-create" }
  | { kind: "tag-edit"; tag: NormalizedTag }
  | { kind: "tag-delete"; tag: NormalizedTag };

export interface TaxonomyModalProps {
  modal: TaxonomyModalState;
  folders: NormalizedFolder[];
  busy: boolean;
  error: unknown;
  onClose: () => void;
  onSubmitFolderCreate: (name: string, parentId: string | null) => void;
  onSubmitFolderEdit: (
    id: string,
    name: string,
    parentId: string | null,
  ) => void;
  onSubmitFolderDelete: (id: string) => void;
  onSubmitTagCreate: (name: string) => void;
  onSubmitTagEdit: (id: string, name: string) => void;
  onSubmitTagDelete: (id: string) => void;
}

export function TaxonomyModal({
  modal,
  folders,
  busy,
  error,
  onClose,
  onSubmitFolderCreate,
  onSubmitFolderEdit,
  onSubmitFolderDelete,
  onSubmitTagCreate,
  onSubmitTagEdit,
  onSubmitTagDelete,
}: TaxonomyModalProps) {
  const [name, setName] = useState(() => {
    if (modal.kind === "folder-edit") return modal.folder.name;
    if (modal.kind === "tag-edit") return modal.tag.name;
    return "";
  });
  const [parentId, setParentId] = useState<string>(() => {
    if (modal.kind === "folder-create") return modal.parentId ?? "";
    if (modal.kind === "folder-edit") return modal.folder.parentId ?? "";
    return "";
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, onClose]);

  const excludedParents = useMemo(() => {
    if (modal.kind !== "folder-edit") return new Set<string>();
    return descendantFolderIds(folders, modal.folder.id);
  }, [folders, modal]);

  const parentOptions = useMemo(
    () => folders.filter((item) => !excludedParents.has(item.id)),
    [excludedParents, folders],
  );

  const isDelete =
    modal.kind === "folder-delete" || modal.kind === "tag-delete";
  const isFolderForm =
    modal.kind === "folder-create" || modal.kind === "folder-edit";
  const showParentPicker =
    modal.kind === "folder-edit" ||
    (modal.kind === "folder-create" && Boolean(modal.parentId));
  const title = (() => {
    switch (modal.kind) {
      case "folder-create":
        return modal.parentId
          ? m.library_subfolder_new()
          : m.library_folder_new();
      case "folder-edit":
        return m.library_folder_edit();
      case "folder-delete":
        return m.library_folder_delete();
      case "tag-create":
        return m.library_tag_new();
      case "tag-edit":
        return m.library_tag_edit();
      case "tag-delete":
        return m.library_tag_delete();
    }
  })();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    switch (modal.kind) {
      case "folder-create":
        if (!name.trim()) return;
        onSubmitFolderCreate(
          name.trim(),
          showParentPicker ? parentId || null : null,
        );
        return;
      case "folder-edit":
        if (!name.trim()) return;
        onSubmitFolderEdit(modal.folder.id, name.trim(), parentId || null);
        return;
      case "folder-delete":
        onSubmitFolderDelete(modal.folder.id);
        return;
      case "tag-create":
        if (!name.trim()) return;
        onSubmitTagCreate(name.trim());
        return;
      case "tag-edit":
        if (!name.trim()) return;
        onSubmitTagEdit(modal.tag.id, name.trim());
        return;
      case "tag-delete":
        onSubmitTagDelete(modal.tag.id);
        return;
    }
  }

  return (
    <div
      className="composer-backdrop"
      role="presentation"
      onMouseDown={() => {
        if (!busy) onClose();
      }}
    >
      <form
        className="composer taxonomy-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="composer-head">
          <strong>{title}</strong>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            disabled={busy}
            aria-label={m.library_close()}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="taxonomy-modal-body">
          {isDelete ? (
            <p className="taxonomy-delete-copy">
              {modal.kind === "folder-delete"
                ? m.library_folder_delete_confirm({ name: modal.folder.name })
                : m.library_tag_delete_confirm({ name: modal.tag.name })}
            </p>
          ) : (
            <>
              <label className="taxonomy-field">
                <span>
                  {isFolderForm
                    ? m.library_folder_name()
                    : m.library_tag_name()}
                </span>
                <input
                  type="text"
                  autoFocus
                  maxLength={80}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={
                    isFolderForm
                      ? m.library_folder_name_placeholder()
                      : m.library_tag_name_placeholder()
                  }
                />
              </label>

              {showParentPicker && (
                <label className="taxonomy-field">
                  <span>{m.library_folder_parent()}</span>
                  <select
                    value={parentId}
                    onChange={(event) => setParentId(event.target.value)}
                  >
                    <option value="">{m.library_folder_parent_none()}</option>
                    {parentOptions.map((item) => (
                      <option key={item.id} value={item.id}>
                        {"\u00A0\u00A0".repeat(item.depth)}
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </>
          )}

          {error != null && (
            <p className="form-notice" role="alert">
              {errorMessage(error)}
            </p>
          )}
        </div>

        <div className="composer-actions">
          <button
            type="button"
            className="cta-secondary"
            onClick={onClose}
            disabled={busy}
          >
            {m.library_cancel()}
          </button>
          <button
            type="submit"
            className={isDelete ? "cta-danger" : "cta-primary"}
            disabled={busy || (!isDelete && !name.trim())}
          >
            {isDelete ? m.library_delete() : m.library_save()}
          </button>
        </div>
      </form>
    </div>
  );
}
