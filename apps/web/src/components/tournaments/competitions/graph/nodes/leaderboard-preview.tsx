"use client";

import { Button } from "@/components/ui/button";
import { useSpacetimeProcedure } from "@/hooks/tournaments/use-spacetime-procedure";
import { procedures } from "@/lib/server-manager";
import { NodeHandle } from "@/lib/server-manager/types";
import { useUsers } from "@/providers/users-provider";
import { useState } from "react";
import { useProcedure } from "spacetimedb/react";

// Mounted only while the popover is open, so closed nodes stay cheap.
export default function LeaderboardPreview({
  node,
  input = false,
  raw = false,
}: {
  node: NodeHandle;
  input?: boolean;
  raw?: boolean;
}) {
  const leaderboardOutput = useProcedure(
    input
      ? procedures.nodeLeaderboardInput
      : raw
        ? procedures.nodeLeaderboardOutputRaw
        : procedures.nodeLeaderboardOutput,
  );
  const { data, isLoading, error } = useSpacetimeProcedure(leaderboardOutput, {
    node,
  });
  const users = useUsers();

  if (isLoading) return <p className="text-muted-foreground">Loading...</p>;
  if (error) return <p className="text-destructive">{error.message}</p>;
  if (!data || "err" in data)
    return <p className="text-destructive">{data?.err ?? "Failed"}</p>;
  if (data.ok.length === 0)
    return <p className="text-muted-foreground">No entries yet.</p>;

  return (
    <div className="max-h-60 overflow-auto">
      <p>{data.ok.length} entries</p>
      {data.ok.slice(0, 100).map((entry, i) => (
        <div key={i}>
          {entry.position}.{" "}
          {entry.userId
            ? (users.get(entry.userId)?.name ?? entry.userId)
            : "Team " + entry.teamId}{" "}
          {entry.score !== -2147483648 && " · " + entry.score + " pts"}{" "}
          {entry.time > 0 &&
            entry.time !== 2147483647 &&
            " · " + entry.time + " ms"}{" "}
          {entry.timestamp?.toDate().toLocaleString()}{" "}
          {entry.mapId > 0 && " · Map " + entry.mapId}
        </div>
      ))}
      {data.ok.length > 100 && <p>Showing first 100</p>}
    </div>
  );
}
export function SavedPreview({
  node,
  allowInput = false,
}: {
  node: NodeHandle;
  allowInput?: boolean;
}) {
  const [mode, set] = useState<"input" | "output" | "raw" | null>(null);
  return (
    <div className="grid gap-2 text-sm">
      <div className="flex flex-wrap gap-2">
        {allowInput && (
          <Button
            variant="outline"
            onClick={() => set(mode === "input" ? null : "input")}
          >
            Saved input
          </Button>
        )}
        <Button
          variant="outline"
          onClick={() => set(mode === "output" ? null : "output")}
        >
          Standings
        </Button>
        <Button
          variant="outline"
          onClick={() => set(mode === "raw" ? null : "raw")}
        >
          Raw output
        </Button>
      </div>
      {mode && (
        <LeaderboardPreview
          key={mode}
          node={node}
          raw={mode === "raw"}
          input={mode === "input"}
        />
      )}
    </div>
  );
}
