"use client";
import { SavedPreview } from "@/components/tournaments/competitions/graph/nodes/leaderboard-preview";
import { useMyPermissions } from "@/components/tournaments/competitions/permissions/use-competition-access";
import { Button } from "@/components/ui/button";
import { useServerAction } from "@/hooks/tournaments/use-server-action";
import { hasPermission, PERMISSION } from "@/lib/competition-permissions";
import { reducers, tables } from "@/lib/server-manager";
import type { LeaderboardV3 } from "@/lib/server-manager/types";
import { useState } from "react";
import { useReducer, useTable } from "spacetimedb/react";
import PipelineEditor from "./pipeline-editor";
export default function LeaderboardSettings({
  leaderboard,
}: {
  leaderboard: LeaderboardV3;
}) {
  const { id, settings, parentId, status } = leaderboard;
  const canFinish = hasPermission(
    useMyPermissions(parentId),
    PERMISSION.FINISH,
  );
  const [dirty, setDirty] = useState(false);
  const locked = status.tag === "Configured";
  const [rows, ready] = useTable(
    tables.competitionLeaderboardCompletions({ competitionId: parentId }),
  );
  const completion = rows.find((r) => r.id === id);
  const update = useServerAction(
    useReducer(reducers.leaderboardSettingsUpdate),
    "Pipeline rejected",
    "Pipeline saved",
  );
  const configure = useServerAction(
    useReducer(reducers.leaderboardConfigured),
    "Cannot configure leaderboard",
  );
  const unlock = useServerAction(
    useReducer(reducers.leaderboardUnconfigure),
    "Cannot unlock leaderboard",
  );
  const manual = useServerAction(
    useReducer(reducers.leaderboardManualCompletion),
    "Cannot change completion mode",
  );
  const finish = useServerAction(
    useReducer(reducers.leaderboardFinish),
    "Cannot finish leaderboard",
  );
  const accept = useServerAction(
    useReducer(reducers.leaderboardAcceptAvailable),
    "Cannot publish results",
  );
  return (
    <>
      <PipelineEditor
        key={status.tag}
        initial={settings}
        locked={locked}
        save={(settings) => update({ id, settings })}
        onDirty={setDirty}
      />
      <SavedPreview
        key={JSON.stringify(settings, (_, v) =>
          typeof v === "bigint" ? String(v) : v,
        )}
        node={{ tag: "LeaderboardV1", value: id }}
        allowInput
      />
      {ready && (
        <label className="text-sm">
          <input
            type="checkbox"
            checked={!!completion}
            disabled={locked || !canFinish}
            onChange={(e) => manual({ id, enabled: e.target.checked })}
          />{" "}
          Finish manually or by schedule
        </label>
      )}
      {completion?.error && (
        <p className="text-destructive">{completion.error}</p>
      )}
      {completion?.cutoff && (
        <p>
          {completion.finalizedAt ? "Finished" : "Finalizing"} · Cutoff{" "}
          {completion.cutoff.toDate().toLocaleString()}
        </p>
      )}
      {!completion?.cutoff && (
        <Button
          disabled={dirty || !ready}
          onClick={() => (locked ? unlock({ id }) : configure({ id }))}
        >
          {locked ? "Unconfigure" : "Mark configured"}
        </Button>
      )}
      {canFinish && locked && completion && !completion.finalizedAt && (
        <>
          <Button
            onClick={() => {
              if (
                confirm(
                  "Freeze standings at the cutoff? Published results are permanent.",
                )
              )
                finish({ id });
            }}
          >
            {completion.cutoff ? "Retry final scan" : "Finish leaderboard"}
          </Button>
          {completion.cutoff && (
            <Button
              variant="destructive"
              onClick={() => {
                if (confirm("Publish incomplete standings permanently?"))
                  accept({ id });
              }}
            >
              Accept available results
            </Button>
          )}
        </>
      )}
    </>
  );
}
