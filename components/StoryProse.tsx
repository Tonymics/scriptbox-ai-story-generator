"use client";

import React from "react";

interface StoryProseProps {
  body: string;
  isStreaming?: boolean;
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  // Parse **bold** and *italic* cleanly without dangerouslySetInnerHTML
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((token, index) => {
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return (
        <strong key={index} className="font-semibold text-[var(--fg)]">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
      return (
        <em key={index} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={index}>{token}</React.Fragment>;
  });
}

export function StoryProse({ body, isStreaming = false }: StoryProseProps) {
  const blocks = body
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="font-story text-[1.14rem] leading-[1.82] text-[var(--fg)] space-y-5">
      {blocks.map((block, idx) => {
        const isLast = idx === blocks.length - 1;

        if (block === "---" || block === "***" || block === "* * *") {
          return (
            <div
              key={idx}
              className="flex items-center justify-center gap-3 py-3 text-[var(--fg-muted)]"
              aria-hidden="true"
            >
              <span className="h-px w-10 bg-[var(--border-strong)]" />
              <span className="text-xs tracking-[0.35em]">✦</span>
              <span className="h-px w-10 bg-[var(--border-strong)]" />
            </div>
          );
        }

        if (block.startsWith("## ") || block.startsWith("### ")) {
          const headingText = block.replace(/^#{2,3}\s+/, "");
          return (
            <h2
              key={idx}
              className="pt-4 text-xl font-medium tracking-tight text-[var(--fg)]"
            >
              {renderInlineFormatting(headingText)}
              {isLast && isStreaming && <span className="story-cursor" />}
            </h2>
          );
        }

        return (
          <p
            key={idx}
            className={
              idx === 0
                ? "first-letter:float-left first-letter:mr-2.5 first-letter:mt-1 first-letter:text-5xl first-letter:font-medium first-letter:leading-[0.88] first-letter:text-[var(--accent)]"
                : ""
            }
          >
            {renderInlineFormatting(block)}
            {isLast && isStreaming && <span className="story-cursor" />}
          </p>
        );
      })}
      {blocks.length === 0 && isStreaming && (
        <p className="text-[var(--fg-muted)] italic">
          Opening the blank page
          <span className="story-cursor" />
        </p>
      )}
    </div>
  );
}
