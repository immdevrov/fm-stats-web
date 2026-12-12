import { HStack, Text } from "@chakra-ui/react";
import { COLORS } from "./scale";

export type LegendMark = "squad" | "league" | "small" | "arriving";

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

export function ChartLegend({ marks }: { marks: LegendMark[] }) {
  return (
    <HStack gap={4} flexWrap="wrap">
      {marks.map((mark) => (
        <HStack key={mark} gap={1.5}>
          <Swatch mark={mark} />
          <Text fontSize="xs" color="fg.muted">
            {LABELS[mark]}
          </Text>
        </HStack>
      ))}
    </HStack>
  );
}
