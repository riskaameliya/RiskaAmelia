import studioWalkthrough from "../../../public/revamp/studio-walkthrough.json";
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { cameraSpecification, createCameraPath } from "./camera-path";

test("the camera hits position, target and FOV waypoints in either direction", () => {
  const waypoints = cameraSpecification.heroWaypoints.map(
    (waypoint, index) => ({
      ...waypoint,
      fov: 45 - index * 3,
    }),
  );
  const sample = createCameraPath({
    ...cameraSpecification,
    heroWaypoints: waypoints,
  });
  const position = new Vector3();
  const target = new Vector3();
  for (const waypoint of [...waypoints, ...waypoints.toReversed()]) {
    expect(sample(waypoint.progress, position, target)).toBeCloseTo(
      waypoint.fov,
    );
    expect([...position.toArray()]).toEqual(waypoint.position);
    expect([...target.toArray()]).toEqual(waypoint.target);
  }

  const fov = sample(0.275, position, target);
  expect(fov).toBeCloseTo(43.5);
  const frame = [...position.toArray(), ...target.toArray(), fov];
  sample(0.9, position, target);
  expect([...position.toArray()]).not.toEqual(frame.slice(0, 3));
  const reverseFov = sample(0.275, position, target);
  expect([...position.toArray(), ...target.toArray(), reverseFov]).toEqual(
    frame,
  );
});

test("the original path falls back to its global FOV and clamps endpoints", () => {
  const sample = createCameraPath(cameraSpecification);
  const position = new Vector3();
  const target = new Vector3();
  expect(sample(-1, position, target)).toBe(45);
  expect([...position.toArray()]).toEqual(
    cameraSpecification.heroWaypoints[0].position,
  );
  expect(sample(0.5, position, target)).toBe(45);
  expect(sample(2, position, target)).toBe(45);
  expect([...position.toArray()]).toEqual(
    cameraSpecification.heroWaypoints.at(-1)!.position,
  );
});

test("the studio camera clears the casement and reaches the pond", () => {
  const target = new Vector3();
  const position = new Vector3();
  const sample = createCameraPath({
    ...cameraSpecification,
    fov: studioWalkthrough.fov,
    heroWaypoints: studioWalkthrough.waypoints,
  });
  const wall = { min: -5.59, max: -5.3 };
  let crossingSamples = 0;
  for (let frame = 800; frame <= 1000; frame++) {
    sample(frame / 1000, position, target);
    if (position.x < wall.min || position.x > wall.max) continue;
    crossingSamples++;
    expect(position.y).toBeGreaterThan(1.38);
    expect(position.y).toBeLessThan(3.12);
    expect(position.z).toBeGreaterThan(-15.61);
    expect(position.z).toBeLessThan(-13.48);
  }
  expect(crossingSamples).toBeGreaterThan(0);
  sample(studioWalkthrough.stops.outlook, position, target);
  expect(position.x).toBeLessThan(-15);
  expect(target.x).toBeLessThan(-30);
  sample(0.961, position, target);
  expect(target.y - position.y).toBeGreaterThan(6);
  const closestX = position.x;
  sample(1, position, target);
  expect(position.x).toBeGreaterThan(closestX + 3);
  expect(position.y).toBeGreaterThan(4);
});
