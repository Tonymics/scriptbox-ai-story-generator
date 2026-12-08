"use client";

import React, { useEffect, useMemo, useState } from "react";
import { countWords } from "@/lib/story-prompt";
import { SavedStory } from "@/lib/story-types";
import { BookOpenIcon, CloseIcon, StarIcon, TrashIcon } from "./Icons";

interface LibraryDrawerProps {
  isOpen: boolean;
  stories: SavedStory[];
  activeStoryId: string | null;
  onSelectStory: (story: SavedStory) => void;
  onToggleFavorite: (id: string) => void;
  onDeleteStory: (id: string) => void;
  onClose: () => void;
}

export function LibraryDrawer({
  isOpen,
  stories,
  activeStoryId,
  onSelectStory,
  onToggleFavorite,
  onDeleteStory,
  onClose,
}: LibraryDrawerProps) {
  const [search, setSearch] = useState("");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  const categories = useMemo(() => {
    const names = Array.from(new Set(stories.map((s) => s.categoryName)));
    return names.sort((a, b) => a.localeCompare(b));
  }, [stories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stories.filter((story) => {
      if (onlyFavorites && !story.favorite) return false;
      if (categoryFilter !== "ALL" && story.categoryName !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        story.title.toLowerCase().includes(q) ||
        story.categoryName.toLowerCase().includes(q) ||
        story.content.toLowerCase().includes(q)
      );
    });
  }, [stories, search, onlyFavorites, categoryFilter]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Story Archive"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-[var(--border)] bg-[var(--bg-elevated)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <BookOpenIcon className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-sm font-semibold text-[var(--fg)]">
              Story Archive ({stories.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--fg-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--fg)]"
            aria-label="Close archive"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5 border-b border-[var(--border)] px-5 py-3">
          <input
            id="archive-search-input"
            name="archiveSearch"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search titles, categories, or text..."
            aria-label="Search story archive"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--ring)]"
          />

          <div className="flex items-center gap-2">
            <select
              id="archive-category-filter"
              name="archiveCategoryFilter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--fg)] outline-none"
              aria-label="Filter by category"
            >
              <option value="ALL">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyFavorites((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                onlyFavorites
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)]"
              }`}
            >
              <StarIcon className="h-3.5 w-3.5" filled={onlyFavorites} />
              Favorites
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {filtered.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <p className="text-sm font-medium text-[var(--fg)]">
                {stories.length === 0
                  ? "Your archive is empty"
                  : "No matching stories"}
              </p>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">
                {stories.length === 0
                  ? "Generated stories are automatically saved here for reading, exporting, or continuing later."
                  : "Try clearing your search or category filter."}
              </p>
            </div>
          ) : (
            filtered.map((story) => {
              const isSelected = story.id === activeStoryId;
              const words = countWords(story.content);
              return (
                <div
                  key={story.id}
                  className={`group rounded-xl border p-3.5 transition ${
                    isSelected
                      ? "border-[var(--accent)] bg-[var(--accent-soft)]/50"
                      : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectStory(story);
                        onClose();
                      }}
                      className="flex-1 text-left"
                    >
                      <span className="inline-block rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--accent)]">
                        {story.categoryName}
                      </span>
                      <h3 className="font-story mt-1.5 text-base font-medium leading-snug text-[var(--fg)]">
                        {story.title}
                      </h3>
                      <p className="mt-1 text-[11px] text-[var(--fg-muted)]">
                        {words} words · {story.tone} ·{" "}
                        {new Date(story.updatedAt).toLocaleDateString()}
                      </p>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(story.id)}
                        className={`rounded-lg p-1.5 transition ${
                          story.favorite
                            ? "text-amber-500"
                            : "text-[var(--fg-muted)] opacity-60 hover:opacity-100"
                        }`}
                        aria-label={
                          story.favorite ? "Remove from favorites" : "Favorite story"
                        }
                      >
                        <StarIcon className="h-3.5 w-3.5" filled={Boolean(story.favorite)} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteStory(story.id)}
                        className="rounded-lg p-1.5 text-[var(--fg-muted)] opacity-60 transition hover:bg-red-500/10 hover:text-red-500 hover:opacity-100"
                        aria-label="Delete story"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
