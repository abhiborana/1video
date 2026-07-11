import { AbsoluteFill, Easing, Img, interpolate, useCurrentFrame } from "remotion";

export function SceneSlide({ imageSrc, zoomIn }) {
  const frame = useCurrentFrame();
  const startScale = zoomIn ? 1 : 1.12;
  const endScale = zoomIn ? 1.12 : 1;

  const scale = interpolate(frame, [0, 30], [startScale, endScale], {
    extrapolateRight: "clamp",
    extrapolateLeft: "clamp",
    easing: Easing.bezier(0.25, 0.1, 0.25, 1),
  });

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
