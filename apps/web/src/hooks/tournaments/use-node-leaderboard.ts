"use client";
import { isSameNode } from "@/lib/node-handle";
import { tables } from "@/lib/server-manager";
import type { NodeHandle, NodeLeaderboardV1 } from "@/lib/server-manager/types";
import { useTable } from "spacetimedb/react";

// The view takes SQL literals. These IDs match NodeHandle::split in the module.
const variants: Record<NodeHandle["tag"], number> = {
  MatchV1: 1,
  CompetitionV1: 2,
  ScheduleV1: 3,
  ServerV1: 4,
  InputV1: 5,
  OutputV1: 6,
  RegistrationV1: 7,
  LeaderboardV1: 8,
  MonitoringV1: 9,
};
type Kind = "input" | "raw" | "standings";

export function leaderboardQuery(node: NodeHandle, kind: Kind) {
  return tables.nodeLeaderboard({
    nodeVariant: variants[node.tag],
    nodeId: node.value,
    kind,
  });
}

// Parameterized subscriptions share a client cache.
export function leaderboardSnapshot(
  rows: readonly NodeLeaderboardV1[],
  node: NodeHandle,
  kind: Kind,
) {
  return rows.find((row) => isSameNode(row.node, node) && row.kind === kind);
}

export function useNodeLeaderboard(node: NodeHandle, kind: Kind) {
  const [rows, ready] = useTable(leaderboardQuery(node, kind));
  const snapshot = leaderboardSnapshot(rows, node, kind);
  return {
    ready,
    entries: snapshot?.entries ?? [],
    error:
      snapshot?.error ??
      (ready && !snapshot
        ? "Leaderboard unavailable. Check your competition access."
        : undefined),
  };
}
