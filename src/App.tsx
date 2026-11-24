import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { curation } from "./curation";
import "./exhibit.css";

gsap.registerPlugin(ScrollTrigger);

const PORTFOLIO = "https://portfolio-v2-eta-liard.vercel.app";

export default function App() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const lenis = new Lenis({ lerp: 0.075, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      /* ---- 1. Entrance: the title recedes, a doorway of light opens ---- */
      const intro = gsap.timeline({
        scrollTrigger: { trigger: ".s-intro", start: "top top", end: "+=140%", scrub: 1, pin: true },
      });
      intro
        .to(".intro-type", { yPercent: -30, opacity: 0, ease: "power2.in" }, 0)
        .fromTo(".doorway", { scaleX: 0.08, scaleY: 0.4, opacity: 0 }, { scaleX: 1, scaleY: 1, opacity: 1, ease: "power2.inOut" }, 0.15)
        .to(".doorway-glow", { opacity: 1 }, 0.4);

      /* ---- 2. The first work: approach from far to near ---- */
      const work = gsap.timeline({
        scrollTrigger: { trigger: ".s-work", start: "top top", end: "+=260%", scrub: 1, pin: true },
      });
      work
        .fromTo(".wall", { scale: 1.25 }, { scale: 1, ease: "none" }, 0)
        .fromTo(".piece", { scale: 0.34, y: 40 }, { scale: 1, y: 0, ease: "power2.out" }, 0)
        .fromTo(".picture-light", { opacity: 0 }, { opacity: 1 }, 0.15)
        .fromTo(".piece-shadow", { opacity: 0 }, { opacity: 1 }, 0.2)
        .to(".piece", { xPercent: -30, scale: 0.74, ease: "power2.inOut" }, 0.62)
        .fromTo(".label", { opacity: 0, x: 40 }, { opacity: 1, x: 0, ease: "power2.out" }, 0.7)
        .fromTo(".label .reveal", { opacity: 0, y: 14 }, { opacity: 1, y: 0, stagger: 0.04 }, 0.75);

      /* ---- 3. Next room teaser ---- */
      gsap.fromTo(
        ".next > *",
        { opacity: 0, y: 30 },
        { opacity: 1, y: 0, stagger: 0.12, scrollTrigger: { trigger: ".s-next", start: "top 70%", end: "top 30%", scrub: 1 } }
      );
    }, root);

    return () => {
      ctx.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);

  const v = curation["votive"];

  return (
    <div ref={root} className="exhibit">
      <header className="masthead">
        <span>Tony Kang</span>
        <span className="mast-mid">Selected Works — 2023 to 2026</span>
        <a href={PORTFOLIO}>Portfolio</a>
      </header>

      {/* 1 — Entrance */}
      <section className="s-intro">
        <div className="doorway">
          <div className="doorway-glow" />
        </div>
        <div className="intro-type">
          <p className="eyebrow">An exhibition in ten works</p>
          <h1>
            Selected
            <br />
            <em>Works</em>
          </h1>
          <div className="rule" />
          <p className="statement">
            Ten built things, shown as objects. Each began as a problem and became a system — here they hang
            quietly, to be walked past, considered, and opened.
          </p>
          <p className="cue">Scroll to enter</p>
        </div>
      </section>

      {/* 2 — First work */}
      <section className="s-work">
        <div className="wall" />
        <div className="picture-light" />
        <div className="stage">
          <figure className="piece">
            <div className="piece-shadow" />
            <div className="frame">
              <div className="mat">
                <img src="/images/projects/votive.png" alt="Votive — a cathedral interior lit by candles" />
              </div>
            </div>
          </figure>

          <aside className="label">
            <p className="reveal l-no">No. 01</p>
            <h2 className="reveal">Votive</h2>
            <p className="reveal l-meta">2026 · In progress</p>
            <p className="reveal l-medium">TypeScript, React Three Fiber, WebSocket, SQLite</p>
            <div className="reveal l-rule" />
            <p className="reveal l-text">{v.blurb}</p>
            <p className="reveal l-text muted">
              A single cathedral at the true scale of Notre-Dame de Paris — 128 metres long, a 33-metre vault. When
              it is full, visitors wait at the door.
            </p>
            <a className="reveal l-link" href={`${PORTFOLIO}/projects/votive`} target="_blank" rel="noreferrer">
              View the work <span>→</span>
            </a>
          </aside>
        </div>
      </section>

      {/* 3 — Next */}
      <section className="s-next">
        <div className="next">
          <p className="eyebrow">Next room</p>
          <h3>No. 02 — Focused Group</h3>
          <p className="statement">Nine further works continue beyond this wall.</p>
        </div>
      </section>
    </div>
  );
}
