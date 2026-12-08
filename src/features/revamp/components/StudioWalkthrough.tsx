"use client";

import Link from "next/link";
import { Aperture, BookOpen, DoorOpen, Images } from "lucide-react";
import { Html, useGLTF, useTexture } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import {
  MathUtils,
  PerspectiveCamera,
  SRGBColorSpace,
  Vector3,
  type Object3D,
} from "three";
import { cameraSpecification, createCameraPath } from "../camera-path";
import walkthrough from "../../../../public/revamp/studio-walkthrough.json";
import { PROJECTS } from "@/features/projects/content";

import { StudioContact } from "./StudioContact";

const url = "/revamp/painted-studio.glb?v=lake-outlook";

const { stops, windowOpening, waypoints, fov } = walkthrough;
const sampleCamera = createCameraPath({
  ...cameraSpecification,
  fov,
  heroWaypoints: waypoints,
});

function setBackdropVisibility(
  backdrop: Object3D | undefined,
  visible: boolean,
) {
  if (backdrop) backdrop.visible = visible;
}

const mounts = [
  [0, 2.35, 2.7, 1.68],
  [-2.75, 2.65, 1.75, 1.25],
  [2.75, 2.65, 1.75, 1.25],
  [-2.75, 1.22, 1.55, 0.92],
  [2.75, 1.22, 1.55, 0.92],
];

function FrameArt({
  src,
  x,
  y,
  width,
  height,
}: {
  src: string;
  x: number;
  y: number;
  width: number;
  height: number;
}) {
  const texture = useTexture(src, (loaded) => {
    loaded.colorSpace = SRGBColorSpace;
  });
  const image = texture.image;
  const ratio =
    image instanceof HTMLImageElement
      ? image.naturalWidth / image.naturalHeight
      : width / height;
  const fittedWidth = Math.min(width - 0.08, (height - 0.08) * ratio);
  return (
    <mesh position={[x, y, -18.86]}>
      <planeGeometry args={[fittedWidth, fittedWidth / ratio]} />
      <meshBasicMaterial map={texture} />
    </mesh>
  );
}

type Chapter =
  "entrance" | "journey" | "gallery" | "writing" | "outlook" | "contact";

const studioStops = [
  {
    chapter: "entrance",
    label: "Entrance",
    name: "Entrance",
    progress: stops.entrance,
    Icon: DoorOpen,
  },
  {
    chapter: "gallery",
    label: "Projects",
    name: "Project wall",
    progress: stops.gallery,
    Icon: Images,
  },
  {
    chapter: "writing",
    label: "Writing",
    name: "Writing desk",
    progress: stops.desk,
    Icon: BookOpen,
  },
  {
    chapter: "outlook",
    label: "Lake",
    name: "Beyond the window",
    progress: stops.outlook,
    Icon: Aperture,
  },
] as const;

