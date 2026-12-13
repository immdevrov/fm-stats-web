import { Box } from "@chakra-ui/react";
import { useId, useState, type KeyboardEvent } from "react";
import type { Corner } from "../../charts/catalogue";
import { axisTitle, formatValue, pointDetails } from "../../charts/format";
import type { ScatterModel, ScatterPoint } from "../../charts/model";
import { ChartTooltip, type TooltipState } from "./ChartTooltip";
import { placeLabels } from "./placeLabels";
import { clamp, COLORS, FOCUS_RING_CSS, linearScale, niceTicks } from "./scale";
import { useElementSize } from "./useElementSize";

const DEFAULT_HEIGHT = 380;
const MARGIN = { top: 20, right: 20, bottom: 48, left: 56 };
const FONT = 11;

interface ScatterPlotProps {
  model: ScatterModel;
  height?: number;
  onSelect(uid: number): void;
}

export function ScatterPlot({ model, height = DEFAULT_HEIGHT, onSelect }: ScatterPlotProps) {
  const [ref, { width }] = useElementSize<HTMLDivElement>();
  const [activeUid, setActiveUid] = useState<number | null>(null);
  const clipId = `clip${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <Box ref={ref} position="relative" h={`${height}px`} css={FOCUS_RING_CSS}>
      {width > 0 && (
        <Plot
          model={model}
          width={width}
          height={height}
          clipId={clipId}
          activeUid={activeUid}
          onSelect={onSelect}
          onActive={setActiveUid}
        />
      )}
    </Box>
  );
}

interface PlotProps {
  model: ScatterModel;
  width: number;
  height: number;
  clipId: string;
  activeUid: number | null;
  onSelect(uid: number): void;
  onActive(uid: number | null): void;
}

function Plot({ model, width, height, clipId, activeUid, onSelect, onActive }: PlotProps) {
  const left = MARGIN.left;
  const right = width - MARGIN.right;
  const top = MARGIN.top;
  const bottom = height - MARGIN.bottom;
  const sx = linearScale(model.x.domain, [left, right]);
  const sy = linearScale(model.y.domain, [bottom, top]);
  const xTicks = niceTicks(model.x.domain, Math.max(2, Math.round((right - left) / 90)));
  const yTicks = niceTicks(model.y.domain, Math.max(2, Math.round((bottom - top) / 60)));

  const position = (p: ScatterPoint) => ({
    cx: sx(clamp(p.x, model.x.domain)),
    cy: sy(clamp(p.y, model.y.domain)),
  });

  const squad = model.points.filter((p) => p.group === "squad");
  const league = model.points.filter((p) => p.group === "league");
  const labels = placeLabels(
    squad.map((p) => ({ id: p.uid, text: p.label, x: position(p).cx, y: position(p).cy })),
    { left: left + 2, right: right - 2, top: top + 2, bottom: bottom - 2 }
  );

  const show = (p: ScatterPoint) => onActive(p.uid);
  const hide = () => onActive(null);
  const active = model.points.find((p) => p.uid === activeUid);
  const tooltip: TooltipState | null = active
    ? {
        lines: pointDetails(active, model),
        left: position(active).cx,
        top: position(active).cy,
        alignRight: position(active).cx > width * 0.6,
      }
    : null;
  const onKey = (uid: number) => (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(uid);
    }
  };

  const corners: Record<Corner, { x: number; y: number; anchor: "start" | "end" }> = {
    topRight: { x: right - 6, y: top + 14, anchor: "end" },
    topLeft: { x: left + 6, y: top + 14, anchor: "start" },
    bottomRight: { x: right - 6, y: bottom - 8, anchor: "end" },
    bottomLeft: { x: left + 6, y: bottom - 8, anchor: "start" },
  };

  const trendLine = model.trend && {
    x1: sx(model.x.domain[0]),
    y1: sy(model.trend.intercept + model.trend.slope * model.x.domain[0]),
    x2: sx(model.x.domain[1]),
    y2: sy(model.trend.intercept + model.trend.slope * model.x.domain[1]),
  };

  const xMedianNearRight = model.medians !== null && sx(model.medians.x) > right - 80;

  return (
    <>
      <svg
        width={width}
        height={height}
        role="group"
        aria-label={`${axisTitle(model.y)} against ${axisTitle(model.x)}`}
        data-chart="scatter"
        style={{ display: "block", overflow: "visible" }}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={left} y={top} width={right - left} height={bottom - top} />
          </clipPath>
        </defs>

        <Zones model={model} sx={sx} sy={sy} plot={{ left, right, top, bottom }} clipId={clipId} />

        {xTicks.values.map((v) => (
          <g key={`x${v}`}>
            <line x1={sx(v)} x2={sx(v)} y1={top} y2={bottom} stroke={COLORS.grid} strokeWidth={1} />
            <text x={sx(v)} y={bottom + 16} textAnchor="middle" fontSize={FONT} fill={COLORS.muted}>
              {v.toFixed(xTicks.decimals)}
            </text>
          </g>
        ))}
        {yTicks.values.map((v) => (
          <g key={`y${v}`}>
            <line x1={left} x2={right} y1={sy(v)} y2={sy(v)} stroke={COLORS.grid} strokeWidth={1} />
            <text x={left - 8} y={sy(v) + 4} textAnchor="end" fontSize={FONT} fill={COLORS.muted}>
              {v.toFixed(yTicks.decimals)}
            </text>
          </g>
        ))}

        <text x={(left + right) / 2} y={height - 8} textAnchor="middle" fontSize={12} fill={COLORS.text}>
          {axisTitle(model.x)}
        </text>
        <text
          transform={`translate(14 ${(top + bottom) / 2}) rotate(-90)`}
          textAnchor="middle"
          fontSize={12}
          fill={COLORS.text}
        >
          {axisTitle(model.y)}
        </text>
        {model.xEnds && (
          <>
            <text x={left} y={height - 8} fontSize={FONT} fill={COLORS.muted}>
              ← {model.xEnds[0]}
            </text>
            <text x={right} y={height - 8} textAnchor="end" fontSize={FONT} fill={COLORS.muted}>
              {model.xEnds[1]} →
            </text>
          </>
        )}

        {model.medians && (
          <g data-guide="medians">
            <line
              x1={sx(model.medians.x)}
              x2={sx(model.medians.x)}
              y1={top}
              y2={bottom}
              stroke={COLORS.muted}
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
            <line
              x1={left}
              x2={right}
              y1={sy(model.medians.y)}
              y2={sy(model.medians.y)}
              stroke={COLORS.muted}
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
            <text
              x={sx(model.medians.x) + (xMedianNearRight ? -4 : 4)}
              y={top - 6}
              textAnchor={xMedianNearRight ? "end" : "start"}
              fontSize={10}
              fill={COLORS.muted}
            >
              median {formatValue(model.medians.x, model.x.unit)}
            </text>
            <text x={right + 2} y={sy(model.medians.y) - 4} textAnchor="end" fontSize={10} fill={COLORS.muted}>
              median {formatValue(model.medians.y, model.y.unit)}
            </text>
          </g>
        )}
        {model.quadrants &&
          (Object.keys(corners) as Corner[]).map((corner) => (
            <text
              key={corner}
              x={corners[corner].x}
              y={corners[corner].y}
              textAnchor={corners[corner].anchor}
              fontSize={FONT}
              fontStyle="italic"
              fill={COLORS.muted}
              data-corner={corner}
            >
              {model.quadrants![corner]}
            </text>
          ))}
        {trendLine && (
          <line
            {...trendLine}
            clipPath={`url(#${clipId})`}
            stroke={COLORS.muted}
            strokeWidth={1.5}
            data-guide="trend"
          />
        )}

        {league.map((p) => {
          const { cx, cy } = position(p);
          return (
            <g
              key={p.uid}
              data-uid={p.uid}
              data-group="league"
              onClick={() => onSelect(p.uid)}
              onMouseEnter={() => show(p)}
              onMouseLeave={hide}
              style={{ cursor: "pointer" }}
            >
              <circle cx={cx} cy={cy} r={8} fill="transparent" />
              <circle cx={cx} cy={cy} r={3} fill={COLORS.league} fillOpacity={0.55} />
            </g>
          );
        })}

        {squad.map((p) => {
          const { cx, cy } = position(p);
          const colour = p.arriving ? COLORS.arriving : COLORS.squad;
          const label = labels.get(p.uid);
          const lines = pointDetails(p, model);
          return (
            <g
              key={p.uid}
              data-uid={p.uid}
              data-group="squad"
              data-sample={p.smallSample ? "small" : undefined}
              data-arriving={p.arriving ? "" : undefined}
              role="button"
              tabIndex={0}
              aria-label={lines.join(", ")}
              onClick={() => onSelect(p.uid)}
              onKeyDown={onKey(p.uid)}
              onMouseEnter={() => show(p)}
              onMouseLeave={hide}
              onFocus={() => show(p)}
              onBlur={hide}
              style={{ cursor: "pointer", outline: "none" }}
            >
              <circle cx={cx} cy={cy} r={10} fill="transparent" />
              <circle data-focus-ring cx={cx} cy={cy} r={9} fill="none" stroke={COLORS.text} strokeWidth={2} />
              {p.offScale && <OffScaleTick point={p} cx={cx} cy={cy} model={model} colour={colour} />}
              <circle
                cx={cx}
                cy={cy}
                r={5}
                fill={p.smallSample ? COLORS.surface : colour}
                stroke={p.smallSample || p.arriving ? colour : COLORS.surface}
                strokeWidth={2}
                strokeDasharray={p.arriving ? "3 2" : undefined}
              />
              {label && (
                <text
                  x={label.x}
                  y={label.y}
                  textAnchor={label.anchor}
                  fontSize={FONT}
                  fill={COLORS.text}
                  stroke={COLORS.surface}
                  strokeWidth={3}
                  paintOrder="stroke"
                >
                  {p.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <ChartTooltip tooltip={tooltip} />
    </>
  );
}

function OffScaleTick({
  point,
  cx,
  cy,
  model,
  colour,
}: {
  point: ScatterPoint;
  cx: number;
  cy: number;
  model: ScatterModel;
  colour: string;
}) {
  const dx = point.x > model.x.domain[1] ? 1 : point.x < model.x.domain[0] ? -1 : 0;
  const dy = point.y > model.y.domain[1] ? -1 : point.y < model.y.domain[0] ? 1 : 0;
  return (
    <line
      x1={cx + dx * 6}
      y1={cy + dy * 6}
      x2={cx + dx * 10}
      y2={cy + dy * 10}
      stroke={colour}
      strokeWidth={2}
      strokeLinecap="round"
    />
  );
}

const ZONE_OPACITY = 0.09;

interface ZonesProps {
  model: ScatterModel;
  sx(value: number): number;
  sy(value: number): number;
  plot: { left: number; right: number; top: number; bottom: number };
  clipId: string;
}

function Zones({ model, sx, sy, plot, clipId }: ZonesProps) {
  const { left, right, top, bottom } = plot;
  const common = { fillOpacity: ZONE_OPACITY, pointerEvents: "none" as const };

  if (model.medians) {
    const mx = sx(clamp(model.medians.x, model.x.domain));
    const my = sy(clamp(model.medians.y, model.y.domain));
    return (
      <g aria-hidden>
        <rect data-zone="good" x={mx} y={top} width={right - mx} height={my - top} fill={COLORS.zoneGood} {...common} />
        <rect data-zone="weak" x={left} y={my} width={mx - left} height={bottom - my} fill={COLORS.zoneWeak} {...common} />
      </g>
    );
  }

  if (model.trend) {
    const { slope, intercept } = model.trend;
    const yLeft = sy(intercept + slope * model.x.domain[0]);
    const yRight = sy(intercept + slope * model.x.domain[1]);
    return (
      <g aria-hidden clipPath={`url(#${clipId})`}>
        <polygon
          data-zone="good"
          points={`${left},${top - 10000} ${right},${top - 10000} ${right},${yRight} ${left},${yLeft}`}
          fill={COLORS.zoneGood}
          {...common}
        />
        <polygon
          data-zone="weak"
          points={`${left},${yLeft} ${right},${yRight} ${right},${bottom + 10000} ${left},${bottom + 10000}`}
          fill={COLORS.zoneWeak}
          {...common}
        />
      </g>
    );
  }

  return null;
}
