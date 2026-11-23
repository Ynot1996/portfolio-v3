// Curatorial layer: how each project is presented *as an artwork* — an accent
// colour, a concept motif for the generated piece, and a wall-label text.

export type Motif =
  | "chart"
  | "profile"
  | "arch"
  | "graph"
  | "signal"
  | "cards"
  | "chain"
  | "scatter"
  | "bars"
  | "grid";

export interface Curation {
  accent: string; // the single colour gesture on a cream field
  motif: Motif;
  blurb: string; // art-angle wall label
}

export const exhibition = {
  title: "Selected Works",
  artist: "Tony Kang",
  statement:
    "Ten built things, shown as objects. Each began as a problem and became a system; here they are hung as artefacts — to walk past, to consider, and, if you wish, to open.",
  hint: "Scroll to enter",
};

export const curation: Record<string, Curation> = {
  focusedgroup: {
    accent: "#2f6f5e",
    motif: "chart",
    blurb:
      "An honest oracle. A machine taught to forecast markets and, harder, to admit how little can be known. Restraint as a feature.",
  },
  life200: {
    accent: "#3b5a7a",
    motif: "profile",
    blurb:
      "The applicant, distilled. One true record of a life's work, from which every application is composed — and never embellished.",
  },
  votive: {
    accent: "#b07a3c",
    motif: "arch",
    blurb:
      "Presence, to scale. A cathedral rebuilt at its true dimensions; a flame that burns once and cannot be relit.",
  },
  "multi-agent-code-repair": {
    accent: "#3d3a7a",
    motif: "graph",
    blurb:
      "A question, measured. Thousands of trials asking whether understanding a failure beats simply trying again.",
  },
  regulens: {
    accent: "#6d4aa6",
    motif: "signal",
    blurb:
      "Listening at scale. A hundred thousand complaints read at once, for the earliest signal of harm.",
  },
  flashlearn: {
    accent: "#2f5aa6",
    motif: "cards",
    blurb:
      "Learning, by design. Built as a team to teach the fundamentals, with safety assumed from the first line.",
  },
  eduinvest: {
    accent: "#7a3a86",
    motif: "chain",
    blurb:
      "A promise, made trustless. Tuition funded by a share of the future, on terms no one can quietly rewrite.",
  },
  "house-price-predictor": {
    accent: "#a65a3a",
    motif: "scatter",
    blurb:
      "Nine hundred thousand homes, one estimate. Signal pulled, patiently, from the noise of a city's ledgers.",
  },
  mypocket: {
    accent: "#2f7a72",
    motif: "bars",
    blurb:
      "One ledger, everywhere. A personal economy kept in order across every screen, from a single source.",
  },
  ooxx: {
    accent: "#4a4a5a",
    motif: "grid",
    blurb:
      "First principles. The smallest game, built to learn the grammar of the browser — state, turn, a clean line.",
  },
};

export const fallbackCuration: Curation = {
  accent: "#555566",
  motif: "grid",
  blurb: "A built thing, shown as an object.",
};