function Scene({
  journey,
  chapter,
  onProgress,
  onReady,
}: {
  journey: HTMLElement;
  chapter: Chapter;
  onProgress: (progress: number) => void;
  onReady: (ready: boolean) => void;
}) {
  const { scene, nodes } = useGLTF(url);
  const { invalidate } = useThree();
  const progress = useRef(0);
  const aim = useRef(new Vector3());

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    function update(value: number) {
      progress.current = value;
      onProgress(value);
      invalidate();
    }
    const trigger = ScrollTrigger.create({
      trigger: journey,
      start: "top top",
      end: "bottom bottom",
      onUpdate: ({ progress }) => update(progress),
      onRefresh: ({ progress }) => update(progress),
    });
    update(trigger.progress);
    onReady(true);
    return () => trigger.kill();
  }, [invalidate, journey, onProgress, onReady]);

  useFrame(({ camera }) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const time = progress.current;
    const perspective = sampleCamera(time, camera.position, aim.current);
    const portrait = 1 - MathUtils.smoothstep(camera.aspect, 0.46, 1.03);
    const exterior = 1 - MathUtils.smoothstep(time, 0.015, 0.15);
    const projectWall =
      MathUtils.smoothstep(time, 0.48, 0.61) *
      (1 - MathUtils.smoothstep(time, 0.67, 0.74));

    // Keep the facade and project frames in view without changing the door,
    // desk or casement crossings in the authored camera path.
    camera.position.z += portrait * (2.3 * exterior + 1.8 * projectWall);
    aim.current.x += portrait * exterior * 1.15;
    aim.current.y -= portrait * (0.85 * exterior + 0.25 * projectWall);
    const fieldOfView =
      perspective + portrait * (17 - 2 * exterior + 9 * projectWall);
    camera.lookAt(aim.current);
    if (camera.fov !== fieldOfView) {
      camera.fov = fieldOfView;
      camera.updateProjectionMatrix();
    }
    const atCottage = progress.current < 0.3;
    setBackdropVisibility(nodes.CottageBackdrop, atCottage);
    setBackdropVisibility(nodes.PondBackdrop, !atCottage);
    nodes.DoorHinge.rotation.set(
      0,
      1.62 * MathUtils.smoothstep(progress.current, 0.15, 0.275),
      0,
    );
    const swing =
      windowOpening.angle *
      MathUtils.smoothstep(
        progress.current,
        windowOpening.start,
        windowOpening.end,
      );
    nodes.WindowHingeLeft?.rotation.set(0, -swing, 0);
    nodes.WindowHingeRight?.rotation.set(0, swing, 0);
  });

  return (
    <>
      <color attach="background" args={["#b9c1af"]} />
      <hemisphereLight args={["#fff5e7", "#b9bbad", 1.85]} />
      <directionalLight
        position={[-4, 7, 7]}
        intensity={1.15}
        color="#fff0e2"
      />
      <pointLight position={[0.5, 2.8, -4.6]} intensity={8} color="#fff1db" />
      <pointLight
        position={[1.16, 2.49, -2.25]}
        intensity={2.6}
        color="#f4d5a9"
      />
      <pointLight
        position={[-1.16, 2.49, -6.88]}
        intensity={2.6}
        color="#f4d5a9"
      />
      <pointLight position={[-3.55, 3, -13.4]} intensity={24} color="#f5eee2" />
      <pointLight position={[2.8, 2.9, -16.9]} intensity={13} color="#fff0da" />
      <pointLight position={[0.1, 3.93, -14.1]} intensity={9} color="#fae0b5" />
      <primitive object={scene} />
      {mounts.map(([x, y, width, height], index) => {
        const project = PROJECTS[index];
        const artwork = project?.image ?? project?.artwork;
        return (
          artwork && (
            <Suspense key={project.slug} fallback={null}>
              <FrameArt
                src={artwork.src}
                x={x}
                y={y}
                width={width}
                height={height}
              />
            </Suspense>
          )
        );
      })}
      {chapter === "gallery" && (
        <Html position={[0.95, 1.67, -18.72]} center>
          <Link className="studio-object-action" href="/projects">
            Projects
          </Link>
        </Html>
      )}
      {chapter === "writing" && (
        <Html position={[-3.52, 1.26, -14.22]} center>
          <Link className="studio-object-action" href="/writing">
            Read my writing
          </Link>
        </Html>
      )}
    </>
  );
}

export default function StudioWalkthrough({
  journey,
}: {
  journey: HTMLElement;
}) {
  const [chapter, setChapter] = useState<Chapter>("entrance");
  const onProgress = useCallback((progress: number) => {
    setChapter(
      progress >= 0.991
        ? "contact"
        : progress >= stops.outlook - 0.005
          ? "outlook"
          : progress >= 0.755 && progress <= 0.835
            ? "writing"
            : progress >= 0.605 && progress <= 0.695
              ? "gallery"
              : progress <= 0.035
                ? "entrance"
                : "journey",
    );
  }, []);
  const [ready, setReady] = useState(false);

  function goTo(progress: number) {
    window.scrollTo({
      top:
        window.scrollY +
        journey.getBoundingClientRect().top +
        (journey.clientHeight - window.innerHeight) * progress,
      behavior: "smooth",
    });
  }

  return (
    <>
      <div className="studio-scene" data-studio-world data-ready={ready}>
        <Canvas
          dpr={[1, 1.25]}
          frameloop="demand"
          camera={{ near: 0.04, far: 85 }}
          gl={{ antialias: true }}
        >
          <Suspense fallback={null}>
            <Scene
              journey={journey}
              chapter={chapter}
              onProgress={onProgress}
              onReady={setReady}
            />
          </Suspense>
        </Canvas>
      </div>
      {!ready && (
        <p className="studio-loading" role="status">
          Loading the studio…
        </p>
      )}
      {ready && chapter === "contact" && <StudioContact />}
      {chapter === "outlook" && (
        <div className="studio-outlook-link">
          <a className="painted-action" href="#contact">
            Get in touch ↓
          </a>
        </div>
      )}
      <nav className="studio-stops" aria-label="Studio walkthrough">
        {studioStops.map(({ chapter: stop, label, name, progress, Icon }) => (
          <button
            key={stop}
            className="studio-hotspot"
            type="button"
            aria-label={name}
            aria-current={chapter === stop ? "step" : undefined}
            onClick={() => goTo(progress)}
          >
            <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
