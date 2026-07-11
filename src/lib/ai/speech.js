import "server-only";

import { AI_MODELS } from "@/lib/constants";
import { openai } from "@ai-sdk/openai";
import { generateSpeech } from "ai";

export async function generateSceneSpeech({ narration }) {
  const { audio } = await generateSpeech({
    model: openai.speech(AI_MODELS.speech),
    text: narration,
    voice: AI_MODELS.speechVoice,
    speed: AI_MODELS.speechSpeed,
    outputFormat: "mp3",
  });

  return audio;
}
