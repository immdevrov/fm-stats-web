import { Box, Text } from "@chakra-ui/react";

export interface TooltipState {
  lines: string[];
  left: number;
  top: number;
  alignRight: boolean;
}

export function ChartTooltip({ tooltip }: { tooltip: TooltipState | null }) {
  if (!tooltip) return null;
  return (
    <Box
      position="absolute"
      left={`${tooltip.left}px`}
      top={`${tooltip.top}px`}
      transform={`translate(${tooltip.alignRight ? "-100%" : "0"}, calc(-100% - 10px))`}
      pointerEvents="none"
      bg="bg.panel"
      borderWidth="1px"
      borderColor="border"
      borderRadius="md"
      boxShadow="md"
      px={2.5}
      py={1.5}
      zIndex={1}
      whiteSpace="nowrap"
      role="tooltip"
    >
      {tooltip.lines.map((line, i) => (
        <Text key={i} fontSize="xs" fontWeight={i === 0 ? "semibold" : "normal"} color={i === 0 ? "fg.default" : "fg.muted"}>
          {line}
        </Text>
      ))}
    </Box>
  );
}
