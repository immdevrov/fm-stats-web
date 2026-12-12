import type { Player } from "../types/types";

export type MetricId =
  | "chancesCreated"
  | "xA"
  | "npxG"
  | "shotsOnTarget"
  | "conversion"
  | "possessionWon"
  | "aerialsAttempted"
  | "headerPct"
  | "tacklesAttempted"
  | "tacklePct"
  | "duelsAttempted"
  | "duelPct"
  | "progressivePasses"
  | "dribbles"
  | "pressuresAttempted"
  | "pressurePct"
  | "passPct";

export type MetricUnit = "per90" | "pct";

export interface Metric {
  id: MetricId;
  label: string;
  unit: MetricUnit;
  get(player: Player): number | null;
}

function duelsAttempted(player: Player): number {
  return player.AerAPer90 + (player.TckPer90 ?? 0);
}

function tacklesWon(player: Player): number {
  return ((player.TckPer90 ?? 0) * player.TckR) / 100;
}

function hasTackles(player: Player): boolean {
  return player.TckPer90 !== null && player.TckPer90 > 0;
}

const list: Metric[] = [
  { id: "chancesCreated", label: "Chances created", unit: "per90", get: (p) => p.ChCPer90 },
  { id: "xA", label: "xA", unit: "per90", get: (p) => p.xAPer90 },
  { id: "npxG", label: "npxG", unit: "per90", get: (p) => p.NPxGPer90 },
  { id: "shotsOnTarget", label: "Shots on target", unit: "per90", get: (p) => p.ShTPer90 },
  {
    id: "conversion",
    label: "Conversion",
    unit: "pct",
    get: (p) => (p.ShTPer90 ? p.ConvPercentage : null),
  },
  { id: "possessionWon", label: "Possession won", unit: "per90", get: (p) => p.PossWonPer90 },
  { id: "aerialsAttempted", label: "Aerials attempted", unit: "per90", get: (p) => p.AerAPer90 },
  {
    id: "headerPct",
    label: "Headers won",
    unit: "pct",
    get: (p) => (p.AerAPer90 > 0 ? p.HdrPercentage : null),
  },
  { id: "tacklesAttempted", label: "Tackles attempted", unit: "per90", get: (p) => p.TckPer90 },
  {
    id: "tacklePct",
    label: "Tackles won",
    unit: "pct",
    get: (p) => (hasTackles(p) ? p.TckR : null),
  },
  { id: "duelsAttempted", label: "Duels attempted", unit: "per90", get: duelsAttempted },
  {
    id: "duelPct",
    label: "Duels won",
    unit: "pct",
    get: (p) => {
      const attempts = duelsAttempted(p);
      return attempts > 0 ? ((p.HdrsWPer90 + tacklesWon(p)) / attempts) * 100 : null;
    },
  },
  { id: "progressivePasses", label: "Progressive passes", unit: "per90", get: (p) => p.PrPassesPer90 },
  { id: "dribbles", label: "Dribbles", unit: "per90", get: (p) => p.DrbPer90 },
  { id: "pressuresAttempted", label: "Pressures attempted", unit: "per90", get: (p) => p.PresAPer90 },
  {
    id: "pressurePct",
    label: "Pressure success",
    unit: "pct",
    get: (p) => (p.PresAPer90 > 0 ? (p.PresCPer90 / p.PresAPer90) * 100 : null),
  },
  { id: "passPct", label: "Pass completion", unit: "pct", get: (p) => p.PasPercentage },
];

export const METRICS = Object.fromEntries(list.map((m) => [m.id, m])) as Record<MetricId, Metric>;
