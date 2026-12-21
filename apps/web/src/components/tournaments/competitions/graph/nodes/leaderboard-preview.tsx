"use client";
import { Button } from "@/components/ui/button";
import { useAccountNames } from "@/hooks/tournaments/use-account-names";
import { useNodeLeaderboard } from "@/hooks/tournaments/use-node-leaderboard";
import type { NodeHandle } from "@/lib/server-manager/types";
import { useState } from "react";
import { RecordTable } from "../../record-table";

// Only subscribe while the preview is open.
export default function LeaderboardPreview({
  node,
  input = false,
  raw = false,
}: {
  node: NodeHandle;
  input?: boolean;
  raw?: boolean;
}) {
  const { entries, error, ready } = useNodeLeaderboard(
    node,
    input ? "input" : raw ? "raw" : "standings",
  );
  const visible = entries.slice(0, 100);
  const name = useAccountNames(visible.map((e) => e.userId).filter(Boolean));
  if (!ready) return <p className="text-muted-foreground">Loading…</p>;
  if (error) return <p className="text-destructive">{error}</p>;
  if (!entries.length)
    return <p className="text-muted-foreground">No entries yet.</p>;
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">
        {entries.length > 100 ? "Showing first 100 of " : ""}
        {entries.length} entries
      </p>
      <RecordTable rows={visible} name={name} />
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
    <div className="grid min-w-0 gap-2 text-sm">
      <div className="flex flex-wrap gap-2">
        {allowInput && (
          <Button
            variant="outline"
            aria-pressed={mode === "input"}
            onClick={() => set(mode === "input" ? null : "input")}
          >
            Input
          </Button>
        )}
        <Button
          variant="outline"
          aria-pressed={mode === "output"}
          onClick={() => set(mode === "output" ? null : "output")}
        >
          Standings
        </Button>
        <Button
          variant="outline"
          aria-pressed={mode === "raw"}
          onClick={() => set(mode === "raw" ? null : "raw")}
        >
          Raw output
        </Button>
      </div>
      {mode && (
        <p className="text-xs text-muted-foreground">
          {mode === "input"
            ? "Incoming entries after connection steps."
            : mode === "raw"
              ? "Node output in pipeline order, including individual rounds."
              : "Rounds are ranked by match rules. Existing standings are sorted by position."}
        </p>
      )}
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
