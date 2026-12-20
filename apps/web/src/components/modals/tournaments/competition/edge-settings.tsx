"use client";
import { ModalContent } from "@/components/modals/modal";
import { Button } from "@/components/ui/button";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useServerAction } from "@/hooks/tournaments/use-server-action";
import { toNodeId } from "@/lib/node-handle";
import { reducers, tables } from "@/lib/server-manager";
import {
  CompetitionConnection,
  ConnectionAction,
} from "@/lib/server-manager/types";
import { IconCheck, IconTrash } from "@tabler/icons-react";
import { useState } from "react";
import { useReducer, useTable } from "spacetimedb/react";
import { DefaultModalProps } from "../../default-props";

const ACTIONS = {
  MatchV1: ["TryStart", "ForceStart"],
  RegistrationV1: ["Open", "Close"],
} as const;

import { SavedPreview } from "@/components/tournaments/competitions/graph/nodes/leaderboard-preview";
import PipelineEditor from "./settings/pipeline-editor";
export default function EdgeSettingsModal({
  data: connection,
  closeModal,
}: DefaultModalProps<CompetitionConnection>) {
  const markConfigured = useServerAction(
    useReducer(reducers.connectionConfigured),
    "Failed to mark connection configured",
    "Connection configured",
  );
  const deleteConnection = useServerAction(
    useReducer(reducers.connectionDelete),
    "Failed to delete connection",
    "Connection deleted",
  );

  const [dirty, setDirty] = useState(false);
  const unlock = useServerAction(
    useReducer(reducers.connectionUnconfigure),
    "Cannot unlock connection",
  );
  if (!connection) return null;
  const locked = connection.status.tag !== "Configuring";

  return (
    <ModalContent className="gap-4 max-h-[85dvh] overflow-y-auto sm:min-w-100 sm:max-w-xl">
      <DialogHeader className="pr-6">
        <DialogTitle>{connection.kind.tag} Connection</DialogTitle>
      </DialogHeader>
      <p className="text-sm text-muted-foreground">
        {toNodeId(connection.origin)} → {toNodeId(connection.target)} ·{" "}
        {connection.status.tag}
      </p>

      {connection.kind.tag === "Data" && (
        <ConnectionPipeline
          connection={connection}
          disabled={locked}
          onDirty={setDirty}
        />
      )}
      {connection.kind.tag === "Action" && (
        <ActionSettings connection={connection} disabled={locked} />
      )}

      <div className="flex justify-between gap-2 mt-2">
        <Button
          variant="destructive"
          onClick={async () => {
            if (await deleteConnection({ id: connection.id })) closeModal?.();
          }}
        >
          <IconTrash />
          Delete
        </Button>
        {connection.status.tag === "Configured" && (
          <Button onClick={() => unlock({ connectionId: connection.id })}>
            Unconfigure
          </Button>
        )}
        {connection.status.tag === "Configuring" && (
          <Button
            disabled={dirty}
            onClick={() => markConfigured({ connectionId: connection.id })}
          >
            <IconCheck />
            Mark Configured
          </Button>
        )}
      </div>
    </ModalContent>
  );
}

// The server has no view for the current action yet, so it can only be set.
function ActionSettings({
  connection,
  disabled,
}: {
  connection: CompetitionConnection;
  disabled: boolean;
}) {
  const update = useServerAction(
    useReducer(reducers.connectionActionUpdate),
    "Failed to update action",
    "Action updated",
  );
  const target = connection.target.tag;
  if (target === "LeaderboardV1" || target === "MonitoringV1")
    return (
      <p>
        Finish {target === "MonitoringV1" ? "monitoring" : "leaderboard"} when
        the schedule fires.
      </p>
    );
  if (target !== "MatchV1" && target !== "RegistrationV1") return null;

  return (
    <div className="flex flex-col gap-2">
      <Label>Action on target</Label>
      <Select
        disabled={disabled}
        onValueChange={(tag) =>
          update({
            connectionId: connection.id,
            action: { tag: target, value: { tag } } as ConnectionAction,
          })
        }
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Select action" />
        </SelectTrigger>
        <SelectContent className="z-[9999]">
          {ACTIONS[target].map((a) => (
            <SelectItem key={a} value={a}>
              {a}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function ConnectionPipeline({
  connection,
  disabled,
  onDirty,
}: {
  connection: CompetitionConnection;
  disabled: boolean;
  onDirty: (dirty: boolean) => void;
}) {
  const [rows, ready] = useTable(
    tables.competitionConnectionsData({
      competitionId: connection.competitionId,
    }),
  );
  const update = useServerAction(
    useReducer(reducers.competitionConnectionDataUpdate),
    "Pipeline rejected",
    "Pipeline saved",
  );
  const row = rows.find((r) => r.connectionId === connection.id);
  if (!row) return <p>{ready ? "No data settings available" : "Loading…"}</p>;
  return (
    <>
      <PipelineEditor
        key={connection.status.tag}
        initial={row.settings}
        locked={disabled}
        slot={row.slot}
        onDirty={onDirty}
        save={(settings, slot) =>
          update({ connectionId: connection.id, settings, slot })
        }
      />
      <p className="text-xs">Source before this connection</p>
      <SavedPreview node={connection.origin} />
    </>
  );
}
