import "server-only";

import { ASPECT_RATIOS, AI_MODELS } from "@/lib/constants";
import { openai } from "@ai-sdk/openai";
import { generateImage } from "ai";

export async function generateSceneImage({ imagePrompt, aspectRatio }) {
  const config = ASPECT_RATIOS[aspectRatio];

  const { image } = await generateImage({
    model: openai.image(AI_MODELS.image),
    prompt: `${imagePrompt}. Ultra detailed, cinematic lighting, sharp focus, professional faceless YouTube documentary style, no text, no logos, no watermarks.`,
    size: config.imageSize,
    providerOptions: {
      openai: {
        quality: AI_MODELS.imageQuality,
      },
    },
  });

  return image;
}
