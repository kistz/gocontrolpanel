"use client";
import { SavedPreview } from "@/components/tournaments/competitions/graph/nodes/leaderboard-preview";
import {
  MonitoringMapTitle,
  ScanSummary,
} from "@/components/tournaments/competitions/monitoring-map";
import { useMyPermissions } from "@/components/tournaments/competitions/permissions/use-competition-access";
import { RecordTable } from "@/components/tournaments/competitions/record-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccountNames } from "@/hooks/tournaments/use-account-names";
import { useServerAction } from "@/hooks/tournaments/use-server-action";
import { hasPermission, PERMISSION } from "@/lib/competition-permissions";
import { monitoringCutoff } from "@/lib/monitoring-cutoff";
import {
  mapDrafts,
  mapListError,
  orderedTargets,
  targetInputs,
  type MapDraft,
} from "@/lib/monitoring-targets";
import { procedures, reducers, tables } from "@/lib/server-manager";
import type {
  MonitoringTargetInput,
  MonitoringV1,
  ScheduleV1,
  TabTmMap,
} from "@/lib/server-manager/types";
import { stripTmTags } from "@/lib/tmtags";
import { closestCenter, DndContext } from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  IconArrowDown,
  IconArrowUp,
  IconGripVertical,
} from "@tabler/icons-react";
import { useRef, useState, useTransition } from "react";
import { Timestamp } from "spacetimedb";
import { useProcedure, useReducer, useTable } from "spacetimedb/react";
import { localDate } from "./pipeline";
import { Choice, Integer } from "./pipeline-editor";

function Account({ competitionId }: { competitionId: number }) {
  const [rows] = useTable(tables.competitionNadeoAccount({ competitionId }));
  const account = rows.find((a) => a.competitionId === competitionId);
  const update = useServerAction(
    useProcedure(procedures.competitionNadeoAccountSet),
    "Authentication failed",
    "Account connected",
  );
  const remove = useServerAction(
    useReducer(reducers.competitionNadeoAccountRemove),
    "Cannot remove account",
  );
  const [pending, start] = useTransition();
  return (
    <details className="text-sm">
      <summary>
        Competition Nadeo account · {account?.login ?? "Connect"}
      </summary>
      {account?.error && <p className="text-destructive">{account.error}</p>}
      <form
        className="grid gap-2 py-2"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = new FormData(form);
          start(async () => {
            if (
              await update({
                competitionId,
                login: String(data.get("login")),
                password: String(data.get("password")),
              })
            )
              form.reset();
          });
        }}
      >
        <Input
          name="login"
          required
          placeholder="Server login"
          autoComplete="off"
        />
        <Input
          required
          name="password"
          type="password"
          placeholder="Server password"
          autoComplete="new-password"
        />
        <Button disabled={pending}>Authenticate</Button>
        {account && (
          <Button
            disabled={pending}
            variant="outline"
            type="button"
            onClick={() => {
              if (
                confirm(
                  "Disconnect this account for all monitors in the competition?",
                )
              )
                start(async () => {
                  await remove({ competitionId });
                });
            }}
          >
            Disconnect
          </Button>
        )}
      </form>
    </details>
  );
}

