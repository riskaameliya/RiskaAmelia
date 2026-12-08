"use client";

import dynamic from "next/dynamic";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei/core/Gltf";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { PerspectiveCamera, Vector3 } from "three";
import { cameraSpecification, createCameraPath } from "../camera-path";

const CameraDebugger =
  process.env.NODE_ENV === "development"
    ? dynamic(() => import("./CameraDebugger"), { ssr: false })
    : null;

const reliefUrl = "/hero/hero-relief.glb?v=garden-with-cat";
const cameraOptions = {
  fov: cameraSpecification.fov,
  near: 0.1,
  far: 40,
  zoom: 1.045,
};

function CameraController({
  journey,
  sample,
  preview,
  onReady,
  onContextLost,
}: {
  journey: HTMLElement;
  sample: ReturnType<typeof createCameraPath>;
  preview: number | null;
  onReady: () => void;
  onContextLost: () => void;
}) {
  const { scene } = useGLTF(reliefUrl, false, false);
  const { invalidate, gl } = useThree();
  const progress = useRef(0);
  const target = useRef(new Vector3());

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis();
    const tick = (seconds: number) => lenis.raf(seconds * 1000);
    const trigger = ScrollTrigger.create({
      trigger: journey,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => {
        progress.current = self.progress;
        invalidate();
      },
    });
    progress.current = trigger.progress;
    invalidate();
    const stopScrollListener = lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(tick);

    const firstPaint = window.requestAnimationFrame(onReady);
    gl.domElement.addEventListener("webglcontextlost", onContextLost);
    return () => {
      window.cancelAnimationFrame(firstPaint);
      gl.domElement.removeEventListener("webglcontextlost", onContextLost);
      gsap.ticker.remove(tick);
      stopScrollListener();
      trigger.kill();
      lenis.destroy();
    };
  }, [gl, invalidate, journey, onContextLost, onReady]);

  useEffect(() => {
    invalidate();
  }, [invalidate, preview, sample]);

  useFrame(({ camera }) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const fov = sample(
      preview ?? progress.current,
      camera.position,
      target.current,
    );
    camera.lookAt(target.current);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  });

  return <primitive object={scene} />;
}

export default function ExperienceCanvas({
  journey,
}: {
  journey: HTMLElement;
}) {
  const [status, setStatus] = useState<"loading" | "ready" | "lost">("loading");
  const [callbacks] = useState(() => ({
    ready: () => setStatus("ready"),
    contextLost: () => setStatus("lost"),
  }));

  const [specification, setSpecification] = useState(cameraSpecification);
  const [preview, setPreview] = useState<number | null>(null);
  const sample = useMemo(
    () => createCameraPath(specification),
    [specification],
  );

  if (status === "lost") return null;

  return (
    <>
      <div className="revamp-canvas" data-ready={status === "ready"}>
        <Canvas
          camera={cameraOptions}
          dpr={[1, 1.5]}
          frameloop="demand"
          flat
          gl={{ alpha: true, antialias: false, powerPreference: "low-power" }}
        >
          <Suspense fallback={null}>
            <CameraController
              journey={journey}
              sample={sample}
              preview={preview}
              onReady={callbacks.ready}
              onContextLost={callbacks.contextLost}
            />
          </Suspense>
        </Canvas>
      </div>
      {CameraDebugger && status === "ready" && (
        <CameraDebugger
          specification={specification}
          onChange={setSpecification}
          onPreview={setPreview}
        />
      )}
    </>
  );
}
