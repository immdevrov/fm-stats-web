# Team charts

## Problem

The app ranks players for scouting, but nothing answers the questions a manager
asks about the squad he already has: who creates the most, who wins the ball,
which attacker is a creator and which a scorer, who finishes best, who wins
physical duels, which deep player recycles the ball and which progresses it. In
the game that is the Data Hub; here it is the unbuilt half of the My Team
sub-project ("team statistics", `2026-08-30-my-team-design.md`).

## The idea

A third tab on `/my-team`, **Charts** (`/my-team/charts`): a page of cards, each
one a football question answered by one chart. The squad is highlighted and
labelled against a grey cloud of the user's own league, filtered to the
positions the question is about.

The convention is the one FBref, StatsBomb, Opta Analyst and the FM Data Hub
share: a scatter of two per-90 stats split by median lines into labelled
quadrants, a minutes threshold for the league sample, ranked bars for "who
leads". Duels and similar skills are read as **volume** (how often he is
involved) against **ratio** (how often he succeeds).

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Home | `/my-team/charts`, third tab of `MyTeamView` | Inherits the club gate; a reload or bookmark lands on the tab |
| Backdrop | The user's league, filtered by position | League context says good or bad; positions stop centre-backs swamping an aerial chart |
| Position filter | Multi-select of the scouting roles, union | Reuses role detection and custom positions; "wing-backs and wingers" = Fullback + Winger |
| Rendering | Own SVG, behind a model/renderer boundary | Two chart types with custom guides; no dependency; the boundary lets a library replace the renderer later |
| Charts | Config entries, not components | A new question is one entry; the base for a free axis picker later |
| State | View state only, nothing stored | No schema change; defaults are the chart's own |

## Architecture

Four layers; only the renderers know about SVG.

```
metrics registry → chart catalogue → model builder → renderer
src/charts/metrics.ts  catalogue.ts   model.ts        src/components/charts/*
```

### Metric registry — `src/charts/metrics.ts`

```ts
interface Metric {
  id: MetricId;
  label: string;          // "Chances created"
  unit: "per90" | "pct";  // axis suffix "/90" or "%"
  get(player: Player): number | null;
}
```

All metrics are higher-is-better. `null` means "no meaningful value" and drops
the player from a chart that uses the metric. Percent values are on the 0–100
scale the parser already stores.

| id | Source | null when |
|---|---|---|
| `chancesCreated` | `ChCPer90` | — |
| `xA` | `xAPer90` | source null |
| `npxG` | `NPxGPer90` | source null |
| `shotsOnTarget` | `ShTPer90` | source null |
| `conversion` | `ConvPercentage` | `ShTPer90` null or 0 (no shot on target: nothing to judge) |
| `possessionWon` | `PossWonPer90` | — |
| `aerialsAttempted` | `AerAPer90` | — |
| `headerPct` | `HdrPercentage` | `AerAPer90` is 0 |
| `tacklesAttempted` | `TckPer90` | source null |
| `tacklePct` | `TckR` | `TckPer90` null or 0 |
| `duelsAttempted` | `AerAPer90 + TckPer90` (null tackles count as 0) | — |
| `duelPct` | `(HdrsWPer90 + TckPer90 × TckR / 100) / duelsAttempted × 100` | `duelsAttempted` is 0 |
| `progressivePasses` | `PrPassesPer90` | source null |
| `dribbles` | `DrbPer90` | — |
| `pressuresAttempted` | `PresAPer90` | — |
| `pressurePct` | `PresCPer90 / PresAPer90 × 100` | `PresAPer90` is 0 |
| `passPct` | `PasPercentage` | source null |

`Tck/90` in the export is tackles **attempted**, so tackles won is derived.

### Chart catalogue — `src/charts/catalogue.ts`

```ts
type Corner = "topRight" | "topLeft" | "bottomRight" | "bottomLeft";

interface ScatterView {
  id: string; label: string;       // the variant switch; a single view has one
  x: MetricId; y: MetricId;
  guide: "medians" | "trend";
  quadrants?: Record<Corner, string>;   // medians only
  xEnds?: [string, string];             // trend only: low end, high end of x
}

interface ScatterChartDef {
  kind: "scatter";
  id: string; question: string; caption?: string;
  defaultRoles: RoleKey[];
  views: ScatterView[];            // first is the default
}

interface BarChartDef {
  kind: "bar";
  id: string; question: string; caption?: string;
  defaultRoles: RoleKey[];
  metric: MetricId;
}
```

