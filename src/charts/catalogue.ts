import type { MetricId } from "./metrics";
import type { ChartRole } from "./positions";

export type Corner = "topRight" | "topLeft" | "bottomRight" | "bottomLeft";

export interface ScatterView {
  id: string;
  label: string;
  x: MetricId;
  y: MetricId;
  guide: "medians" | "trend";
  quadrants?: Record<Corner, string>;
  xEnds?: [string, string];
}

export interface ScatterChartDef {
  kind: "scatter";
  id: string;
  question: string;
  caption?: string;
  defaultRoles: ChartRole[];
  views: ScatterView[];
}

export interface BarChartDef {
  kind: "bar";
  id: string;
  question: string;
  caption?: string;
  defaultRoles: ChartRole[];
  metric: MetricId;
}

export type ChartDef = ScatterChartDef | BarChartDef;

function quadrants(
  topRight: string,
  topLeft: string,
  bottomRight: string,
  bottomLeft: string
): Record<Corner, string> {
  return { topRight, topLeft, bottomRight, bottomLeft };
}

const DUEL_QUADRANTS = quadrants(
  "Dominant",
  "Efficient, rarely involved",
  "Busy, loses many",
  "Rarely wins"
);

export const CHARTS: ChartDef[] = [
  {
    kind: "scatter",
    id: "creation",
    question: "Who creates the most?",
    defaultRoles: ["AM", "W", "ST"],
    views: [
      {
        id: "main",
        label: "Creation",
        x: "chancesCreated",
        y: "xA",
        guide: "medians",
        quadrants: quadrants("Main creators", "Few, good chances", "Volume, low quality", "Not creating"),
      },
    ],
  },
  {
    kind: "scatter",
    id: "creator-scorer",
    question: "Creator or scorer?",
    defaultRoles: ["AM", "W", "ST"],
    views: [
      {
        id: "main",
        label: "Creator or scorer",
        x: "xA",
        y: "npxG",
        guide: "medians",
        quadrants: quadrants("Does both", "Scorer", "Creator", "Neither"),
      },
    ],
  },
  {
    kind: "scatter",
    id: "shooting",
    question: "Who shoots best?",
    caption:
      "Conversion counts every shot, not only those on target. One season is a small sample — read it as a trend.",
    defaultRoles: ["AM", "W", "ST"],
    views: [
      {
        id: "main",
        label: "Shooting",
        x: "shotsOnTarget",
        y: "conversion",
        guide: "medians",
        quadrants: quadrants(
          "Shoots often and scores",
          "Clinical, few shots",
          "Volume, wasteful",
          "Rarely threatens"
        ),
      },
    ],
  },
  {
    kind: "bar",
    id: "ball-winning",
    question: "Who wins the ball?",
    defaultRoles: ["CD", "FB", "MID"],
    metric: "possessionWon",
  },
  {
    kind: "scatter",
    id: "duels",
    question: "Who wins physical duels?",
    defaultRoles: ["CD", "FB", "MID", "ST"],
    views: [
      {
        id: "all",
        label: "All duels",
        x: "duelsAttempted",
        y: "duelPct",
        guide: "medians",
        quadrants: DUEL_QUADRANTS,
      },
      {
        id: "aerial",
        label: "Aerial",
        x: "aerialsAttempted",
        y: "headerPct",
        guide: "medians",
        quadrants: DUEL_QUADRANTS,
      },
      {
        id: "ground",
        label: "Ground",
        x: "tacklesAttempted",
        y: "tacklePct",
        guide: "medians",
        quadrants: DUEL_QUADRANTS,
      },
    ],
  },
  {
    kind: "scatter",
    id: "progression",
    question: "Who moves the ball forward?",
    defaultRoles: ["FB", "MID", "AM"],
    views: [
      {
        id: "main",
        label: "Progression",
        x: "progressivePasses",
        y: "dribbles",
        guide: "medians",
        quadrants: quadrants("Passes and dribbles", "Dribbler", "Passer", "Low progression"),
      },
    ],
  },
  {
    kind: "scatter",
    id: "pressing",
    question: "Who presses?",
    defaultRoles: ["MID", "AM", "W", "ST"],
    views: [
      {
        id: "main",
        label: "Pressing",
        x: "pressuresAttempted",
        y: "pressurePct",
        guide: "medians",
        quadrants: quadrants("Busy and effective", "Picks moments", "Busy, wasteful", "Passive"),
      },
    ],
  },
  {
    kind: "scatter",
    id: "recycler-progressor",
    question: "Recycler or progressor?",
    caption:
      "The line is the league's trade-off between progression and pass accuracy. Above it, a player keeps the ball better than his style needs.",
    defaultRoles: ["CD", "MID"],
    views: [
      {
        id: "main",
        label: "Distribution",
        x: "progressivePasses",
        y: "passPct",
        guide: "trend",
        xEnds: ["Recycler", "Progressor"],
      },
    ],
  },
];
