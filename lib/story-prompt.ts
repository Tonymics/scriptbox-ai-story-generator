import { STORY_LENGTHS, StoryLength, StoryPOV, StoryTone } from "./story-types";

export interface GenerateStoryRequest {
  categoryName: string;
  categoryDescription?: string;
  premise?: string;
  tone: StoryTone;
  pov: StoryPOV;
  length: StoryLength;
  model?: string;
  mode?: "new" | "continue";
  existingStory?: string;
  continuationDirection?: string;
}

export function buildStoryPrompt(input: GenerateStoryRequest): {
  systemInstruction: string;
  userPrompt: string;
  maxOutputTokens: number;
} {
  const lengthMeta =
    STORY_LENGTHS.find((item) => item.id === input.length) ?? STORY_LENGTHS[1];

  const systemInstruction = [
    "You are ScriptBox, an acclaimed literary fiction author and worldbuilder.",
    "Write immersive, vivid, emotionally resonant stories tailored strictly to the user's chosen or custom-defined category.",
    "Show rather than tell: use concrete sensory details, natural dialogue, strong pacing, and a memorable ending.",
    "Formatting rules:",
    "- Start the very first line with a compelling title formatted strictly as: # <Story Title>",
    "- Follow the title with a blank line, then the story body in clean Markdown paragraphs (use italics for emphasis or brief scene breaks `---` where appropriate).",
    "- Do NOT include meta-commentary, preamble, word counts, author notes, or markdown code fences.",
  ].join("\n");

  if (input.mode === "continue" && input.existingStory) {
    const directionText = input.continuationDirection?.trim()
      ? `Follow this reader direction / twist:\n"${input.continuationDirection.trim()}"`
      : "Continue the story naturally to its next dramatic turning point and a satisfying resolution.";

    const userPrompt = [
      `Continue the following "${input.categoryName}" story.`,
      input.categoryDescription?.trim()
        ? `Category definition & atmosphere: ${input.categoryDescription.trim()}`
        : "",
      `Maintain Tone: ${input.tone} | Point of View: ${input.pov}.`,
      `Write approximately ${Math.max(300, Math.round(lengthMeta.targetWords * 0.75))} new words that pick up seamlessly from the final sentence without repeating earlier paragraphs.`,
      "Do NOT repeat the `# Title` heading — output only the continuation prose.",
      directionText,
      "",
      "--- EXISTING STORY ---",
      input.existingStory.trim(),
    ]
      .filter(Boolean)
      .join("\n\n");

    return {
      systemInstruction:
        systemInstruction +
        "\n- When continuing an existing story, do NOT output a `# Title` line; begin immediately with the next paragraph or `---` scene break.",
      userPrompt,
      maxOutputTokens: Math.max(4096, Math.round(lengthMeta.targetWords * 4)),
    };
  }

  const premiseBlock = input.premise?.trim()
    ? `Seed Premise / Prompt from the reader:\n"${input.premise.trim()}"\nBuild the story around this premise while staying faithful to the category.`
    : `No specific premise was provided — invent an original, surprising, high-craft premise that exemplifies the "${input.categoryName}" category.`;

  const userPrompt = [
    `Write a complete story in the category: "${input.categoryName}".`,
    input.categoryDescription?.trim()
      ? `Category Definition, Tropes & World Rules:\n${input.categoryDescription.trim()}`
      : "",
    premiseBlock,
    `Target Length: roughly ${lengthMeta.targetWords} words (${lengthMeta.label}).`,
    `Narrative Tone: ${input.tone}.`,
    `Point of View: ${input.pov}.`,
    "Deliver a gripping opening hook, escalating stakes, vivid character voice, and a resonant closing line.",
  ]
    .filter(Boolean)
    .join("\n\n");

  return {
    systemInstruction,
    userPrompt,
    maxOutputTokens: Math.max(4096, Math.round(lengthMeta.targetWords * 4.5)),
  };
}

export function extractTitleAndBody(rawMarkdown: string): {
  title: string;
  body: string;
} {
  const normalized = rawMarkdown.replace(/\r\n/g, "\n").trimStart();
  const lines = normalized.split("\n");
  if (lines.length > 0 && lines[0].startsWith("# ")) {
    const title = lines[0].replace(/^#\s+/, "").trim();
    const body = lines.slice(1).join("\n").trimStart();
    return { title: title || "Untitled Story", body };
  }
  return { title: "Untitled Story", body: normalized };
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}
