"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { countWords, extractTitleAndBody } from "@/lib/story-prompt";
import { useLocalStorageValue } from "@/lib/use-local-storage";
import {
  GEMINI_FREE_MODELS,
  PRESET_CATEGORIES,
  SavedStory,
  STORY_LENGTHS,
  STORY_POVS,
  STORY_TONES,
  StoryCategory,
  StoryLength,
  StoryPOV,
  StoryTone,
} from "@/lib/story-types";
import { ApiKeyModal } from "./ApiKeyModal";
import { CategoryModal } from "./CategoryModal";
import {
  BookOpenIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  EditIcon,
  KeyIcon,
  MoonIcon,
  PlusIcon,
  QuillIcon,
  RefreshIcon,
  SparklesIcon,
  StarIcon,
  StopIcon,
  SunIcon,
  TrashIcon,
} from "./Icons";
import { LibraryDrawer } from "./LibraryDrawer";
import { StoryProse } from "./StoryProse";

const STORAGE_KEYS = {
  customCategories: "scriptbox.customCategories.v1",
  stories: "scriptbox.stories.v1",
  apiKey: "scriptbox.geminiApiKey.v1",
  theme: "scriptbox.theme.v1",
};

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function parseSseBuffer(
  buffer: string,
  onEvent: (eventName: string, data: Record<string, unknown>) => void
): string {
  const blocks = buffer.split(/\r?\n\r?\n/);
  const remainder = blocks.pop() ?? "";

  for (const block of blocks) {
    const lines = block.split(/\r?\n/);
    let eventName = "message";
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length > 0) {
      try {
        const parsed = JSON.parse(dataLines.join("\n")) as Record<string, unknown>;
        onEvent(eventName, parsed);
      } catch {
        // Ignore malformed SSE payload
      }
    }
  }

  return remainder;
}

const EMPTY_CATEGORIES: StoryCategory[] = [];
const EMPTY_STORIES: SavedStory[] = [];