function History({ mapId }: { mapId: number }) {
  const [rows, ready] = useTable(tables.mapRecordHistory({ mapId }));

  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(0);
  const history = rows
    .filter((r) => r.mapId === mapId)
    .sort(
      (a, b) => b.timestamp.toDate().getTime() - a.timestamp.toDate().getTime(),
    );
  const name = useAccountNames();
  const records = history.filter(
    (r) =>
      name(r.userId).toLowerCase().includes(filter.trim().toLowerCase()) ||
      String(r.userId).includes(filter.trim()),
  );
  if (!ready) return <p>Loading records…</p>;
  return (
    <div className="grid min-w-0 gap-1">
      <Input
        placeholder="Filter by player"
        value={filter}
        onChange={(e) => {
          setFilter(e.target.value);
          setPage(0);
        }}
      />
      <p>{records.length} observed records</p>
      <RecordTable
        rows={records.slice(page * 50, page * 50 + 50)}
        name={name}
      />
      {records.length > 50 && (
        <div>
          <Button
            type="button"
            variant="outline"
            disabled={!page}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={(page + 1) * 50 >= records.length}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
function Coverage({ mapId }: { mapId: number }) {
  const [showHistory, setShowHistory] = useState(false);
  const [rows, ready] = useTable(tables.mapScanCoverage({ mapId }));
  const pages = rows
    .filter((p) => p.mapId === mapId)
    .sort((a, b) => a.offset - b.offset);
  return (
    <div className="min-w-0 text-xs">
      {!ready ? <p>Loading coverage…</p> : <ScanSummary pages={pages} />}
      <button
        type="button"
        className="underline"
        onClick={() => setShowHistory(!showHistory)}
      >
        {showHistory ? "Hide" : "Show"} record history
      </button>
      {showHistory && <History mapId={mapId} />}
    </div>
  );
}
function MapRow({
  row,
  index,
  count,
  map,
  change,
  move,
  remove,
  disabled,
}: {
  row: MapDraft;
  index: number;
  count: number;
  map?: TabTmMap;
  change: (patch: Partial<MonitoringTargetInput>) => void;
  move: (to: number) => void;
  remove: () => void;
  disabled: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: row.id, disabled });
  const number = index + 1;
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="grid gap-2 rounded-lg border bg-background p-3"
    >
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="touch-none cursor-grab"
          {...attributes}
          {...listeners}
          aria-label={`Drag map ${number} to reorder`}
        >
          <IconGripVertical />
        </Button>
        <strong className="flex-1">Map {number}</strong>
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={index === 0}
          aria-label={`Move map ${number} up`}
          onClick={() => move(index - 1)}
        >
          <IconArrowUp />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={index === count - 1}
          aria-label={`Move map ${number} down`}
          onClick={() => move(index + 1)}
        >
          <IconArrowDown />
        </Button>
        <Button
          type="button"
          variant="ghost"
          aria-label={`Remove map ${number}`}
          onClick={remove}
        >
          Remove
        </Button>
      </div>
      {map && (
        <p className="text-sm break-words">
          {row.mapUid.trim() === map.uid ? "Current map" : "Replacing"} ·{" "}
          {stripTmTags(map.name) || map.uid}
        </p>
      )}
      <label className="grid gap-1 text-xs">
        Map UID
        <Input
          required
          value={row.mapUid}
          onChange={(e) => change({ mapUid: e.target.value })}
          placeholder="Trackmania map UID"
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <Integer
          label="Scan limit (0 = all)"
          value={row.limit}
          change={(limit) => change({ limit })}
        />
        <Integer
          label="Interval (seconds)"
          min={30}
          value={row.intervalSeconds}
          change={(intervalSeconds) => change({ intervalSeconds })}
        />
      </div>
    </div>
  );
}

function EditMaps({
  data,
  initial,
  byTarget,
  close,
}: {
  data: MonitoringV1;
  initial: MapDraft[];
  byTarget: Map<number, TabTmMap | undefined>;
  close: () => void;
}) {
  const [rows, setRows] = useState(initial);
  const [revision] = useState(data.revision);
  const nextId = useRef(-1);
  const [pending, start] = useTransition();
  const save = useServerAction(
    useProcedure(procedures.monitoringTargetsSet),
    "Cannot save maps",
    "Maps updated",
  );
  const targets = targetInputs(rows);
  const stale = revision !== data.revision;
  const error = stale
    ? "This list changed while you were editing. Discard your draft and reopen the latest list."
    : mapListError(targets, data.status.tag === "Configuring");
  function move(from: number, to: number) {
    if (!pending && !stale && from >= 0 && to >= 0 && from !== to)
      setRows(arrayMove(rows, from, to));
  }
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (error || pending) return;
        start(async () => {
          if (
            await save({
              monitoringId: data.id,
              expectedRevision: revision,
              targets,
            })
          )
            close();
        });
      }}
    >
      <p className="text-sm">
        Change a UID to replace a map. Drag maps or use the arrows to reorder
        them. Applying changes can affect live standings.
      </p>
      <fieldset disabled={pending || stale} className="grid min-w-0 gap-2">
        <DndContext
          collisionDetection={closestCenter}
          onDragEnd={({ active, over }) => {
            if (over)
              move(
                rows.findIndex((r) => r.id === active.id),
                rows.findIndex((r) => r.id === over.id),
              );
          }}
        >
          <SortableContext items={rows} strategy={verticalListSortingStrategy}>
            {rows.map((row, index) => (
              <MapRow
                key={row.id}
                row={row}
                index={index}
                count={rows.length}
                map={byTarget.get(row.id)}
                disabled={pending || stale}
                change={(patch) =>
                  setRows(
                    rows.map((r) => (r.id === row.id ? { ...r, ...patch } : r)),
                  )
                }
                move={(to) => move(index, to)}
                remove={() => setRows(rows.filter((r) => r.id !== row.id))}
              />
            ))}
          </SortableContext>
        </DndContext>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            setRows([
              ...rows,
              {
                id: nextId.current--,
                targetId: undefined,
                mapUid: "",
                limit: 100,
                intervalSeconds: 300,
              },
            ])
          }
        >
          Add map
        </Button>
      </fieldset>
      {error && (
        <p role="status" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || !!error}>
          {pending ? "Validating maps…" : "Apply changes"}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={close}
        >
          Discard changes
        </Button>
      </div>
    </form>
  );
}

