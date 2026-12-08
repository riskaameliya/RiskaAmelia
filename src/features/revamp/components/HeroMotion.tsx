"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";

const ExperienceCanvas = dynamic(() => import("./ExperienceCanvas"), {
  ssr: false,
});
const motionQuery =
  "(min-width: 900px) and (min-height: 540px) and (orientation: landscape) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

class PosterFallback extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function HeroMotion() {
  const layer = useRef<HTMLDivElement>(null);
  const [journey, setJourney] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const element = layer.current;
    const section = element?.closest<HTMLElement>(".revamp-journey");
    const poster = element?.parentElement?.querySelector("img");
    if (!section || !poster || !window.WebGL2RenderingContext) return;
    const media = window.matchMedia(motionQuery);
    let idle: number | undefined;
    let timeout: number | undefined;

    function cancelDeferredLoad() {
      if (idle !== undefined) window.cancelIdleCallback(idle);
      window.clearTimeout(timeout);
    }

    function update() {
      cancelDeferredLoad();
      if (!media.matches) {
        setJourney(null);
        return;
      }
      if (!poster?.complete || !poster.naturalWidth) return;

      const enable = () => setJourney(section ?? null);
      if (window.requestIdleCallback)
        idle = window.requestIdleCallback(enable, { timeout: 1500 });
      else timeout = window.setTimeout(enable, 200);
    }

    poster.addEventListener("load", update);
    media.addEventListener("change", update);
    update();
    return () => {
      cancelDeferredLoad();
      poster.removeEventListener("load", update);
      media.removeEventListener("change", update);
    };
  }, []);

  return (
    <div ref={layer} className="revamp-motion">
      {journey && (
        <PosterFallback>
          <ExperienceCanvas journey={journey} />
        </PosterFallback>
      )}
    </div>
  );
}
