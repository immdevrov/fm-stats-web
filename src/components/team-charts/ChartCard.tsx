import { Box, Button, Heading, HStack, Text, VStack } from "@chakra-ui/react";
import { useMemo, useState } from "react";
import type { ChartDef } from "../../charts/catalogue";
import { buildBarModel, buildScatterModel } from "../../charts/model";
import { CHART_ROLES, type ChartRole } from "../../charts/positions";
import type { Player } from "../../types/types";
import { RankedBars } from "../charts/RankedBars";
import { ScatterPlot } from "../charts/ScatterPlot";

interface ChartCardProps {
  def: ChartDef;
  roster: Player[];
  squad: Player[];
  arriving: Set<number>;
  league: string | null;
  onSelect(uid: number): void;
}

export function ChartCard({ def, roster, squad, arriving, league, onSelect }: ChartCardProps) {
  const [roles, setRoles] = useState<ChartRole[]>(def.defaultRoles);
  const views = def.kind === "scatter" ? def.views : [];
  const [viewId, setViewId] = useState(views[0]?.id ?? "");

  const model = useMemo(() => {
    const inputs = { roster, squad, arriving, league, roles };
    if (def.kind === "bar") return { kind: "bar" as const, model: buildBarModel(def, inputs) };
    const view = def.views.find((v) => v.id === viewId) ?? def.views[0];
    return { kind: "scatter" as const, model: buildScatterModel(view, inputs) };
  }, [def, viewId, roster, squad, arriving, league, roles]);

  const toggle = (key: ChartRole) =>
    setRoles((current) =>
      CHART_ROLES.map((r) => r.key).filter((k) => (k === key ? !current.includes(k) : current.includes(k)))
    );

  const { notice, missing } = model.model;

  return (
    <Box data-chart-id={def.id} borderWidth="1px" borderColor="border" borderRadius="lg" bg="bg.panel" p={4}>
      <VStack align="stretch" gap={3}>
        <Heading size="md" color="fg.emphasized">
          {def.question}
        </Heading>

        {views.length > 1 && (
          <HStack gap={1.5} role="group" aria-label="View">
            {views.map((v) => (
              <Button
                key={v.id}
                size="xs"
                variant={v.id === viewId ? "solid" : "outline"}
                colorPalette="glaucous"
                aria-pressed={v.id === viewId}
                onClick={() => setViewId(v.id)}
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
                onClick={() => toggle(r.key)}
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

        {roles.length > 0 &&
          (model.kind === "scatter" ? (
            <ScatterPlot model={model.model} onSelect={onSelect} />
          ) : (
            <RankedBars model={model.model} onSelect={onSelect} />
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
    </Box>
  );
}
