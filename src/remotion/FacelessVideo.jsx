import { Audio } from "@remotion/media";
import { AbsoluteFill, Series, staticFile } from "remotion";
import { getSubtitleFontFamily } from "./fonts";
import { SceneCaptions } from "./SceneCaptions";
import { SceneSlide } from "./SceneSlide";
import { Watermark } from "./Watermark";

export function FacelessVideo({
  scenes,
  captions,
  showWatermark,
  showSubtitles = true,
  subtitleFont,
}) {
  const fontFamily = getSubtitleFontFamily(subtitleFont);

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <Series>
        {scenes.map((scene) => (
          <Series.Sequence
            key={scene.index}
            durationInFrames={scene.durationInFrames}
            premountFor={15}
          >
            <SceneSlide
              imageSrc={staticFile(scene.imageSrc)}
              zoomIn={scene.zoomIn}
            />
            <Audio src={staticFile(scene.audioSrc)} />
          </Series.Sequence>
        ))}
      </Series>
      {showSubtitles && (
        <SceneCaptions captions={captions} fontFamily={fontFamily} />
      )}
      <Watermark showWatermark={showWatermark} />
    </AbsoluteFill>
  );
}
