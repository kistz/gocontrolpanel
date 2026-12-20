"use client";
import { Button } from "@/components/ui/button";
import { useServerAction } from "@/hooks/tournaments/use-server-action";
import { hasPermission, PERMISSION } from "@/lib/competition-permissions";
import { reducers, tables } from "@/lib/server-manager";
import type { MatchEntrant, MatchV1 } from "@/lib/server-manager/types";
import { useUsers } from "@/providers/users-provider";
import { useState, useTransition } from "react";
import { useReducer, useTable } from "spacetimedb/react";
import { useMyPermissions } from "../../competitions/permissions/use-competition-access";

export function Entrants({ match }: { match: MatchV1 }) {
  const { id: matchId, parentId: competitionId } = match;
  const [errors] = useTable(
    tables.competitionNodeStartFailures({ competitionId }),
  );
  const failure = errors.find(
    (e) => e.node.tag === "MatchV1" && e.node.value === matchId,
  );
  const [preview] = useTable(tables.matchEntrantsPreview({ matchId }));
  const [rows] = useTable(tables.matchEntrants({ matchId }));
  const frozen = rows.filter((e) => e.matchId === matchId);
  const list = (
    frozen.length ? frozen : preview.filter((e) => e.matchId === matchId)
  ).sort((a, b) => a.seed - b.seed);
  const canEdit = hasPermission(
    useMyPermissions(competitionId),
    PERMISSION.RESEED,
  );
  return (
    <>
      {failure && (
        <p className="text-destructive">Start failed · {failure.error}</p>
      )}
      <details>
        <summary>
          {list.length} entrants · {frozen.length ? "Frozen" : "Preview"}
        </summary>
        <SeedList
          key={JSON.stringify(list)}
          matchId={matchId}
          initial={list}
          editable={
            canEdit && !!frozen.length && match.status.tag === "Preparation"
          }
        />
      </details>
    </>
  );
}
function SeedList({
  matchId,
  initial,
  editable,
}: {
  matchId: number;
  initial: MatchEntrant[];
  editable: boolean;
}) {
  const [list, set] = useState(initial);
  const [pending, start] = useTransition();
  const users = useUsers();
  const save = useServerAction(
    useReducer(reducers.matchReseed),
    "Cannot reseed",
    "Seeds saved",
  );
  function move(i: number, by: number) {
    const next = list.slice();
    next.splice(i + by, 0, ...next.splice(i, 1));
    set(next);
  }
  return (
    <fieldset disabled={pending}>
      {list.map((e, i) => (
        <div className="flex items-center gap-1" key={e.seed}>
          <span className="flex-1">
            {i + 1}.{" "}
            {e.teamId
              ? "Team #" + e.teamId
              : (users.get(e.userId)?.name ?? e.userId)}
          </span>
          {editable && (
            <>
              <Button variant="ghost" disabled={!i} onClick={() => move(i, -1)}>
                Up
              </Button>
              <Button
                variant="ghost"
                disabled={i === list.length - 1}
                onClick={() => move(i, 1)}
              >
                Down
              </Button>
            </>
          )}
        </div>
      ))}
      {editable && (
        <Button
          onClick={() =>
            start(async () => {
              await save({ matchId, order: list.map((e) => e.seed) });
            })
          }
        >
          Save seeds
        </Button>
      )}
    </fieldset>
  );
}
export function DriverStandings({ matchId }: { matchId: number }) {
  const [drivers] = useTable(tables.matchDriverState({ matchId }));
  const [players] = useTable(tables.matchDriverStandings({ matchId }));
  const [teams] = useTable(tables.matchDriverTeamStandings({ matchId }));
  const users = useUsers();
  const driver = drivers.find((d) => d.matchId === matchId);
  if (!driver) return null;
  return (
    <section className="rounded border p-3 mb-2 text-sm">
      <h3 className="font-semibold">
        {driver.mode.value.tag} · {driver.state.tag}{" "}
        {driver.state.tag !== "Running" && driver.state.value}
      </h3>
      {teams
        .filter((t) => t.matchId === matchId)
        .sort((a, b) => a.position - b.position)
        .map((t) => (
          <p key={t.teamId}>
            {t.position}. Team #{t.teamId} · {t.score} pts · Map {t.mapScore} ·{" "}
            {t.label}
          </p>
        ))}
      {players
        .filter((p) => p.matchId === matchId)
        .sort((a, b) => a.position - b.position)
        .map((p) => (
          <p key={p.userId}>
            {p.position}. {users.get(p.userId)?.name ?? p.userId} · {p.score}{" "}
            pts {p.time > 0 && " · " + p.time + " ms"} ·{" "}
            {p.label || p.status.tag}
          </p>
        ))}
    </section>
  );
}
