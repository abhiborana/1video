import "server-only";

import { AI_PRICING } from "@/lib/constants";

export function normalizeLanguageUsage(usage) {
  if (!usage) {
    return { inputTokens: null, outputTokens: null, totalTokens: null };
  }
  return {
    inputTokens: usage.inputTokens ?? null,
    outputTokens: usage.outputTokens ?? null,
    totalTokens: usage.totalTokens ?? null,
  };
}

export function normalizeImageUsage(usage) {
  const base = normalizeLanguageUsage(usage);
  return {
    ...base,
    imagesGenerated: 1,
  };
}

export function normalizeSpeechUsage({ text }) {
  return {
    inputTokens: null,
    outputTokens: null,
    totalTokens: null,
    inputCharacters: text?.length ?? 0,
    imagesGenerated: null,
  };
}

export function computeCost({ model, inputTokens, outputTokens, inputCharacters, imagesGenerated }) {
  const pricing = AI_PRICING[model];
  if (!pricing) {
    return { costUsd: 0, estimated: true };
  }

  if (pricing.type === "language") {
    const input = (inputTokens ?? 0) * (pricing.inputPer1M / 1_000_000);
    const output = (outputTokens ?? 0) * (pricing.outputPer1M / 1_000_000);
    return { costUsd: input + output, estimated: false };
  }

  if (pricing.type === "image") {
    let cost = (imagesGenerated ?? 1) * (pricing.perImage ?? 0);
    if (inputTokens != null && pricing.inputPer1M) {
      cost += inputTokens * (pricing.inputPer1M / 1_000_000);
    }
    const hasTokenUsage = inputTokens != null || outputTokens != null;
    return { costUsd: cost, estimated: !hasTokenUsage };
  }

  if (pricing.type === "speech") {
    const chars = inputCharacters ?? 0;
    const cost = chars * (pricing.per1MChars / 1_000_000);
    return { costUsd: cost, estimated: true };
  }

  return { costUsd: 0, estimated: true };
}

export function buildUsageCallRecord({
  step,
  model,
  usage,
  sceneIndex = null,
  durationMs,
}) {
  const { costUsd, estimated } = computeCost({ model, ...usage });

  return {
    step,
    sceneIndex,
    model,
    inputTokens: usage.inputTokens ?? null,
    outputTokens: usage.outputTokens ?? null,
    totalTokens: usage.totalTokens ?? null,
    inputCharacters: usage.inputCharacters ?? null,
    imagesGenerated: usage.imagesGenerated ?? null,
    costUsd,
    estimated,
    durationMs,
    at: new Date().toISOString(),
  };
}

export function rollupTotals(calls) {
  const totals = {
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    inputCharacters: 0,
    imagesGenerated: 0,
    costUsd: 0,
    estimatedCostUsd: 0,
  };

  for (const call of calls) {
    totals.inputTokens += call.inputTokens ?? 0;
    totals.outputTokens += call.outputTokens ?? 0;
    totals.totalTokens += call.totalTokens ?? 0;
    totals.inputCharacters += call.inputCharacters ?? 0;
    totals.imagesGenerated += call.imagesGenerated ?? 0;
    totals.costUsd += call.costUsd ?? 0;
    if (call.estimated) {
      totals.estimatedCostUsd += call.costUsd ?? 0;
    }
  }

  return totals;
}
