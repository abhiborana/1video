import { Composition } from "remotion";
import { calculateMetadata } from "./calculate-metadata";
import { FacelessVideo } from "./FacelessVideo";

const FPS = 30;

export const RemotionRoot = () => {
  return (
    <Composition
      id="FacelessVideo"
      component={FacelessVideo}
      durationInFrames={300}
      fps={FPS}
      width={1920}
      height={1080}
      defaultProps={{
        scenes: [],
        captions: [],
        showWatermark: true,
        showSubtitles: true,
        subtitleFont: "montserrat",
        aspectRatio: "16:9",
        width: 1920,
        height: 1080,
        fps: FPS,
      }}
      calculateMetadata={calculateMetadata}
    />
  );
};
