import { CubicInterpolant, MathUtils, type Vector3 } from "three";
import specification from "../../../public/revamp/camera-path.json";

export type CameraWaypoint = {
  progress: number;
  position: number[];
  target: number[];
  fov?: number;
};

export type CameraSpecification = Omit<
  typeof specification,
  "heroWaypoints"
> & {
  heroWaypoints: CameraWaypoint[];
};

export const cameraSpecification: CameraSpecification = specification;

export function createCameraPath({ fov, heroWaypoints }: CameraSpecification) {
  const times = Float64Array.from(heroWaypoints, ({ progress }) => progress);
  const positionPath = new CubicInterpolant(
    times,
    Float64Array.from(heroWaypoints.flatMap(({ position }) => position)),
    3,
  );
  const targetPath = new CubicInterpolant(
    times,
    Float64Array.from(heroWaypoints.flatMap(({ target }) => target)),
    3,
  );

  return (progress: number, position: Vector3, target: Vector3): number => {
    const time = MathUtils.clamp(progress, times[0], times[times.length - 1]);
    position.fromArray(positionPath.evaluate(time));
    target.fromArray(targetPath.evaluate(time));

    const nextIndex = times.findIndex((waypointTime) => waypointTime >= time);
    if (nextIndex <= 0) return heroWaypoints[0].fov ?? fov;

    const previous = heroWaypoints[nextIndex - 1];
    const next = heroWaypoints[nextIndex];
    const blend = MathUtils.smoothstep(time, previous.progress, next.progress);
    return MathUtils.lerp(previous.fov ?? fov, next.fov ?? fov, blend);
  };
}
