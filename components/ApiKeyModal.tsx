"use client";

import React, { useEffect, useState } from "react";
import { CheckIcon, CloseIcon, KeyIcon } from "./Icons";

interface ApiKeyModalProps {
  isOpen: boolean;
  hasServerKey: boolean;
  savedKey: string;
  onSaveKey: (key: string) => void;
  onClose: () => void;
}

function ApiKeyModalDialog({
  hasServerKey,
  savedKey,
  onSaveKey,
  onClose,
}: Omit<ApiKeyModalProps, "isOpen">) {
  const [draft, setDraft] = useState(savedKey);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveKey(draft.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-key-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <KeyIcon className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="api-key-modal-title"
                className="text-base font-semibold text-[var(--fg)]"
              >
                Gemini Free API Setup
              </h2>
              <p className="text-xs text-[var(--fg-muted)]">
                Zero-cost tier via Google AI Studio — no credit card required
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

        <div className="mt-5 space-y-4 text-sm">
          {hasServerKey && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckIcon className="h-4 w-4 shrink-0" />
              <span>
                Server environment key (<code className="font-mono">GEMINI_API_KEY</code>) is active. You can still override it below if you wish.
              </span>
            </div>
          )}

          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/60 p-3.5 text-xs leading-relaxed text-[var(--fg-muted)]">
            <p className="font-medium text-[var(--fg)]">
              How to get your free Gemini API key:
            </p>
            <ol className="mt-1.5 list-decimal space-y-1 pl-4">
              <li>
                Open{" "}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[var(--accent)] underline underline-offset-2"
                >
                  Google AI Studio (aistudio.google.com/apikey)
                </a>
                .
              </li>
              <li>Click &ldquo;Create API key&rdquo; on a free-tier project.</li>
              <li>
                Either paste it below (saved only in your browser&apos;s{" "}
                <code className="font-mono">localStorage</code>) or add{" "}
                <code className="font-mono">GEMINI_API_KEY=...</code> to{" "}
                <code className="font-mono">.env.local</code>.
              </li>
            </ol>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="gemini-api-key-input"
                className="mb-1.5 block text-xs font-medium text-[var(--fg)]"
              >
                Personal Gemini API Key (optional browser override)
              </label>
              <input
                id="gemini-api-key-input"
                type="password"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="AQ... or AIza..."
                autoComplete="off"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 font-mono text-xs text-[var(--fg)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--ring)]"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              {savedKey ? (
                <button
                  type="button"
                  onClick={() => {
                    setDraft("");
                    onSaveKey("");
                    onClose();
                  }}
                  className="rounded-xl px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-500/10 dark:text-red-400"
                >
                  Clear browser key
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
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
                  Save Key
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export function ApiKeyModal(props: ApiKeyModalProps) {
  if (!props.isOpen) return null;
  return (
    <ApiKeyModalDialog
      key={props.savedKey}
      hasServerKey={props.hasServerKey}
      savedKey={props.savedKey}
      onSaveKey={props.onSaveKey}
      onClose={props.onClose}
    />
  );
}
