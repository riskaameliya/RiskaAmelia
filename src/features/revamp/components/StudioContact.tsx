import Link from "next/link";
import { SITE } from "@/config/site";

export function StudioContact({ fallback = false }: { fallback?: boolean }) {
  return (
    <section
      className={`painted-contact ${fallback ? "studio-contact-fallback" : "studio-contact-final"}`}
      aria-label="Contact me"
    >
      <div className="painted-contact-copy">
        <h2>Contact me</h2>
        <p>
          I’m {SITE.name}, a software engineer in Jakarta. Have a project in
          mind? I’d love to hear about it.
        </p>
        <a className="painted-action" href={`mailto:${SITE.email}`}>
          Say hello <span aria-hidden="true">↗</span>
        </a>
        <div className="painted-stop-links">
          <a href={SITE.whatsapp}>WhatsApp</a>
          <a href={SITE.github}>GitHub</a>
          <a href={SITE.linkedin}>LinkedIn</a>
          <Link href="/about">About me</Link>
        </div>
        <a href="#main-content">Back to the garden ↑</a>
      </div>
    </section>
  );
}