export function MonitoringSettings({ data }: { data: MonitoringV1 }) {
  const { id, parentId, status } = data;
  const cutoff = monitoringCutoff(status);
  const mine = useMyPermissions(parentId);
  const configure = hasPermission(mine, PERMISSION.MONITOR_CONFIGURE);
  const run = hasPermission(mine, PERMISSION.MONITOR_RUN) && !data.isTemplate;
  const editable = configure && !cutoff;
  const [rows, ready] = useTable(
    tables.monitoringTargets({ monitoringId: id }),
  );
  const targets = orderedTargets(rows, id);
  const [maps, mapsReady] = useTable(
    tables.monitoringMaps({ monitoringId: id }),
  );
  const byId = new Map(maps.map((map) => [map.id, map]));
  const authorName = useAccountNames();
  const [editing, setEditing] = useState(false);
  const initial = ready && mapsReady ? mapDrafts(targets, byId) : undefined;
  const editingMaps = editing && editable;
  const [pending, start] = useTransition();
  const lock = useServerAction(
    useReducer(reducers.monitoringConfigured),
    "Cannot configure monitor",
  );
  const unlock = useServerAction(
    useReducer(reducers.monitoringUnconfigure),
    "Cannot unlock monitor",
  );
  const begin = useServerAction(
    useReducer(reducers.monitoringStart),
    "Cannot start monitor",
  );
  const pause = useServerAction(
    useReducer(reducers.monitoringPause),
    "Cannot pause monitor",
  );
  const scan = useServerAction(
    useReducer(reducers.monitoringScanNow),
    "Cannot queue scan",
    "Scan queued",
  );
  const finish = useServerAction(
    useReducer(reducers.monitoringFinish),
    "Cannot finish monitor",
  );
  const accept = useServerAction(
    useReducer(reducers.monitoringAcceptAvailable),
    "Cannot publish results",
  );
  function action(call: typeof lock) {
    start(async () => {
      await call({ id });
    });
  }
  return (
    <>
      <p>
        {status.tag} {cutoff && " · Cutoff " + cutoff.toLocaleString()}
      </p>
      {hasPermission(mine, PERMISSION.NADEO) && (
        <Account competitionId={parentId} />
      )}
      {!ready && <p>Loading maps…</p>}
      {editingMaps ? (
        <EditMaps
          data={data}
          initial={initial ?? []}
          byTarget={new Map(targets.map((t) => [t.id, byId.get(t.mapId)]))}
          close={() => setEditing(false)}
        />
      ) : (
        <>
          {targets.map((t, index) => {
            const map = byId.get(t.mapId);
            return (
              <div key={t.id} className="grid gap-2 rounded-lg border p-3">
                <div className="flex gap-2">
                  <strong>{index + 1}.</strong>
                  <MonitoringMapTitle
                    mapId={t.mapId}
                    map={map}
                    author={map && authorName(map.authorUserId)}
                  />
                </div>
                <p className="text-xs text-muted-foreground break-all">
                  {map?.uid} · {t.limit ? "Top " + t.limit : "All records"} ·
                  Every {t.intervalSeconds}s
                </p>
                <Coverage mapId={t.mapId} />
              </div>
            );
          })}
          {editable && (
            <>
              <p className="text-xs text-muted-foreground">
                Shared scans may return more records than requested. Use Select
                to restrict the standings.
              </p>
              <Button
                type="button"
                variant="outline"
                disabled={!initial || pending}
                onClick={() => setEditing(true)}
              >
                {initial ? "Edit maps" : "Loading map details…"}
              </Button>
            </>
          )}
        </>
      )}
      <fieldset
        disabled={pending || editingMaps}
        className="flex flex-wrap gap-2"
      >
        {configure && status.tag === "Configuring" && (
          <Button
            disabled={!ready || !targets.length}
            onClick={() => action(lock)}
          >
            Mark configured
          </Button>
        )}
        {(status.tag === "Configured" || status.tag === "Paused") && (
          <>
            {configure && (
              <Button variant="outline" onClick={() => action(unlock)}>
                Unconfigure
              </Button>
            )}
            {run && (
              <Button onClick={() => action(begin)}>
                {status.tag === "Paused" ? "Resume" : "Start"}
              </Button>
            )}
          </>
        )}
        {run && status.tag === "Running" && (
          <>
            <Button onClick={() => action(scan)}>Scan now</Button>
            <Button variant="outline" onClick={() => action(pause)}>
              Pause
            </Button>
          </>
        )}
        {run && ["Running", "Paused", "Configured"].includes(status.tag) && (
          <Button
            variant="outline"
            onClick={() => {
              if (
                confirm(
                  "Start the final scan now? The cutoff and finished standings are permanent.",
                )
              )
                action(finish);
            }}
          >
            Finish
          </Button>
        )}
        {run && status.tag === "Finalizing" && (
          <Button
            variant="destructive"
            onClick={() => {
              if (
                confirm(
                  "Skip remaining scans and publish potentially incomplete standings permanently?",
                )
              )
                action(accept);
            }}
          >
            Accept available results
          </Button>
        )}
      </fieldset>
      <SavedPreview node={{ tag: "MonitoringV1", value: id }} />
    </>
  );
}

