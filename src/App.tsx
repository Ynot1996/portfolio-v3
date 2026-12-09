import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import Lenis from "lenis";
import { Scene } from "./museum/Scene";
import { Ambient } from "./museum/ambient";
import { tour } from "./museum/store";
import { smooth } from "./museum/layout";
import { SITE, workUrl, works } from "./museum/works";
import "./museum.css";

export default function App() {
  const [entered, setEntered] = useState(tour.pinned);
  const [sound, setSound] = useState(false);
  const [active, setActive] = useState(-1);
  const [shown, setShown] = useState(-1); // last work shown, kept while the card fades out
  const ambient = useMemo(() => new Ambient(), []);
  const title = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  // scroll drives the tour once the visitor has entered
  useEffect(() => {
    if (!entered || tour.pinned) return;
    document.documentElement.classList.add("can-scroll");
    const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.85, touchMultiplier: 1.4 });
    lenis.on("scroll", () => {
      tour.target = lenis.limit > 0 ? lenis.scroll / lenis.limit : 0;
    });
    let raf = 0;
    const tick = (t: number) => {
      lenis.raf(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
    };
  }, [entered]);

  // overlay text follows the tour without re-rendering React every frame
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const p = tour.p;
      if (title.current) {
        const o = 1 - smooth(0.012, 0.07, p);
        title.current.style.opacity = String(o);
        title.current.style.transform = `translateY(${(1 - o) * -24}px)`;
        title.current.style.visibility = o < 0.01 ? "hidden" : "visible";
      }
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const enter = (withSound: boolean) => {
    setEntered(true);
    if (withSound) {
      ambient.start();
      setSound(true);
    }
  };
  const toggleSound = () => {
    if (sound) ambient.stop();
    else ambient.start();
    setSound(!sound);
  };

  const work = shown >= 0 ? works[shown] : null;

  return (
    <>
      <div className="stage">
        <Canvas
          shadows="soft"
          dpr={tour.lite ? [1, 1.25] : [1, 1.5]}
          gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
          camera={{ fov: 42, near: 0.1, far: 4000, position: [-64, 24, 158] }}
        >
          <Scene
            onActive={(i) => {
              setActive(i);
              if (i >= 0) setShown(i);
            }}
          />
        </Canvas>
      </div>

      <div className="scroll-space" style={{ height: entered && !tour.pinned ? "2200vh" : "100vh" }} />

      <header className={`top ${entered ? "in" : ""}`}>
        <a className="mark" href={SITE}>
          Tony Kang
        </a>
        <nav>
          <a href={SITE} className="classic">
            Classic site
          </a>
          <button
            className={`sound ${sound ? "on" : ""}`}
            onClick={toggleSound}
            aria-pressed={sound}
            aria-label={sound ? "Turn sound off" : "Turn sound on"}
          >
            <span className="bars" aria-hidden>
              <i />
              <i />
              <i />
              <i />
            </span>
            {sound ? "Sound on" : "Sound off"}
          </button>
        </nav>
      </header>

      <div className={`title-shell ${entered ? "in" : ""}`}>
        <div ref={title} className="title">
          <p className="eyebrow">Selected works · 2025 – 2026</p>
          <h1>
            Tony Kang
            <em>a building to walk through</em>
          </h1>
          <p className="hint">Scroll to approach</p>
        </div>
      </div>

      <aside className={`label ${active >= 0 ? "show" : ""}`} aria-live="polite">
        {work && (
          <>
            <p className="no">
              No. {String(shown + 1).padStart(2, "0")} <span>/ {String(works.length).padStart(2, "0")}</span>
            </p>
            <p className="art">{work.art}</p>
            <h2>{work.title}</h2>
            <p className="meta">
              {work.role} · {work.period}
            </p>
            <p className="line">{work.line}</p>
            <p className="metric">{work.metric}</p>
            <a href={workUrl(work)} target="_blank" rel="noopener">
              View the project <span aria-hidden>↗</span>
            </a>
          </>
        )}
      </aside>

      <div className="progress" aria-hidden>
        <div ref={bar} />
      </div>

      {!entered && (
        <div className="gate">
          <div className="gate-inner">
            <p className="eyebrow">Tony Kang · Selected works</p>
            <h1>A building to walk through</h1>
            <p className="sub">Five projects, hung in a quiet gallery by the water.</p>
            <div className="choices">
              <button onClick={() => enter(true)}>Enter with sound</button>
              <button className="ghost" onClick={() => enter(false)}>
                Enter in silence
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
