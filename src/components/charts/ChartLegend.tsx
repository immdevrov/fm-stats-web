import { Button, HStack, Text } from "@chakra-ui/react";
import { COLORS } from "./scale";

export type LegendMark = "squad" | "league" | "small" | "arriving";
export type HideableMark = Extract<LegendMark, "league" | "small">;

const HIDEABLE: readonly LegendMark[] = ["league", "small"];

function isHideable(mark: LegendMark): mark is HideableMark {
  return HIDEABLE.includes(mark);
}

function Swatch({ mark }: { mark: LegendMark }) {
  const common = { cx: 6, cy: 6, r: mark === "league" ? 3.5 : 4.5 };
  return (
    <svg width={12} height={12} aria-hidden>
      {mark === "squad" && <circle {...common} fill={COLORS.squad} />}
      {mark === "league" && <circle {...common} fill={COLORS.league} />}
      {mark === "small" && <circle {...common} fill="none" stroke={COLORS.squad} strokeWidth={2} />}
      {mark === "arriving" && (
        <circle {...common} fill={COLORS.arriving} stroke={COLORS.arriving} strokeWidth={1.5} strokeDasharray="3 2" />
      )}
    </svg>
  );
}

const LABELS: Record<LegendMark, string> = {
  squad: "Your squad",
  league: "League",
  small: "Under 900 min",
  arriving: "Arriving",
};

interface ChartLegendProps {
  marks: LegendMark[];
  hidden: HideableMark[];
  onToggle(mark: HideableMark): void;
}

export function ChartLegend({ marks, hidden, onToggle }: ChartLegendProps) {
  return (
    <HStack gap={4} flexWrap="wrap">
      {marks.map((mark) => {
        if (!isHideable(mark)) {
          return (
            <HStack key={mark} gap={1.5}>
              <Swatch mark={mark} />
              <Text fontSize="xs" color="fg.muted">
                {LABELS[mark]}
              </Text>
            </HStack>
          );
        }
        const shown = !hidden.includes(mark);
        return (
          <Button
            key={mark}
            size="2xs"
            variant="ghost"
            px={1}
            mx={-1}
            gap={1.5}
            fontWeight="normal"
            color="fg.muted"
            aria-pressed={shown}
            title={shown ? `Hide ${LABELS[mark].toLowerCase()}` : `Show ${LABELS[mark].toLowerCase()}`}
            onClick={() => onToggle(mark)}
            opacity={shown ? 1 : 0.55}
          >
            <Swatch mark={mark} />
            <Text as="span" fontSize="xs" textDecoration={shown ? undefined : "line-through"}>
              {LABELS[mark]}
            </Text>
          </Button>
        );
      })}
    </HStack>
  );
}