`RoleKey` is a `ROLE_CONFIG` key other than `GK`. The eight charts:

| id | Question | x | y | Guide | Default roles |
|---|---|---|---|---|---|
| `creation` | Who creates the most? | `chancesCreated` | `xA` | medians: Main creators · Few, good chances · Volume, low quality · Not creating | CM, AM, W, ST |
| `creator-scorer` | Creator or scorer? | `xA` | `npxG` | medians: Does both · Scorer · Creator · Neither | AM, W, ST |
| `shooting` | Who shoots best? | `shotsOnTarget` | `conversion` | medians: Shoots often and scores · Clinical, few shots · Volume, wasteful · Rarely threatens | AM, W, ST |
| `ball-winning` | Who wins the ball? | bar: `possessionWon` | — | league median and 75th percentile marks | CD, FB, DM, CM |
| `duels` | Who wins physical duels? | views below | | medians: Dominant · Efficient, rarely involved · Busy, loses many · Rarely wins | CD, FB, DM, CM, ST |
| `progression` | Who moves the ball forward? | `progressivePasses` | `dribbles` | medians: Passes and carries · Carrier · Passer · Low progression | FB, DM, CM, AM |
| `pressing` | Who presses? | `pressuresAttempted` | `pressurePct` | medians: Busy and effective · Picks moments · Busy, wasteful · Passive | DM, CM, AM, W, ST |
| `recycler-progressor` | Recycler or progressor? | `progressivePasses` | `passPct` | trend line; x ends: Recycler · Progressor | CD, DM, CM |

Quadrant labels are listed top-right, top-left, bottom-right, bottom-left.
`duels` has three views, sharing its quadrant labels: **All duels**
(`duelsAttempted` × `duelPct`, default), **Aerial** (`aerialsAttempted` ×
`headerPct`), **Ground** (`tacklesAttempted` × `tacklePct`).

Captions:

- `shooting`: "Conversion counts every shot, not only those on target. One
  season is a small sample — read it as a trend."
- `recycler-progressor`: "The line is the league's trade-off between
  progression and pass accuracy. Above it, a player keeps the ball better than
  his style needs."

### Model builder — `src/charts/model.ts`

Pure functions, no React. Inputs:

```ts
interface ChartInputs {
  roster: Player[];
  squad: Player[];              // the marked squad, see Which players
  arriving: Set<number>;        // uids of squad members marked arriving
  league: string | null;        // the club's Division
  roles: RoleKey[];
}
```

Outputs are plain data, the whole contract between logic and drawing:

```ts
interface ScatterPoint {
  uid: number; name: string; label: string; club: string; division: string;
  mins: number; x: number; y: number;
  group: "squad" | "league";
  smallSample: boolean;         // squad, under 900 minutes
  arriving: boolean;
  xPercentile: number | null; yPercentile: number | null;
  residual: number | null;      // trend guide only: y − fitted y
}

interface ScatterModel {
  x: AxisInfo; y: AxisInfo;     // { label, unit, domain: [min, max] }
  points: ScatterPoint[];       // league first, squad last (drawn on top)
  medians: { x: number; y: number } | null;
  quadrants: Record<Corner, string> | null;
  trend: { slope: number; intercept: number } | null;
  xEnds: [string, string] | null;
  missing: number;              // squad members in the roles with no value
  notice: string | null;        // why guides are missing, if they are
}

interface BarRow {
  uid: number; name: string; value: number; percentile: number | null;
  smallSample: boolean; arriving: boolean;
}

interface BarModel {
  metric: AxisInfo;
  rows: BarRow[];               // squad only, highest first
  median: number | null; p75: number | null;
  missing: number;
  notice: string | null;
}
```

Rules:

- **Role match**: `roles.some(key => RoleClass.isRole(player))` — union, each
  player once. No roles selected → no points, notice "Pick at least one
  position."
- **Cohort**: players in `league` matching the roles with `Mins >= 900` and a
  value on every metric the chart uses. It is defined by league, role and
  minutes only, so squad members, arrivals from the same league and players
  marked leaving all belong to it when they qualify. It alone sets medians,
  the trend line, percentiles and bar marks.
- **Squad overlay**: squad members matching the roles. Under 900 minutes
  (but above 0) → `smallSample`. `Mins === 0` or a null value → not plotted,
  counted in `missing`. They are scored against the cohort (percentiles,
  residual) without joining it, so the reference never moves.
