import "server-only";

import { AI_MODELS } from "@/lib/constants";
import { normalizeSpeechUsage } from "@/lib/usage/usage-utils";
import { openai } from "@ai-sdk/openai";
import { generateSpeech } from "ai";

export async function generateSceneSpeech({ narration }) {
  const startedAt = performance.now();

  const result = await generateSpeech({
    model: openai.speech(AI_MODELS.speech),
    text: narration,
    voice: AI_MODELS.speechVoice,
    speed: AI_MODELS.speechSpeed,
    outputFormat: "mp3",
  });

  return {
    audio: result.audio,
    usage: normalizeSpeechUsage({ text: narration }),
    model: AI_MODELS.speech,
    durationMs: Math.round(performance.now() - startedAt),
  };
}
