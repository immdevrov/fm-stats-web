import type { Player } from "../types/types";
import { getPercentileFromSorted } from "../utils/utils";
import type { BarChartDef, Corner, ScatterView } from "./catalogue";
import { METRICS, type Metric, type MetricUnit } from "./metrics";
import { matchesRoles, type ChartRole } from "./positions";

export const MIN_COHORT = 5;
const MIN_MINUTES = 900;

export const NOTICE_NO_ROLES = "Pick at least one position.";
export const NOTICE_NO_LEAGUE =
  "Your club has no division in this import, so there is no league to compare with.";
export const NOTICE_TOO_FEW =
  "Too few league players with 900+ minutes in these positions to draw a reference yet — minutes build up through the season.";

export interface ChartInputs {
  roster: Player[];
  squad: Player[];
  arriving: Set<number>;
  league: string | null;
  roles: ChartRole[];
}

export interface AxisInfo {
  label: string;
  unit: MetricUnit;
  domain: [number, number];
}

export interface ScatterPoint {
  uid: number;
  name: string;
  label: string;
  club: string;
  division: string;
  mins: number;
  x: number;
  y: number;
  group: "squad" | "league";
  smallSample: boolean;
  arriving: boolean;
  offScale: boolean;
  xPercentile: number | null;
  yPercentile: number | null;
  residual: number | null;
}

export interface ScatterModel {
  x: AxisInfo;
  y: AxisInfo;
  points: ScatterPoint[];
  medians: { x: number; y: number } | null;
  quadrants: Record<Corner, string> | null;
  trend: { slope: number; intercept: number } | null;
  xEnds: [string, string] | null;
  missing: number;
  notice: string | null;
}

export interface BarRow {
  uid: number;
  name: string;
  club: string;
  division: string;
  mins: number;
  value: number;
  percentile: number | null;
  smallSample: boolean;
  arriving: boolean;
}

export interface BarModel {
  metric: AxisInfo;
  rows: BarRow[];
  median: number | null;
  p75: number | null;
  missing: number;
  notice: string | null;
}

export function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) throw new Error("quantile of an empty list");
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

export function leagueOf(clubPlayers: Player[]): string | null {
  const counts = new Map<string, number>();
  for (const player of clubPlayers) {
    if (player.Division) counts.set(player.Division, (counts.get(player.Division) ?? 0) + 1);
  }
  let best: string | null = null;
  let bestCount = 0;
  for (const [division, count] of counts) {
    if (count > bestCount) {
      best = division;
      bestCount = count;
    }
  }
  return best;
}

function nameParts(name: string): string[] {
  return name.trim().split(/\s+/);
}

function squadLabels(players: Player[]): Map<number, string> {
  const lastOf = (p: Player) => nameParts(p.Name).at(-1) ?? p.Name;
  const counts = new Map<string, number>();
  for (const p of players) counts.set(lastOf(p), (counts.get(lastOf(p)) ?? 0) + 1);
  return new Map(
    players.map((p) => {
      const last = lastOf(p);
      const parts = nameParts(p.Name);
      const clash = (counts.get(last) ?? 0) > 1 && parts.length > 1;
      return [p.UID, clash ? `${parts[0][0]}. ${last}` : last];
    })
  );
}

function isLeagueRegular(player: Player, league: string | null, roles: ChartRole[]): boolean {
  return (
    league !== null &&
    player.Division === league &&
    player.Mins >= MIN_MINUTES &&
    matchesRoles(player, roles)
  );
}

function sortedValues(values: number[]): number[] {
  return [...values].sort((a, b) => a - b);
}

function padDomain(values: number[], unit: MetricUnit): [number, number] {
  if (values.length === 0) return [0, 1];
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  const span = hi - lo;
  if (span === 0) {
    lo -= 1;
    hi += 1;
  } else {
    lo -= span * 0.05;
    hi += span * 0.05;
  }
  lo = Math.max(0, lo);
  if (unit === "pct") hi = Math.min(100, hi);
  return [lo, hi];
}

function fitLine(xs: number[], ys: number[]): { slope: number; intercept: number } | null {
  const n = xs.length;
  const meanX = xs.reduce((s, v) => s + v, 0) / n;
  const meanY = ys.reduce((s, v) => s + v, 0) / n;
  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    sxx += (xs[i] - meanX) ** 2;
    sxy += (xs[i] - meanX) * (ys[i] - meanY);
  }
  if (sxx === 0) return null;
  const slope = sxy / sxx;
  return { slope, intercept: meanY - slope * meanX };
}

function noticeFor(roles: ChartRole[], league: string | null, cohortSize: number): string | null {
  if (roles.length === 0) return NOTICE_NO_ROLES;
  if (!league) return NOTICE_NO_LEAGUE;
  if (cohortSize < MIN_COHORT) return NOTICE_TOO_FEW;
  return null;
}

