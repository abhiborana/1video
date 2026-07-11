import "server-only";

import { Input, ALL_FORMATS, FilePathSource } from "mediabunny";

export async function getAudioDurationFromFile(filePath) {
  const input = new Input({
    formats: ALL_FORMATS,
    source: new FilePathSource(filePath),
  });

  return input.computeDuration();
}
