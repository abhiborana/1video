export function calculateMetadata({ props }) {
  const totalFrames = props.scenes.reduce(
    (sum, scene) => sum + scene.durationInFrames,
    0,
  );

  return {
    durationInFrames: Math.max(totalFrames, 1),
    width: props.width,
    height: props.height,
    fps: props.fps,
  };
}
