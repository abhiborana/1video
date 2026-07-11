import { z } from "zod";

export const sceneSchema = z.object({
  narration: z
    .string()
    .describe(
      "One tight spoken line for voiceover. Exactly one idea. 1-2 short sentences max. Fast pacing, no filler.",
    ),
  imagePrompt: z
    .string()
    .describe(
      "Visual prompt for exactly ONE image representing this scene's single point. No faces, no text in image.",
    ),
  sceneType: z.enum([
    "hook",
    "content",
    "cta_like",
    "cta_comment",
    "cta_subscribe",
    "outro",
  ]),
  targetDurationSec: z.number().describe("Target spoken duration in seconds for this scene."),
  pointLabel: z
    .string()
    .describe("Short label for the single point in this scene, e.g. 'Tip 3: Sleep debt'."),
  pointIndex: z
    .number()
    .nullable()
    .describe("Optional index for list-style points. Null for hook/CTA/outro scenes."),
});

export const scriptSchema = sceneSchema;
