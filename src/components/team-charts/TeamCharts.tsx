import { Grid, Text, VStack } from "@chakra-ui/react";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { CHARTS } from "../../charts/catalogue";
import { leagueOf } from "../../charts/model";
import type { Player } from "../../types/types";
import { ChartCard } from "./ChartCard";

interface TeamChartsProps {
  roster: Player[];
  squad: Player[];
  arriving: Set<number>;
  clubPlayers: Player[];
}

export function TeamCharts({ roster, squad, arriving, clubPlayers }: TeamChartsProps) {
  const navigate = useNavigate();
  const league = useMemo(() => leagueOf(clubPlayers), [clubPlayers]);
  const onSelect = (uid: number) => navigate(`/players/${uid}`);

  return (
    <VStack align="stretch" gap={4}>
      {league && (
        <Text fontSize="sm" color="fg.muted">
          Your squad against {league} players with 900+ minutes in the same positions. Click a
          player to open his profile.
        </Text>
      )}
      <Grid templateColumns="repeat(auto-fill, minmax(min(520px, 100%), 1fr))" gap={6}>
        {CHARTS.map((def) => (
          <ChartCard
            key={def.id}
            def={def}
            roster={roster}
            squad={squad}
            arriving={arriving}
            league={league}
            onSelect={onSelect}
          />
        ))}
      </Grid>
    </VStack>
  );
}
