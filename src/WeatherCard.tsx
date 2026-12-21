import { useEffect, useRef, useState } from "react";
import { PLACE, SEASONS, SKIES, setSeason, setSky, useWeather, type SkyKind } from "./museum/weather";

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const SKY_NAMES: Record<SkyKind, string> = { clear: "Clear", cloudy: "Cloudy", overcast: "Overcast", fog: "Fog", rain: "Rain", snow: "Snow" };

/** The Cotswolds' weather, live, in the corner; click to try the others. */
export function WeatherCard() {
  const w = useWeather();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("pointerdown", away);
    addEventListener("keydown", esc);
    return () => {
      removeEventListener("pointerdown", away);
      removeEventListener("keydown", esc);
    };
  }, [open]);

  const temp = w.liveSky && w.tempC !== null ? `${Math.round(w.tempC)}°C` : null;
  return (
    <div className="weather" ref={root}>
      {open && (
        <div className="wx-menu" role="dialog" aria-label="Weather and season">
          <p className="wx-story">
            The museum stands in the Cotswolds, between Birmingham, where I studied, and London, where I live now. Its sky follows
            the weather there, live.
          </p>
          <p>Weather</p>
          <div className="wx-row">
            <button className={w.liveSky ? "on" : ""} onClick={() => setSky(null)}>
              Live
            </button>
            {SKIES.map((s) => (
              <button key={s} className={!w.liveSky && w.sky === s ? "on" : ""} onClick={() => setSky(s)}>
                {SKY_NAMES[s]}
              </button>
            ))}
          </div>
          <p>Season</p>
          <div className="wx-row">
            <button className={w.liveSeason ? "on" : ""} onClick={() => setSeason(null)}>
              Today
            </button>
            {SEASONS.map((s) => (
              <button key={s} className={!w.liveSeason && w.season === s ? "on" : ""} onClick={() => setSeason(s)}>
                {cap(s)}
              </button>
            ))}
          </div>
        </div>
      )}
      <button className="wx" onClick={() => setOpen(!open)} aria-expanded={open} title="The sky follows the weather in the Cotswolds, live. Click to change it.">
        <Icon sky={w.sky} />
        <span className="wx-text">
          <span className="wx-place">
            {PLACE.name}
            {temp && <b>{temp}</b>}
          </span>
          <span className="wx-desc">
            {w.liveSky ? w.label : `${SKY_NAMES[w.sky]} (preview)`} · {cap(w.season)}
          </span>
        </span>
      </button>
    </div>
  );
}

function Icon({ sky }: { sky: SkyKind }) {
  const cloud = <path d="M7 18h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 11.5 3.25 3.25 0 0 0 7 18z" />;
  return (
    <svg className="wx-icon" viewBox="0 0 24 24" aria-hidden>
      {sky === "clear" && (
        <>
          <circle cx="12" cy="12" r="4.2" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <path key={a} d="M12 3.2v2" transform={`rotate(${a} 12 12)`} />
          ))}
        </>
      )}
      {sky === "cloudy" && (
        <>
          <circle cx="8.5" cy="8.5" r="3" />
          <path d="M8.5 3v1.2M3 8.5h1.2M4.6 4.6l.85.85" />
          <path d="M9 19h8.5a3.6 3.6 0 0 0 .5-7.16A5 5 0 0 0 8.4 13a3 3 0 0 0 .6 6z" />
        </>
      )}
      {sky === "overcast" && cloud}
      {sky === "fog" && <path d="M4 9h16M6 12.5h12M4 16h16M7 19.5h10" />}
      {sky === "rain" && (
        <>
          <path d="M7 15h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 8.5 3.25 3.25 0 0 0 7 15z" />
          <path d="M9 17.5l-1 2.5M13 17.5l-1 2.5M17 17.5l-1 2.5" />
        </>
      )}
      {sky === "snow" && (
        <>
          <path d="M7 14h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 7.5 3.25 3.25 0 0 0 7 14z" />
          <path d="M8.5 17.5v3M7.2 19h2.6M15.5 17.5v3M14.2 19h2.6M12 19v2" />
        </>
      )}
    </svg>
  );
}
