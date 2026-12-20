import { tables } from "@/lib/server-manager";
import {
  CompetitionConnection,
  CompetitionNodePosition,
  CompetitionV1,
  InputV1,
  LeaderboardV3,
  MatchV1,
  MonitoringV1,
  OutputV1,
  Registration,
  ScheduleV1,
  ServerV1,
} from "@/lib/server-manager/types";
import { useMemo } from "react";
import { useTable } from "spacetimedb/react";

export type Graph = {
  nMatchV1: readonly MatchV1[];
  nCompetitionV1: readonly CompetitionV1[];
  nRegistrationV1: readonly Registration[];
  monitors: readonly MonitoringV1[];
  schedules: readonly ScheduleV1[];
  nLeaderboardV3: readonly LeaderboardV3[];
  nInputV1: readonly InputV1[];
  nOutputV1: readonly OutputV1[];
  nServerV1: readonly ServerV1[];
  connections: readonly CompetitionConnection[];
  nodePositions: readonly CompetitionNodePosition[];
};

export function useCompetitionGraph(competition: CompetitionV1) {
  const [connections, connectionsReady] = useTable(
    tables.competitionConnections({ competitionId: competition.id }),
  );

  const [nodePositions, positionsReady] = useTable(
    tables.competitionNodePositions({ competitionId: competition.id }),
  );

  const [nMatchV1, nMatchV1Ready] = useTable(
    tables.competitionMatches({ competitionId: competition.id }),
  );

  const [nRegistrationV1, nRegistrationV1Ready] = useTable(
    tables.competitionRegistrations({ competitionId: competition.id }),
  );

  const [nCompetitionV1, nCompetitionV1Ready] = useTable(
    tables.competitionCompetitions({ competitionId: competition.id }),
  );

  const [nInputV1, nInputV1Ready] = useTable(
    tables.competitionInputs({ competitionId: competition.id }),
  );

  const [nOutputV1, nOutputV1Ready] = useTable(
    tables.competitionOutput({ competitionId: competition.id }),
  );

  const [nLeaderboardV3, nLeaderboardV3Ready] = useTable(
    tables.competitionLeaderboards({ competitionId: competition.id }),
  );

  const [nServerV1, nServerV1Ready] = useTable(
    tables.competitionServers({ competitionId: competition.id }),
  );

  const [monitors, mReady] = useTable(
    tables.competitionMonitorings({ competitionId: competition.id }),
  );
  const [schedules, sReady] = useTable(
    tables.competitionSchedules({ competitionId: competition.id }),
  );
  const graph = useMemo<Graph>(() => {
    const allReady =
      mReady &&
      sReady &&
      nMatchV1Ready &&
      connectionsReady &&
      positionsReady &&
      nRegistrationV1Ready &&
      nCompetitionV1Ready &&
      nInputV1Ready &&
      nOutputV1Ready &&
      nLeaderboardV3Ready &&
      nServerV1Ready;

    if (!allReady) {
      return {
        nMatchV1: [],
        nCompetitionV1: [],
        nInputV1: [],
        nLeaderboardV3: [],
        monitors: [],
        schedules: [],
        nOutputV1: [],
        nRegistrationV1: [],
        nServerV1: [],
        connections: [],
        nodePositions: [],
      };
    }

    return {
      monitors: monitors.filter((n) => n.parentId === competition.id),
      schedules: schedules.filter((n) => n.parentId === competition.id),
      nMatchV1: nMatchV1.filter((row) => row.parentId === competition.id),
      connections: connections.filter(
        (row) => row.competitionId === competition.id,
      ),
      nodePositions: nodePositions.filter(
        (row) => row.competitionId === competition.id,
      ),
      nCompetitionV1: nCompetitionV1.filter(
        (row) => row.parentId === competition.id,
      ),
      nRegistrationV1: nRegistrationV1.filter(
        (row) => row.parentId === competition.id,
      ),
      nLeaderboardV3: nLeaderboardV3.filter(
        (row) => row.parentId === competition.id,
      ),
      nOutputV1: nOutputV1.filter((row) => row.parentId === competition.id),
      nInputV1: nInputV1.filter((row) => row.parentId === competition.id),
      nServerV1: nServerV1.filter((row) => row.parentId === competition.id),
    };
  }, [
    monitors,
    schedules,
    mReady,
    sReady,
    competition.id,
    connections,
    nodePositions,
    nMatchV1,
    nMatchV1Ready,
    nRegistrationV1,
    nCompetitionV1,
    nInputV1,
    nOutputV1,
    nLeaderboardV3,
    nServerV1,
    nServerV1Ready,
    connectionsReady,
    positionsReady,
    nMatchV1Ready,
    nRegistrationV1Ready,
    nCompetitionV1Ready,
    nInputV1Ready,
    nOutputV1Ready,
    nLeaderboardV3Ready,
  ]);

  return graph;
}
