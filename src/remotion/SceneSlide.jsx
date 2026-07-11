import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const MIN_SCALE = 1;
const MAX_SCALE = 1.18;

export function SceneSlide({ imageSrc, zoomIn }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const startScale = zoomIn ? MIN_SCALE : MAX_SCALE;
  const endScale = zoomIn ? MAX_SCALE : MIN_SCALE;

  const scale = interpolate(
    frame,
    [0, Math.max(1, durationInFrames - 1)],
    [startScale, endScale],
    {
      extrapolateRight: "clamp",
      extrapolateLeft: "clamp",
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
    },
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#000", overflow: "hidden" }}>
      <Img
        src={imageSrc}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          scale,
        }}
      />
    </AbsoluteFill>
  );
}
