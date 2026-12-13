import { Box, Button, CloseButton, Dialog, Heading, HStack, IconButton, Portal, Text, VStack } from "@chakra-ui/react";
import { useMemo, useState } from "react";
import { LuMaximize2 } from "react-icons/lu";
import type { ChartDef, ScatterView } from "../../charts/catalogue";
import { buildBarModel, buildScatterModel, type BarModel, type ScatterModel } from "../../charts/model";
import { CHART_ROLES, type ChartRole } from "../../charts/positions";
import type { Player } from "../../types/types";
import { ChartLegend, type HideableMark, type LegendMark } from "../charts/ChartLegend";
import { RankedBars } from "../charts/RankedBars";
import { ScatterPlot } from "../charts/ScatterPlot";
import { useElementSize } from "../charts/useElementSize";

interface ChartCardProps {
  def: ChartDef;
  roster: Player[];
  squad: Player[];
  arriving: Set<number>;
  league: string | null;
  onSelect(uid: number): void;
}

type CardModel = { kind: "scatter"; model: ScatterModel } | { kind: "bar"; model: BarModel };

function legendMarks(card: CardModel): LegendMark[] {
  const items = card.kind === "scatter" ? card.model.points : card.model.rows;
  const hasGroup = (group: "squad" | "league") =>
    card.kind === "scatter" ? card.model.points.some((p) => p.group === group) : group === "squad" && items.length > 0;
  const marks: LegendMark[] = [];
  if (hasGroup("squad")) marks.push("squad");
  if (hasGroup("league")) marks.push("league");
  if (items.some((p) => p.smallSample)) marks.push("small");
  if (items.some((p) => p.arriving)) marks.push("arriving");
  return marks;
}

function withoutHidden(card: CardModel, hidden: HideableMark[]): CardModel {
  if (hidden.length === 0) return card;
  const hideSmall = hidden.includes("small");
  if (card.kind === "bar") {
    return { kind: "bar", model: { ...card.model, rows: card.model.rows.filter((r) => !(hideSmall && r.smallSample)) } };
  }
  const hideLeague = hidden.includes("league");
  const points = card.model.points.filter(
    (p) => !(hideLeague && p.group === "league") && !(hideSmall && p.smallSample)
  );
  return { kind: "scatter", model: { ...card.model, points } };
}

export function ChartCard({ def, roster, squad, arriving, league, onSelect }: ChartCardProps) {
  const [roles, setRoles] = useState<ChartRole[]>(def.defaultRoles);
  const [hidden, setHidden] = useState<HideableMark[]>([]);
  const [expanded, setExpanded] = useState(false);
  const views = def.kind === "scatter" ? def.views : [];
  const [viewId, setViewId] = useState(views[0]?.id ?? "");

  const model = useMemo((): CardModel => {
    const inputs = { roster, squad, arriving, league, roles };
    if (def.kind === "bar") return { kind: "bar", model: buildBarModel(def, inputs) };
    const view = def.views.find((v) => v.id === viewId) ?? def.views[0];
    return { kind: "scatter", model: buildScatterModel(view, inputs) };
  }, [def, viewId, roster, squad, arriving, league, roles]);

  const shown = useMemo(() => withoutHidden(model, hidden), [model, hidden]);
  const marks = useMemo(() => legendMarks(model), [model]);

  const toggleRole = (key: ChartRole) =>
    setRoles((current) =>
      CHART_ROLES.map((r) => r.key).filter((k) => (k === key ? !current.includes(k) : current.includes(k)))
    );
  const toggleHidden = (mark: HideableMark) =>
    setHidden((current) => (current.includes(mark) ? current.filter((m) => m !== mark) : [...current, mark]));

  const body = (enlarged: boolean) => (
    <ChartBody
      def={def}
      views={views}
      viewId={viewId}
      onView={setViewId}
      roles={roles}
      onRole={toggleRole}
      marks={marks}
      hidden={hidden}
      onHidden={toggleHidden}
      model={shown}
      enlarged={enlarged}
      onSelect={onSelect}
    />
  );

  return (
    <Box data-chart-id={def.id} borderWidth="1px" borderColor="border" borderRadius="lg" bg="bg.panel" p={4}>
      <VStack align="stretch" gap={3}>
        <HStack justify="space-between" align="start" gap={2}>
          <Heading size="md" color="fg.emphasized">
            {def.question}
          </Heading>
          <IconButton aria-label="Enlarge chart" size="xs" variant="ghost" onClick={() => setExpanded(true)}>
            <LuMaximize2 />
          </IconButton>
        </HStack>
        {body(false)}
      </VStack>

      {expanded && (
        <Dialog.Root open placement="center" onOpenChange={(e) => !e.open && setExpanded(false)}>
          <Portal>
            <Dialog.Backdrop />
            <Dialog.Positioner>
              <Dialog.Content w="92vw" maxW="none" h="90vh" my={0}>
                <Dialog.Header>
                  <Dialog.Title>{def.question}</Dialog.Title>
                </Dialog.Header>
                <Dialog.Body display="flex" flexDirection="column" minH={0} overflowY="auto" pb={6}>
                  {body(true)}
                </Dialog.Body>
                <Dialog.CloseTrigger asChild>
                  <CloseButton size="sm" />
                </Dialog.CloseTrigger>
              </Dialog.Content>
            </Dialog.Positioner>
          </Portal>
        </Dialog.Root>
      )}
    </Box>
  );
}