export function buildScatterModel(view: ScatterView, inputs: ChartInputs): ScatterModel {
  const { roster, squad, arriving, league, roles } = inputs;
  const xMetric: Metric = METRICS[view.x];
  const yMetric: Metric = METRICS[view.y];

  const cohort = roster.filter(
    (p) => isLeagueRegular(p, league, roles) && xMetric.get(p) !== null && yMetric.get(p) !== null
  );
  const hasReference = cohort.length >= MIN_COHORT;
  const cohortX = cohort.map((p) => xMetric.get(p) as number);
  const cohortY = cohort.map((p) => yMetric.get(p) as number);
  const sortedX = sortedValues(cohortX);
  const sortedY = sortedValues(cohortY);

  const medians =
    hasReference && view.guide === "medians"
      ? { x: quantile(sortedX, 0.5), y: quantile(sortedY, 0.5) }
      : null;
  const trend = hasReference && view.guide === "trend" ? fitLine(cohortX, cohortY) : null;

  const percentileOf = (value: number, sorted: number[]) =>
    hasReference ? getPercentileFromSorted(value, sorted) : null;

  const squadUids = new Set(squad.map((p) => p.UID));
  const squadInRoles = squad.filter((p) => matchesRoles(p, roles));
  const plottedSquad = squadInRoles.filter(
    (p) => p.Mins > 0 && xMetric.get(p) !== null && yMetric.get(p) !== null
  );
  const labels = squadLabels(plottedSquad);

  const toPoint = (p: Player, group: "squad" | "league"): ScatterPoint => {
    const x = xMetric.get(p) as number;
    const y = yMetric.get(p) as number;
    return {
      uid: p.UID,
      name: p.Name,
      label: labels.get(p.UID) ?? "",
      club: p.Club,
      division: p.Division,
      mins: p.Mins,
      x,
      y,
      group,
      smallSample: group === "squad" && p.Mins < MIN_MINUTES,
      arriving: group === "squad" && arriving.has(p.UID),
      offScale: false,
      xPercentile: percentileOf(x, sortedX),
      yPercentile: percentileOf(y, sortedY),
      residual: trend ? y - (trend.intercept + trend.slope * x) : null,
    };
  };

  const leaguePoints = cohort.filter((p) => !squadUids.has(p.UID)).map((p) => toPoint(p, "league"));
  const squadPoints = plottedSquad.map((p) => toPoint(p, "squad"));
  const points = [...leaguePoints, ...squadPoints];

  const framing = points.filter((pt) => !pt.smallSample);
  const domainSource = framing.length > 0 ? framing : points;
  const xDomain = padDomain(domainSource.map((pt) => pt.x), xMetric.unit);
  const yDomain = padDomain(domainSource.map((pt) => pt.y), yMetric.unit);
  for (const pt of points) {
    pt.offScale =
      pt.x < xDomain[0] || pt.x > xDomain[1] || pt.y < yDomain[0] || pt.y > yDomain[1];
  }

  return {
    x: { label: xMetric.label, unit: xMetric.unit, domain: xDomain },
    y: { label: yMetric.label, unit: yMetric.unit, domain: yDomain },
    points,
    medians,
    quadrants: medians ? (view.quadrants ?? null) : null,
    trend,
    xEnds: view.guide === "trend" ? (view.xEnds ?? null) : null,
    missing: squadInRoles.length - plottedSquad.length,
    notice: noticeFor(roles, league, cohort.length),
  };
}

export function buildBarModel(def: BarChartDef, inputs: ChartInputs): BarModel {
  const { roster, squad, arriving, league, roles } = inputs;
  const metric = METRICS[def.metric];

  const sorted = sortedValues(
    roster
      .filter((p) => isLeagueRegular(p, league, roles))
      .map((p) => metric.get(p))
      .filter((v): v is number => v !== null)
  );
  const hasReference = sorted.length >= MIN_COHORT;

  const squadInRoles = squad.filter((p) => matchesRoles(p, roles));
  const rows: BarRow[] = squadInRoles
    .filter((p) => p.Mins > 0 && metric.get(p) !== null)
    .map((p) => {
      const value = metric.get(p) as number;
      return {
        uid: p.UID,
        name: p.Name,
        club: p.Club,
        division: p.Division,
        mins: p.Mins,
        value,
        percentile: hasReference ? getPercentileFromSorted(value, sorted) : null,
        smallSample: p.Mins < MIN_MINUTES,
        arriving: arriving.has(p.UID),
      };
    })
    .sort((a, b) => b.value - a.value);

  const median = hasReference ? quantile(sorted, 0.5) : null;
  const p75 = hasReference ? quantile(sorted, 0.75) : null;
  const top = Math.max(0, p75 ?? 0, ...rows.map((r) => r.value)) * 1.05;

  return {
    metric: { label: metric.label, unit: metric.unit, domain: [0, top > 0 ? top : 1] },
    rows,
    median,
    p75,
    missing: squadInRoles.length - rows.length,
    notice: noticeFor(roles, league, sorted.length),
  };
}
