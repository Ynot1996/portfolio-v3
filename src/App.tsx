import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import Lenis from "lenis";
import { Scene, type Quality } from "./museum/Scene";
import { Ambient, MUSIC_CREDIT } from "./museum/ambient";
import { tour } from "./museum/store";
import { smooth } from "./museum/layout";
import { SITE, workUrl, works } from "./museum/works";
import { WeatherCard } from "./WeatherCard";
import "./museum.css";

const GLIDE_MIN_S = 3;

export default function App() {
  const [sound, setSound] = useState(false);
  // ?q=0|1|2 starts at a given quality (for testing); it still steps down if slow
  const [quality, setQuality] = useState<Quality>(() => {
    const q = Number(new URLSearchParams(location.search).get("q") ?? 2);
    return (q === 0 || q === 1 ? q : 2) as Quality;
  });
  useEffect(() => {
    document.documentElement.dataset.quality = String(quality);
  }, [quality]);
  const wantSound = useRef(true); // music starts with the first click, tap or key; the button turns it off
  const [active, setActive] = useState(-1);
  const [shown, setShown] = useState(-1); // last work shown, kept while the card fades out
  const ambient = useMemo(() => new Ambient(), []);
  const title = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const [walking, setWalking] = useState(false);
  const [veil, setVeil] = useState(false);
  const [away, setAway] = useState(false); // off from the opening view
  const touch = useMemo(() => matchMedia("(pointer: coarse)").matches, []);
  const bar = useRef<HTMLDivElement>(null);

  // scroll drives the tour
  useEffect(() => {
    if (tour.pinned) return;
    document.documentElement.classList.add("can-scroll");
    const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.85, touchMultiplier: 1.4 });
    lenisRef.current = lenis;
    lenis.on("scroll", () => {
      tour.target = lenis.limit > 0 ? lenis.scroll / lenis.limit : 0;
    });
    tour.goto = (p) => {
      const from = lenis.scroll / Math.max(1, lenis.limit);
      lenis.scrollTo(p * lenis.limit, {
        duration: GLIDE_MIN_S + Math.abs(p - from) * 6,
        easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
      });
    };
    let raf = 0;
    const tick = (t: number) => {
      lenis.raf(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      tour.goto = null;
      lenisRef.current = null;
      lenis.destroy();
    };
  }, []);

  // browsers only allow audio after the visitor does something, so start the
  // music on their first click, tap or key press (unless they muted it first)
  useEffect(() => {
    if (tour.pinned) return;
    const first = (e: Event) => {
      off();
      // a first click on the sound button itself is handled by the button
      if (e.target instanceof Element && e.target.closest(".sound")) return;
      if (wantSound.current && !ambient.playing) {
        ambient.start();
        setSound(true);
      }
    };
    const events = ["pointerdown", "keydown", "touchend"] as const;
    const off = () => events.forEach((e) => window.removeEventListener(e, first, true));
    events.forEach((e) => window.addEventListener(e, first, true));
    return off;
  }, [ambient]);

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
      setAway(p > 0.03 || tour.mode === "walk");
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // walk freely, or follow the guided route; a short fade hides the cut
  const switchMode = (walk: boolean) => {
    if (walk === walking) return;
    setVeil(true);
    setTimeout(() => {
      tour.mode = walk ? "walk" : "tour";
      setWalking(walk);
      document.documentElement.classList.toggle("walking", walk);
      if (walk) lenisRef.current?.stop();
      else lenisRef.current?.start();
      setActive(-1);
      setTimeout(() => setVeil(false), 120);
    }, 320);
  };
  useEffect(() => {
    if (!walking) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && switchMode(false);
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  });

  // back to the view from the air, from anywhere, in one fade
  const toStart = () => {
    setVeil(true);
    setTimeout(() => {
      tour.mode = "tour";
      setWalking(false);
      document.documentElement.classList.remove("walking");
      lenisRef.current?.start();
      lenisRef.current?.scrollTo(0, { immediate: true, force: true });
      tour.target = 0;
      tour.cut = true;
      setActive(-1);
      setTimeout(() => setVeil(false), 160);
    }, 320);
  };

  const toggleSound = () => {
    if (sound) ambient.stop();
    else ambient.start();
    wantSound.current = !sound;
    setSound(!sound);
  };

  const work = shown >= 0 ? works[shown] : null;

  return (
    <>
      <div className="stage">
        <Canvas
          shadows="soft"
          dpr={tour.lite || quality === 0 ? 1 : [1, 1.25]}
          gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
          camera={{ fov: 42, near: 0.1, far: 4000, position: [-58, 52, 178] }}
        >
          <Scene
            quality={quality}
            onQuality={setQuality}
            onActive={(i) => {
              setActive(i);
              if (i >= 0) setShown(i);
            }}
          />
        </Canvas>
      </div>

      <div className="scroll-space" style={{ height: tour.pinned ? "100vh" : "2600vh" }} />

      <header className="top">
        <a className="mark" href={SITE}>
          Tony Kang
        </a>
        <nav>
          {!tour.pinned && (
            <button className={`mode home ${away ? "" : "gone"}`} onClick={toStart} tabIndex={away ? 0 : -1} aria-hidden={!away} aria-label="Back to the start">
              <svg className="speaker" viewBox="0 0 24 24" aria-hidden>
                <path d="M4 11.5L12 5l8 6.5M6.5 10v9h11v-9" />
              </svg>
              <span>Back to start</span>
            </button>
          )}
          <a href={SITE} className="classic">
            Classic site
          </a>
          {!tour.pinned && (
            <button className={`mode ${walking ? "on" : ""}`} onClick={() => switchMode(!walking)} aria-pressed={walking}>
              <svg className="speaker" viewBox="0 0 24 24" aria-hidden>
                {walking ? (
                  <path d="M5 6h14M5 12h14M5 18h9" />
                ) : (
                  <>
                    <circle cx="13" cy="4.5" r="1.8" />
                    <path d="M12.5 8.5l-2.5 5 3 2.5v4.5M10 13.5l-3 6.5M12.8 9l3 3.5 2.7.5M11.5 9.5L8.5 11l-1 3" />
                  </>
                )}
              </svg>
              {walking ? "Guided tour" : "Walk freely"}
            </button>
          )}
          <button
            className={`sound ${sound ? "on" : ""}`}
            onClick={toggleSound}
            aria-pressed={sound}
            aria-label={sound ? "Turn sound off" : "Turn sound on"}
            title={MUSIC_CREDIT}
          >
            <svg className="speaker" viewBox="0 0 24 24" aria-hidden>
              <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
              {sound ? (
                <path className="waves" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
              ) : (
                <path className="waves" d="M16 9.5l5 5M21 9.5l-5 5" />
              )}
            </svg>
            {sound ? "Sound on" : "Sound off"}
          </button>
        </nav>
      </header>

      <div className="title-shell">
        <div ref={title} className="title">
          <p className="eyebrow">Selected works · 2025 – 2026</p>
          <h1>Tony Kang</h1>
          <p className="hint">Scroll, or click the building, to go in</p>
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

      <WeatherCard />

      {walking && (
        <p className="walk-hint">
          {touch ? "Drag on the left to walk, on the right to look around" : "W A S D or arrow keys to walk · drag to look · Shift to hurry · Esc for the guided tour"}
        </p>
      )}
      <div className={`veil ${veil ? "on" : ""}`} aria-hidden />

      <div className="progress" aria-hidden>
        <div ref={bar} />
      </div>

    </>
  );
}
