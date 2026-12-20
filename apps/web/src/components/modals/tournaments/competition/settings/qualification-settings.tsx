"use client";
import { SavedPreview } from "@/components/tournaments/competitions/graph/nodes/leaderboard-preview";
import { useMyPermissions } from "@/components/tournaments/competitions/permissions/use-competition-access";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useServerAction } from "@/hooks/tournaments/use-server-action";
import { hasPermission, PERMISSION } from "@/lib/competition-permissions";
import { monitoringCutoff } from "@/lib/monitoring-cutoff";
import { procedures, reducers, tables } from "@/lib/server-manager";
import type {
  MonitoringTargetV1,
  MonitoringV1,
  ScheduleV1,
} from "@/lib/server-manager/types";
import { useUsers } from "@/providers/users-provider";
import { useState, useTransition } from "react";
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
  const users = useUsers();
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(0);
  const records = rows
    .filter(
      (r) =>
        r.mapId === mapId &&
        (users.get(r.userId)?.name ?? String(r.userId))
          .toLowerCase()
          .includes(filter.toLowerCase()),
    )
    .sort(
      (a, b) => b.timestamp.toDate().getTime() - a.timestamp.toDate().getTime(),
    );
  if (!ready) return <p>Loading achievements…</p>;
  return (
    <div className="grid gap-1">
      <Input
        placeholder="Filter by player"
        value={filter}
        onChange={(e) => {
          setFilter(e.target.value);
          setPage(0);
        }}
      />
      <p>{records.length} observed achievements</p>
      <div className="max-h-52 overflow-auto">
        {records.slice(page * 50, page * 50 + 50).map((r) => (
          <p
            key={
              r.userId + "-" + r.timestamp.microsSinceUnixEpoch + "-" + r.time
            }
          >
            {users.get(r.userId)?.name ?? r.userId} · {r.time} ms ·{" "}
            {r.timestamp.toDate().toLocaleString()}
          </p>
        ))}
      </div>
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
    <div className="text-xs">
      <details>
        <summary>
          {ready
            ? pages.filter((p) => p.lastSuccess).length +
              " / " +
              pages.length +
              " pages scanned · " +
              pages.filter((p) => p.error).length +
              " errors"
            : "Loading coverage…"}
        </summary>
        <div className="max-h-40 overflow-auto">
          {pages.map((p) => (
            <p key={String(p.id)}>
              Offset {p.offset} · {p.count} records ·{" "}
              {p.lastSuccess?.toDate().toLocaleString() ?? "Pending"}{" "}
              <span className="text-destructive">{p.error}</span>
            </p>
          ))}
        </div>
      </details>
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
function Target({
  monitoringId,
  target,
  editable,
  onDirty,
}: {
  monitoringId: number;
  target?: MonitoringTargetV1;
  editable: boolean;
  onDirty: (dirty: boolean) => void;
}) {
  const [limit, setLimit] = useState(target?.limit ?? 100);
  const [intervalSeconds, setIntervalSeconds] = useState(
    target?.intervalSeconds ?? 300,
  );
  const [uid, setUid] = useState("");
  const [pending, start] = useTransition();
  const add = useServerAction(
    useProcedure(procedures.monitoringTargetAdd),
    "Map validation failed",
    "Map added",
  );
  const update = useServerAction(
    useReducer(reducers.monitoringTargetUpdate),
    "Cannot update map",
    "Map updated",
  );
  const remove = useServerAction(
    useReducer(reducers.monitoringTargetRemove),
    "Cannot remove map",
  );
  return (
    <form
      className="grid gap-2 rounded-lg border p-3"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          if (target) {
            if (await update({ id: target.id, intervalSeconds, limit }))
              onDirty(false);
          } else if (
            await add({
              monitoringId,
              mapUid: uid.trim(),
              intervalSeconds,
              limit,
            })
          ) {
            setUid("");
            onDirty(false);
          }
        });
      }}
    >
      {target ? (
        <>
          <strong>Map {target.mapId}</strong>
          <Coverage mapId={target.mapId} />
        </>
      ) : (
        <Input
          required
          placeholder="Trackmania map UID"
          aria-label="Map UID"
          value={uid}
          onChange={(e) => {
            setUid(e.target.value);
            onDirty(!!e.target.value.trim());
          }}
        />
      )}
      <fieldset
        disabled={!editable || pending}
        className="grid grid-cols-2 gap-2"
      >
        <Integer
          label="Scan limit (0 = all)"
          value={limit}
          change={(v) => {
            setLimit(v);
            onDirty(!!target || !!uid.trim());
          }}
        />
        <Integer
          label="Interval (seconds)"
          min={30}
          value={intervalSeconds}
          change={(v) => {
            setIntervalSeconds(v);
            onDirty(!!target || !!uid.trim());
          }}
        />
        {editable && (
          <>
            <Button disabled={!target && !uid.trim()}>
              {pending ? "Saving…" : target ? "Update" : "Add map"}
            </Button>
            {target && (
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  start(async () => {
                    if (await remove({ id: target.id })) onDirty(false);
                  })
                }
              >
                Remove
              </Button>
            )}
          </>
        )}
      </fieldset>
    </form>
  );
}

export function MonitoringSettings({ data }: { data: MonitoringV1 }) {
  const { id, parentId, status } = data;
  const cutoff = monitoringCutoff(status);
  const mine = useMyPermissions(parentId);
  const configure = hasPermission(mine, PERMISSION.MONITOR_CONFIGURE);
  const run = hasPermission(mine, PERMISSION.MONITOR_RUN) && !data.isTemplate;
  const editable = status.tag === "Configuring" && configure;
  const [rows, ready] = useTable(
    tables.monitoringTargets({ monitoringId: id }),
  );
  const targets = rows.filter((t) => t.monitoringId === id);
  const [dirty, setDirty] = useState<Record<number, boolean>>({});
  const track = (key: number) => (value: boolean) =>
    setDirty((old) => ({ ...old, [key]: value }));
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
      {targets.map((t) => (
        <Target
          key={t.id}
          target={t}
          monitoringId={id}
          editable={editable}
          onDirty={track(t.id)}
        />
      ))}
      {editable && (
        <>
          <p className="text-xs text-muted-foreground">
            Shared scans may return more records than requested. Use Select to
            restrict the standings.
          </p>
          <Target monitoringId={id} editable onDirty={track(-1)} />
        </>
      )}
      <fieldset disabled={pending} className="flex flex-wrap gap-2">
        {editable && (
          <Button
            disabled={
              !ready || !targets.length || Object.values(dirty).some(Boolean)
            }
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
