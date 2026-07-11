import { AbsoluteFill } from "remotion";

export function Watermark({ showWatermark }) {
  if (!showWatermark) return null;

  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-end",
        alignItems: "flex-end",
        padding: 32,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          fontFamily: "sans-serif",
          fontSize: 28,
          fontWeight: 700,
          color: "white",
          opacity: 0.6,
          textShadow: "0 2px 8px rgba(0,0,0,0.8)",
          letterSpacing: 1,
        }}
      >
        1video
      </div>
    </AbsoluteFill>
  );
}
