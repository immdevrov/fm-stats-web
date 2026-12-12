# Team Charts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Charts tab on `/my-team` (`/my-team/charts`) with eight question cards that plot the squad against the user's league, filtered by position.

**Architecture:** Pure data layer in `src/charts/` (positions → metrics → catalogue → model builders → tooltip text) produces plain model objects; two SVG renderers in `src/components/charts/` draw a model and know nothing about players; the page and its cards live in `src/components/team-charts/` and are mounted by `MyTeamView`.

**Tech Stack:** React 19, Chakra UI 3, TypeScript (strict), hand-written SVG, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-team-charts-design.md` — every table, label, caption, threshold and rule quoted there is normative; read it before any task.

## Global Constraints

- No new dependencies.
- No schema change, nothing persisted: role picks and the duel view are view state.
- `MIN_COHORT = 5`; league minutes threshold `900`; percent metrics on the 0–100 scale.
- Strict TS (`noUnusedLocals`, `noUnusedParameters`); interface prefix `I` is not used for plain data shapes in this repo's newer code (`Brief`, `SquadPlan`) — follow that.
- Comments: none unless something is genuinely non-obvious (one short line).
- Colours only through theme tokens / CSS variables (`var(--chakra-colors-…)`), never hex in components.
- Testing: Playwright browser mode only, behaviour tests, two pinned tests (spec § Testing), each mutation-checked. Throw-away tests are allowed and must be deleted by the task named below.
- Commit messages: one short line, no attribution of any kind.
- Never start the app's dev server by hand; Playwright's `webServer` may boot it.

**Human verification:** at finish — the user opens `/my-team/charts` with a real import and a club set, and checks: labels readable and not colliding badly, quadrant names in the right corners, the trend line on *Recycler or progressor?*, dark mode colours, two-column layout on a wide screen.

---

### Task 1: Chart data layer

**Files:**

- Create: `src/charts/positions.ts`, `src/charts/metrics.ts`, `src/charts/catalogue.ts`, `src/charts/model.ts`, `src/charts/format.ts`
- Test (throw-away): `browser-tests/tmp-chart-model.spec.ts`

**Interfaces — Produces:**

- `positions.ts`: `type ChartRole = "CD" | "FB" | "MID" | "AM" | "W" | "ST"`; `CHART_ROLES: { key: ChartRole; label: string; RoleClass: { isRole(p: Player): boolean } }[]` in that order with labels `Central defender`, `Full-back / wing-back`, `Defensive / central mid`, `Attacking mid`, `Winger`, `Striker` and classes `CentralDefender`, `Fullback`, `CentralMidfielder`, `AttackingMidfielder`, `Winger`, `Striker`; `matchesRoles(player, roles: ChartRole[]): boolean` (union).
- `metrics.ts`: `type MetricId` (the 17 ids of spec § Metric registry); `interface Metric { id; label; unit: "per90" | "pct"; get(p: Player): number | null }`; `METRICS: Record<MetricId, Metric>`. Labels: `Chances created`, `xA`, `npxG`, `Shots on target`, `Conversion`, `Possession won`, `Aerials attempted`, `Headers won`, `Tackles attempted`, `Tackles won`, `Duels attempted`, `Duels won`, `Progressive passes`, `Dribbles`, `Pressures attempted`, `Pressure success`, `Pass completion`. Null rules exactly as the spec table.
- `catalogue.ts`: `type Corner`, `ScatterView`, `ScatterChartDef`, `BarChartDef`, `ChartDef = ScatterChartDef | BarChartDef`, `CHARTS: ChartDef[]` — the eight charts in the spec's order with the spec's ids, questions, quadrant labels, x ends, captions and default roles; `duels` views `all` / `aerial` / `ground` labelled `All duels` / `Aerial` / `Ground`.
- `model.ts`: `interface ChartInputs`, `AxisInfo { label: string; unit: "per90" | "pct"; domain: [number, number] }`, `ScatterPoint`, `ScatterModel`, `BarRow`, `BarModel` exactly as the spec; `buildScatterModel(view: ScatterView, inputs: ChartInputs): ScatterModel`; `buildBarModel(def: BarChartDef, inputs: ChartInputs): BarModel`; `MIN_COHORT = 5`; exported helpers `quantile(sorted: number[], q: number): number` (type 7) and `leagueOf(clubPlayers: Player[]): string | null` (most common non-empty `Division`).
- `format.ts`: `formatValue(value: number, unit): string` (per90 → 2 decimals; pct → 1 decimal + `%`), `ordinal(n: number): string` (`1st`, `2nd`, `3rd`, `11th`, `12th`, `13th`, `21st`, `82nd`), `axisTitle(axis: AxisInfo): string` (`"xA /90"`, `"Conversion %"`), `pointDetails(point: ScatterPoint, model: ScatterModel): string[]`, `barDetails(row: BarRow, model: BarModel): string[]`.

**Definition of done:**

- Every rule under spec § Model builder holds: union role match, cohort = league ∧ role ∧ `Mins >= 900` ∧ values present, squad overlay with `smallSample` for `0 < Mins < 900`, `missing` counting squad members in the roles with `Mins === 0` or a null value, league points = cohort minus squad, squad points last, guides/percentiles/bar marks only when cohort ≥ 5, trend needs x variance > 0, domains per spec (5% padding, ≥ 0, pct ≤ 100, small-sample points never stretch the scatter domain and are flagged `offScale` when outside it, bar domain `[0, max(values, p75) × 1.05]`), label = last word, `"B. Silva"` on a clash among plotted squad points.
- Notices verbatim: `Pick at least one position.` · `Too few league players with 900+ minutes in these positions to draw a reference yet — minutes build up through the season.` · `Your club has no division in this import, so there is no league to compare with.`
- `pointDetails` lines: `"{name} · {club}"`, `"{mins} min"`, `"{axisTitle} {formatValue} · {ordinal}"` e.g. `"xA/90 0.31 · 82nd"` (no ` · …` part when the percentile is null; `ordinal` rounds, 0th–100th), the same for y, `"Pass completion +3.1 pts over expected"` when `residual` is non-null (sign always shown, one decimal, ` pts` only for a pct axis), then `Small sample (under 900 min)` / `Arriving — stats from {division}` when flagged. `axisTitle`: `"xA/90"`, `"Conversion %"`. League points have `label: ""`. `leagueOf` ties go to the first division in roster order.
- Probe cases (in the throw-away spec, importing the modules in the browser with `await import('/src/charts/model.ts')` inside `page.evaluate` after `page.goto('/import')`):
  - `quantile([1,2,3,4], 0.5)` → `2.5`; `quantile([1,2,3,4,5], 0.75)` → `4`; `quantile([7], 0.5)` → `7`.
  - Six league strikers with `(xA, npxG)` = (0.1,0.1)…(0.6,0.6) on the `creator-scorer` view → medians `{x: 0.35, y: 0.35}`.
  - Trend, separately: the `recycler-progressor` view with roles `['ST']`, six league strikers with `PrPassesPer90` 1…6 and `PasPercentage = 2x + 50` → `slope 2`, `intercept 50`; a squad striker with `Mins: 600`, `PrPassesPer90 3`, `PasPercentage 57` (outside the cohort, so the fit is unchanged) → residual `1`.
  - Bars: `ball-winning` with roles `['ST']`, cohort `PossWonPer90` 1…5 → median `3`, p75 `4`; squad rows highest first; domain `[0, max(rows, 4) × 1.05]`; with no rows and no reference, `[0, 1]`.
  - Every computed number compared with a ±1e-9 tolerance.
  - Four cohort players → `medians: null`, `trend: null`, every percentile `null`, the "Too few…" notice.
  - A squad striker with 300 min and xA 5 → `smallSample`, `offScale`, domain max unchanged.
  - Squad striker with `Mins: 0` → absent from points, `missing: 1`.
  - Roles `[]` → no points, the "Pick…" notice.
  - `conversion` null when `ShTPer90` is 0; `duelPct` with `AerAPer90 2, HdrsWPer90 1, TckPer90 2, TckR 50` → `50`; `duelPct` with `TckPer90 null, AerAPer90 4, HdrsWPer90 3` → `75`.
  - Two squad points named `Bernardo Silva` and `David Silva` → labels `B. Silva`, `D. Silva`.

**Verify:** `npx tsc -b` → no errors; `npx playwright test browser-tests/tmp-chart-model.spec.ts` → all pass.

- [ ] **Step 1: Throw-away probe spec** with the cases above (it fails: modules missing).
- [ ] **Step 2: Implement the five modules** to the contracts above.
- [ ] **Step 3: Verify and commit** — `git commit -m "team charts: data layer"` (do not commit the throw-away spec; it stays untracked until Task 3 deletes it).

### Task 2: SVG renderers

**Files:**

- Create: `src/components/charts/ScatterPlot.tsx`, `src/components/charts/RankedBars.tsx`, `src/components/charts/ChartTooltip.tsx`, `src/components/charts/useElementWidth.ts`
- Modify: `src/theme.ts` (semantic tokens)

**Interfaces:**

- Consumes: `ScatterModel`, `BarModel`, `pointDetails`, `barDetails`, `axisTitle`, `formatValue` from Task 1.
- Produces: `ScatterPlot({ model, onSelect }: { model: ScatterModel; onSelect(uid: number): void })`, `RankedBars({ model, onSelect }: { model: BarModel; onSelect(uid: number): void })`. Nothing else outside this folder may depend on SVG details.

**Definition of done:**

- Theme semantic tokens: `chart.squad` (base `{colors.glaucous.600}`, `_dark` `{colors.glaucous.500}`), `chart.arriving` (base `{colors.thistle.600}`, `_dark` `{colors.thistle.500}`), `chart.league` (base `{colors.carbonBlack.300}`, `_dark` `{colors.carbonBlack.500}`). These pairs passed the dataviz palette validator (light: glaucous.600/thistle.600; dark: glaucous.500/thistle.500); the league grey is deliberately a recessive context colour, not a series.
- Scatter: height 380px, width from `useElementWidth` (ResizeObserver). Hairline solid gridlines (`border` token), ticks at "nice" steps (1/2/5 × 10ⁿ, about 5 per axis), axis titles from `axisTitle`. League dots r 3, `chart.league`, opacity 0.55, no ring. Squad dots r 5 with a 2px ring in `bg.canvas`; small sample: no fill, 2px stroke; arriving: `chart.arriving`, dashed stroke (`3 2`); arriving + small sample: hollow, dashed `chart.arriving` ring. Off-scale points sit on the edge with a 4px outward tick. Medians: 1.5px dashed (`6 4`) lines in `fg.muted`, each ending in its value (`median 0.21`); quadrant names in the four corners in `fg.muted`, 11px. Trend: 1.5px solid `fg.muted` line across the domain, clipped; `xEnds` names under the axis at left and right. Squad labels 11px in `fg.default`, placed by the greedy right/left/above/below pass of the spec. Hit radius ≥ 8px for every dot. Legend above the plot: Your squad · League · Small sample (and Arriving when any point is arriving).
- Bars: one 18px row per squad player, 2px gap, value at the end, small-sample bars outlined, arriving bars `chart.arriving`; median and p75 as 1.5px dashed vertical lines across all rows with `median 4.10` / `top 25% 5.30` labels at the top; name column left.
- Tooltip: HTML layer positioned near the mark, `pointer-events: none`, shown on hover and on focus, lines from `pointDetails` / `barDetails`, first line bold.
- Each point is one `<g>` carrying the data attributes; its hit circle, mark and label are children without data attributes, so `[data-group][data-uid]` counts each point once. CSS variables: `var(--chakra-colors-chart-squad)`, `…-chart-arriving`, `…-chart-league`.
- Interaction: every dot and bar calls `onSelect(uid)` on click; squad dots and bars are `role="button"`, `tabIndex 0`, Enter/Space select, `aria-label` = the joined detail lines; league dots have no tab stop.
- Test hooks on every point/bar: `data-uid`, `data-group` (`squad` | `league`), `data-sample="small"` and `data-arriving` when flagged. The plot root carries `data-chart="scatter"` or `"bars"`.

**Verify:** `npx tsc -b` and `npx eslint src/components/charts src/theme.ts` → clean. Visual check comes with Task 3's screenshot.

- [ ] **Step 1: Theme tokens.**
- [ ] **Step 2: `useElementWidth`, `ChartTooltip`, `ScatterPlot`, `RankedBars`.**
- [ ] **Step 3: Verify and commit** — `git commit -m "team charts: svg renderers"`.

### Task 3: Charts tab

**Files:**

- Create: `src/components/team-charts/TeamCharts.tsx`, `src/components/team-charts/ChartCard.tsx`, `browser-tests/team-charts.spec.ts`
- Modify: `src/App.tsx` (route), `src/views/MyTeamView.tsx` (three tabs, width, mount)
- Delete: `browser-tests/tmp-chart-model.spec.ts` (superseded by the durable spec and the data layer's use in the page)

**Interfaces:**

- Consumes: `CHARTS`, `CHART_ROLES`, `buildScatterModel`, `buildBarModel`, `leagueOf` (Task 1); `ScatterPlot`, `RankedBars` (Task 2); `markedSquad` result already computed in `MyTeamView`.
- Produces: `TeamCharts({ roster, squad, arriving, clubPlayers }: { roster: Player[]; squad: Player[]; arriving: Set<number>; clubPlayers: Player[] })` — `roster` is `MyTeamView`'s already-narrowed `allPlayers`; `clubPlayers` are the imported club rows, used by `leagueOf`.
- Tests seed through `seedPlayersAndCompareList(page, players, [])` with `overrides` (positions as objects: `[{type:'ST'},{type:'AM',side:['L']}]`, `[{type:'M',side:['C']}]`) and `seedSettings(page, { myClub: 'My FC' })`. Test 1 asserts the label with an exact text match inside the point's `<g>`; test 2 counts `[data-group][data-uid]` in the card.

**Definition of done:**

- `App.tsx`: `<Route path="my-team/charts" element={<MyTeamView />} />`.
- `MyTeamView`: tab value from the path (`/my-team/planner` → `planner`, `/my-team/charts` → `charts`, else `squad`); triggers `Squad`, `Planner`, `Charts`; switching navigates to the matching path; container `maxW="full"` for planner and charts, `7xl` for squad; on charts with `marked.imported.length === 0` the existing "{club} is not in the current data." line; otherwise `<TeamCharts squad={marked.squad} arriving={transfers.incoming} clubPlayers={marked.imported} />`.
- `TeamCharts`: reads `useRoster().players` (non-null here), computes the league once, renders a grid `repeat(auto-fill, minmax(520px, 1fr))`, gap 6, one `ChartCard` per `CHARTS` entry; clicking a point navigates to `/players/:uid`.
- `ChartCard`: bordered card (`bg.subtle`), question as a heading (`size="md"`), variant buttons when `views.length > 1` (`aria-pressed`), six role toggle buttons labelled with the role labels (`aria-pressed`, `size="xs"`), the plot, the caption (`fg.muted`, `sm`), the notice, `"{n} of your players have no data for this chart"` / `"1 of your players has no data for this chart"` when `missing > 0`. State: `roles` initialised from `defaultRoles`, `viewId` from the first view. Model memoised on `[roster, squad, arriving, league, roles, view]`. The card root carries `data-chart-id={def.id}`.
- Shared seed (`Premier League`, the seed helper's default division; `myClub: 'My FC'`): squad striker `Zed Finisher` (uid 1, club `My FC`); five plain strikers at `Test FC` (uids 2–6); a striker-winger at `Test FC` (uid 7, positions `ST` and `AM (L)`); a central midfielder `M (C)` at `Test FC` (uid 8); a striker in `Other League` (uid 9); a striker at `Test FC` with `Mins: 600` (uid 10). Give them distinct non-zero `xAPer90` / `NPxGPer90`.
- Pinned test 1 (`browser-tests/team-charts.spec.ts`): on `/my-team/charts`, the `creator-scorer` card has a point `data-uid="1"` `data-group="squad"` whose visible label is `Finisher`; clicking it lands on `/players/1`.
- Pinned test 2: on the `creator-scorer` card, turn off `Attacking mid`, leaving `Winger` and `Striker`; the multiset of `data-uid` values in that card is exactly `{1,2,3,4,5,6,7}`, each once (8 is neither role, 9 another league, 10 under 900 minutes and not in the squad).
- Both pinned tests fail when mutated (see Step 4).

**Verify:** `npx playwright test browser-tests/team-charts.spec.ts` → 2 passed.

- [ ] **Step 1: Write the two pinned tests** (they fail: no route).
- [ ] **Step 2: Route, tabs, `TeamCharts`, `ChartCard`.**
- [ ] **Step 3: Delete the throw-away probe spec; run the Verify command.**
- [ ] **Step 4: Mutation-check** with the `mutation-testing` skill: (a) make `matchesRoles` use `every` instead of `some` → test 2 fails; (b) drop the `Mins >= 900` condition from the cohort → test 2 fails; (c) drop the division condition → test 2 fails; (d) make the click call `onSelect` with a wrong uid or not at all → test 1 fails; (e) make `label` the full name → test 1 fails. Revert each.
- [ ] **Step 5: Screenshot smoke-check** with a throw-away Playwright script that seeds a realistic league (≈40 players across roles) and saves full-page screenshots of `/my-team/charts` in light and dark mode to the scratchpad; look at them for blank cards, label collisions, misplaced corners; fix gross breakage; delete the script.
- [ ] **Step 6: Commit** — `git commit -m "team charts: charts tab on my team"`.

### Task 4: Docs and final checks

**Files:**

- Modify: `CLAUDE.md` (new `## Team charts` section after `## Squad Planner`; `## My Team` *Tabs* bullet mentions the third tab)

**Definition of done:**

- The CLAUDE.md section states: route; the four layers and the swap boundary (renderers take only a model + `onSelect`); cohort rule (league ∧ roles ∧ 900+ ∧ values; squad overlaid, never joined); `MIN_COHORT`; DM/CM merged into one toggle because their detection is identical; nothing stored; how to add a chart (one catalogue entry, metrics in the registry).
- `npx tsc -b`, `npm run lint`, `npm run build` clean; full `npx playwright test` passes.

**Verify:** the four commands above.

- [ ] **Step 1: CLAUDE.md.**
- [ ] **Step 2: Full checks; commit** — `git commit -m "team charts: docs"`.
