export type StoryLength = "flash" | "short" | "novelette";

export type StoryTone =
  | "Atmospheric"
  | "Suspenseful"
  | "Whimsical"
  | "Gritty"
  | "Poetic"
  | "Humorous"
  | "Cinematic";

export type StoryPOV =
  | "Third Person Limited"
  | "First Person"
  | "Third Person Omniscient"
  | "Second Person";

export interface StoryCategory {
  id: string;
  name: string;
  description: string;
  samplePremise: string;
  isCustom?: boolean;
}

export interface GeminiModelOption {
  id: string;
  label: string;
  badge: string;
  description: string;
}

export interface SavedStory {
  id: string;
  title: string;
  categoryName: string;
  categoryDescription?: string;
  premise?: string;
  tone: StoryTone;
  pov: StoryPOV;
  length: StoryLength;
  model: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  favorite?: boolean;
}

export const GEMINI_FREE_MODELS: GeminiModelOption[] = [
  {
    id: "gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen",
    badge: "Free Tier · Recommended",
    description: "Rich narrative depth, strong character voice, 1M context.",
  },
  {
    id: "gemini-3.8-flash",
    label: "Gemini 3.8 Flash",
    badge: "Free Tier · Fast",
    description: "Balanced speed and vivid prose for rapid story drafts.",
  },
  {
    id: "gemini-3.6-flash",
    label: "Gemini 3.6 Flash",
    badge: "Free Tier · Reliable",
    description: "Great backup model when primary free-tier quota is busy.",
  },
  {
    id: "gemini-3.5-flash",
    label: "Gemini 3.5 Flash",
    badge: "Free Tier · Stable",
    description: "Dependable free-tier fallback for steady story streaming.",
  },
  {
    id: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash-Lite",
    badge: "Free Tier · Ultra-Lite",
    description: "Lowest latency for quick flash fiction and twists.",
  },
];

export const PRESET_CATEGORIES: StoryCategory[] = [
  {
    id: "sci-fi-odyssey",
    name: "Sci-Fi Odyssey",
    description:
      "Deep-space exploration, speculative physics, sentient machines, and human wonder at cosmic scale.",
    samplePremise:
      "A lone cartographer aboard a drifting relay station intercepts a lullaby broadcast from an uncharted ice moon.",
  },
  {
    id: "dark-fantasy",
    name: "Dark Fantasy",
    description:
      "Ancient pacts, morally grey heroes, haunted kingdoms, and magic that always demands a price.",
    samplePremise:
      "A royal bell-founder discovers the cathedral's new bronze bell traps the memories of everyone who hears it.",
  },
  {
    id: "cozy-mystery",
    name: "Cozy Mystery",
    description:
      "Clever amateur sleuths, charming small towns, eccentric locals, and satisfying puzzle-box clues.",
    samplePremise:
      "During an autumn baking contest in a coastal village, the prize-winning sourdough starter vanishes overnight.",
  },
  {
    id: "cyberpunk-noir",
    name: "Cyberpunk Noir",
    description:
      "Rain-slick neon alleys, memory markets, corporate syndicates, and hard-boiled detectives.",
    samplePremise:
      "A retired memory-archivist is hired to verify whether a syndicate boss's childhood really belonged to him.",
  },
  {
    id: "magical-realism",
    name: "Magical Realism",
    description:
      "Quiet, everyday worlds gently bent by impossible miracles treated as ordinary facts of life.",
    samplePremise:
      "Every time the town's retired tailor mends a coat, the wearer inherits one forgotten afternoon from its previous owner.",
  },
  {
    id: "cosmic-horror",
    name: "Cosmic Horror",
    description:
      "Unfathomable architectures, creeping dread, fragile sanity, and secrets buried beneath reality.",
    samplePremise:
      "Marine surveyors mapping a newly risen basalt trench realize the sonar echoes arrive before the pings are sent.",
  },
  {
    id: "solarpunk",
    name: "Solarpunk",
    description:
      "Living architecture, hopeful futures, ecological harmony, and community-driven ingenuity.",
    samplePremise:
      "Two apprentice wind-sculptors must tune the city's canopy turbines before the monsoon festival begins.",
  },
  {
    id: "historical-adventure",
    name: "Historical Adventure",
    description:
      "Lush period detail, high-stakes expeditions, lost manuscripts, and razor-sharp wit.",
    samplePremise:
      "In 1798 Cairo, a mapmaker and a clockmaker race to decode an astrolabe hidden inside a spice merchant's crate.",
  },
];

export const STORY_LENGTHS: {
  id: StoryLength;
  label: string;
  words: string;
  targetWords: number;
}[] = [
  { id: "flash", label: "Flash Fiction", words: "~350 words", targetWords: 350 },
  { id: "short", label: "Short Story", words: "~800 words", targetWords: 800 },
  { id: "novelette", label: "Long Tale", words: "~1,400 words", targetWords: 1400 },
];

export const STORY_TONES: StoryTone[] = [
  "Atmospheric",
  "Suspenseful",
  "Whimsical",
  "Gritty",
  "Poetic",
  "Humorous",
  "Cinematic",
];

export const STORY_POVS: StoryPOV[] = [
  "Third Person Limited",
  "First Person",
  "Third Person Omniscient",
  "Second Person",
];
