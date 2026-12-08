"use client";

import React, { useEffect, useState } from "react";
import { StoryCategory } from "@/lib/story-types";
import { CloseIcon, SparklesIcon } from "./Icons";

interface CategoryModalProps {
  isOpen: boolean;
  editingCategory: StoryCategory | null;
  initialName?: string;
  initialDescription?: string;
  onSave: (
    category: Omit<StoryCategory, "id" | "isCustom">,
    existingId?: string
  ) => void;
  onClose: () => void;
}

function CategoryModalDialog({
  editingCategory,
  initialName = "",
  initialDescription = "",
  onSave,
  onClose,
}: Omit<CategoryModalProps, "isOpen">) {
  const [name, setName] = useState(
    editingCategory ? editingCategory.name : initialName
  );
  const [description, setDescription] = useState(
    editingCategory ? editingCategory.description : initialDescription
  );
  const [samplePremise, setSamplePremise] = useState(
    editingCategory ? editingCategory.samplePremise : ""
  );
  const [error, setError] = useState("");

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Please give your custom category a name.");
      return;
    }
    onSave(
      {
        name: trimmedName,
        description: description.trim(),
        samplePremise: samplePremise.trim(),
      },
      editingCategory?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <SparklesIcon className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="category-modal-title"
                className="text-base font-semibold text-[var(--fg)]"
              >
                {editingCategory ? "Edit Custom Category" : "Define Custom Category"}
              </h2>
              <p className="text-xs text-[var(--fg-muted)]">
                Create your own genre, world rules, or mashup category
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--fg-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--fg)]"
            aria-label="Close modal"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="custom-category-name"
              className="mb-1.5 block text-xs font-medium text-[var(--fg)]"
            >
              Category Name *
            </label>
            <input
              id="custom-category-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
              placeholder="e.g., Culinary Ghost Mystery, Africanfuturism Heist, Cozy Mecha"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--fg)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--ring)]"
            />
            {error && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="custom-category-desc"
              className="mb-1.5 block text-xs font-medium text-[var(--fg)]"
            >
              World Rules, Tropes & Atmosphere
            </label>
            <textarea
              id="custom-category-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what defines stories in this category: setting, recurring themes, magic/tech rules, or narrative style..."
              className="w-full resize-none rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--fg)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--ring)]"
            />
          </div>

          <div>
            <label
              htmlFor="custom-category-premise"
              className="mb-1.5 block text-xs font-medium text-[var(--fg)]"
            >
              Default Sample Premise (optional)
            </label>
            <input
              id="custom-category-premise"
              type="text"
              value={samplePremise}
              onChange={(e) => setSamplePremise(e.target.value)}
              placeholder="e.g., A midnight pastry chef discovers each tart reveals a patron's deepest regret."
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--fg)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--ring)]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--fg-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--fg)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] transition hover:opacity-90"
            >
              {editingCategory ? "Save Changes" : "Save Category"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function CategoryModal(props: CategoryModalProps) {
  if (!props.isOpen) return null;
  const dialogKey = props.editingCategory?.id ?? `new-${props.initialName ?? ""}`;
  return (
    <CategoryModalDialog
      key={dialogKey}
      editingCategory={props.editingCategory}
      initialName={props.initialName}
      initialDescription={props.initialDescription}
      onSave={props.onSave}
      onClose={props.onClose}
    />
  );
}
