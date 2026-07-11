export const FPS = 30;

export const AI_MODELS = {
  script: "gpt-5.4-nano",
  image: "gpt-image-1-mini",
  speech: "gpt-4o-mini-tts",
  speechVoice: "alloy",
  speechSpeed: 1.15,
  imageQuality: "medium",
};

/** Local cost estimates (USD) — tune to match OpenAI pricing; not exact billing. */
export const AI_PRICING = {
  "gpt-5.4-nano": {
    type: "language",
    inputPer1M: 0.1,
    outputPer1M: 0.4,
  },
  "gpt-image-1-mini": {
    type: "image",
    perImage: 0.02,
    inputPer1M: 2.0,
    outputPer1M: 0,
  },
  "gpt-4o-mini-tts": {
    type: "speech",
    per1MChars: 12.0,
  },
};

export function createEmptyUsageSummary() {
  return {
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    inputCharacters: 0,
    imagesGenerated: 0,
    costUsd: 0,
    estimatedCostUsd: 0,
  };
}

export const ASSET_BATCH_SIZE = 4;
export const ASSET_BATCH_DELAY_MS = 1500;

/** Subtitle font choices exposed in the UI. `id` maps to a loaded font in src/remotion/fonts.js */
export const SUBTITLE_FONTS = [
  { id: "montserrat", label: "Montserrat" },
  { id: "poppins", label: "Poppins" },
  { id: "bebas", label: "Bebas Neue" },
  { id: "anton", label: "Anton" },
  { id: "oswald", label: "Oswald" },
  { id: "roboto", label: "Roboto" },
];

export const SUBTITLE_FONT_IDS = SUBTITLE_FONTS.map((f) => f.id);
export const DEFAULT_SUBTITLE_FONT = "montserrat";

export const ASPECT_RATIOS = {
  "16:9": {
    width: 1920,
    height: 1080,
    imageSize: "1536x1024",
    idealDurationSec: 150,
    maxDurationSec: 240,
    minSceneSec: 8,
    maxSceneSec: 10,
  },
  "9:16": {
    width: 1080,
    height: 1920,
    imageSize: "1024x1536",
    idealDurationSec: 40,
    maxDurationSec: 60,
    minSceneSec: 3,
    maxSceneSec: 5,
  },
};

export const PROJECT_STATUSES = [
  "created",
  "script_generating",
  "script_ready",
  "assets_generating",
  "assets_ready",
  "rendering",
  "completed",
  "failed",
];

export const SCENE_STATUSES = [
  "pending",
  "processing",
  "image_done",
  "audio_done",
  "done",
  "failed",
];
