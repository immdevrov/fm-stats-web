import { Box, Text, VStack } from "@chakra-ui/react";
import { useState, type KeyboardEvent } from "react";
import { axisTitle, barDetails, formatValue } from "../../charts/format";
import type { BarModel, BarRow } from "../../charts/model";
import { ChartLegend, type LegendMark } from "./ChartLegend";
import { ChartTooltip, type TooltipState } from "./ChartTooltip";
import { COLORS, FOCUS_RING_CSS, linearScale, niceTicks } from "./scale";
import { useElementWidth } from "./useElementWidth";

const ROW = 22;
const BAR = 18;
const NAME_WIDTH = 150;
const MARGIN = { top: 26, right: 52, bottom: 40 };
const FONT = 11;

interface RankedBarsProps {
  model: BarModel;
  onSelect(uid: number): void;
}

export function RankedBars({ model, onSelect }: RankedBarsProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [activeUid, setActiveUid] = useState<number | null>(null);
  const height = MARGIN.top + model.rows.length * ROW + MARGIN.bottom;

  if (model.rows.length === 0) {
    return (
      <Text fontSize="sm" color="fg.muted">
        None of your players to show in these positions.
      </Text>
    );
  }

  const marks: LegendMark[] = ["squad"];
  if (model.rows.some((r) => r.smallSample)) marks.push("small");
  if (model.rows.some((r) => r.arriving)) marks.push("arriving");

  return (
    <VStack align="stretch" gap={2}>
      <ChartLegend marks={marks} />
      <Box ref={ref} position="relative" h={`${height}px`} css={FOCUS_RING_CSS}>
        {width > 0 && (
          <Bars
            model={model}
            width={width}
            height={height}
            activeUid={activeUid}
            onSelect={onSelect}
            onActive={setActiveUid}
          />
        )}
      </Box>
    </VStack>
  );
}

interface BarsProps {
  model: BarModel;
  width: number;
  height: number;
  activeUid: number | null;
  onSelect(uid: number): void;
  onActive(uid: number | null): void;
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function Bars({ model, width, height, activeUid, onSelect, onActive }: BarsProps) {
  const left = NAME_WIDTH;
  const right = width - MARGIN.right;
  const top = MARGIN.top;
  const bottom = height - MARGIN.bottom;
  const sx = linearScale(model.metric.domain, [left, right]);
  const ticks = niceTicks(model.metric.domain, Math.max(2, Math.round((right - left) / 90)));
  const rowY = (i: number) => top + i * ROW;

  const show = (row: BarRow) => onActive(row.uid);
  const hide = () => onActive(null);
  const activeIndex = model.rows.findIndex((r) => r.uid === activeUid);
  const tooltip: TooltipState | null =
    activeIndex === -1
      ? null
      : {
          lines: barDetails(model.rows[activeIndex], model),
          left: sx(model.rows[activeIndex].value),
          top: rowY(activeIndex),
          alignRight: sx(model.rows[activeIndex].value) > width * 0.6,
        };
  const onKey = (uid: number) => (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(uid);
    }
  };

  const reference = (value: number, name: string, anchor: "start" | "end") => (
    <g pointerEvents="none">
      <line
        x1={sx(value)}
        x2={sx(value)}
        y1={top - 4}
        y2={bottom}
        stroke={COLORS.muted}
        strokeWidth={1.5}
        strokeDasharray="6 4"
      />
      <text
        x={sx(value) + (anchor === "start" ? 4 : -4)}
        y={top - 10}
        textAnchor={anchor}
        fontSize={10}
        fill={COLORS.muted}
      >
        {name} {formatValue(value, model.metric.unit)}
      </text>
    </g>
  );

  return (
    <>
      <svg
        width={width}
        height={height}
        role="group"
        aria-label={axisTitle(model.metric)}
        data-chart="bars"
        style={{ display: "block", overflow: "visible" }}
      >
        {ticks.values.map((v) => (
          <g key={v}>
            <line x1={sx(v)} x2={sx(v)} y1={top} y2={bottom} stroke={COLORS.grid} strokeWidth={1} />
            <text x={sx(v)} y={bottom + 16} textAnchor="middle" fontSize={FONT} fill={COLORS.muted}>
              {v.toFixed(ticks.decimals)}
            </text>
          </g>
        ))}
        <text x={(left + right) / 2} y={height - 6} textAnchor="middle" fontSize={12} fill={COLORS.text}>
          {axisTitle(model.metric)}
        </text>

        {model.rows.map((row, i) => {
          const colour = row.arriving ? COLORS.arriving : COLORS.squad;
          const y = rowY(i) + (ROW - BAR) / 2;
          const barWidth = Math.max(0, sx(row.value) - left);
          return (
            <g
              key={row.uid}
              data-uid={row.uid}
              data-group="squad"
              data-sample={row.smallSample ? "small" : undefined}
              data-arriving={row.arriving ? "" : undefined}
              role="button"
              tabIndex={0}
              aria-label={barDetails(row, model).join(", ")}
              onClick={() => onSelect(row.uid)}
              onKeyDown={onKey(row.uid)}
              onMouseEnter={() => show(row)}
              onMouseLeave={hide}
              onFocus={() => show(row)}
              onBlur={hide}
              style={{ cursor: "pointer", outline: "none" }}
            >
              <rect x={0} y={rowY(i)} width={width} height={ROW} fill="transparent" />
              <rect
                data-focus-ring
                x={1}
                y={rowY(i)}
                width={width - 2}
                height={ROW}
                rx={4}
                fill="none"
                stroke={COLORS.text}
                strokeWidth={2}
              />
              <text x={left - 8} y={y + BAR / 2 + 4} textAnchor="end" fontSize={FONT} fill={COLORS.text}>
                {truncate(row.name, 22)}
              </text>
              <rect
                x={left}
                y={y + (row.smallSample ? 1 : 0)}
                width={row.smallSample ? Math.max(0, barWidth - 1) : barWidth}
                height={row.smallSample ? BAR - 2 : BAR}
                rx={4}
                fill={row.smallSample ? "transparent" : colour}
                stroke={row.smallSample ? colour : undefined}
                strokeWidth={row.smallSample ? 2 : undefined}
              />
              <text x={left + barWidth + 6} y={y + BAR / 2 + 4} fontSize={FONT} fill={COLORS.text}>
                {formatValue(row.value, model.metric.unit)}
              </text>
            </g>
          );
        })}

        {model.median !== null && reference(model.median, "median", "end")}
        {model.p75 !== null && reference(model.p75, "top 25%", "start")}
      </svg>
      <ChartTooltip tooltip={tooltip} />
    </>
  );
}