export function StoryStudio() {
  // Hydration-safe persisted state via useSyncExternalStore
  const [customCategories, setCustomCategories] = useLocalStorageValue<
    StoryCategory[]
  >(STORAGE_KEYS.customCategories, EMPTY_CATEGORIES);
  const [stories, setStories] = useLocalStorageValue<SavedStory[]>(
    STORAGE_KEYS.stories,
    EMPTY_STORIES
  );
  const [userApiKey, setUserApiKey] = useLocalStorageValue<string>(
    STORAGE_KEYS.apiKey,
    ""
  );
  const [theme, setTheme] = useLocalStorageValue<"light" | "dark" | null>(
    STORAGE_KEYS.theme,
    null
  );
  const [hasServerKey, setHasServerKey] = useState<boolean | null>(null);

  // Category & Craft controls
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    PRESET_CATEGORIES[0].id
  );
  const [categoryName, setCategoryName] = useState<string>(
    PRESET_CATEGORIES[0].name
  );
  const [categoryDescription, setCategoryDescription] = useState<string>(
    PRESET_CATEGORIES[0].description
  );
  const [premise, setPremise] = useState("");
  const [length, setLength] = useState<StoryLength>("short");
  const [tone, setTone] = useState<StoryTone>("Atmospheric");
  const [pov, setPov] = useState<StoryPOV>("Third Person Limited");
  const [model, setModel] = useState<string>(GEMINI_FREE_MODELS[0].id);

  // Active Manuscript & Streaming state
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [rawContent, setRawContent] = useState<string>("");
  const [usedModel, setUsedModel] = useState<string>(GEMINI_FREE_MODELS[0].id);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [continuationInput, setContinuationInput] = useState("");
  const [copied, setCopied] = useState(false);

  // Modals & drawers
  const [isApiKeyOpen, setIsApiKeyOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<StoryCategory | null>(
    null
  );
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  // Sync DOM theme attribute & check server key status
  useEffect(() => {
    if (theme === "light" || theme === "dark") {
      document.documentElement.setAttribute("data-theme", theme);
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }, [theme]);

  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((res) => res.json())
      .then((data: { hasServerKey?: boolean }) => {
        if (active) setHasServerKey(Boolean(data.hasServerKey));
      })
      .catch(() => {
        if (active) setHasServerKey(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const persistStories = useCallback(
    (next: SavedStory[]) => {
      setStories(next);
    },
    [setStories]
  );

  const persistCustomCategories = useCallback(
    (next: StoryCategory[]) => {
      setCustomCategories(next);
    },
    [setCustomCategories]
  );

  const handleSaveApiKey = (nextKey: string) => {
    setUserApiKey(nextKey);
  };

  const toggleTheme = () => {
    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    const current = theme ?? (prefersDark ? "dark" : "light");
    const next = current === "dark" ? "light" : "dark";
    setTheme(next);
  };

  const allCategories = useMemo(
    () => [...customCategories, ...PRESET_CATEGORIES],
    [customCategories]
  );

  const selectedCategoryObj = useMemo(
    () => allCategories.find((cat) => cat.id === selectedCategoryId) ?? null,
    [allCategories, selectedCategoryId]
  );

  const selectCategory = (cat: StoryCategory) => {
    setSelectedCategoryId(cat.id);
    setCategoryName(cat.name);
    setCategoryDescription(cat.description);
    setErrorMsg(null);
  };

  const handleCustomNameInput = (value: string) => {
    setCategoryName(value);
    setSelectedCategoryId("custom-inline");
  };

  const handleSaveCategoryModal = (
    data: Omit<StoryCategory, "id" | "isCustom">,
    existingId?: string
  ) => {
    if (existingId) {
      const updated = customCategories.map((c) =>
        c.id === existingId ? { ...c, ...data } : c
      );
      persistCustomCategories(updated);
      if (selectedCategoryId === existingId) {
        setCategoryName(data.name);
        setCategoryDescription(data.description);
      }
      return;
    }

    const created: StoryCategory = {
      id: `custom-${createId()}`,
      name: data.name,
      description: data.description,
      samplePremise: data.samplePremise,
      isCustom: true,
    };
    const next = [created, ...customCategories];
    persistCustomCategories(next);
    selectCategory(created);
  };

  const handleDeleteCustomCategory = (id: string) => {
    const next = customCategories.filter((c) => c.id !== id);
    persistCustomCategories(next);
    if (selectedCategoryId === id) {
      selectCategory(PRESET_CATEGORIES[0]);
    }
  };

  const upsertSavedStory = useCallback(
    (
      storyId: string,
      fullContent: string,
      meta: {
        categoryName: string;
        categoryDescription?: string;
        premise?: string;
        tone: StoryTone;
        pov: StoryPOV;
        length: StoryLength;
        model: string;
      }
    ) => {
      const { title } = extractTitleAndBody(fullContent);
      const now = new Date().toISOString();

      setStories((prev) => {
        const existing = prev.find((s) => s.id === storyId);
        if (existing) {
          return prev.map((s) =>
            s.id === storyId
              ? {
                  ...s,
                  title,
                  content: fullContent,
                  model: meta.model,
                  updatedAt: now,
                }
              : s
          );
        }
        const created: SavedStory = {
          id: storyId,
          title,
          categoryName: meta.categoryName,
          categoryDescription: meta.categoryDescription,
          premise: meta.premise,
          tone: meta.tone,
          pov: meta.pov,
          length: meta.length,
          model: meta.model,
          content: fullContent,
          createdAt: now,
          updatedAt: now,
          favorite: false,
        };
        return [created, ...prev];
      });
    },
    [setStories]
  );

  const runStoryStream = async (mode: "new" | "continue") => {
    const trimmedCategory = categoryName.trim();
    if (!trimmedCategory) {
      setErrorMsg("Please select or type a story category first.");
      return;
    }

    if (isGenerating) {
      abortControllerRef.current?.abort();
      setIsGenerating(false);
      return;
    }

    setErrorMsg(null);
    setIsGenerating(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const targetStoryId =
      mode === "continue" && activeStoryId ? activeStoryId : createId();
    const startingText = mode === "continue" ? `${rawContent.trimEnd()}\n\n` : "";

    if (mode === "new") {
      setActiveStoryId(targetStoryId);
      setRawContent("");
    } else {
      setRawContent(startingText);
    }

    let accumulated = startingText;
    let resolvedModel = model;

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (userApiKey.trim()) {
        headers["x-gemini-api-key"] = userApiKey.trim();
      }

      const response = await fetch("/api/generate", {
        method: "POST",
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          categoryName: trimmedCategory,
          categoryDescription: categoryDescription.trim(),
          premise: premise.trim(),
          tone,
          pov,
          length,
          model,
          mode,
          existingStory: mode === "continue" ? rawContent : undefined,
          continuationDirection:
            mode === "continue" ? continuationInput.trim() : undefined,
        }),
      });

      if (!response.ok) {
        let message = `Request failed (${response.status})`;
        let code = "";
        try {
          const errJson = (await response.json()) as {
            error?: string;
            code?: string;
          };
          if (errJson.error) message = errJson.error;
          if (errJson.code) code = errJson.code;
        } catch {
          // Ignore JSON parse fallback
        }
        setErrorMsg(message);
        if (code === "MISSING_API_KEY" || response.status === 401) {
          setIsApiKeyOpen(true);
        }
        setIsGenerating(false);
        return;
      }

      if (!response.body) {
        throw new Error("Empty response stream from server.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = "";
      let streamError: string | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        sseBuffer += decoder.decode(value, { stream: true });
        sseBuffer = parseSseBuffer(sseBuffer, (eventName, payload) => {
          if (eventName === "meta" && typeof payload.model === "string") {
            resolvedModel = payload.model;
            setUsedModel(payload.model);
          } else if (eventName === "chunk" && typeof payload.text === "string") {
            accumulated += payload.text;
            setRawContent(accumulated);
          } else if (eventName === "error" && typeof payload.message === "string") {
            streamError = payload.message;
          }
        });
      }

      if (streamError) {
        setErrorMsg(streamError);
      }

      if (accumulated.trim().length > 0) {
        upsertSavedStory(targetStoryId, accumulated, {
          categoryName: trimmedCategory,
          categoryDescription: categoryDescription.trim(),
          premise: premise.trim(),
          tone,
          pov,
          length,
          model: resolvedModel,
        });
        if (mode === "continue") {
          setContinuationInput("");
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        if (accumulated.trim().length > 0) {
          upsertSavedStory(targetStoryId, accumulated, {
            categoryName: trimmedCategory,
            categoryDescription: categoryDescription.trim(),
            premise: premise.trim(),
            tone,
            pov,
            length,
            model: resolvedModel,
          });
        }
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Something went wrong while generating your story."
        );
      }
    } finally {
      setIsGenerating(false);
      abortControllerRef.current = null;
    }
  };

  const activeSavedStory = useMemo(
    () => stories.find((s) => s.id === activeStoryId) ?? null,
    [stories, activeStoryId]
  );

  const { title: storyTitle, body: storyBody } = useMemo(
    () => extractTitleAndBody(rawContent),
    [rawContent]
  );

  const wordCount = useMemo(() => countWords(storyBody), [storyBody]);
  const readMinutes = Math.max(1, Math.round(wordCount / 220));

  const handleCopy = async () => {
    if (!rawContent.trim()) return;
    try {
      await navigator.clipboard.writeText(rawContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownload = (ext: "md" | "txt") => {
    if (!rawContent.trim()) return;
    const safeSlug =
      storyTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") || "story";

    const content =
      ext === "md"
        ? rawContent
        : `${storyTitle}\n${"=".repeat(storyTitle.length)}\n\n${storyBody}`;

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${safeSlug}.${ext}`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadStory = (story: SavedStory) => {
    if (isGenerating) {
      abortControllerRef.current?.abort();
    }
    setActiveStoryId(story.id);
    setRawContent(story.content);
    setCategoryName(story.categoryName);
    setCategoryDescription(story.categoryDescription ?? "");
    setPremise(story.premise ?? "");
    setTone(story.tone);
    setPov(story.pov);
    setLength(story.length);
    setUsedModel(story.model);
    setErrorMsg(null);
  };

  const handleToggleFavorite = (id: string) => {
    const next = stories.map((s) =>
      s.id === id ? { ...s, favorite: !s.favorite } : s
    );
    persistStories(next);
  };

  const handleDeleteStory = (id: string) => {
    const next = stories.filter((s) => s.id !== id);
    persistStories(next);
    if (activeStoryId === id) {
      setActiveStoryId(null);
      setRawContent("");
    }
  };

  const keyReady = Boolean(userApiKey.trim()) || hasServerKey === true;
  const isInlineUnsavedCategory =
    categoryName.trim().length > 0 &&
    !allCategories.some(
      (c) => c.name.toLowerCase() === categoryName.trim().toLowerCase()
    );

  return (
    <div className="flex min-h-screen flex-col">
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] shadow-xs">
              <QuillIcon className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold tracking-tight text-[var(--fg)]">
                  ScriptBox
                </span>
                <span className="hidden rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--fg-muted)] sm:inline-block">
                  Gemini Free API
                </span>
              </div>
              <p className="hidden text-[11px] text-[var(--fg-muted)] sm:block">
                Define any story category &amp; stream bespoke fiction
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsApiKeyOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                keyReady
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
              }`}
            >
              <KeyIcon className="h-3.5 w-3.5" />
              <span>
                {userApiKey.trim()
                  ? "Custom Key Active"
                  : hasServerKey
                  ? "Free API Ready"
                  : hasServerKey === null
                  ? "Checking API..."
                  : "Add Free API Key"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsLibraryOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--fg)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]"
            >
              <BookOpenIcon className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Archive</span>
              {stories.length > 0 && (
                <span className="rounded-full bg-[var(--bg-subtle)] px-1.5 py-0.2 font-mono text-[10px] text-[var(--fg-muted)]">
                  {stories.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2 text-[var(--fg-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--fg)]"
              aria-label="Toggle color theme"
              title="Toggle Parchment / Midnight Ink theme"
            >
              {theme === "dark" ? (
                <SunIcon className="h-4 w-4" />
              ) : (
                <MoonIcon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Two-Column Studio */}
      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[410px_1fr] lg:items-start">
        {/* Left Column: Category Definition & Story Architect */}
        <section
          aria-label="Story Architect Controls"
          className="space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-xs lg:sticky lg:top-20"
        >
          {/* 1. Category Selector + Custom Category Creator */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="active-category-input"
                className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]"
              >
                1. Define Category
              </label>
              <button
                type="button"
                onClick={() => {
                  setEditingCategory(null);
                  setIsCategoryModalOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent)] transition hover:opacity-85"
              >
                <PlusIcon className="h-3 w-3" />
                New Category
              </button>
            </div>

            {/* Direct custom category name & definition */}
            <div className="mt-2.5 space-y-2">
              <div className="flex gap-2">
                <input
                  id="active-category-input"
                  type="text"
                  value={categoryName}
                  onChange={(e) => handleCustomNameInput(e.target.value)}
                  placeholder="Type ANY category (e.g. Cozy Space Diner)"
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2 text-sm font-medium text-[var(--fg)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--ring)]"
                />
                {isInlineUnsavedCategory && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategory(null);
                      setIsCategoryModalOpen(true);
                    }}
                    className="shrink-0 rounded-xl border border-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent)] transition hover:bg-[var(--accent-soft)]"
                    title="Save this category to your library"
                  >
                    Save
                  </button>
                )}
              </div>

              <textarea
                id="category-description-input"
                name="categoryDescription"
                rows={2}
                value={categoryDescription}
                onChange={(e) => setCategoryDescription(e.target.value)}
                placeholder="Optional: describe this category's setting, tropes, magic/tech rules, or vibe..."
                aria-label="Category rules and atmosphere"
                className="w-full resize-none rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs leading-relaxed text-[var(--fg)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--ring)]"
              />
            </div>

            {/* Custom Saved Categories */}
            {customCategories.length > 0 && (
              <div className="mt-3">
                <p className="mb-1.5 text-[11px] font-medium text-[var(--fg-muted)]">
                  Your Custom Categories
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {customCategories.map((cat) => {
                    const active = selectedCategoryId === cat.id;
                    return (
                      <div
                        key={cat.id}
                        className={`group inline-flex items-center rounded-lg border text-xs transition ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                            : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => selectCategory(cat)}
                          className="px-2.5 py-1 font-medium"
                        >
                          {cat.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCategory(cat);
                            setIsCategoryModalOpen(true);
                          }}
                          className="p-1 opacity-60 hover:opacity-100"
                          aria-label={`Edit ${cat.name}`}
                        >
                          <EditIcon className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomCategory(cat.id)}
                          className="pr-2 pl-0.5 opacity-60 hover:text-red-500 hover:opacity-100"
                          aria-label={`Delete ${cat.name}`}
                        >
                          <TrashIcon className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Curated Preset Categories */}
            <div className="mt-3">
              <p className="mb-1.5 text-[11px] font-medium text-[var(--fg-muted)]">
                Curated Presets
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_CATEGORIES.map((cat) => {
                  const active =
                    selectedCategoryId === cat.id &&
                    categoryName.trim().toLowerCase() === cat.name.toLowerCase();
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => selectCategory(cat)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                          : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:border-[var(--border-strong)] hover:text-[var(--fg)]"
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <hr className="border-[var(--border)]" />

          {/* 2. Premise / Seed Idea */}
          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="premise-input"
                className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]"
              >
                2. Story Premise (Optional)
              </label>
              {selectedCategoryObj?.samplePremise && (
                <button
                  type="button"
                  onClick={() => setPremise(selectedCategoryObj.samplePremise)}
                  className="text-[11px] font-medium text-[var(--accent)] hover:underline"
                >
                  Use sample idea
                </button>
              )}
            </div>
            <textarea
              id="premise-input"
              rows={3}
              value={premise}
              onChange={(e) => setPremise(e.target.value)}
              placeholder="Leave blank for an original AI-invented plot, or add characters, conflict, or a twist..."
              className="mt-2 w-full resize-none rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--fg)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--ring)]"
            />
          </div>

          {/* 3. Craft & Free Model Controls */}
          <div className="space-y-3.5">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                3. Length &amp; Craft
              </span>
              <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-1">
                {STORY_LENGTHS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLength(item.id)}
                    className={`rounded-lg px-2 py-1.5 text-center transition ${
                      length === item.id
                        ? "bg-[var(--accent)] text-[var(--accent-fg)] shadow-xs"
                        : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                    }`}
                  >
                    <div className="text-xs font-semibold">{item.label}</div>
                    <div className="font-mono text-[10px] opacity-80">
                      {item.words}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="tone-select"
                  className="mb-1 block text-[11px] font-medium text-[var(--fg-muted)]"
                >
                  Tone
                </label>
                <select
                  id="tone-select"
                  value={tone}
                  onChange={(e) => setTone(e.target.value as StoryTone)}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-2.5 py-2 text-xs font-medium text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                >
                  {STORY_TONES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="pov-select"
                  className="mb-1 block text-[11px] font-medium text-[var(--fg-muted)]"
                >
                  Point of View
                </label>
                <select
                  id="pov-select"
                  value={pov}
                  onChange={(e) => setPov(e.target.value as StoryPOV)}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-2.5 py-2 text-xs font-medium text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                >
                  {STORY_POVS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="model-select"
                className="mb-1 block text-[11px] font-medium text-[var(--fg-muted)]"
              >
                Gemini Free-Tier Model
              </label>
              <select
                id="model-select"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-2.5 py-2 text-xs font-medium text-[var(--fg)] outline-none focus:border-[var(--accent)]"
              >
                {GEMINI_FREE_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} ({m.badge})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Primary Generate / Stop Button */}
          <button
            type="button"
            onClick={() => runStoryStream("new")}
            className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold shadow-sm transition ${
              isGenerating
                ? "bg-red-600 text-white hover:bg-red-700"
                : "bg-[var(--accent)] text-[var(--accent-fg)] hover:opacity-95"
            }`}
          >
            {isGenerating ? (
              <>
                <StopIcon className="h-4 w-4" />
                Stop Generating
              </>
            ) : (
              <>
                <SparklesIcon className="h-4 w-4" />
                Generate {categoryName.trim() || "Category"} Story
              </>
            )}
          </button>
        </section>

        {/* Right Column: Manuscript Stage */}
        <section
          aria-label="Story Manuscript"
          className="flex min-h-[640px] flex-col rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] shadow-xs"
        >
          {errorMsg && (
            <div className="mx-6 mt-6 flex items-start justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300">
              <span>{errorMsg}</span>
              {!keyReady && (
                <button
                  type="button"
                  onClick={() => setIsApiKeyOpen(true)}
                  className="shrink-0 font-semibold underline underline-offset-2"
                >
                  Configure Key
                </button>
              )}
            </div>
          )}

          {!rawContent && !isGenerating ? (
            /* Empty Literary Cover Sheet */
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center sm:px-12">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] text-[var(--accent)] shadow-xs">
                <QuillIcon className="h-7 w-7" />
              </div>

              <span className="mt-5 rounded-full bg-[var(--accent-soft)] px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--accent)]">
                Active Category: {categoryName.trim() || "Custom"}
              </span>

              <h1 className="font-story mt-4 max-w-xl text-3xl font-medium tracking-tight text-[var(--fg)] sm:text-4xl">
                Every category holds an unwritten world.
              </h1>

              <p className="mt-3 max-w-lg text-sm leading-relaxed text-[var(--fg-muted)]">
                {categoryDescription.trim() ||
                  "Define your own category or pick a curated genre on the left, optionally add a premise, and ScriptBox will stream an original tale using the free Google Gemini API."}
              </p>

              {!keyReady && hasServerKey === false && (
                <button
                  type="button"
                  onClick={() => setIsApiKeyOpen(true)}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-2.5 text-xs font-semibold text-[var(--accent)] transition hover:opacity-90"
                >
                  <KeyIcon className="h-4 w-4" />
                  Connect Free Google AI Studio Key to Start
                </button>
              )}

              <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => runStoryStream("new")}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-fg)] shadow-xs transition hover:opacity-95"
                >
                  <SparklesIcon className="h-3.5 w-3.5" />
                  Write a {categoryName.trim() || "Story"} Now
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEditingCategory(null);
                    setIsCategoryModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-4 py-2.5 text-xs font-medium text-[var(--fg)] transition hover:bg-[var(--bg-subtle)]"
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                  Create Custom Category
                </button>
              </div>
            </div>
          ) : (
            /* Active Streaming / Completed Manuscript */
            <div className="flex flex-1 flex-col">
              {/* Manuscript Metadata & Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-6 py-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                    {activeSavedStory?.categoryName ?? categoryName}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--fg-muted)]">
                    {wordCount} words · ~{readMinutes} min read
                  </span>
                  <span className="hidden rounded-md border border-[var(--border)] px-2 py-0.5 font-mono text-[10px] text-[var(--fg-muted)] sm:inline-block">
                    {usedModel}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {activeSavedStory && (
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(activeSavedStory.id)}
                      className={`rounded-lg border border-[var(--border)] p-1.5 transition hover:bg-[var(--bg-subtle)] ${
                        activeSavedStory.favorite
                          ? "text-amber-500"
                          : "text-[var(--fg-muted)]"
                      }`}
                      title="Favorite story"
                      aria-label="Toggle favorite"
                    >
                      <StarIcon
                        className="h-4 w-4"
                        filled={Boolean(activeSavedStory.favorite)}
                      />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleCopy}
                    disabled={!rawContent.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--fg-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--fg)] disabled:opacity-40"
                    title="Copy story markdown"
                  >
                    {copied ? (
                      <>
                        <CheckIcon className="h-3.5 w-3.5 text-emerald-500" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <CopyIcon className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Copy</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownload("md")}
                    disabled={!rawContent.trim() || isGenerating}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--fg-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--fg)] disabled:opacity-40"
                    title="Download as Markdown"
                  >
                    <DownloadIcon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">.md</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownload("txt")}
                    disabled={!rawContent.trim() || isGenerating}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--fg-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--fg)] disabled:opacity-40"
                    title="Download as Plain Text"
                  >
                    <span>.txt</span>
                  </button>

                  {!isGenerating && (
                    <button
                      type="button"
                      onClick={() => runStoryStream("new")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--fg-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--fg)]"
                      title="Regenerate a fresh story"
                    >
                      <RefreshIcon className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Regenerate</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Story Reading Area */}
              <article className="mx-auto w-full max-w-[68ch] flex-1 px-6 py-10 sm:px-10">
                <header className="mb-8 border-b border-[var(--border)] pb-6">
                  <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[var(--fg-muted)]">
                    {tone} · {pov}
                  </p>
                  <h1 className="font-story mt-2 text-3xl font-medium leading-tight tracking-tight text-[var(--fg)] sm:text-4xl">
                    {storyTitle}
                  </h1>
                </header>

                <StoryProse body={storyBody} isStreaming={isGenerating} />
              </article>

              {/* Continue / Plot Twist Bar */}
              {!isGenerating && rawContent.trim() && (
                <div className="border-t border-[var(--border)] bg-[var(--bg-subtle)]/50 px-6 py-4">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      runStoryStream("continue");
                    }}
                    className="mx-auto flex max-w-[68ch] flex-col gap-2 sm:flex-row"
                  >
                    <input
                      id="story-continuation-input"
                      name="continuationDirection"
                      type="text"
                      value={continuationInput}
                      onChange={(e) => setContinuationInput(e.target.value)}
                      placeholder="Continue the story or add a plot twist (e.g. 'Reveal the letter was forged')..."
                      aria-label="Continue the story or add a plot twist"
                      className="flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs text-[var(--fg)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--ring)]"
                    />
                    <button
                      type="submit"
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] transition hover:opacity-95"
                    >
                      <SparklesIcon className="h-3.5 w-3.5" />
                      Continue Story
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      {/* Modals & Drawers */}
      <ApiKeyModal
        isOpen={isApiKeyOpen}
        hasServerKey={Boolean(hasServerKey)}
        savedKey={userApiKey}
        onSaveKey={handleSaveApiKey}
        onClose={() => setIsApiKeyOpen(false)}
      />

      <CategoryModal
        isOpen={isCategoryModalOpen}
        editingCategory={editingCategory}
        initialName={isInlineUnsavedCategory ? categoryName : ""}
        initialDescription={isInlineUnsavedCategory ? categoryDescription : ""}
        onSave={handleSaveCategoryModal}
        onClose={() => setIsCategoryModalOpen(false)}
      />

      <LibraryDrawer
        isOpen={isLibraryOpen}
        stories={stories}
        activeStoryId={activeStoryId}
        onSelectStory={handleLoadStory}
        onToggleFavorite={handleToggleFavorite}
        onDeleteStory={handleDeleteStory}
        onClose={() => setIsLibraryOpen(false)}
      />
    </div>
  );
}