- **League points**: cohort members not in the squad.
- **Guides need 5 cohort players** (`MIN_COHORT`). Below that: no medians, no
  trend, no percentiles, no bar marks; notice "Too few league players with 900+
  minutes in these positions to draw a reference." The trend line also needs a
  non-zero x variance.
- **Trend**: ordinary least squares of y on x over the cohort. `residual` is in
  the y metric's unit.
- **Percentile**: `getPercentile` from `src/utils/utils.ts` against the
  cohort's values on that axis.
- **Domain**: the extent of every plotted value, padded by 5% of the span on
  each side, never below 0. A zero span widens to ±1.
- **Labels**: squad points carry `label` = the last word of the name, which is
  how the game itself abbreviates on its pitch views.
- **No league** (`league` null or empty): no cohort; the squad is still
  plotted; notice "Your club has no division in this import, so there is no
  league to compare with."

### Renderers — `src/components/charts/`

`ScatterPlot({ model, onSelect })` and `RankedBars({ model, onSelect })`. They
take only a model and a callback with a uid. They know nothing about players,
roles or leagues. This is the swap boundary: replacing the drawing with a
charting library means rewriting these two files against the same model types.

Inside them:

- Width from a `ResizeObserver` on the wrapper; fixed height. Pixel scales,
  ticks ("nice" steps) and label placement are renderer concerns.
- Colours are theme CSS variables (`var(--chakra-colors-…)`), so dark mode
  follows the semantic tokens. League dots: small, muted, translucent. Squad
  dots: larger, `glaucous`, with a name label. Small sample: hollow ring.
  Arriving: `thistle` with a dashed ring.
- Medians are dashed lines with the quadrant names in the plot's corners;
  the trend is a solid line clipped to the domain, with the x-end names under
  the axis.
- **Labels avoid each other**: a greedy pass tries right, left, above, below
  each squad dot and takes the first box that overlaps no placed label; if none
  fits, the label keeps its first spot.
- **Tooltip** (an HTML layer over the SVG, on hover and focus): name, club,
  minutes; each axis value with its percentile ("xA/90 0.31 · 82nd"); the
  residual when present ("+3.1 pass % over expected"); "Small sample" or
  "Arriving — stats from {division}" when flagged.
- **Click** on any dot or bar calls `onSelect(uid)`; the view navigates to
  `/players/:uid`. Squad dots and bars are focusable buttons
  (`role="button"`, Enter/Space); league dots are clickable but not in the tab
  order, since a league holds hundreds.
- Test hooks: every point carries `data-uid`, `data-group`, and `data-sample`
  / `data-arriving` when flagged.

`RankedBars` draws one horizontal bar per row, value labelled at the end,
with the median and the 75th percentile as vertical marks across all bars and
a legend for them.

### The view — `src/components/charts/TeamCharts.tsx`

Rendered by `MyTeamView` on `/my-team/charts`, handed the club, the marked
squad and the arriving uids — the same values the other two tabs receive. It
reads the roster itself through `useRoster()` for the league backdrop (already
loaded by the shell). A grid of cards, one column, two on wide screens. Each
card holds the question, a variant switch when the chart has several views,
the role toggles (seven buttons, `aria-pressed`), the chart, the caption, the
notice and "N of your players have no data for this chart" when `missing > 0`.
Each card memoises its model on roster, squad, league, roles and view.

## Which players

- **Snapshot**: the active one, like every roster view.
- **League**: the club's `Division`, read from its imported players in that
  snapshot (the most common value if they differ).
- **Squad**: on the newest snapshot, `markedSquad().squad` — leaving players
  drop out, arriving ones join with their own club's stats; on an older
  snapshot, the plain club. This is exactly what `/my-team` and the planner
  use.
- A club absent from the import: the tab shows the same "not in the current
  data" line as the squad tab.
- A failed roster read: `MyTeamView` already renders `RosterErrorNotice` before
  any tab.

## Out of scope

Recorded so they are not rediscovered as gaps:

- Goalkeeper chart (xG prevented × save %), the obvious next entry.
- A free axis picker over the metric registry.
- Ball security as a separate chart (possession lost × pass %).
- A "first XI only" filter reading the planner's first choices.
- History across snapshots; possession adjustment (no team possession in the
  export).

## Testing

Project policy: behaviour only, Playwright browser mode, few tests, each pinned
test mutation-checked. Throw-away tests are used while building and deleted.

Pinned:

1. On `/my-team/charts`, a squad player's dot is labelled with his name and
   clicking it opens his profile.
2. Selecting Winger + Striker on a chart plots every player matching either
   role exactly once, and nobody else (read through `data-uid`).
