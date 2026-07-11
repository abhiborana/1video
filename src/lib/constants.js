export const FPS = 30;

export const AI_MODELS = {
  script: "gpt-5.4-nano",
  image: "gpt-image-1-mini",
  speech: "gpt-4o-mini-tts",
  speechVoice: "alloy",
  speechSpeed: 1.15,
  imageQuality: "medium",
};

export const ASSET_BATCH_SIZE = 4;
export const ASSET_BATCH_DELAY_MS = 1500;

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
