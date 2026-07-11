import { z } from "zod";

export const sceneSchema = z.object({
  narration: z
    .string()
    .describe("Tight spoken line for voiceover. No filler words. High retention."),
  imagePrompt: z
    .string()
    .describe(
      "Detailed cinematic visual prompt for a faceless YouTube explainer. No faces, no text in image, documentary aesthetic.",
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
});

export const scriptSchema = sceneSchema;
