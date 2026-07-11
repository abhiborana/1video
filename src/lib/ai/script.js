import "server-only";

import { ASPECT_RATIOS, AI_MODELS } from "@/lib/constants";
import { scriptSchema } from "@/lib/schemas/script";
import { openai } from "@ai-sdk/openai";
import { generateObject } from "ai";

function buildSystemPrompt(aspectRatio) {
  const config = ASPECT_RATIOS[aspectRatio];

  return `You are an elite faceless YouTube scriptwriter optimized for retention.

Apply the 80-20 rule ruthlessly: cut 80% of generic fluff and keep only the 20% that delivers value, curiosity, or emotional payoff.

Rules:
- Write for ${aspectRatio} video format.
- Target total runtime: ~${config.idealDurationSec}s (hard max ${config.maxDurationSec}s).
- Each scene targetDurationSec must be ${config.minSceneSec}-${config.maxSceneSec} seconds when spoken at natural pace.
- First scene MUST be sceneType "hook" — grab attention in under 5 seconds.
- Include exactly 1-2 mid-video CTA scenes (cta_like, cta_comment, or cta_subscribe) woven naturally into the narrative — subtle, planned, not spammy.
- End with sceneType "outro" containing a soft subscribe CTA.
- narration: short, punchy sentences. No "In this video we will..." or "Welcome back". Speak directly to the viewer.
- imagePrompt: highly detailed, cinematic, photorealistic or premium illustration. Faceless channel style — objects, environments, diagrams, hands from behind, silhouettes OK. NO visible faces, NO text/watermarks in image.
- Return enough scenes to fill the target duration without exceeding the max.
- Every scene must advance the story or deliver a concrete insight.`;
}

export async function generateScript({ prompt, aspectRatio }) {
  const config = ASPECT_RATIOS[aspectRatio];

  const { object: scenes } = await generateObject({
    model: openai(AI_MODELS.script),
    output: "array",
    schema: scriptSchema,
    schemaName: "VideoScene",
    schemaDescription: "A single scene in a faceless YouTube video script",
    system: buildSystemPrompt(aspectRatio),
    prompt: `Topic: ${prompt}

Create a complete multi-scene script array. Total target ~${config.idealDurationSec}s, max ${config.maxDurationSec}s. Per-scene duration ${config.minSceneSec}-${config.maxSceneSec}s.`,
  });

  return scenes;
}
