import "server-only";

import { ASPECT_RATIOS, AI_MODELS } from "@/lib/constants";
import { scriptSchema } from "@/lib/schemas/script";
import { normalizeLanguageUsage } from "@/lib/usage/usage-utils";
import { openai } from "@ai-sdk/openai";
import { generateObject } from "ai";

function buildSystemPrompt(aspectRatio) {
  const config = ASPECT_RATIOS[aspectRatio];

  return `You are an elite faceless YouTube scriptwriter optimized for retention.

Apply the 80-20 rule ruthlessly: cut 80% of generic fluff and keep only the 20% that delivers value, curiosity, or emotional payoff.

ATOMIC SCENE RULE (critical):
- Return an array of scenes.
- Each scene must contain EXACTLY ONE idea, fact, list point, claim, comparison, or story beat.
- NEVER merge two list items, two tips, or two visual concepts into one scene.
- Each scene maps to EXACTLY ONE imagePrompt — one visual idea only.
- If the topic is a list (e.g. "10 tips", "5 facts"), create one scene per list item, plus hook/outro/CTA scenes as needed.
- narration: 1-2 short sentences max. Fast, direct, punchy. No "In this video we will..." or "Welcome back". Speak directly to the viewer.
- imagePrompt: cinematic, photorealistic or premium illustration. Faceless channel style — objects, environments, diagrams, silhouettes OK. NO visible faces, NO text/watermarks. Must visualize ONLY this scene's single point.
- pointLabel: short label naming the single point (e.g. "Fact 2: Black hole size").
- pointIndex: number for list items (1, 2, 3…); null for hook, CTA, and outro scenes.

Other rules:
- Write for ${aspectRatio} video format.
- Target total runtime: ~${config.idealDurationSec}s (hard max ${config.maxDurationSec}s).
- Each scene targetDurationSec: ${config.minSceneSec}-${config.maxSceneSec}s at fast spoken pace.
- First scene MUST be sceneType "hook" — grab attention in under 5 seconds.
- Include exactly 1-2 mid-video CTA scenes (cta_like, cta_comment, or cta_subscribe) — subtle, planned, not spammy.
- End with sceneType "outro" containing a soft subscribe CTA.
- Return enough scenes to fill target duration without exceeding max.
- Before finalizing, verify no scene contains multiple numbered/list concepts.`;
}

export async function generateScript({ prompt, aspectRatio }) {
  const config = ASPECT_RATIOS[aspectRatio];
  const startedAt = performance.now();

  const result = await generateObject({
    model: openai(AI_MODELS.script),
    output: "array",
    schema: scriptSchema,
    schemaName: "VideoScene",
    schemaDescription: "A single scene with exactly one point and one image",
    system: buildSystemPrompt(aspectRatio),
    prompt: `Topic: ${prompt}

Create a complete multi-scene script array. Total target ~${config.idealDurationSec}s, max ${config.maxDurationSec}s. Per-scene duration ${config.minSceneSec}-${config.maxSceneSec}s.

Before returning, validate: every scene has exactly one point and one image concept. Split any merged list items into separate scenes.`,
  });

  return {
    scenes: result.object,
    usage: normalizeLanguageUsage(result.usage),
    model: AI_MODELS.script,
    durationMs: Math.round(performance.now() - startedAt),
  };
}
