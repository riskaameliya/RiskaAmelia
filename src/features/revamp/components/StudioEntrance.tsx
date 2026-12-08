"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";

import { StudioContact } from "./StudioContact";

const Walkthrough = dynamic(() => import("./StudioWalkthrough"), {
  ssr: false,
});

class WalkthroughFallback extends Component<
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

export function StudioEntrance() {
  const section = useRef<HTMLElement>(null);
  const [active, setActive] = useState<HTMLElement | null>(null);

  const [hasWebGL, setHasWebGL] = useState(true);

  useEffect(() => {
    const target = section.current;
    if (!target || !window.WebGL2RenderingContext) {
      setHasWebGL(false);
      return;
    }
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const observer = new IntersectionObserver(
      ([entry]) => {
        setActive(entry.isIntersecting && motion.matches ? target : null);
      },
      { rootMargin: "25% 0px" },
    );
    const refresh = () => {
      if (!motion.matches) setActive(null);
      observer.unobserve(target);
      observer.observe(target);
    };
    observer.observe(target);
    motion.addEventListener("change", refresh);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", refresh);
    };
  }, []);

  return (
    <section
      id="explore"
      ref={section}
      className="studio-entrance"
      data-no-webgl={!hasWebGL}
      aria-label="Walk through the studio and out to the pond"
    >
      <div className="studio-viewport">
        {active && (
          <WalkthroughFallback>
            <Walkthrough journey={active} />
          </WalkthroughFallback>
        )}
        <StudioContact fallback />
        <div className="studio-fallback-links">
          <Link className="painted-action" href="/projects">
            Projects
          </Link>
          <Link className="painted-action" href="/writing">
            Writing
          </Link>
        </div>
      </div>
      <span id="contact" className="studio-contact-anchor" aria-hidden="true" />
    </section>
  );
}
