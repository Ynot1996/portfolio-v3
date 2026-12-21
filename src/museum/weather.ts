// The museum stands in the Cotswolds, between Birmingham (where Tony studied)
// and London (where Tony lives now). Its weather follows the real Cotswolds sky,
// live from Open-Meteo
// (no key needed) once chosen; it opens on a sunny summer afternoon. Either can be pinned
// from the little weather card, or with ?sky=rain&season=summer.
import { useSyncExternalStore } from "react";
import * as THREE from "three";

export type SkyKind = "clear" | "cloudy" | "overcast" | "fog" | "rain" | "snow";
export type Season = "spring" | "summer" | "autumn" | "winter";
export const SKIES: SkyKind[] = ["clear", "cloudy", "overcast", "fog", "rain", "snow"];
export const SEASONS: Season[] = ["spring", "summer", "autumn", "winter"];

/** Chipping Norton, in the north Cotswolds. */
export const PLACE = { name: "Cotswolds", lat: 51.94, lon: -1.55 };

interface LiveReading {
  sky: SkyKind;
  strength: number; // 0..1, for rain and snow
  label: string;
  tempC: number;
}

const params = new URLSearchParams(location.search);
const pick = <T extends string>(v: string | null, list: T[]) => (list.includes(v as T) ? (v as T) : null);

const state = {
  live: null as LiveReading | null,
  // the museum opens in sunshine; null follows the live weather (?sky=live)
  sky: params.get("sky") === "live" ? null : (pick(params.get("sky"), SKIES) ?? ("clear" as SkyKind | null)),
  season: params.get("season") === "today" ? null : (pick(params.get("season"), SEASONS) ?? ("summer" as Season | null)),
};
let version = 0;
const listeners = new Set<() => void>();
const changed = () => {
  version++;
  listeners.forEach((l) => l());
};

export function seasonOf(d: Date): Season {
  const m = d.getMonth();
  return m >= 2 && m <= 4 ? "spring" : m >= 5 && m <= 7 ? "summer" : m >= 8 && m <= 10 ? "autumn" : "winter";
}

export interface Weather {
  sky: SkyKind;
  strength: number;
  season: Season;
  label: string;
  tempC: number | null;
  liveSky: boolean;
  liveSeason: boolean;
}

let snapshot: { v: number; w: Weather } | null = null;
export function current(): Weather {
  if (snapshot?.v === version) return snapshot.w;
  const live = state.live;
  const sky = state.sky ?? live?.sky ?? "cloudy";
  const w: Weather = {
    sky,
    strength: state.sky ? (sky === "rain" || sky === "snow" ? 0.7 : 0) : (live?.strength ?? 0),
    season: state.season ?? seasonOf(new Date()),
    label: state.sky ? NAMES[sky] : (live?.label ?? NAMES[sky]),
    tempC: live?.tempC ?? null,
    liveSky: !state.sky,
    liveSeason: !state.season,
  };
  snapshot = { v: version, w };
  return w;
}

export function useWeather() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    current,
  );
}

export function setSky(sky: SkyKind | null) {
  state.sky = sky;
  changed();
}
export function setSeason(season: Season | null) {
  state.season = season;
  changed();
}

const NAMES: Record<SkyKind, string> = {
  clear: "Clear",
  cloudy: "Partly cloudy",
  overcast: "Overcast",
  fog: "Fog",
  rain: "Rain",
  snow: "Snow",
};

/** WMO weather code → what the scene shows. */
function fromCode(code: number): Omit<LiveReading, "tempC"> {
  const m = (sky: SkyKind, strength: number, label: string) => ({ sky, strength, label });
  if (code <= 1) return m("clear", 0, code === 0 ? "Clear" : "Mostly clear");
  if (code === 2) return m("cloudy", 0, "Partly cloudy");
  if (code === 3) return m("overcast", 0, "Overcast");
  if (code === 45 || code === 48) return m("fog", 0, "Fog");
  if (code >= 51 && code <= 57) return m("rain", 0.35, "Drizzle");
  if (code === 61 || code === 80) return m("rain", 0.5, "Light rain");
  if (code === 63 || code === 81) return m("rain", 0.75, "Rain");
  if (code === 65 || code === 82 || code === 66 || code === 67) return m("rain", 1, "Heavy rain");
  if (code === 71 || code === 77 || code === 85) return m("snow", 0.45, "Light snow");
  if (code === 73) return m("snow", 0.7, "Snow");
  if (code === 75 || code === 86) return m("snow", 1, "Heavy snow");
  if (code >= 95) return m("rain", 1, "Thunderstorm");
  return m("cloudy", 0, "Cloudy");
}