export function ScheduleSettings({ data }: { data: ScheduleV1 }) {
  const { id, status, settings } = data;
  const [failures, ready] = useTable(
    tables.competitionScheduleFailures({ competitionId: data.parentId }),
  );
  const failure = failures.find(
    (row) => row.competitionId === data.parentId && row.scheduleId === id,
  );
  const [kind, setKind] = useState(settings.tag);
  const [date, setDate] = useState(
    settings.tag === "Absolute" ? localDate(settings.value.toDate()) : "",
  );
  const [pending, start] = useTransition();
  const save = useServerAction(
    useReducer(reducers.scheduleSettingsUpdate),
    "Cannot update schedule",
  );
  const lock = useServerAction(
    useReducer(reducers.scheduleConfigured),
    "Cannot arm schedule",
  );
  const run = useServerAction(
    useReducer(reducers.scheduleManualRun),
    "Cannot run schedule",
  );
  return (
    <>
      <p>
        {status.tag} ·{" "}
        {settings.tag === "Absolute"
          ? settings.value.toDate().toLocaleString()
          : settings.tag}
      </p>
      {status.tag === "Configuring" && (
        <>
          <p className="text-sm">
            Configure an Action connection to the monitor or manual leaderboard
            before the schedule fires.
          </p>
          <Choice
            label="Trigger"
            value={kind}
            change={setKind}
            options={["Manual", "Absolute"] as const}
          />
          {kind === "Absolute" && (
            <label>
              Deadline (local time)
              <Input
                type="datetime-local"
                step="any"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
          )}
          <Button
            disabled={
              pending ||
              kind === "Relative" ||
              (kind === "Absolute" &&
                (!date || new Date(date).getTime() <= Date.now()))
            }
            onClick={() =>
              start(async () => {
                if (
                  await save({
                    id,
                    settings:
                      kind === "Absolute"
                        ? {
                            tag: "Absolute",
                            value: Timestamp.fromDate(new Date(date)),
                          }
                        : { tag: "Manual" },
                  })
                )
                  await lock({ id });
              })
            }
          >
            Save and arm
          </Button>
        </>
      )}
      {status.tag === "Failed" && (
        <p className="text-destructive">
          {failure
            ? failure.error +
              " · Cutoff " +
              failure.cutoff.toDate().toLocaleString()
            : ready
              ? "Schedule failed. No failure details available."
              : "Loading failure details…"}
        </p>
      )}
      {(status.tag === "Failed" ||
        (status.tag === "Configured" && settings.tag === "Manual")) && (
        <Button
          disabled={pending}
          onClick={() => {
            if (
              confirm(
                status.tag === "Failed"
                  ? "Retry the connected actions with the original cutoff?"
                  : "Run all connected actions now?",
              )
            )
              start(async () => {
                await run({ id });
              });
          }}
        >
          {status.tag === "Failed" ? "Retry" : "Run now"}
        </Button>
      )}
    </>
  );
}