interface ChartBodyProps {
  def: ChartDef;
  views: ScatterView[];
  viewId: string;
  onView(id: string): void;
  roles: ChartRole[];
  onRole(key: ChartRole): void;
  marks: LegendMark[];
  hidden: HideableMark[];
  onHidden(mark: HideableMark): void;
  model: CardModel;
  enlarged: boolean;
  onSelect(uid: number): void;
}

function ChartBody({
  def,
  views,
  viewId,
  onView,
  roles,
  onRole,
  marks,
  hidden,
  onHidden,
  model,
  enlarged,
  onSelect,
}: ChartBodyProps) {
  const { notice, missing } = model.model;

  return (
    <VStack align="stretch" gap={3} flex={enlarged ? 1 : undefined} minH={0}>
      {views.length > 1 && (
        <HStack gap={1.5} role="group" aria-label="View">
          {views.map((v) => (
            <Button
              key={v.id}
              size="xs"
              variant={v.id === viewId ? "solid" : "outline"}
              colorPalette="glaucous"
              aria-pressed={v.id === viewId}
              onClick={() => onView(v.id)}
            >
              {v.label}
            </Button>
          ))}
        </HStack>
      )}

      <HStack gap={1.5} flexWrap="wrap" role="group" aria-label="Positions">
        {CHART_ROLES.map((r) => {
          const on = roles.includes(r.key);
          return (
            <Button
              key={r.key}
              size="xs"
              variant={on ? "solid" : "outline"}
              colorPalette={on ? "glaucous" : "gray"}
              aria-pressed={on}
              onClick={() => onRole(r.key)}
            >
              {r.label}
            </Button>
          );
        })}
      </HStack>

      {notice && (
        <Text fontSize="sm" color="fg.muted">
          {notice}
        </Text>
      )}

      {roles.length > 0 && marks.length > 0 && <ChartLegend marks={marks} hidden={hidden} onToggle={onHidden} />}

      {roles.length > 0 &&
        (model.kind === "bar" ? (
          <RankedBars model={model.model} onSelect={onSelect} />
        ) : enlarged ? (
          <FillingScatter model={model.model} onSelect={onSelect} />
        ) : (
          <ScatterPlot model={model.model} onSelect={onSelect} />
        ))}

      {def.caption && (
        <Text fontSize="xs" color="fg.muted">
          {def.caption}
        </Text>
      )}
      {missing > 0 && (
        <Text fontSize="xs" color="fg.muted">
          {missing === 1
            ? "1 of your players has no data for this chart"
            : `${missing} of your players have no data for this chart`}
        </Text>
      )}
    </VStack>
  );
}

const MIN_ENLARGED_HEIGHT = 420;

function FillingScatter({ model, onSelect }: { model: ScatterModel; onSelect(uid: number): void }) {
  const [ref, { height }] = useElementSize<HTMLDivElement>();
  return (
    <Box ref={ref} flex={1} minH={`${MIN_ENLARGED_HEIGHT}px`}>
      {height > 0 && <ScatterPlot model={model} height={height} onSelect={onSelect} />}
    </Box>
  );
}