let fetched = false;
/** Fetch the Cotswolds' current weather once; the scene keeps its default if it fails. */
export function fetchLive() {
  if (fetched) return;
  fetched = true;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${PLACE.lat}&longitude=${PLACE.lon}&current=temperature_2m,weather_code&timezone=Europe%2FLondon`;
  fetch(url)
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d: { current?: { temperature_2m?: number; weather_code?: number } }) => {
      const c = d.current;
      if (!c || typeof c.weather_code !== "number" || typeof c.temperature_2m !== "number") return;
      state.live = { ...fromCode(c.weather_code), tempC: c.temperature_2m };
      changed();
    })
    .catch(() => {});
}

// ---------------------------------------------------------------- the look

export interface SkyLook {
  fog: string;
  density: number;
  sun: number;
  sunColor: string;
  hemi: number;
  hemiSky: string;
  env: number;
  turbidity: number;
  rayleigh: number;
  clouds: number; // cloud cover 0..1
  cloudLight: string;
  cloudShade: string;
  snowCover: number;
}

export const LOOKS: Record<SkyKind, SkyLook> = {
  clear: { fog: "#c4ccd2", density: 0.0016, sun: 2.7, sunColor: "#ffc798", hemi: 0.5, hemiSky: "#a9bcd6", env: 0.42, turbidity: 3, rayleigh: 2, clouds: 0.22, cloudLight: "#fff3e6", cloudShade: "#b9bcc6", snowCover: 0 },
  cloudy: { fog: "#b9c0c5", density: 0.002, sun: 2.0, sunColor: "#ffc79c", hemi: 0.65, hemiSky: "#a7b4c4", env: 0.6, turbidity: 7, rayleigh: 1.3, clouds: 0.48, cloudLight: "#f6efe8", cloudShade: "#9ea3ad", snowCover: 0 },
  overcast: { fog: "#aeb3b6", density: 0.0026, sun: 0.75, sunColor: "#e9dccd", hemi: 1.0, hemiSky: "#b4b9bf", env: 0.55, turbidity: 12, rayleigh: 0.8, clouds: 0.92, cloudLight: "#cfd0d2", cloudShade: "#9a9da2", snowCover: 0 },
  fog: { fog: "#b8bbbb", density: 0.0068, sun: 0.5, sunColor: "#e6dccf", hemi: 1.05, hemiSky: "#bfc2c3", env: 0.5, turbidity: 14, rayleigh: 0.6, clouds: 1, cloudLight: "#c9cbcb", cloudShade: "#b0b3b4", snowCover: 0 },
  rain: { fog: "#9aa1a5", density: 0.0034, sun: 0.45, sunColor: "#d9d2c8", hemi: 0.95, hemiSky: "#a3aab2", env: 0.5, turbidity: 14, rayleigh: 0.6, clouds: 1, cloudLight: "#a7abb0", cloudShade: "#6e737a", snowCover: 0 },
  snow: { fog: "#cdd2d7", density: 0.0034, sun: 0.6, sunColor: "#e8e2da", hemi: 1.15, hemiSky: "#c9d0d8", env: 0.55, turbidity: 12, rayleigh: 0.7, clouds: 0.96, cloudLight: "#e3e5e8", cloudShade: "#a9adb3", snowCover: 0.9 },
};

/** Season colour casts, multiplied over foliage, leaves and ground. */
const TINTS: Record<Season, Record<Exclude<Kind, "plain">, number[]>> = {
  spring: { foliage: [0.95, 1.16, 0.8], leaves: [0.72, 1.15, 0.62], ground: [0.96, 1.1, 0.86] },
  summer: { foliage: [0.9, 1.06, 0.8], leaves: [0.66, 1.02, 0.56], ground: [1.0, 1.06, 0.86] },
  autumn: { foliage: [1.18, 1.0, 0.66], leaves: [1, 1, 1], ground: [1.05, 1.0, 0.84] },
  winter: { foliage: [0.84, 0.9, 0.82], leaves: [0.82, 0.76, 0.7], ground: [0.95, 1.0, 0.92] },
};

type Kind = "foliage" | "leaves" | "ground" | "plain";
const registered: Record<Kind, THREE.Material[]> = { foliage: [], leaves: [], ground: [], plain: [] };

/** Shared by every material that can carry snow: 0 bare, 1 white on top. */
export const snowUniform = { value: 0 };

/** Let a material take the season's tint, and snow on its upward faces. */
export function seasonal(mat: THREE.Material, kind: Kind, snow = true) {
  registered[kind].push(mat);
  mat.userData.base = (mat as THREE.MeshStandardMaterial).color.clone();
  if (snow) addSnow(mat);
  return mat;
}

export function applySeason(season: Season, snow: number) {
  const t = TINTS[season];
  for (const kind of Object.keys(registered) as Kind[]) {
    const [r, g, b] = kind === "plain" ? [1, 1, 1] : t[kind];
    for (const m of registered[kind]) (m as THREE.MeshStandardMaterial).color.copy(m.userData.base).multiply(new THREE.Color(r, g, b));
  }
  snowUniform.value = snow;
}

function addSnow(mat: THREE.Material) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    shader.uniforms.uSnow = snowUniform;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vSnowUp;")
      .replace(
        "#include <defaultnormal_vertex>",
        `#include <defaultnormal_vertex>
        vec3 snowN = objectNormal;
        #ifdef USE_INSTANCING
          snowN = mat3(instanceMatrix) * snowN;
        #endif
        vSnowUp = normalize(mat3(modelMatrix) * snowN).y;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vSnowUp;\nuniform float uSnow;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float snowK = uSnow * smoothstep(0.25, 0.75, vSnowUp);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.88, 0.92), snowK);`,
      );
  };
  mat.customProgramCacheKey = () => "snow";
  mat.needsUpdate = true;
}
