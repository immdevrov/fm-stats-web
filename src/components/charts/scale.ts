export const COLORS = {
  squad: "var(--chakra-colors-chart-squad)",
  arriving: "var(--chakra-colors-chart-arriving)",
  league: "var(--chakra-colors-chart-league)",
  zoneGood: "var(--chakra-colors-chart-zone-good)",
  zoneWeak: "var(--chakra-colors-chart-zone-weak)",
  grid: "var(--chakra-colors-border)",
  muted: "var(--chakra-colors-fg-muted)",
  text: "var(--chakra-colors-fg-default)",
  surface: "var(--chakra-colors-bg-panel)",
};

export const FOCUS_RING_CSS = {
  "& [data-focus-ring]": { opacity: 0 },
  "& g:focus-visible [data-focus-ring]": { opacity: 1 },
};

export function linearScale(domain: [number, number], range: [number, number]) {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const span = d1 - d0 || 1;
  return (value: number) => r0 + ((value - d0) / span) * (r1 - r0);
}

export function niceTicks(domain: [number, number], count = 5): { values: number[]; decimals: number } {
  const [lo, hi] = domain;
  const rough = (hi - lo) / count || 1;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalised = rough / magnitude;
  const step = (normalised < 1.5 ? 1 : normalised < 3 ? 2 : normalised < 7 ? 5 : 10) * magnitude;
  const values: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-6; v += step) {
    values.push(Number(v.toFixed(10)));
  }
  return { values, decimals: Math.max(0, -Math.floor(Math.log10(step))) };
}

export function clamp(value: number, [lo, hi]: [number, number]): number {
  return Math.min(hi, Math.max(lo, value));
}
