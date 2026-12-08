"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Vector3 } from "three";
import {
  createCameraPath,
  type CameraSpecification,
  type CameraWaypoint,
} from "../camera-path";

const axes = ["X", "Y", "Z"];
const tracks = ["position", "target"] as const;
const inputClass = "min-w-0 w-full rounded border border-emerald-900 px-2 py-1";
const buttonClass =
  "rounded border border-emerald-900 px-3 py-2 hover:bg-emerald-50";

function PathPreview({
  sample,
  progress,
}: {
  sample: ReturnType<typeof createCameraPath>;
  progress: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const points = useMemo(() => {
    const position = new Vector3();
    const target = new Vector3();
    return Array.from({ length: 65 }, (_, index) => {
      sample(index / 64, position, target);
      return { position: position.clone(), target: target.clone() };
    });
  }, [sample]);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    const { width, height } = element;
    const coordinates = points.flatMap(({ position, target }) => [
      position,
      target,
    ]);
    const minX = Math.min(...coordinates.map(({ x }) => x));
    const maxX = Math.max(...coordinates.map(({ x }) => x));
    const minZ = Math.min(...coordinates.map(({ z }) => z));
    const maxZ = Math.max(...coordinates.map(({ z }) => z));
    const inset = 12;
    const project = ({ x, z }: Vector3): [number, number] => [
      inset + ((x - minX) / Math.max(0.1, maxX - minX)) * (width - 2 * inset),
      inset + ((z - minZ) / Math.max(0.1, maxZ - minZ)) * (height - 2 * inset),
    ];
    const position = new Vector3();
    const target = new Vector3();
    sample(progress, position, target);
    const current = { position, target };

    context.clearRect(0, 0, width, height);
    for (const track of tracks) {
      const color = track === "position" ? "#166150" : "#874823";
      context.strokeStyle = color;
      context.fillStyle = color;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(...project(points[0][track]));
      for (const point of points.slice(1))
        context.lineTo(...project(point[track]));
      context.stroke();
      context.beginPath();
      context.arc(...project(current[track]), 6, 0, Math.PI * 2);
      context.fill();
    }
  }, [points, progress, sample]);

  return (
    <figure className="space-y-1">
      <canvas
        ref={canvas}
        width={540}
        height={132}
        role="img"
        aria-label="Top view of the camera and target paths, with dots at the preview time"
        className="w-full rounded border border-emerald-900/25 bg-emerald-50"
      />
      <figcaption className="flex justify-between text-xs">
        <span className="text-[#166150]">Camera position</span>
        <span>Top view · X/Z</span>
        <span className="text-[#874823]">Target</span>
      </figcaption>
    </figure>
  );
}

export default function CameraDebugger({
  specification,
  onChange,
  onPreview,
}: {
  specification: CameraSpecification;
  onChange: (specification: CameraSpecification) => void;
  onPreview: (progress: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(0);
  const [progress, setProgress] = useState(0);
  const [following, setFollowing] = useState(true);
  const waypoint = specification.heroWaypoints[selected];
  const sample = useMemo(
    () => createCameraPath(specification),
    [specification],
  );

  function scrub(value: number) {
    setProgress(value);
    setFollowing(false);
    onPreview(value);
  }

  function updateWaypoint(patch: Partial<CameraWaypoint>) {
    onChange({
      ...specification,
      heroWaypoints: specification.heroWaypoints.map((item, index) =>
        index === selected ? { ...item, ...patch } : item,
      ),
    });
    scrub(patch.progress ?? waypoint.progress);
  }

  function followScroll() {
    setFollowing(true);
    onPreview(null);
  }

  function exportPath() {
    const json = new Blob([JSON.stringify(specification, null, 2) + "\n"], {
      type: "application/json",
    });
    const url = URL.createObjectURL(json);
    const link = document.createElement("a");
    link.href = url;
    link.download = "camera-path.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return createPortal(
    <div
      className="fixed right-5 bottom-5 z-[100] text-sm text-emerald-950"
      data-lenis-prevent
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls="camera-debugger"
        className={buttonClass + " ml-auto block bg-white"}
        onClick={() => {
          if (open) followScroll();
          setOpen(!open);
        }}
      >
        Camera debugger
      </button>
      {open && (
        <section
          id="camera-debugger"
          aria-label="Camera path editor"
          className="mt-2 grid max-h-[75dvh] w-[min(22rem,calc(100vw-2.5rem))] gap-3 overflow-auto rounded border border-emerald-900 bg-[#fffaf0] p-4 shadow-xl"
        >
          <label className="grid gap-1">
            <span>Timeline · {Math.round(progress * 100)}%</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.001}
              value={progress}
              onChange={(event) => scrub(event.currentTarget.valueAsNumber)}
            />
          </label>
          <PathPreview sample={sample} progress={progress} />
          <label className="grid gap-1">
            Waypoint
            <select
              className={inputClass}
              value={selected}
              onChange={(event) => {
                const index = Number(event.currentTarget.value);
                setSelected(index);
                scrub(specification.heroWaypoints[index].progress);
              }}
            >
              {specification.heroWaypoints.map(({ progress }, index) => (
                <option key={index} value={index}>
                  {index + 1} · {Math.round(progress * 1000) / 10}%
                </option>
              ))}
            </select>
          </label>
          {selected > 0 &&
            selected < specification.heroWaypoints.length - 1 && (
              <label className="grid gap-1">
                Waypoint time (%)
                <input
                  key={`${selected}:${waypoint.progress}`}
                  type="number"
                  step="any"
                  className={inputClass}
                  defaultValue={waypoint.progress * 100}
                  onBlur={(event) => {
                    const input = event.currentTarget;
                    const value = input.valueAsNumber / 100;
                    const previous = specification.heroWaypoints[selected - 1];
                    const next = specification.heroWaypoints[selected + 1];
                    if (value > previous.progress && value < next.progress) {
                      updateWaypoint({ progress: value });
                    } else {
                      input.value = String(waypoint.progress * 100);
                    }
                  }}
                />
              </label>
            )}
          {tracks.map((track) => (
            <fieldset key={track} className="grid grid-cols-3 gap-2">
              <legend className="mb-1 capitalize">{track}</legend>
              {axes.map((axis, index) => (
                <label key={axis} className="grid gap-1">
                  <span aria-hidden="true">{axis}</span>
                  <input
                    type="number"
                    step={0.01}
                    className={inputClass}
                    aria-label={`${track} ${axis}`}
                    value={waypoint[track][index]}
                    onChange={(event) => {
                      const value = event.currentTarget.valueAsNumber;
                      if (!Number.isFinite(value)) return;
                      updateWaypoint({
                        [track]: waypoint[track].map((coordinate, axisIndex) =>
                          axisIndex === index ? value : coordinate,
                        ),
                      });
                    }}
                  />
                </label>
              ))}
            </fieldset>
          ))}
          <label className="grid gap-1">
            Field of view (degrees)
            <input
              type="number"
              min={1}
              max={179}
              step="any"
              className={inputClass}
              value={waypoint.fov ?? specification.fov}
              onChange={(event) => {
                if (
                  event.currentTarget.validity.valid &&
                  Number.isFinite(event.currentTarget.valueAsNumber)
                )
                  updateWaypoint({ fov: event.currentTarget.valueAsNumber });
              }}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={buttonClass}
              aria-pressed={following}
              onClick={followScroll}
            >
              {following ? "Following scroll" : "Follow scroll"}
            </button>
            <button type="button" className={buttonClass} onClick={exportPath}>
              Export JSON
            </button>
          </div>
        </section>
      )}
    </div>,
    document.body,
  );
}
