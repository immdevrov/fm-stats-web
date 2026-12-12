import type { MetricUnit } from "./metrics";
import type { AxisInfo, BarModel, BarRow, ScatterModel, ScatterPoint } from "./model";

export function formatValue(value: number, unit: MetricUnit): string {
  return unit === "pct" ? `${value.toFixed(1)}%` : value.toFixed(2);
}

export function ordinal(n: number): string {
  const whole = Math.round(n);
  const lastTwo = whole % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${whole}th`;
  const suffix = ["th", "st", "nd", "rd"][whole % 10] ?? "th";
  return `${whole}${suffix}`;
}

export function axisTitle(axis: Pick<AxisInfo, "label" | "unit">): string {
  return axis.unit === "pct" ? `${axis.label} %` : `${axis.label}/90`;
}

function valueLine(axis: AxisInfo, value: number, percentile: number | null): string {
  const name = axis.unit === "pct" ? axis.label : axisTitle(axis);
  const base = `${name} ${formatValue(value, axis.unit)}`;
  return percentile === null ? base : `${base} · ${ordinal(percentile)}`;
}

function residualLine(axis: AxisInfo, residual: number): string {
  const sign = residual >= 0 ? "+" : "−";
  const unit = axis.unit === "pct" ? " pts" : "";
  return `${axis.label} ${sign}${Math.abs(residual).toFixed(1)}${unit} over expected`;
}

function flagLines(item: { smallSample: boolean; arriving: boolean; division: string }): string[] {
  const lines: string[] = [];
  if (item.smallSample) lines.push("Small sample (under 900 min)");
  if (item.arriving) lines.push(`Arriving — stats from ${item.division}`);
  return lines;
}

export function pointDetails(point: ScatterPoint, model: ScatterModel): string[] {
  return [
    `${point.name} · ${point.club}`,
    `${point.mins} min`,
    valueLine(model.x, point.x, point.xPercentile),
    valueLine(model.y, point.y, point.yPercentile),
    ...(point.residual === null ? [] : [residualLine(model.y, point.residual)]),
    ...flagLines(point),
  ];
}

export function barDetails(row: BarRow, model: BarModel): string[] {
  return [
    `${row.name} · ${row.club}`,
    `${row.mins} min`,
    valueLine(model.metric, row.value, row.percentile),
    ...flagLines(row),
  ];
}
