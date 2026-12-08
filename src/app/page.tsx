import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SITE } from "@/config/site";
import { StudioEntrance } from "@/features/revamp/components/StudioEntrance";
import { HeroMotion } from "@/features/revamp/components/HeroMotion";
import poster from "../../public/revamp/shot-01.webp";
import "@/styles/revamp.css";

export const metadata: Metadata = {
  title: "A living impressionist painting",
  description:
    "Explore Riska Amelia’s portfolio through an impressionist garden.",
};

export default function HomePage() {
  return (
    <main className="revamp" id="main-content">
      <section className="revamp-journey" aria-labelledby="revamp-title">
        <div className="revamp-stage">
          <div className="revamp-art" aria-hidden="true">
            <Image
              src={poster}
              alt=""
              fill
              preload
              sizes="(max-width: 899px) 120vw, 100vw"
              className="revamp-poster"
            />
            <HeroMotion />
          </div>
          <div className="revamp-interface">
            <nav className="revamp-nav" aria-label="Portfolio">
              <Link href="/about">About</Link>
              <Link href="/projects">Projects</Link>
              <Link href="/writing">Writing</Link>
              <a href="#contact">Contact</a>
            </nav>
            <div className="revamp-copy">
              <h1 id="revamp-title">{SITE.name}</h1>
              <p className="revamp-role">
                Software Engineer &amp; Creative Explorer
              </p>
              <p>Finding beauty somewhere between code and art.</p>
              <div className="revamp-actions">
                <a className="revamp-primary" href="#explore">
                  Explore my world <span aria-hidden="true">↓</span>
                </a>
                <Link href="/projects">Selected work</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
      <StudioEntrance />
    </main>
  );
}
