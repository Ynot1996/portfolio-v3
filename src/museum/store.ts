// Shared, mutable tour state. Read every frame, so it lives outside React.
import { works } from "./works";

const params = new URLSearchParams(location.search);
const fixed = params.get("p");

export const tour = {
  /** Where the scroll says the visitor should be (0..1). */
  target: fixed ? Number(fixed) : 0,
  /** Where the visitor is now, eased toward target. */
  p: fixed ? Number(fixed) : 0,
  /** ?p=0.4 pins the tour at one spot, for screenshots. */
  pinned: fixed !== null,
  near: new Float32Array(works.length),
  lite: params.has("lite") || matchMedia("(pointer: coarse)").matches,
  portrait: false,
  /** Glide the tour to p, as if the visitor had scrolled there (set by the page). */
  goto: null as null | ((p: number) => void),
  /** Set to jump straight to target, with no walk between (behind a fade). */
  cut: false,
  /** "tour": scroll walks the route; "walk": the visitor roams freely. */
  mode: "tour" as "tour" | "walk",
  /** In walk mode, how open the entrance doors are (0..1). */
  door: 0,
};
