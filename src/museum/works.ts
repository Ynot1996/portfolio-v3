// The seven works on show, in Tony's own order. Text follows the live portfolio.
export const SITE = "https://portfolio-v2-eta-liard.vercel.app";

export interface Work {
  slug: string;
  /** The painting that stands for the project in the museum. */
  art: string;
  title: string;
  role: string;
  period: string;
  line: string;
  metric: string;
  image: string;
}

export const works: Work[] = [
  {
    slug: "multi-agent-code-repair",
    art: "Root Cause · ink on paper",
    title: "When Does Root-Cause Analysis Pay Off?",
    role: "MSc Dissertation · University of Birmingham",
    period: "Jun – Sep 2026",
    line: "A controlled study of feedback strategies in multi-agent LLM code repair: does diagnosing a bug before fixing it beat simply trying again?",
    metric: "Feedback ~2× repair rate · 6,810 runs",
    image: "/images/projects/rca/repair-rate.png",
  },
  {
    slug: "life200",
    art: "Two Hundred Days · gouache on paper",
    title: "Life200",
    role: "Solo build · live",
    period: "Oct 2026 – now",
    line: "A job search and application assistant for international applicants: junior roles from tech to finance and healthcare, filtered by each market's visa rules, with AI-drafted CVs and cover letters.",
    metric: "2,700+ junior jobs · 4 markets · fact-checked AI drafts",
    image: "/images/projects/life200.png",
  },
  {
    slug: "votive",
    art: "Nocturne with Lit Windows · oil on canvas",
    title: "Votive",
    role: "Solo build · live",
    period: "Oct 2026 – now",
    line: "A cozy online town you explore with other people: a café street where you learn real recipes, and a chapel where you can light a candle that burns in real time.",
    metric: "Live multiplayer · Stripe Checkout · deploys on every push",
    image: "/images/projects/votive-town.png",
  },
  {
    slug: "regulens",
    art: "Signal · oil on linen",
    title: "ReguLens",
    role: "Team · UKFIN+ Hackathon",
    period: "Jun 2026",
    line: "A compliance early-warning platform that helps regulators like the FCA analyse consumer complaints and flag emerging harm early.",
    metric: "130,000+ complaints · recognised by the judges",
    image: "/images/projects/regulens.png",
  },
  {
    slug: "portfolio-cms",
    art: "A Page within a Page · oil on canvas",
    title: "Portfolio & CMS",
    role: "Solo build",
    period: "Jun 2026 – now",
    line: "A static-fast Next.js portfolio whose owner can log in and edit any project in place, backed by a headless CMS and PostgreSQL.",
    metric: "Edits go live on save, while visitors still get static pages",
    image: "/images/projects/portfolio.png",
  },
  {
    slug: "mypocket",
    art: "Still Life with Savings · oil on canvas",
    title: "MyPocket",
    role: "Solo build · 900-hour programme",
    period: "Mar – Sep 2025",
    line: "A complete personal-finance system (transactions, budgets and savings goals) with one .NET API serving both web and mobile.",
    metric: "Solo build · web + mobile from one API",
    image: "/images/projects/mypocket.png",
  },
  {
    slug: "flashlearn",
    art: "Five Cards · oil on canvas",
    title: "FlashLearn",
    role: "Led architecture · team of 5",
    period: "Jan – Apr 2026",
    line: "A Python CS-learning platform built by a 5-person Agile team, with a security-first design.",
    metric: "5-person Agile · 2 sprints",
    image: "/images/projects/flashlearn.png",
  },
];

export const workUrl = (w: Work) => `${SITE}/projects/${w.slug}`;
